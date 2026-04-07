import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import { DesktopAgent } from './agent/DesktopAgent.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let mainWindow
let agent = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 600,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  mainWindow.loadFile(path.join(__dirname, 'index.html'))
}

app.whenReady().then(() => {
  createWindow()

  ipcMain.handle('start-task', async (event, task, config) => {
    if (agent && agent.status === 'running') {
      throw new Error('Agent is already running a task.')
    }

    agent = new DesktopAgent(config || {})

    // Run async so we don't block
    agent.execute(task, (status) => {
      if (mainWindow) {
        mainWindow.webContents.send('task-status-update', status)
      }
    }).catch(err => {
      if (mainWindow) {
        mainWindow.webContents.send('task-status-update', { status: 'error', message: err.message })
      }
    })

    return { success: true }
  })

  ipcMain.handle('stop-task', () => {
    if (agent) {
      agent.stop()
    }
    return { success: true }
  })

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})
