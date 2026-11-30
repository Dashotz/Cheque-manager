const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  printCheque: (options) => ipcRenderer.invoke('print-cheque', options),
  getDiscoveredHostUrl: () => ipcRenderer.invoke('get-discovered-host-url'),
  isDesktopApp: true
});
