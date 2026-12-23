const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  fetchText: (url) => ipcRenderer.invoke('sheet:fetchText', url),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
});
