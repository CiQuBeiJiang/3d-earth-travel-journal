import { travelData } from '../data/travelData';
import { mapPhotos } from '../utils/story';
import { noteBackup, noteChange, noteExisting } from './backupStatus';
import { blobToDataUrl, dataUrlToBlob, pickFiles, shrinkPhoto } from './photos';

/*
 * Browser counterpart of the desktop app's electronAPI (see electron/preload.cjs).
 *
 * IndexedDB stores:
 *   locations  one record per memory, or per place still to visit (`wish: true`); its own photos are listed as "photo:<id>"
 *   photos     image blobs by id
 *   meta       "tags", "drafts", and "saved" once the user has changed anything
 *
 * The app itself only sees ordinary image URLs: stored photos become object URLs
 * when loaded and turn back into "photo:<id>" when saved.
 */
const PHOTO_REF = 'photo:';
const DEFAULT_TAGS = [
    { id: 'tag-1', label: 'Vacation', icon: '🏖️', color: '#ff9800' },
    { id: 'tag-2', label: 'Business', icon: '💼', color: '#4caf50' },
    { id: 'tag-3', label: 'Nature', icon: '🏔️', color: '#2e7d32' }
];

const refByUrl = new Map(); // object URL -> "photo:<id>"
const urlByRef = new Map();
const unsaved = new Map(); // "photo:<id>" -> blob picked in the form but not stored yet
let known = new Map(); // location id -> record as this tab last read or wrote it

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
async function write(change) {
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

async function read(storeName, method, ...args) {
    const transaction = (await openDatabase()).transaction(storeName);
    return result(transaction.objectStore(storeName)[method](...args));
}

const newPhotoRef = () => `${PHOTO_REF}${Date.now()}-${Math.random().toString(36).slice(2)}`;
const photoKey = ref => ref.slice(PHOTO_REF.length);
const ownPhotos = record => (record.photos || []).filter(photo => photo.startsWith(PHOTO_REF));

function showPhoto(ref, blob) {
    if (!urlByRef.has(ref)) {
        const url = URL.createObjectURL(blob);
        urlByRef.set(ref, url);
        refByUrl.set(url, ref);
    }
    return urlByRef.get(ref);
}

async function readRecords() {
    // Until something is saved, show the samples that ship with the site
    if (!await read('meta', 'get', 'saved')) return null;
    return read('locations', 'getAll');
}

export async function getLocations() {
    const records = await readRecords();
    known = new Map((records || []).map(record => [record.id, record]));
    if (!records) return travelData;
    if (records.length) noteExisting();

    return Promise.all(records.map(record => mapPhotos(record, async photo => {
        if (!photo.startsWith(PHOTO_REF)) return photo;
        const blob = await read('photos', 'get', photoKey(photo));
        return blob && showPhoto(photo, blob);
    })));
}

/**
 * Writes only what changed since this tab last loaded or saved, so a second open
 * tab does not wipe out memories added in the first.
 */
export async function saveLocations(locations) {
    try {
        const next = new Map(locations.map(location => [location.id, {
            ...location,
            ...(location.photos && { photos: location.photos.map(photo => refByUrl.get(photo) ?? photo) })
        }]));
        const changed = [...next.values()].filter(record => JSON.stringify(record) !== JSON.stringify(known.get(record.id)));
        const removed = [...known.values()].filter(record => !next.has(record.id));
        const kept = new Set([...next.values()].flatMap(ownPhotos));
        const dropped = [...removed, ...changed.map(record => known.get(record.id)).filter(Boolean)]
            .flatMap(ownPhotos)
            .filter(ref => !kept.has(ref));
        const added = changed.flatMap(ownPhotos).filter(ref => unsaved.has(ref));

        await write(stores => {
            changed.forEach(record => stores.locations.put(record));
            added.forEach(ref => stores.photos.put(unsaved.get(ref), photoKey(ref)));
            removed.forEach(record => stores.locations.delete(record.id));
            dropped.forEach(ref => stores.photos.delete(photoKey(ref)));
            stores.meta.put(true, 'saved');
        });

        known = next;
        added.forEach(ref => unsaved.delete(ref));
        noteChange();
        // Ask the browser not to clear this when the disk runs low; it may say no
        navigator.storage?.persist?.().catch(() => {});
        return { success: true };
    } catch (error) {
        console.error('Failed to save locations:', error);
        return { success: false, error: error?.message };
    }
}

export async function getTags() {
    return (await read('meta', 'get', 'tags')) ?? DEFAULT_TAGS;
}

export async function saveTags(tags) {
    try {
        await write(stores => stores.meta.put(tags, 'tags'));
        return { success: true };
    } catch (error) {
        console.error('Failed to save tags:', error);
        return { success: false, error: error?.message };
    }
}

/** Takes in a photo for the form and resolves to its URL. Rejects when the browser cannot read it. */
export async function addPhoto(file) {
    const blob = await shrinkPhoto(file);
    const ref = newPhotoRef();
    unsaved.set(ref, blob);
    return showPhoto(ref, blob);
}

/** A half-written memory, by location id or "new". Photos not saved yet are kept inside the draft. */
export async function getDraft(key) {
    const draft = (await read('meta', 'get', 'drafts'))?.[key];
    if (!draft) return null;
    return mapPhotos(draft, async photo => {
        if (photo instanceof Blob) {
            const ref = newPhotoRef();
            unsaved.set(ref, photo);
            return showPhoto(ref, photo);
        }
        if (!photo.startsWith(PHOTO_REF)) return photo;
        const blob = await read('photos', 'get', photoKey(photo));
        return blob && showPhoto(photo, blob);
    });
}

/** Pass null to throw the draft away. */
export async function saveDraft(key, draft) {
    const stored = draft && {
        ...draft,
        photos: draft.photos.map(photo => {
            const ref = refByUrl.get(photo);
            return unsaved.get(ref) ?? ref ?? photo;
        })
    };
    await write(stores => {
        const request = stores.meta.get('drafts');
        request.onsuccess = () => {
            const { [key]: _, ...others } = request.result ?? {};
            stores.meta.put(stored ? { ...others, [key]: stored } : others, 'drafts');
        };
    });
}

const isLocation = item =>
    item && typeof item.id === 'string' && Number.isFinite(item.lat) && Number.isFinite(item.lng)
    && (item.photos === undefined || (Array.isArray(item.photos) && item.photos.every(photo => typeof photo === 'string')));

/**
 * Turns a backup file back into what the database holds, after `confirmReplace(memoryCount, wishCount)`
 * agrees. Throws when it is not a backup.
 * `missingPhotos` counts photos a desktop backup only names by their path on that computer.
 */
async function readBackup(file, confirmReplace) {
    const backup = JSON.parse(await file.text());
    if (!Array.isArray(backup?.locations) || !backup.locations.every(isLocation)) {
        throw new Error('Not a travel log backup');
    }
    const wishCount = backup.locations.filter(location => location.wish).length;
    if (confirmReplace && !confirmReplace(backup.locations.length - wishCount, wishCount)) return null;

    let missingPhotos = 0;
    const photos = new Map();
    const records = [];
    for (const location of backup.locations) {
        records.push(await mapPhotos({ ...location, photos: location.photos || [] }, async photo => {
            if (/^https?:|^samples\//.test(photo)) return photo; // samples ship with the app
            if (!photo.startsWith('data:image/')) {
                missingPhotos++;
                return null;
            }
            const ref = newPhotoRef();
            photos.set(ref, await dataUrlToBlob(photo));
            return ref;
        }));
    }
    return { records, photos, missingPhotos, tags: backup.tags };
}

/**
 * Same format as the desktop app, with the photos themselves inside the file. The file is
 * read back the way an import would, so a backup that could not be restored is never handed out.
 */
export async function exportData() {
    try {
        const records = (await readRecords()) ?? travelData;
        const locations = [];
        let photoCount = 0;
        for (const record of records) {
            locations.push(await mapPhotos({ ...record, photos: record.photos || [] }, async photo => {
                if (!photo.startsWith(PHOTO_REF)) return photo;
                const blob = await read('photos', 'get', photoKey(photo));
                if (!blob) return null;
                photoCount++;
                return blobToDataUrl(blob);
            }));
        }

        const backup = new Blob([JSON.stringify({ locations, tags: await getTags(), version: '1.0' }, null, 2)], { type: 'application/json' });
        const restored = await readBackup(backup);
        if (restored.records.length !== records.length || restored.photos.size !== photoCount || restored.missingPhotos) {
            throw new Error('The backup does not hold everything');
        }

        const url = URL.createObjectURL(backup);
        const now = new Date();
        const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
        const link = document.createElement('a');
        link.href = url;
        link.download = `travel-log-backup-${day}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        noteBackup();
        return { success: true, memories: records.length, photos: photoCount };
    } catch (error) {
        console.error('Export failed:', error);
        return { success: false, error: error?.message };
    }
}

/** Replaces everything with a backup, after `confirmReplace(memoryCount, wishCount)` agrees. */
export async function importData({ confirmReplace } = {}) {
    try {
        const [file] = await pickFiles({ accept: '.json,application/json' });
        const backup = file && await readBackup(file, confirmReplace);
        if (!backup) return { success: false, canceled: true };

        await write(stores => {
            stores.locations.clear();
            stores.photos.clear();
            backup.records.forEach(record => stores.locations.put(record));
            backup.photos.forEach((blob, ref) => stores.photos.put(blob, photoKey(ref)));
            if (Array.isArray(backup.tags)) stores.meta.put(backup.tags, 'tags');
            stores.meta.put(true, 'saved');
        });
        noteBackup(); // what is here now is what is in that file
        return { success: true, missingPhotos: backup.missingPhotos };
    } catch (error) {
        console.error('Import failed:', error);
        return { success: false, error: error?.message };
    }
}
