import { ElectronAPI } from '@electron-toolkit/preload'

export interface WindowControlsAPI {
  minimize: () => void
  toggleMaximize: () => Promise<boolean>
  isMaximized: () => Promise<boolean>
  close: () => void
  onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void
}

export interface RendererAPI {
  windowControls: WindowControlsAPI
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: RendererAPI
  }
}
