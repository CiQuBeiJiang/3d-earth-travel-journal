import * as webStorage from './webStorage';

/** The desktop app keeps files on disk; the browser keeps the same data in IndexedDB. */
export const storage = window.electronAPI ?? webStorage;
