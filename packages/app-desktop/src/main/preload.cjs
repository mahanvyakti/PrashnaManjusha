const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('prashnaDesktop', {
  isDesktop: true,
  exportPdfFromHtml: (htmlMarkup, suggestedFilename) =>
    ipcRenderer.invoke('desktop:export-pdf', { htmlMarkup, suggestedFilename }),
  getDisplayTopology: () => ipcRenderer.invoke('desktop:get-displays'),
  relaunchProjectorWindow: () => ipcRenderer.invoke('desktop:relaunch-projector'),
});
