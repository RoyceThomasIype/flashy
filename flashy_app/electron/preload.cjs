const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('flashy', {
  chooseCsvFile: () => ipcRenderer.invoke('flashy:choose-csv'),
  readCsvFile: (filePath) => ipcRenderer.invoke('flashy:read-csv', filePath),
  findCsvFiles: () => ipcRenderer.invoke('flashy:find-csv-files'),
})