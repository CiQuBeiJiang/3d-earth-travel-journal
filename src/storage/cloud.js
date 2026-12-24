import { CLOUD_KEY, CLOUD_URL } from './cloudConfig';
import { PHOTO_REF, photoKey } from './database';

const BUCKET = 'photos';
const PAGE = 1000; // most rows the server gives at once
const SESSION_KEY = 'cloud-session';

/** Whether someone signed in here before; the session may have ended since. */
export const hasSession = () => localStorage.getItem(SESSION_KEY) !== null;

// Visitors never need the client, so it only loads for the owner
let client;
const getClient = () => {
    client ??= import('@supabase/supabase-js').then(({ createClient }) =>
        createClient(CLOUD_URL, CLOUD_KEY, { auth: { storageKey: SESSION_KEY, detectSessionInUrl: false } })
    ).catch(error => {
        client = undefined; // let the next call try again
        throw error;
    });
    return client;
};

const orThrow = ({ data, error }) => {
    if (error) throw error;
    return data;
};

const publicPhotoUrl = photo =>
    photo.startsWith(PHOTO_REF) ? `${CLOUD_URL}/storage/v1/object/public/${BUCKET}/${photoKey(photo)}` : photo;

/** What everyone may see: { locations, tags }. */
export async function fetchJournal() {
    const response = await fetch(`${CLOUD_URL}/rest/v1/rpc/public_journal`, {
        method: 'POST',
        headers: { apikey: CLOUD_KEY, 'Content-Type': 'application/json' },
        body: '{}'
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { locations, tags } = await response.json();
    return { tags, locations: locations.map(location => ({ ...location, photos: (location.photos ?? []).map(publicPhotoUrl) })) };
}

export async function signIn(email, password) {
    orThrow(await (await getClient()).auth.signInWithPassword({ email, password }));
}

export async function signOut() {
    await (await getClient()).auth.signOut({ scope: 'local' });
    localStorage.removeItem(SESSION_KEY);
}

/** The signed-in account's id, or null once the session has ended. Rejects while offline. */
export async function currentAccount() {
    const session = orThrow(await (await getClient()).auth.getSession()).session;
    return session?.user.id ?? null;
}

/** The server side of ./sync. */
export async function openRemote() {
    const supabase = await getClient();
    const photos = supabase.storage.from(BUCKET);

    const allPages = async getPage => {
        const all = [];
        for (;;) {
            const page = orThrow(await getPage(all.length));
            all.push(...page);
            if (page.length < PAGE) return all;
        }
    };
    return {
        list: async () => (await allPages(from => supabase.from('memories').select().order('id').range(from, from + PAGE - 1)))
            .map(({ updated_at: updatedAt, ...row }) => ({ ...row, updatedAt })),
        put: async ({ id, updatedAt, deleted, data }) => {
            orThrow(await supabase.from('memories').upsert({ id, updated_at: updatedAt, deleted, data }));
        },
        listPhotos: async () => new Map(
            (await allPages(offset => photos.list('', { limit: PAGE, offset }))).map(file => [file.name, file.metadata.size])
        ),
        // A photo never changes under its key, so browsers may keep it for good
        putPhoto: async (key, blob) => {
            orThrow(await photos.upload(key, blob, { contentType: blob.type, cacheControl: '31536000', upsert: true }));
        },
        getPhoto: async key => orThrow(await photos.download(key)),
        deletePhotos: async keys => { orThrow(await photos.remove(keys)); }
    };
}
