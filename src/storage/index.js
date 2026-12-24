import * as webStorage from './webStorage';

const draftKey = key => `draft-${key}`;

/** The desktop app keeps files on disk; photos in a draft are already there, so a draft is plain text. */
const desktopStorage = window.electronAPI && {
    ...window.electronAPI,
    addPhoto: async file => window.electronAPI.savePhoto(file.name, await file.arrayBuffer()),
    getDraft: async key => JSON.parse(localStorage.getItem(draftKey(key))),
    saveDraft: async (key, draft) => {
        if (draft) localStorage.setItem(draftKey(key), JSON.stringify(draft));
        else localStorage.removeItem(draftKey(key));
    }
};

/** The browser keeps the same data in IndexedDB. */
export const storage = desktopStorage ?? webStorage;
