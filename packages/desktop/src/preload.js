import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  startTask: (task, config) => ipcRenderer.invoke('start-task', task, config),
  stopTask: () => ipcRenderer.invoke('stop-task'),
  onTaskStatusUpdate: (callback) => ipcRenderer.on('task-status-update', (_event, status) => callback(status))
})
