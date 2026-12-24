import { CLOUD_URL } from './cloudConfig';
import * as cloud from './cloud';
import { read } from './database';
import { sync } from './sync';

/*
 * Who is looking at this page:
 *
 *   'local'    memories live in this browser only: the desktop app, a website without an
 *              online copy, or memories written here before the owner first signed in
 *   'owner'    signed in; this browser keeps a full copy that follows the online one
 *   'visitor'  sees the online journal and cannot change it
 */
export const hasCloud = Boolean(CLOUD_URL) && !window.electronAPI;

let mode; // promise
export function getMode() {
    mode ??= findMode();
    return mode;
}

async function findMode() {
    if (!hasCloud) return 'local';
    if (cloud.hasSession()) return 'owner';
    const [isSaved, account] = await Promise.all([read('meta', 'get', 'saved'), read('meta', 'get', 'account')]);
    return isSaved && !account ? 'local' : 'visitor';
}

let journal; // promise, shared by the memories and the tags
export function publicJournal() {
    journal ??= cloud.fetchJournal().catch(error => {
        journal = undefined; // let the next call try again
        throw error;
    });
    return journal;
}

/*
 * What the interface shows: { mode, sync }, where `mode` is undefined until known and `sync` is
 * null, { state: 'busy', done, total }, { state: 'failed' } or { state: 'done', at, memories, photos, skipped }.
 */
let status = { mode: undefined, sync: null };
const listeners = new Set();
function update(change) {
    status = { ...status, ...change };
    listeners.forEach(listener => listener());
}
export const getStatus = () => status;
export function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

getMode().then(found => update({ mode: found }), error => {
    console.error('Failed to open the browser storage:', error);
    mode = Promise.resolve('visitor');
    update({ mode: 'visitor' });
});

async function runSync() {
    update({ sync: { state: 'busy' } });
    try {
        const account = await cloud.currentAccount();
        if (!account) {
            mode = undefined; // the session has ended
            update({ mode: await getMode(), sync: null });
            return { ended: true };
        }
        const remote = await cloud.openRemote();
        const run = () => sync(remote, account, (done, total) => update({ sync: { state: 'busy', done, total } }));
        // Two open tabs take turns
        const result = await (navigator.locks ? navigator.locks.request('cloud-sync', run) : run());
        if (result.otherAccount) throw new Error('This browser holds the memories of another account');
        update({ sync: { state: 'done', at: Date.now(), memories: result.memories, photos: result.photos, skipped: result.skipped } });
        return result;
    } catch (error) {
        console.error('Sync failed:', error);
        update({ sync: { state: 'failed' } });
        return {};
    }
}

let running = null;
let next = null;
/** Brings this browser and the online copy in step. A call during a sync is answered by one more after it. */
export function syncNow() {
    if (!running) {
        running = runSync().finally(() => { running = null; });
        return running;
    }
    next ??= running.then(() => {
        next = null;
        return syncNow();
    });
    return next;
}

/** Rejects when the address or password is wrong. The caller then syncs. */
export async function signIn(email, password) {
    await cloud.signIn(email, password);
    mode = Promise.resolve('owner');
    update({ mode: 'owner' });
}

/** The copy in this browser stays, so signing in again needs no full download. */
export async function signOut() {
    await running;
    await cloud.signOut();
    window.location.reload();
}
