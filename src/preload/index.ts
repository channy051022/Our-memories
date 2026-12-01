import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type {
  AddToAlbumResultDTO,
  CreateAlbumInput,
  DbAlbumDTO,
  ImportMediaResultDTO,
  LibrarySnapshotDTO,
  VaultStatusDTO
} from './memories'

type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

const windowControls = {
  minimize: (): void => ipcRenderer.send('window:minimize'),
  toggleMaximize: (): Promise<boolean> => ipcRenderer.invoke('window:toggle-maximize'),
  isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:is-maximized'),
  close: (): void => ipcRenderer.send('window:close'),
  onMaximizedChange: (callback: (isMaximized: boolean) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean): void => {
      callback(maximized)
    }
    ipcRenderer.on('window:maximized-changed', listener)
    return () => ipcRenderer.removeListener('window:maximized-changed', listener)
  }
}

const memories = {
  getSnapshot: (): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:get-snapshot'),
  pickAndImportFiles: (): Promise<IpcResult<ImportMediaResultDTO>> =>
    ipcRenderer.invoke('memories:pick-and-import-files'),
  pickAndImportFolder: (): Promise<IpcResult<ImportMediaResultDTO>> =>
    ipcRenderer.invoke('memories:pick-and-import-folder'),
  importPaths: (paths: string[]): Promise<IpcResult<ImportMediaResultDTO>> =>
    ipcRenderer.invoke('memories:import-paths', { paths: [...paths] }),
  getFilePath: (file: File): string => webUtils.getPathForFile(file),
  setFavorites: (photoIds: string[], isFavorite: boolean): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:set-favorites', { photoIds: [...photoIds], isFavorite }),
  createAlbum: (
    payload: CreateAlbumInput
  ): Promise<IpcResult<{ album: DbAlbumDTO; snapshot: LibrarySnapshotDTO }>> =>
    ipcRenderer.invoke('memories:create-album', {
      name: payload.name,
      coverPhotoId: payload.coverPhotoId ?? null,
      color: payload.color ?? null,
      photoIds: payload.photoIds ? [...payload.photoIds] : []
    }),
  renameAlbum: (
    albumId: string,
    name: string
  ): Promise<IpcResult<{ album: DbAlbumDTO; snapshot: LibrarySnapshotDTO }>> =>
    ipcRenderer.invoke('memories:rename-album', { albumId, name }),
  deleteAlbum: (albumId: string): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:delete-album', { albumId }),
  setAlbumPinned: (albumId: string, isPinned: boolean): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:set-album-pinned', { albumId, isPinned }),
  pickAndImportIntoAlbum: (albumId: string): Promise<IpcResult<ImportMediaResultDTO>> =>
    ipcRenderer.invoke('memories:pick-and-import-into-album', { albumId }),
  addToAlbum: (photoIds: string[], albumId: string): Promise<IpcResult<AddToAlbumResultDTO>> =>
    ipcRenderer.invoke('memories:add-to-album', { photoIds: [...photoIds], albumId }),
  moveToTrash: (photoIds: string[]): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:move-to-trash', { photoIds: [...photoIds] }),
  restoreFromTrash: (photoIds: string[]): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:restore-from-trash', { photoIds: [...photoIds] }),
  permanentlyDeletePhotos: (photoIds: string[]): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:permanently-delete-photos', { photoIds: [...photoIds] }),
  setTrashLimit: (limitBytes: number): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:set-trash-limit', { limitBytes }),
  getVaultStatus: (): Promise<IpcResult<VaultStatusDTO>> =>
    ipcRenderer.invoke('memories:get-vault-status'),
  setupVaultPasscode: (passcode: string): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:setup-vault-passcode', { passcode }),
  unlockVault: (passcode: string): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:unlock-vault', { passcode }),
  lockVault: (): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:lock-vault'),
  changeVaultPasscode: (
    currentPasscode: string,
    newPasscode: string
  ): Promise<IpcResult<{ updated: boolean }>> =>
    ipcRenderer.invoke('memories:change-vault-passcode', { currentPasscode, newPasscode }),
  setHidden: (photoIds: string[], isHidden: boolean): Promise<IpcResult<LibrarySnapshotDTO>> =>
    ipcRenderer.invoke('memories:set-hidden', { photoIds: [...photoIds], isHidden }),
  pickAndImportHidden: (): Promise<IpcResult<ImportMediaResultDTO>> =>
    ipcRenderer.invoke('memories:pick-and-import-hidden')
}

// Custom APIs for renderer
const api = {
  windowControls,
  memories
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
