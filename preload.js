// Safe bridge between the app window and the main process.
const { contextBridge, ipcRenderer, webFrame } = require("electron");

contextBridge.exposeInMainWorld("overielts", {
  load: () => ipcRenderer.invoke("data:load"),
  save: json => ipcRenderer.invoke("data:save", json),
  openDataFolder: () => ipcRenderer.invoke("data:openFolder"),
  exportData: () => ipcRenderer.invoke("data:export"),
  importData: () => ipcRenderer.invoke("data:import"),
  setKey: key => ipcRenderer.invoke("ai:setKey", key),
  clearKey: () => ipcRenderer.invoke("ai:clearKey"),
  ask: opts => ipcRenderer.invoke("ai:ask", opts),
  setZoom: f => webFrame.setZoomFactor(Math.min(1.4, Math.max(0.8, +f || 1)))
});
