/*
 * The online copy of the journal. Everyone may read the memories, only the owner may see
 * the raw rows or change anything.
 *
 * Setup: create the owner's account in the dashboard (Authentication > Users), turn off
 * sign-ups, then run this file in the SQL editor. It can be run again at any time.
 */

create schema if not exists private; -- not reachable through the API

create table if not exists private.owner (
    only_one boolean primary key default true check (only_one),
    user_id uuid not null references auth.users (id)
);
revoke all on private.owner from anon, authenticated;

-- The owner is the account that exists when this runs first, never one that signs up later
insert into private.owner (user_id)
select id from auth.users where (select count(*) from auth.users) = 1
on conflict do nothing;

do $$ begin
    if not exists (select from private.owner) then
        raise exception 'Create exactly one user under Authentication > Users first, then run this again';
    end if;
end $$;

create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select from private.owner where user_id = (select auth.uid()))
$$;
grant usage on schema private to authenticated;
revoke all on function private.is_owner() from public;
grant execute on function private.is_owner() to authenticated;

-- One row per memory as the app keeps it, plus the tag list under the id "$tags"
create table if not exists public.memories (
    id text primary key,
    updated_at bigint not null, -- ms, set by the device that made the change
    deleted boolean not null default false,
    data jsonb
);
alter table public.memories enable row level security;
revoke all on public.memories from anon, authenticated;
grant select, insert, update, delete on public.memories to authenticated;
grant select, insert, update, delete on public.memories to service_role;

drop policy if exists "Owner only" on public.memories;
create policy "Owner only" on public.memories to authenticated
using ((select private.is_owner())) with check ((select private.is_owner()));

-- A device that was offline must not undo a newer change
create or replace function private.keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
    if new.updated_at <= old.updated_at then return null; end if;
    return new;
end $$;
drop trigger if exists keep_newest on public.memories;
create trigger keep_newest before update on public.memories
for each row execute function private.keep_newest();

/*
 * What visitors get. Only the fields named here leave the database, so a new kind of
 * field stays private until it is added. Places are given to about 1 km: a photo's
 * own position could point at somebody's home. Places to visit are not included.
 */
create or replace function public.public_journal() returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'locations', coalesce((
            select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', id,
                'name', data -> 'name',
                'names', data -> 'names',
                'lat', round((data ->> 'lat')::numeric, 2),
                'lng', round((data ->> 'lng')::numeric, 2),
                'date', data -> 'date',
                'title', data -> 'title',
                'description', data -> 'description',
                'photos', data -> 'photos',
                'tags', data -> 'tags',
                'trip', data -> 'trip',
                'landmark', data -> 'landmark'
            )) order by id)
            from public.memories
            where not deleted and id <> '$tags' and coalesce(data -> 'wish', 'false') in ('false', 'null')
        ), '[]'),
        'tags', (select data from public.memories where id = '$tags' and not deleted)
    )
$$;
revoke all on function public.public_journal() from public;
grant execute on function public.public_journal() to anon, authenticated;

-- Photos open by their address, which only the journal gives away; nobody but the owner can list them
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owner only photos" on storage.objects;
create policy "Owner only photos" on storage.objects to authenticated
using (bucket_id = 'photos' and (select private.is_owner()))
with check (bucket_id = 'photos' and (select private.is_owner()));
