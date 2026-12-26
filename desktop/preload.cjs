/** What the page may ask of the program: src/journey/desktop.ts. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  quit: () => ipcRenderer.send('quit'),
  full: (on) => ipcRenderer.send('full', !!on),
  isFull: () => ipcRenderer.sendSync('is-full'),
  achieved: (id) => ipcRenderer.send('achieved', String(id)),
});
