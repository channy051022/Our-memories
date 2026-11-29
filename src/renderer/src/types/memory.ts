export type NavSectionId =
  | 'library'
  | 'albums'
  | 'recently-added'
  | 'favorites'
  | 'videos'
  | 'duplicates'
  | 'trash'
  | 'hidden'

export type MediaType = 'photo' | 'video'

export type ViewMode = 'grid' | 'list'

export type SortMode = 'newest' | 'oldest' | 'name'

export type MediaFilter = 'all' | 'photo' | 'video'

export interface MemoryItem {
  id: string
  filename: string
  title: string
  caption: string
  assetKey: string
  src: string
  mediaType: MediaType
  fileType: string
  capturedAt: string
  capturedDateLabel: string
  capturedTimeLabel: string
  dimensions: string
  fileSizeBytes: number
  fileSizeLabel: string
  albumIds: string[]
  albumId: string
  albumName: string
  isFavorite: boolean
  isFeaturedOfDay?: boolean
  isRecentlyAdded?: boolean
  isDuplicate?: boolean
  isTrashed?: boolean
  isHidden?: boolean
  locationName?: string
  filePath: string
  camera?: string
  durationLabel?: string
}

export interface AlbumItem {
  id: string
  name: string
  coverPhotoId: string | null
  color: string | null
  coverSrc: string
  coverPhotos: string[]
  photoCount: number
  isPinned: boolean
  createdAt: string
  updatedAt: string
}

export interface ToastMessage {
  id: number
  type: 'success' | 'error'
  text: string
}

export interface FlyRect {
  left: number
  top: number
  width: number
  height: number
  initialRotate?: number
}

export interface FlyPreviewItem {
  src: string
  mediaType: MediaType
}

export interface FlyToTrashJob {
  photoIds: string[]
  previews: FlyPreviewItem[]
  count: number
  originRect: FlyRect
}
