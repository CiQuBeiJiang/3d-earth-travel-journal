import { ownPhotos, photoKey, read, TAGS_ID, write } from './database';
import { withoutMetadata } from './photos';

/*
 * Keeps this browser and an online copy in step. Knows nothing about the server
 * itself: `remote` is an adapter for the signed-in account with these methods.
 *
 *   list()                  -> [{ id, updatedAt, deleted, data }], every row
 *   put(row)                   stores a row, unless the server holds a newer one
 *   listPhotos()            -> Map of key -> size in bytes
 *   putPhoto(key, blob)
 *   getPhoto(key)           -> blob
 *   deletePhotos(keys)
 *
 * The newest version of each memory wins. A memory is only stored on either side
 * after its photos are there, so an interrupted sync can simply run again. Nothing
 * is removed from this browser unless it was deleted online.
 */

const photosIn = row => (row && !row.deleted && row.id !== TAGS_ID ? ownPhotos(row.data).map(photoKey) : []);

async function localRows() {
    const [records, times, tags, saved] = await Promise.all([
        read('locations', 'getAll'), read('meta', 'get', 'times'), read('meta', 'get', 'tags'), read('meta', 'get', 'saved')
    ]);
    const rows = new Map();
    // Memories saved before syncing existed have no time; they count as oldest
    const add = (id, data) => rows.set(id, { id, updatedAt: times?.[id]?.updatedAt ?? 0, deleted: false, data });
    if (saved) records.forEach(record => add(record.id, record));
    if (tags) add(TAGS_ID, tags);
    Object.entries(times ?? {}).forEach(([id, time]) => {
        if (time.deleted) rows.set(id, { id, ...time, data: null });
    });
    return rows;
}

/** Rows of `from` that `to` lacks or has an older version of. The same time means the same version. */
const newer = (from, to) => [...from.values()].filter(row => !to.has(row.id) || row.updatedAt > to.get(row.id).updatedAt);

const byId = rows => new Map(rows.map(row => [row.id, row]));

// The server hands fields back in its own order
const inOrder = (_, value) => (value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value);
const isSame = (one, other) => JSON.stringify(one, inOrder) === JSON.stringify(other, inOrder);

/** Reads everything back after an upload and throws unless it arrived whole. */
async function check(remote, rows, sizes) {
    const online = byId(await remote.list());
    const isStored = row => {
        const stored = online.get(row.id);
        return stored && (stored.updatedAt > row.updatedAt || (stored.deleted === row.deleted && isSame(stored.data, row.data)));
    };
    const photos = await remote.listPhotos();
    if (!rows.every(isStored) || ![...sizes].every(([key, size]) => photos.get(key) === size)) {
        throw new Error('The online copy is not complete');
    }
}

async function download(remote, row, onlinePhotos) {
    const photos = new Map();
    for (const key of photosIn(row)) {
        // One that is missing online must not keep the rest from arriving
        if (onlinePhotos.has(key) && !await read('photos', 'getKey', key)) photos.set(key, await remote.getPhoto(key));
    }

    await write(stores => {
        const request = stores.meta.get('times');
        request.onsuccess = () => {
            const times = request.result ?? {};
            // Edited here while the photos were downloading: keep the edit, the next sync uploads it
            if ((times[row.id]?.updatedAt ?? -1) > row.updatedAt) return;

            times[row.id] = { updatedAt: row.updatedAt, deleted: row.deleted };
            stores.meta.put(times, 'times');
            if (row.id === TAGS_ID) {
                stores.meta.put(row.data, 'tags');
                return;
            }
            stores.meta.put(true, 'saved');

            const existing = stores.locations.get(row.id);
            existing.onsuccess = () => {
                const own = photosIn(row);
                ownPhotos(existing.result ?? {}).map(photoKey).filter(key => !own.includes(key)).forEach(key => stores.photos.delete(key));
                photos.forEach((blob, key) => stores.photos.put(blob, key));
                if (row.deleted) stores.locations.delete(row.id);
                else stores.locations.put(row.data);
            };
        };
    });
}

/**
 * Resolves to { downloaded, memories, photos, skipped }; reload the memories when `downloaded` is not 0.
 * `memories` (without places to visit) and `photos` count what is online afterwards, `skipped` the photos that cannot be.
 * The first sync also moves up whatever this browser already holds.
 * Refuses to mix two people's journals: { otherAccount: true } when this browser
 * is in step with a different account. `onProgress(done, total)` counts photos.
 */
export async function sync(remote, account, onProgress = () => {}) {
    const owner = await read('meta', 'get', 'account');
    if (owner && owner !== account) return { otherAccount: true };

    const local = await localRows();
    const online = byId(await remote.list());
    const onlinePhotos = await remote.listPhotos();
    const upload = newer(local, online);
    const incoming = newer(online, local);

    // Also fills in photos of memories that are online already, should one have gone missing
    const outdated = new Set(incoming.map(row => row.id));
    const current = [...local.values()].filter(row => !outdated.has(row.id));
    const missing = [...new Set(current.flatMap(photosIn))].filter(key => !onlinePhotos.has(key));
    const sizes = new Map();
    let skipped = 0;
    for (const [index, key] of missing.entries()) {
        onProgress(index, missing.length);
        const stored = await read('photos', 'get', key);
        if (!stored) continue;
        const blob = await withoutMetadata(stored).catch(error => {
            // One odd file must not keep everything else from being stored online
            console.error(`Photo ${key} cannot be put online:`, error);
            return null;
        });
        if (!blob) {
            skipped++;
            continue;
        }
        await remote.putPhoto(key, blob);
        sizes.set(key, blob.size);
    }
    for (const row of upload) await remote.put(row);
    if (upload.length || sizes.size) await check(remote, upload, sizes);

    const dropped = upload.flatMap(row => {
        const kept = photosIn(row);
        return photosIn(online.get(row.id)).filter(key => !kept.includes(key));
    });
    if (dropped.length) await remote.deletePhotos(dropped);

    for (const row of incoming) await download(remote, row, onlinePhotos);
    if (!owner) await write(stores => stores.meta.put(account, 'account'));

    const all = [...(await localRows()).values()].filter(row => !row.deleted && row.id !== TAGS_ID);
    return { downloaded: incoming.length, memories: all.filter(row => !row.data.wish).length, photos: new Set(all.flatMap(photosIn)).size - skipped, skipped };
}
