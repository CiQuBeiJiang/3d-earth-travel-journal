const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getLocations: () => ipcRenderer.invoke('get-locations'),
    saveLocations: (locations) => ipcRenderer.invoke('save-locations', locations),
    getTags: () => ipcRenderer.invoke('get-tags'),
    saveTags: (tags) => ipcRenderer.invoke('save-tags', tags),
    savePhoto: (name, data) => ipcRenderer.invoke('save-photo', name, data),
    exportData: () => ipcRenderer.invoke('export-data'),
    importData: () => ipcRenderer.invoke('import-data')
});
