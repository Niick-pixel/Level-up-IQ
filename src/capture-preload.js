// The quick capture bar can read a line, save what it showed you, and close.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('capture', {
  onShow: (fn) => ipcRenderer.on('capture:show', (_e, v) => fn(v)),
  parse: (text) => ipcRenderer.invoke('capture:parse', text),
  save: (items) => ipcRenderer.invoke('capture:save', items),
  close: () => ipcRenderer.invoke('capture:close'),
  size: (px) => ipcRenderer.invoke('capture:size', px),
});
