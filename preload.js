const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.invoke('load'), save: d => ipcRenderer.send('save', d),
  pick: () => ipcRenderer.invoke('pick'), pathOf: f => webUtils.getPathForFile(f),
  wake: () => ipcRenderer.send('wake'), sleep: () => ipcRenderer.send('sleep'),
  ignore: b => ipcRenderer.send('ignore', b), quit: () => ipcRenderer.send('quit'),
  fullscreen: () => ipcRenderer.send('fs'), through: () => ipcRenderer.send('through'),
  getLogin: () => ipcRenderer.invoke('login:get'), setLogin: v => ipcRenderer.send('login:set', v),
  setHotkeys: list => ipcRenderer.send('hotkeys:set', list),
  on: (ch, fn) => ipcRenderer.on(ch, (e, ...a) => fn(...a))
});
