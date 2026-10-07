const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  printCheque: (options) => ipcRenderer.invoke('print-cheque', options),
  isDesktopApp: true
});
