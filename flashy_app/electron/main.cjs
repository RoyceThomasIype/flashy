const { app, BrowserWindow, dialog, ipcMain } = require('electron')
const fs = require('fs/promises')
const path = require('path')

const isDev = !app.isPackaged

function getDefaultSearchDirectories() {
  const appRoot = app.getAppPath()

  return [
    path.resolve(appRoot, '..', 'database'),
    path.resolve(appRoot, '..', '..', 'database'),
    path.resolve(process.cwd(), '..', 'database'),
    path.resolve(process.cwd(), 'database'),
  ]
}

async function findCsvFiles() {
  const directories = [...new Set(getDefaultSearchDirectories())]
  const results = []

  for (const directory of directories) {
    try {
      const entries = await fs.readdir(directory, { withFileTypes: true })

      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.csv')) {
          continue
        }

        results.push({
          name: entry.name,
          path: path.join(directory, entry.name),
        })
      }
    } catch {
      continue
    }
  }

  return results.sort((left, right) => left.name.localeCompare(right.name))
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1480,
    height: 980,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#fff8f2',
    title: 'Flashy',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  if (isDev) {
    mainWindow.loadURL('http://127.0.0.1:5173')
    return
  }

  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  ipcMain.handle('flashy:choose-csv', async () => {
    const [defaultPath] = getDefaultSearchDirectories()
    const response = await dialog.showOpenDialog({
      title: 'Choose a vocabulary CSV',
      defaultPath,
      properties: ['openFile'],
      filters: [{ name: 'CSV files', extensions: ['csv'] }],
    })

    return {
      canceled: response.canceled,
      filePath: response.filePaths[0],
    }
  })

  ipcMain.handle('flashy:read-csv', async (_event, filePath) => {
    return fs.readFile(filePath, 'utf8')
  })

  ipcMain.handle('flashy:find-csv-files', async () => {
    return findCsvFiles()
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})