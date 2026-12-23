// The alarm window can only do these things. Nothing else in the app is reachable from it.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('alarm', {
  onState: (fn) => ipcRenderer.on('alarm:state', (_e, v) => fn(v)),
  beat: (v) => ipcRenderer.send('alarm:beat', v),
  answer: (what, ...args) => ipcRenderer.invoke('alarm:answer', what, ...args),
});
