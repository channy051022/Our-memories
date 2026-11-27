export type NavSectionId =
  'library' | 'albums' | 'recently-added' | 'favorites' | 'videos' | 'duplicates' | 'trash'

export type MediaType = 'photo' | 'video'

export type ViewMode = 'grid' | 'list'

export type SortMode = 'newest' | 'oldest' | 'name'

export type MediaFilter = 'all' | 'photo' | 'video'

export interface MemoryItem {
  id: string
  filename: string
  title: string
  caption: string
  src: string
  mediaType: MediaType
  fileType: string
  capturedAt: string
  capturedDateLabel: string
  capturedTimeLabel: string
  dimensions: string
  fileSizeBytes: number
  fileSizeLabel: string
  albumId: string
  albumName: string
  isFavorite: boolean
  isFeaturedOfDay?: boolean
  isRecentlyAdded?: boolean
  isDuplicate?: boolean
  isTrashed?: boolean
  locationName?: string
  filePath: string
  camera?: string
  durationLabel?: string
}

export interface AlbumItem {
  id: string
  name: string
  description: string
  coverSrc: string
  photoCount: number
  dateRange: string
  accentTone: string
}

export interface NotificationItem {
  id: string
  title: string
  description: string
  timeAgo: string
  unread: boolean
}
