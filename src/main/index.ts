import { createReadStream, existsSync, statSync } from 'node:fs'
import { Readable } from 'node:stream'
import { app, shell, BrowserWindow, dialog, ipcMain, protocol } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import {
  MemoriesDatabase,
  type CreateAlbumInput,
  type ImportMediaResultDTO
} from './database/memoriesDb'
import {
  collectSupportedMediaPaths,
  extractMediaMetadata,
  getMediaMimeType,
  IMAGE_EXTENSIONS,
  VIDEO_EXTENSIONS
} from './services/mediaImporter'

let memoriesDb: MemoriesDatabase | null = null
let isVaultUnlocked = false

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'our-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true
    }
  }
])

function getDb(): MemoriesDatabase {
  if (!memoriesDb) {
    throw new Error('Memories database is not initialized.')
  }
  return memoriesDb
}

function handleSafe<T>(fn: () => T): { ok: true; data: T } | { ok: false; error: string } {
  try {
    return { ok: true, data: fn() }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected database error.'
    }
  }
}

async function handleSafeAsync<T>(
  fn: () => Promise<T>
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    return { ok: true, data: await fn() }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected operation error.'
    }
  }
}

function createLocalMediaResponse(filePath: string, request: Request): Response {
  const stats = statSync(filePath)
  const fileSize = stats.size
  const mimeType = getMediaMimeType(filePath)
  const rangeHeader = request.headers.get('range')

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
    if (match) {
      const start = match[1] ? Number(match[1]) : 0
      const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1
      if (start >= fileSize || end < start) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${fileSize}` }
        })
      }

      const chunkSize = end - start + 1
      const stream = Readable.toWeb(
        createReadStream(filePath, { start, end })
      ) as ReadableStream<Uint8Array>

      return new Response(stream, {
        status: 206,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(chunkSize),
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes'
        }
      })
    }
  }

  const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream<Uint8Array>
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'Content-Length': String(fileSize),
      'Accept-Ranges': 'bytes'
    }
  })
}

function importFromPaths(
  rawPaths: string[],
  targetAlbumId?: string,
  isHidden = false
): Omit<ImportMediaResultDTO, 'canceled'> {
  const filePaths = collectSupportedMediaPaths(rawPaths)
  const records = filePaths
    .map((filePath) => extractMediaMetadata(filePath))
    .filter((item): item is NonNullable<typeof item> => item !== null)
  return getDb().importMediaFiles(records, targetAlbumId, {
    isHidden,
    includeHiddenInSnapshot: isVaultUnlocked
  })
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 880,
    minHeight: 600,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    maximizable: true,
    minimizable: true,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window:maximized-changed', true)
  })

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window:maximized-changed', false)
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.electron')

  memoriesDb = new MemoriesDatabase(join(app.getPath('userData'), 'our-memories.db'))

  // Serve only imported photos/videos registered in SQLite via our-media://file/<photoId>
  protocol.handle('our-media', (request) => {
    try {
      const url = new URL(request.url)
      const photoId = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      const info = memoriesDb?.getPhotoAccessInfo(photoId)
      if (!info) {
        return new Response('Not Found', { status: 404 })
      }
      if (info.isHidden && !isVaultUnlocked) {
        return new Response('Forbidden', { status: 403 })
      }
      if (!existsSync(info.filePath)) {
        return new Response('Not Found', { status: 404 })
      }
      return createLocalMediaResponse(info.filePath, request)
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
  })

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Existing IPC test
  ipcMain.on('ping', () => console.log('pong'))

  // Frameless window controls
  ipcMain.on('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })

  ipcMain.handle('window:toggle-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })

  ipcMain.handle('window:is-maximized', (event) => {
    return BrowserWindow.fromWebContents(event.sender)?.isMaximized() ?? false
  })

  ipcMain.on('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })

  // Memories & Albums SQLite IPC
  ipcMain.handle('memories:get-snapshot', () => {
    return handleSafe(() => getDb().getSnapshot())
  })

  ipcMain.handle('memories:pick-and-import-files', (event) => {
    return handleSafeAsync(async () => {
      const win = BrowserWindow.fromWebContents(event.sender)
      const allExts = [...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS].map((ext) => ext.slice(1))
      const imageExts = [...IMAGE_EXTENSIONS].map((ext) => ext.slice(1))
      const videoExts = [...VIDEO_EXTENSIONS].map((ext) => ext.slice(1))

      const dialogOptions: Electron.OpenDialogOptions = {
        title: 'Import Images & Videos',
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: 'Images & Videos', extensions: allExts },
          { name: 'Images', extensions: imageExts },
          { name: 'Videos', extensions: videoExts }
        ]
      }

      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

      if (result.canceled || result.filePaths.length === 0) {
        return {
          canceled: true,
          importedCount: 0,
          skippedCount: 0,
          trashedMatches: [],
          snapshot: getDb().getSnapshot()
        }
      }

      return {
        canceled: false,
        ...importFromPaths(result.filePaths)
      }
    })
  })

  ipcMain.handle('memories:pick-and-import-folder', (event) => {
    return handleSafeAsync(async () => {
      const win = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions: Electron.OpenDialogOptions = {
        title: 'Import Folder',
        properties: ['openDirectory', 'multiSelections']
      }

      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

      if (result.canceled || result.filePaths.length === 0) {
        return {
          canceled: true,
          importedCount: 0,
          skippedCount: 0,
          trashedMatches: [],
          snapshot: getDb().getSnapshot()
        }
      }

      return {
        canceled: false,
        ...importFromPaths(result.filePaths)
      }
    })
  })

  ipcMain.handle('memories:import-paths', (_event, payload: { paths: string[] }) => {
    return handleSafe(() => {
      if (!payload || !Array.isArray(payload.paths)) {
        throw new Error('Invalid import paths payload.')
      }
      return {
        canceled: false,
        ...importFromPaths(payload.paths)
      }
    })
  })

  ipcMain.handle(
    'memories:set-favorites',
    (_event, payload: { photoIds: string[]; isFavorite: boolean }) => {
      return handleSafe(() => {
        if (!payload || !Array.isArray(payload.photoIds)) {
          throw new Error('Invalid favorites payload.')
        }
        return getDb().setFavorites(payload.photoIds, Boolean(payload.isFavorite))
      })
    }
  )

  ipcMain.handle('memories:create-album', (_event, payload: CreateAlbumInput) => {
    return handleSafe(() => {
      if (!payload || typeof payload.name !== 'string') {
        throw new Error('Invalid album payload.')
      }
      return getDb().createAlbum(payload)
    })
  })

  ipcMain.handle('memories:rename-album', (_event, payload: { albumId: string; name: string }) => {
    return handleSafe(() => {
      if (!payload || typeof payload.albumId !== 'string' || typeof payload.name !== 'string') {
        throw new Error('Invalid rename album payload.')
      }
      return getDb().renameAlbum(payload.albumId, payload.name)
    })
  })

  ipcMain.handle('memories:delete-album', (_event, payload: { albumId: string }) => {
    return handleSafe(() => {
      if (!payload || typeof payload.albumId !== 'string') {
        throw new Error('Invalid delete album payload.')
      }
      return getDb().deleteAlbum(payload.albumId)
    })
  })

  ipcMain.handle(
    'memories:set-album-pinned',
    (_event, payload: { albumId: string; isPinned: boolean }) => {
      return handleSafe(() => {
        if (!payload || typeof payload.albumId !== 'string') {
          throw new Error('Invalid pin album payload.')
        }
        return getDb().setAlbumPinned(payload.albumId, Boolean(payload.isPinned))
      })
    }
  )

  ipcMain.handle('memories:pick-and-import-into-album', (event, payload: { albumId: string }) => {
    return handleSafeAsync(async () => {
      if (!payload || typeof payload.albumId !== 'string') {
        throw new Error('Invalid album import payload.')
      }
      const win = BrowserWindow.fromWebContents(event.sender)
      const allExts = [...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS].map((ext) => ext.slice(1))
      const imageExts = [...IMAGE_EXTENSIONS].map((ext) => ext.slice(1))
      const videoExts = [...VIDEO_EXTENSIONS].map((ext) => ext.slice(1))

      const dialogOptions: Electron.OpenDialogOptions = {
        title: 'Add Images & Videos to Album',
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: 'Images & Videos', extensions: allExts },
          { name: 'Images', extensions: imageExts },
          { name: 'Videos', extensions: videoExts }
        ]
      }

      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

      if (result.canceled || result.filePaths.length === 0) {
        return {
          canceled: true,
          importedCount: 0,
          skippedCount: 0,
          trashedMatches: [],
          snapshot: getDb().getSnapshot()
        }
      }

      return {
        canceled: false,
        ...importFromPaths(result.filePaths, payload.albumId)
      }
    })
  })

  ipcMain.handle(
    'memories:add-to-album',
    (_event, payload: { photoIds: string[]; albumId: string }) => {
      return handleSafe(() => {
        if (!payload || !Array.isArray(payload.photoIds) || typeof payload.albumId !== 'string') {
          throw new Error('Invalid add-to-album payload.')
        }
        return getDb().addPhotosToAlbum(payload.photoIds, payload.albumId)
      })
    }
  )

  ipcMain.handle('memories:move-to-trash', (_event, payload: { photoIds: string[] }) => {
    return handleSafe(() => {
      if (!payload || !Array.isArray(payload.photoIds)) {
        throw new Error('Invalid move-to-trash payload.')
      }
      return getDb().movePhotosToTrash(payload.photoIds)
    })
  })

  ipcMain.handle('memories:restore-from-trash', (_event, payload: { photoIds: string[] }) => {
    return handleSafe(() => {
      if (!payload || !Array.isArray(payload.photoIds)) {
        throw new Error('Invalid restore payload.')
      }
      return getDb().restorePhotosFromTrash(payload.photoIds)
    })
  })

  ipcMain.handle(
    'memories:permanently-delete-photos',
    (_event, payload: { photoIds: string[] }) => {
      return handleSafe(() => {
        if (!payload || !Array.isArray(payload.photoIds)) {
          throw new Error('Invalid permanent delete payload.')
        }
        return getDb().permanentlyDeletePhotos(payload.photoIds)
      })
    }
  )

  ipcMain.handle('memories:set-trash-limit', (_event, payload: { limitBytes: number }) => {
    return handleSafe(() => {
      if (!payload || typeof payload.limitBytes !== 'number') {
        throw new Error('Invalid trash limit payload.')
      }
      return getDb().setTrashLimitBytes(payload.limitBytes)
    })
  })

  ipcMain.handle('memories:get-vault-status', () => {
    return handleSafe(() => ({
      hasPasscode: getDb().hasVaultPasscode(),
      isUnlocked: isVaultUnlocked
    }))
  })

  ipcMain.handle('memories:setup-vault-passcode', (_event, payload: { passcode: string }) => {
    return handleSafe(() => {
      if (!payload || typeof payload.passcode !== 'string') {
        throw new Error('Invalid passcode payload.')
      }
      isVaultUnlocked = true
      return getDb().setupVaultPasscode(payload.passcode)
    })
  })

  ipcMain.handle('memories:unlock-vault', (_event, payload: { passcode: string }) => {
    return handleSafe(() => {
      if (!payload || typeof payload.passcode !== 'string') {
        throw new Error('Invalid passcode payload.')
      }
      const ok = getDb().verifyVaultPasscode(payload.passcode)
      if (!ok) {
        throw new Error('Incorrect passcode. Please try again.')
      }
      isVaultUnlocked = true
      getDb().setVaultUnlocked(true)
      return getDb().getSnapshot(true)
    })
  })

  ipcMain.handle('memories:lock-vault', () => {
    return handleSafe(() => {
      isVaultUnlocked = false
      getDb().setVaultUnlocked(false)
      return getDb().getSnapshot(false)
    })
  })

  ipcMain.handle(
    'memories:change-vault-passcode',
    (_event, payload: { currentPasscode: string; newPasscode: string }) => {
      return handleSafe(() => {
        if (
          !payload ||
          typeof payload.currentPasscode !== 'string' ||
          typeof payload.newPasscode !== 'string'
        ) {
          throw new Error('Invalid passcode change payload.')
        }
        getDb().changeVaultPasscode(payload.currentPasscode, payload.newPasscode)
        return { updated: true }
      })
    }
  )

  ipcMain.handle(
    'memories:set-hidden',
    (_event, payload: { photoIds: string[]; isHidden: boolean }) => {
      return handleSafe(() => {
        if (!payload || !Array.isArray(payload.photoIds)) {
          throw new Error('Invalid hide payload.')
        }
        return getDb().setPhotosHidden(payload.photoIds, Boolean(payload.isHidden), isVaultUnlocked)
      })
    }
  )

  ipcMain.handle('memories:pick-and-import-hidden', (event) => {
    return handleSafeAsync(async () => {
      if (!isVaultUnlocked) {
        throw new Error('Unlock the Hidden Vault first.')
      }
      const win = BrowserWindow.fromWebContents(event.sender)
      const allExts = [...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS].map((ext) => ext.slice(1))
      const imageExts = [...IMAGE_EXTENSIONS].map((ext) => ext.slice(1))
      const videoExts = [...VIDEO_EXTENSIONS].map((ext) => ext.slice(1))

      const dialogOptions: Electron.OpenDialogOptions = {
        title: 'Import to Hidden Vault',
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: 'Images & Videos', extensions: allExts },
          { name: 'Images', extensions: imageExts },
          { name: 'Videos', extensions: videoExts }
        ]
      }

      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

      if (result.canceled || result.filePaths.length === 0) {
        return {
          canceled: true,
          importedCount: 0,
          skippedCount: 0,
          trashedMatches: [],
          snapshot: getDb().getSnapshot(true)
        }
      }

      return {
        canceled: false,
        ...importFromPaths(result.filePaths, undefined, true)
      }
    })
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('will-quit', () => {
  memoriesDb?.close()
  memoriesDb = null
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
