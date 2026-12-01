import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  AddToAlbumResultDTO,
  CreateAlbumInput,
  DbAlbumDTO,
  ImportMediaResultDTO,
  LibrarySnapshotDTO,
  VaultStatusDTO
} from './memories'

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

export interface WindowControlsAPI {
  minimize: () => void
  toggleMaximize: () => Promise<boolean>
  isMaximized: () => Promise<boolean>
  close: () => void
  onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void
}

export interface MemoriesAPI {
  getSnapshot: () => Promise<IpcResult<LibrarySnapshotDTO>>
  pickAndImportFiles: () => Promise<IpcResult<ImportMediaResultDTO>>
  pickAndImportFolder: () => Promise<IpcResult<ImportMediaResultDTO>>
  importPaths: (paths: string[]) => Promise<IpcResult<ImportMediaResultDTO>>
  getFilePath: (file: File) => string
  setFavorites: (photoIds: string[], isFavorite: boolean) => Promise<IpcResult<LibrarySnapshotDTO>>
  createAlbum: (
    payload: CreateAlbumInput
  ) => Promise<IpcResult<{ album: DbAlbumDTO; snapshot: LibrarySnapshotDTO }>>
  renameAlbum: (
    albumId: string,
    name: string
  ) => Promise<IpcResult<{ album: DbAlbumDTO; snapshot: LibrarySnapshotDTO }>>
  deleteAlbum: (albumId: string) => Promise<IpcResult<LibrarySnapshotDTO>>
  setAlbumPinned: (albumId: string, isPinned: boolean) => Promise<IpcResult<LibrarySnapshotDTO>>
  pickAndImportIntoAlbum: (albumId: string) => Promise<IpcResult<ImportMediaResultDTO>>
  addToAlbum: (photoIds: string[], albumId: string) => Promise<IpcResult<AddToAlbumResultDTO>>
  moveToTrash: (photoIds: string[]) => Promise<IpcResult<LibrarySnapshotDTO>>
  restoreFromTrash: (photoIds: string[]) => Promise<IpcResult<LibrarySnapshotDTO>>
  permanentlyDeletePhotos: (photoIds: string[]) => Promise<IpcResult<LibrarySnapshotDTO>>
  setTrashLimit: (limitBytes: number) => Promise<IpcResult<LibrarySnapshotDTO>>
  getVaultStatus: () => Promise<IpcResult<VaultStatusDTO>>
  setupVaultPasscode: (passcode: string) => Promise<IpcResult<LibrarySnapshotDTO>>
  unlockVault: (passcode: string) => Promise<IpcResult<LibrarySnapshotDTO>>
  lockVault: () => Promise<IpcResult<LibrarySnapshotDTO>>
  changeVaultPasscode: (
    currentPasscode: string,
    newPasscode: string
  ) => Promise<IpcResult<{ updated: boolean }>>
  setHidden: (photoIds: string[], isHidden: boolean) => Promise<IpcResult<LibrarySnapshotDTO>>
  pickAndImportHidden: () => Promise<IpcResult<ImportMediaResultDTO>>
}

export interface RendererAPI {
  windowControls: WindowControlsAPI
  memories: MemoriesAPI
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: RendererAPI
  }
}
