/*
 * IndexedDB stores:
 *   locations  one record per memory, or per place still to visit (`wish: true`); its own photos are listed as "photo:<id>"
 *   photos     image blobs by id
 *   meta       "tags", "drafts"
 *              "saved"    true once the user has changed anything
 *              "times"    { [id]: { updatedAt, deleted } }, what sync compares
 *              "account"  whose online copy this browser is in step with
 */
export const PHOTO_REF = 'photo:';
export const TAGS_ID = '$tags'; // the tag list is synced as if it were one more memory

let database;
function openDatabase() {
    database ??= new Promise((resolve, reject) => {
        const request = indexedDB.open('travel-journal', 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore('locations', { keyPath: 'id' });
            request.result.createObjectStore('photos');
            request.result.createObjectStore('meta');
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).catch(error => {
        database = undefined; // let the next call try again
        throw error;
    });
    return database;
}

const result = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

/** Runs `change` in one transaction, so a failed save leaves the old data untouched. */
export async function write(change) {
    const transaction = (await openDatabase()).transaction(['locations', 'photos', 'meta'], 'readwrite');
    const done = new Promise((resolve, reject) => {
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
    });
    change({
        locations: transaction.objectStore('locations'),
        photos: transaction.objectStore('photos'),
        meta: transaction.objectStore('meta')
    });
    await done;
}

export async function read(storeName, method, ...args) {
    const transaction = (await openDatabase()).transaction(storeName);
    return result(transaction.objectStore(storeName)[method](...args));
}

export const newPhotoRef = () => `${PHOTO_REF}${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const photoKey = ref => ref.slice(PHOTO_REF.length);
export const ownPhotos = record => (record.photos || []).filter(photo => photo.startsWith(PHOTO_REF));

/** Notes when memories changed, inside the transaction that changes them. */
export function stamp(stores, { changed = [], deleted = [] }) {
    const request = stores.meta.get('times');
    request.onsuccess = () => {
        const times = request.result ?? {};
        // Always later than the version it replaces, even if this device's clock runs behind
        const next = id => Math.max(Date.now(), (times[id]?.updatedAt ?? 0) + 1);
        changed.forEach(id => { times[id] = { updatedAt: next(id), deleted: false }; });
        deleted.forEach(id => { times[id] = { updatedAt: next(id), deleted: true }; });
        stores.meta.put(times, 'times');
    };
}
