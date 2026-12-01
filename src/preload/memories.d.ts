export interface DbPhotoDTO {
  id: string
  filename: string
  title: string
  caption: string
  assetKey: string
  mediaType: 'photo' | 'video'
  fileType: string
  capturedAt: string
  capturedDateLabel: string
  capturedTimeLabel: string
  dimensions: string
  fileSizeBytes: number
  fileSizeLabel: string
  isFavorite: boolean
  isFeaturedOfDay: boolean
  isRecentlyAdded: boolean
  isDuplicate: boolean
  isTrashed: boolean
  isHidden: boolean
  locationName?: string
  filePath: string
  camera?: string
  durationLabel?: string
  albumIds: string[]
}

export interface DbAlbumDTO {
  id: string
  name: string
  coverPhotoId: string | null
  color: string | null
  isPinned: boolean
  createdAt: string
  updatedAt: string
  photoCount: number
}

export interface DbPhotoAlbumLinkDTO {
  photoId: string
  albumId: string
  createdAt: string
}

export interface LibrarySnapshotDTO {
  photos: DbPhotoDTO[]
  albums: DbAlbumDTO[]
  photoAlbums: DbPhotoAlbumLinkDTO[]
  trashLimitBytes: number
}

export interface AddToAlbumResultDTO {
  albumId: string
  albumName: string
  addedCount: number
  alreadyInAlbumCount: number
  snapshot: LibrarySnapshotDTO
}

export interface TrashedImportMatchDTO {
  id: string
  filename: string
}

export interface ImportMediaResultDTO {
  canceled: boolean
  importedCount: number
  skippedCount: number
  trashedMatches: TrashedImportMatchDTO[]
  targetAlbumId?: string
  snapshot: LibrarySnapshotDTO
}

export interface VaultStatusDTO {
  hasPasscode: boolean
  isUnlocked: boolean
}

export interface CreateAlbumInput {
  name: string
  coverPhotoId?: string | null
  color?: string | null
  photoIds?: string[]
}
