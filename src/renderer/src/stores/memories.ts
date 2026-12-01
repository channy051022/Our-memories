import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { formatStorageBytes } from '@/lib/utils'
import type {
  AlbumItem,
  FlyRect,
  FlyToTrashJob,
  MediaFilter,
  MemoryItem,
  NavSectionId,
  SortMode,
  ToastMessage,
  ViewMode
} from '@/types/memory'
import type {
  DbAlbumDTO,
  DbPhotoDTO,
  ImportMediaResultDTO,
  LibrarySnapshotDTO,
  TrashedImportMatchDTO
} from '../../../preload/memories'

export interface RestoreImportPromptState {
  items: TrashedImportMatchDTO[]
  targetAlbumId?: string
}

export interface TrashLimitPromptState {
  photoIds: string[]
  incomingBytes: number
  currentTrashBytes: number
  limitBytes: number
  mode: 'exceeded' | 'permanent'
}

export const TRASH_LIMIT_PRESETS_BYTES = [
  25 * 1024 * 1024,
  100 * 1024 * 1024,
  500 * 1024 * 1024,
  1024 * 1024 * 1024
]

function toMediaUrl(photoId: string): string {
  return `our-media://file/${encodeURIComponent(photoId)}`
}

export const useMemoriesStore = defineStore('memories', () => {
  const memories = ref<MemoryItem[]>([])
  const albums = ref<AlbumItem[]>([])
  const photoAlbumLinks = ref<Array<{ photoId: string; albumId: string }>>([])

  const isLoading = ref<boolean>(true)
  const isMutating = ref<boolean>(false)

  const activeSection = ref<NavSectionId>('library')
  const searchQuery = ref('')
  const selectedPhotoId = ref<string | null>(null)
  const selectedIds = ref<string[]>([])
  const selectedAlbumId = ref<string | null>(null)

  const viewMode = ref<ViewMode>('grid')
  const sortBy = ref<SortMode>('newest')
  const mediaFilter = ref<MediaFilter>('all')
  const gridColumns = ref<number>(4)
  const groupByDate = ref<boolean>(false)

  const isDetailsOpen = ref<boolean>(true)
  const isImportModalOpen = ref<boolean>(false)
  const isMemoryViewerOpen = ref<boolean>(false)
  const isCreateAlbumModalOpen = ref<boolean>(false)
  const isAddToAlbumSheetOpen = ref<boolean>(false)
  const isConfirmTrashOpen = ref<boolean>(false)
  const trashLimitBytes = ref<number>(100 * 1024 * 1024)
  const trashLimitPrompt = ref<TrashLimitPromptState | null>(null)
  const restoreImportPrompt = ref<RestoreImportPromptState | null>(null)
  const albumActionTargetId = ref<string | null>(null)
  const isRenameAlbumModalOpen = ref<boolean>(false)
  const isDeleteAlbumModalOpen = ref<boolean>(false)
  const isAddPhotosToAlbumModalOpen = ref<boolean>(false)
  const hasVaultPasscode = ref<boolean>(false)
  const isVaultUnlocked = ref<boolean>(false)
  const isAlbumsLockVisible = ref<boolean>(false)
  const isPasscodeModalOpen = ref<boolean>(false)
  const passcodeModalMode = ref<'unlock' | 'setup' | 'change'>('unlock')
  const isAddHiddenModalOpen = ref<boolean>(false)
  const hiddenFavoritesOnly = ref<boolean>(false)
  const isSlideshowOpen = ref<boolean>(false)
  const slideshowTitle = ref<string>('Slideshow')
  const slideshowItems = ref<MemoryItem[]>([])
  const slideshowStartIndex = ref<number>(0)
  const flyToTrashJob = ref<FlyToTrashJob | null>(null)
  const flyingPhotoIds = ref<string[]>([])

  const toast = ref<ToastMessage | null>(null)
  let toastSeq = 0

  function showToast(type: 'success' | 'error', text: string): void {
    const id = ++toastSeq
    toast.value = { id, type, text }
    window.setTimeout(() => {
      if (toast.value?.id === id) {
        toast.value = null
      }
    }, 3400)
  }

  function applySnapshot(snapshot: LibrarySnapshotDTO): void {
    const albumNameMap = new Map<string, string>(snapshot.albums.map((a) => [a.id, a.name]))
    const photoSrcMap = new Map<string, string>()

    const nextPhotos: MemoryItem[] = snapshot.photos.map((dto: DbPhotoDTO) => {
      const src = toMediaUrl(dto.id)
      photoSrcMap.set(dto.id, src)
      const primaryAlbumId = dto.albumIds[0] ?? ''
      const albumNames = dto.albumIds
        .map((id) => albumNameMap.get(id))
        .filter((n): n is string => Boolean(n))

      return {
        id: dto.id,
        filename: dto.filename,
        title: dto.title,
        caption: dto.caption,
        assetKey: dto.assetKey,
        src,
        mediaType: dto.mediaType,
        fileType: dto.fileType,
        capturedAt: dto.capturedAt,
        capturedDateLabel: dto.capturedDateLabel,
        capturedTimeLabel: dto.capturedTimeLabel,
        dimensions: dto.dimensions,
        fileSizeBytes: dto.fileSizeBytes,
        fileSizeLabel: dto.fileSizeLabel,
        albumIds: dto.albumIds,
        albumId: primaryAlbumId,
        albumName: albumNames.join(', ') || 'Library',
        isFavorite: dto.isFavorite,
        isFeaturedOfDay: dto.isFeaturedOfDay,
        isRecentlyAdded: dto.isRecentlyAdded,
        isDuplicate: dto.isDuplicate,
        isTrashed: dto.isTrashed,
        isHidden: dto.isHidden,
        locationName: dto.locationName,
        filePath: dto.filePath,
        camera: dto.camera,
        durationLabel: dto.durationLabel
      }
    })

    const nextAlbums: AlbumItem[] = snapshot.albums.map((dto: DbAlbumDTO) => {
      const albumActivePhotos = nextPhotos.filter(
        (p) => !p.isTrashed && !p.isHidden && !p.isDuplicate && p.albumIds.includes(dto.id)
      )

      const explicitCover = dto.coverPhotoId
        ? albumActivePhotos.find((p) => p.id === dto.coverPhotoId)
        : undefined
      const coverSrc = explicitCover?.src ?? albumActivePhotos[0]?.src ?? ''

      const orderedCovers: string[] = []
      if (dto.coverPhotoId) {
        const explicitCover = albumActivePhotos.find((p) => p.id === dto.coverPhotoId)
        if (explicitCover) {
          orderedCovers.push(explicitCover.src)
        }
      }
      for (const p of albumActivePhotos) {
        if (!orderedCovers.includes(p.src) && orderedCovers.length < 3) {
          orderedCovers.push(p.src)
        }
      }

      return {
        id: dto.id,
        name: dto.name,
        coverPhotoId: dto.coverPhotoId,
        color: dto.color,
        coverSrc,
        coverPhotos: orderedCovers,
        photoCount: dto.photoCount,
        isPinned: dto.isPinned,
        createdAt: dto.createdAt,
        updatedAt: dto.updatedAt
      }
    })

    memories.value = nextPhotos
    albums.value = nextAlbums
    photoAlbumLinks.value = snapshot.photoAlbums.map((l) => ({
      photoId: l.photoId,
      albumId: l.albumId
    }))
    if (typeof snapshot.trashLimitBytes === 'number' && snapshot.trashLimitBytes > 0) {
      trashLimitBytes.value = snapshot.trashLimitBytes
    }
  }

  async function initializeLibrary(): Promise<void> {
    isLoading.value = true
    try {
      const api = window.api?.memories
      if (!api) return
      const [res, vaultRes] = await Promise.all([api.getSnapshot(), api.getVaultStatus()])
      if (res.ok) {
        applySnapshot(res.data)
      } else {
        showToast('error', res.error)
      }
      if (vaultRes.ok) {
        hasVaultPasscode.value = vaultRes.data.hasPasscode
        isVaultUnlocked.value = vaultRes.data.isUnlocked
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to load library.')
    } finally {
      isLoading.value = false
    }
  }

  function handleImportResponse(result: ImportMediaResultDTO): void {
    applySnapshot(result.snapshot)
    isImportModalOpen.value = false
    if (result.canceled) return

    if (result.importedCount > 0) {
      const skippedNote =
        result.skippedCount > 0 ? ` (${result.skippedCount} already imported)` : ''
      showToast(
        'success',
        `Imported ${result.importedCount} ${result.importedCount === 1 ? 'item' : 'items'}${skippedNote}`
      )
    } else if (result.trashedMatches.length === 0) {
      if (result.skippedCount > 0) {
        showToast('success', 'All selected files are already in your library')
      } else {
        showToast('error', 'No supported image or video files found')
      }
    }

    if (result.trashedMatches.length > 0) {
      restoreImportPrompt.value = {
        items: result.trashedMatches,
        targetAlbumId: result.targetAlbumId
      }
    }
  }

  function closeRestoreImportPrompt(): void {
    restoreImportPrompt.value = null
  }

  async function confirmRestoreFromImportPrompt(): Promise<void> {
    const prompt = restoreImportPrompt.value
    if (!prompt || prompt.items.length === 0 || isMutating.value) return
    const ids = prompt.items.map((item) => item.id)
    isMutating.value = true
    try {
      const restoreRes = await window.api.memories.restoreFromTrash(ids)
      if (!restoreRes.ok) {
        showToast('error', restoreRes.error)
        return
      }
      applySnapshot(restoreRes.data)
      if (prompt.targetAlbumId) {
        const albumRes = await window.api.memories.addToAlbum(ids, prompt.targetAlbumId)
        if (albumRes.ok) {
          applySnapshot(albumRes.data.snapshot)
        }
      }
      restoreImportPrompt.value = null
      showToast(
        'success',
        `Restored ${ids.length} ${ids.length === 1 ? 'item' : 'items'} from Trash`
      )
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to restore items.')
    } finally {
      isMutating.value = false
    }
  }

  async function importFiles(): Promise<void> {
    if (isMutating.value) return
    isMutating.value = true
    try {
      const res = await window.api.memories.pickAndImportFiles()
      if (res.ok) {
        handleImportResponse(res.data)
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to import files.')
    } finally {
      isMutating.value = false
    }
  }

  async function importFolder(): Promise<void> {
    if (isMutating.value) return
    isMutating.value = true
    try {
      const res = await window.api.memories.pickAndImportFolder()
      if (res.ok) {
        handleImportResponse(res.data)
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to import folder.')
    } finally {
      isMutating.value = false
    }
  }

  async function importDroppedFiles(fileList: FileList): Promise<void> {
    if (isMutating.value || fileList.length === 0) return
    const paths = Array.from(fileList)
      .map((file) => window.api.memories.getFilePath(file))
      .filter(Boolean)

    if (paths.length === 0) return

    isMutating.value = true
    try {
      const res = await window.api.memories.importPaths(paths)
      if (res.ok) {
        handleImportResponse(res.data)
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to import dropped files.')
    } finally {
      isMutating.value = false
    }
  }

  const activeMemories = computed(() =>
    memories.value.filter((item) => !item.isTrashed && !item.isHidden)
  )

  const hiddenMemories = computed(() =>
    isVaultUnlocked.value
      ? memories.value.filter((item) => Boolean(item.isHidden) && !item.isTrashed)
      : []
  )

  const hiddenFavoritesCount = computed(
    () => hiddenMemories.value.filter((item) => item.isFavorite).length
  )

  const libraryCount = computed(
    () => activeMemories.value.filter((item) => !item.isDuplicate).length
  )

  const videosCount = computed(
    () => activeMemories.value.filter((item) => item.mediaType === 'video').length
  )

  const favoritesCount = computed(
    () => activeMemories.value.filter((item) => item.isFavorite).length
  )

  const recentlyAddedCount = computed(
    () => activeMemories.value.filter((item) => item.isRecentlyAdded).length
  )

  const duplicatesCount = computed(
    () => activeMemories.value.filter((item) => item.isDuplicate).length
  )

  const trashCount = computed(
    () => memories.value.filter((item) => item.isTrashed && !item.isHidden).length
  )

  const trashUsedBytes = computed(() =>
    memories.value
      .filter((item) => item.isTrashed && !item.isHidden)
      .reduce((sum, item) => sum + item.fileSizeBytes, 0)
  )

  const trashUsageSummary = computed(() => {
    const used = trashUsedBytes.value
    const limit = trashLimitBytes.value
    const ratio = limit > 0 ? used / limit : 0
    return {
      usedBytes: used,
      usedLabel: formatStorageBytes(used),
      limitBytes: limit,
      limitLabel: formatStorageBytes(limit),
      ratio,
      isNearLimit: ratio >= 0.85 && ratio <= 1,
      isOverLimit: used > limit
    }
  })

  const selectedPhotos = computed<MemoryItem[]>(() =>
    memories.value.filter((item) => selectedIds.value.includes(item.id))
  )

  const selectedPhoto = computed<MemoryItem | null>(() => {
    if (!selectedPhotoId.value) return null
    return memories.value.find((item) => item.id === selectedPhotoId.value) ?? null
  })

  const selectedAlbum = computed<AlbumItem | null>(() => {
    if (!selectedAlbumId.value) return null
    return albums.value.find((album) => album.id === selectedAlbumId.value) ?? null
  })

  const albumsWithLiveCounts = computed<AlbumItem[]>(() => albums.value)

  const allSelectedAreFavorites = computed(
    () => selectedPhotos.value.length > 0 && selectedPhotos.value.every((photo) => photo.isFavorite)
  )

  function matchesSearch(item: MemoryItem, query: string): boolean {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      item.filename.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.albumName.toLowerCase().includes(q) ||
      item.capturedDateLabel.toLowerCase().includes(q) ||
      (item.locationName?.toLowerCase().includes(q) ?? false) ||
      item.fileType.toLowerCase().includes(q)
    )
  }

  const visibleMemories = computed<MemoryItem[]>(() => {
    let list: MemoryItem[]
    switch (activeSection.value) {
      case 'favorites':
        list = activeMemories.value.filter((item) => item.isFavorite)
        break
      case 'videos':
        list = activeMemories.value.filter((item) => item.mediaType === 'video')
        break
      case 'recently-added':
        list = activeMemories.value.filter((item) => item.isRecentlyAdded)
        break
      case 'duplicates':
        list = activeMemories.value.filter((item) => item.isDuplicate)
        break
      case 'trash':
        list = memories.value.filter((item) => item.isTrashed && !item.isHidden)
        break
      case 'hidden':
        list = hiddenFavoritesOnly.value
          ? hiddenMemories.value.filter((item) => item.isFavorite)
          : hiddenMemories.value
        break
      case 'albums':
        list = selectedAlbumId.value
          ? activeMemories.value.filter(
              (item) => !item.isDuplicate && item.albumIds.includes(selectedAlbumId.value as string)
            )
          : []
        break
      case 'library':
      default:
        list = selectedAlbumId.value
          ? activeMemories.value.filter(
              (item) => !item.isDuplicate && item.albumIds.includes(selectedAlbumId.value as string)
            )
          : activeMemories.value.filter((item) => !item.isDuplicate)
        break
    }

    if (mediaFilter.value !== 'all' && activeSection.value !== 'videos') {
      list = list.filter((item) => item.mediaType === mediaFilter.value)
    }

    list = list.filter((item) => matchesSearch(item, searchQuery.value))

    return [...list].sort((a, b) => {
      if (sortBy.value === 'oldest') return a.capturedAt.localeCompare(b.capturedAt)
      if (sortBy.value === 'name') return a.filename.localeCompare(b.filename)
      return b.capturedAt.localeCompare(a.capturedAt)
    })
  })

  const dateRangeLabel = computed(() => {
    if (activeSection.value === 'albums' && !selectedAlbumId.value) {
      const count = albums.value.length
      return `${count} ${count === 1 ? 'album' : 'albums'}`
    }
    const items = visibleMemories.value
    if (items.length === 0) return '0 items'
    const sorted = [...items].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
    const first = new Date(sorted[0].capturedAt)
    const last = new Date(sorted[sorted.length - 1].capturedAt)
    const fmt = (d: Date): string =>
      d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    const range = fmt(first) === fmt(last) ? fmt(first) : `${fmt(first)} – ${fmt(last)}`
    return `${range} · ${items.length}`
  })

  const storageSummary = computed(() => {
    const visibleItems = memories.value.filter((item) => !item.isHidden)
    const usedBytes = visibleItems.reduce((sum, item) => sum + item.fileSizeBytes, 0)
    return {
      usedLabel: formatStorageBytes(usedBytes),
      itemCount: visibleItems.length
    }
  })

  function setActiveSection(section: NavSectionId): void {
    const leavingHidden = activeSection.value === 'hidden' && section !== 'hidden'
    activeSection.value = section
    if (section !== 'albums') {
      selectedAlbumId.value = null
      isAlbumsLockVisible.value = false
    }
    clearSelection()
    if (leavingHidden && isVaultUnlocked.value) {
      void lockVault(false)
    }
  }

  function clearSelection(): void {
    selectedIds.value = []
    selectedPhotoId.value = null
  }

  function setSelection(ids: string[]): void {
    const unique = Array.from(new Set(ids))
    selectedIds.value = unique
    selectedPhotoId.value = unique.length > 0 ? unique[unique.length - 1] : null
  }

  function selectPhoto(id: string, options?: { multi?: boolean; range?: boolean }): void {
    const list = visibleMemories.value
    if (options?.range && selectedPhotoId.value) {
      const startIdx = list.findIndex((item) => item.id === selectedPhotoId.value)
      const endIdx = list.findIndex((item) => item.id === id)
      if (startIdx !== -1 && endIdx !== -1) {
        const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx]
        const rangeIds = list.slice(from, to + 1).map((item) => item.id)
        selectedIds.value = Array.from(new Set([...selectedIds.value, ...rangeIds]))
        selectedPhotoId.value = id
        return
      }
    }

    if (options?.multi || selectedIds.value.includes(id)) {
      if (selectedIds.value.includes(id)) {
        const next = selectedIds.value.filter((item) => item !== id)
        selectedIds.value = next
        if (selectedPhotoId.value === id) {
          selectedPhotoId.value = next.length > 0 ? next[next.length - 1] : null
        }
      } else {
        selectedIds.value = [...selectedIds.value, id]
        selectedPhotoId.value = id
      }
      return
    }

    selectedPhotoId.value = id
    selectedIds.value = [id]
  }

  function stepSelection(delta: number): void {
    const list = visibleMemories.value
    if (list.length === 0) return
    const currentIdx = list.findIndex((item) => item.id === selectedPhotoId.value)
    const nextIdx =
      currentIdx === -1 ? 0 : Math.max(0, Math.min(list.length - 1, currentIdx + delta))
    const nextId = list[nextIdx].id
    selectedPhotoId.value = nextId
    selectedIds.value = [nextId]
  }

  function selectAlbum(albumId: string | null): void {
    selectedAlbumId.value = albumId
    if (albumId) {
      isAlbumsLockVisible.value = false
    }
    clearSelection()
  }

  async function toggleFavorite(id: string): Promise<void> {
    const target = memories.value.find((item) => item.id === id)
    if (!target || isMutating.value) return
    const nextState = !target.isFavorite
    isMutating.value = true
    try {
      const res = await window.api.memories.setFavorites([id], nextState)
      if (res.ok) {
        applySnapshot(res.data)
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to update favorite.')
    } finally {
      isMutating.value = false
    }
  }

  async function bulkToggleFavorites(): Promise<void> {
    if (selectedIds.value.length === 0 || isMutating.value) return
    const ids = [...selectedIds.value]
    const shouldFavorite = !allSelectedAreFavorites.value
    isMutating.value = true
    try {
      const res = await window.api.memories.setFavorites(ids, shouldFavorite)
      if (res.ok) {
        applySnapshot(res.data)
        const countLabel = `${ids.length} ${ids.length === 1 ? 'item' : 'items'}`
        showToast(
          'success',
          shouldFavorite
            ? `Added ${countLabel} to Favorites`
            : `Removed ${countLabel} from Favorites`
        )
        clearSelection()
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to update favorites.')
    } finally {
      isMutating.value = false
    }
  }

  async function createAlbum(input: {
    name: string
    coverPhotoId?: string | null
    color?: string | null
    attachSelected?: boolean
  }): Promise<boolean> {
    if (isMutating.value) return false
    const trimmed = input.name.trim()
    if (!trimmed) {
      showToast('error', 'Album name is required.')
      return false
    }

    isMutating.value = true
    try {
      const res = await window.api.memories.createAlbum({
        name: trimmed,
        coverPhotoId: input.coverPhotoId ?? null,
        color: input.color ?? null,
        photoIds: input.attachSelected ? [...selectedIds.value] : []
      })
      if (res.ok) {
        applySnapshot(res.data.snapshot)
        isCreateAlbumModalOpen.value = false
        showToast('success', `Created album “${res.data.album.name}”`)
        if (input.attachSelected && selectedIds.value.length > 0) {
          clearSelection()
        }
        return true
      } else {
        showToast('error', res.error)
        return false
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to create album.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function addSelectedToAlbum(albumId: string, overrideIds?: string[]): Promise<boolean> {
    const ids = overrideIds && overrideIds.length > 0 ? [...overrideIds] : [...selectedIds.value]
    if (ids.length === 0 || isMutating.value) return false

    isMutating.value = true
    try {
      const res = await window.api.memories.addToAlbum(ids, albumId)
      if (res.ok) {
        applySnapshot(res.data.snapshot)
        isAddToAlbumSheetOpen.value = false
        const { addedCount, alreadyInAlbumCount, albumName } = res.data
        if (addedCount > 0) {
          const suffix = alreadyInAlbumCount > 0 ? ` (${alreadyInAlbumCount} already included)` : ''
          showToast(
            'success',
            `Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} to “${albumName}”${suffix}`
          )
        } else {
          showToast('success', `Selected items are already in “${albumName}”`)
        }
        if (!overrideIds) {
          clearSelection()
        }
        return true
      } else {
        showToast('error', res.error)
        return false
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to add to album.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function importIntoAlbum(albumId: string): Promise<boolean> {
    if (isMutating.value) return false
    const album = albums.value.find((a) => a.id === albumId)
    isMutating.value = true
    try {
      const res = await window.api.memories.pickAndImportIntoAlbum(albumId)
      if (!res.ok) {
        showToast('error', res.error)
        return false
      }
      applySnapshot(res.data.snapshot)
      if (res.data.canceled) return false

      const albumTitle = album?.name ?? 'album'
      if (res.data.importedCount > 0) {
        showToast(
          'success',
          `Imported ${res.data.importedCount} ${res.data.importedCount === 1 ? 'item' : 'items'} into “${albumTitle}”`
        )
      } else if (res.data.trashedMatches.length === 0) {
        if (res.data.skippedCount > 0) {
          showToast('success', `Linked matching files to “${albumTitle}”`)
        } else {
          showToast('error', 'No supported image or video files found')
        }
      }

      if (res.data.trashedMatches.length > 0) {
        restoreImportPrompt.value = {
          items: res.data.trashedMatches,
          targetAlbumId: albumId
        }
      }
      return res.data.importedCount > 0 || res.data.skippedCount > 0
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to import into album.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function renameAlbum(albumId: string, newName: string): Promise<boolean> {
    if (isMutating.value) return false
    isMutating.value = true
    try {
      const res = await window.api.memories.renameAlbum(albumId, newName)
      if (res.ok) {
        applySnapshot(res.data.snapshot)
        isRenameAlbumModalOpen.value = false
        albumActionTargetId.value = null
        showToast('success', `Renamed album to “${res.data.album.name}”`)
        return true
      } else {
        showToast('error', res.error)
        return false
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to rename album.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function deleteAlbum(albumId: string): Promise<boolean> {
    if (isMutating.value) return false
    const album = albums.value.find((a) => a.id === albumId)
    isMutating.value = true
    try {
      const res = await window.api.memories.deleteAlbum(albumId)
      if (res.ok) {
        applySnapshot(res.data)
        if (selectedAlbumId.value === albumId) {
          selectedAlbumId.value = null
        }
        isDeleteAlbumModalOpen.value = false
        albumActionTargetId.value = null
        showToast('success', `Deleted album${album ? ` “${album.name}”` : ''}`)
        return true
      } else {
        showToast('error', res.error)
        return false
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to delete album.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function toggleAlbumPin(albumId: string): Promise<void> {
    if (isMutating.value) return
    const album = albums.value.find((a) => a.id === albumId)
    if (!album) return
    const nextPinned = !album.isPinned
    isMutating.value = true
    try {
      const res = await window.api.memories.setAlbumPinned(albumId, nextPinned)
      if (res.ok) {
        applySnapshot(res.data)
        showToast('success', nextPinned ? `Pinned “${album.name}”` : `Unpinned “${album.name}”`)
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to update pin.')
    } finally {
      isMutating.value = false
    }
  }

  function evaluateTrashLimit(photoIds: string[]): { exceeded: boolean; incomingBytes: number } {
    const unique = Array.from(new Set(photoIds))
    let incomingBytes = 0
    for (const id of unique) {
      const item = memories.value.find((m) => m.id === id)
      if (item && !item.isTrashed) {
        incomingBytes += item.fileSizeBytes
      }
    }
    return {
      exceeded: trashUsedBytes.value + incomingBytes > trashLimitBytes.value,
      incomingBytes
    }
  }

  function openTrashLimitPrompt(photoIds: string[], mode: 'exceeded' | 'permanent'): void {
    const unique = Array.from(new Set(photoIds))
    if (unique.length === 0) return
    const incomingBytes = unique.reduce((sum, id) => {
      const item = memories.value.find((m) => m.id === id)
      return sum + (item?.fileSizeBytes ?? 0)
    }, 0)
    trashLimitPrompt.value = {
      photoIds: unique,
      incomingBytes,
      currentTrashBytes: trashUsedBytes.value,
      limitBytes: trashLimitBytes.value,
      mode
    }
  }

  function closeTrashLimitPrompt(): void {
    trashLimitPrompt.value = null
  }

  async function confirmTrashLimitPermanentDelete(): Promise<void> {
    const prompt = trashLimitPrompt.value
    if (!prompt || prompt.photoIds.length === 0 || isMutating.value) return
    const ids = [...prompt.photoIds]
    isMutating.value = true
    try {
      const res = await window.api.memories.permanentlyDeletePhotos(ids)
      if (res.ok) {
        applySnapshot(res.data)
        selectedIds.value = selectedIds.value.filter((id) => !ids.includes(id))
        if (selectedPhotoId.value && ids.includes(selectedPhotoId.value)) {
          selectedPhotoId.value =
            selectedIds.value.length > 0 ? selectedIds.value[selectedIds.value.length - 1] : null
        }
        trashLimitPrompt.value = null
        showToast(
          'success',
          `Permanently deleted ${ids.length} ${ids.length === 1 ? 'item' : 'items'}`
        )
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast(
        'error',
        error instanceof Error ? error.message : 'Failed to permanently delete items.'
      )
    } finally {
      isMutating.value = false
    }
  }

  async function cycleTrashLimit(): Promise<void> {
    if (isMutating.value) return
    const currentIdx = TRASH_LIMIT_PRESETS_BYTES.findIndex(
      (bytes) => bytes === trashLimitBytes.value
    )
    const nextBytes = TRASH_LIMIT_PRESETS_BYTES[(currentIdx + 1) % TRASH_LIMIT_PRESETS_BYTES.length]
    isMutating.value = true
    try {
      const res = await window.api.memories.setTrashLimit(nextBytes)
      if (res.ok) {
        applySnapshot(res.data)
        showToast('success', `Trash limit set to ${formatStorageBytes(nextBytes)}`)
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to update Trash limit.')
    } finally {
      isMutating.value = false
    }
  }

  async function confirmMoveSelectedToTrash(): Promise<void> {
    if (selectedIds.value.length === 0 || isMutating.value) return
    const ids = [...selectedIds.value]
    const check = evaluateTrashLimit(ids)
    if (check.exceeded) {
      isConfirmTrashOpen.value = false
      openTrashLimitPrompt(ids, 'exceeded')
      return
    }
    isMutating.value = true
    try {
      const res = await window.api.memories.moveToTrash(ids)
      if (res.ok) {
        applySnapshot(res.data)
        isConfirmTrashOpen.value = false
        showToast('success', `Moved ${ids.length} ${ids.length === 1 ? 'item' : 'items'} to Trash`)
        clearSelection()
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to move to Trash.')
    } finally {
      isMutating.value = false
    }
  }

  function startSwipeTrashAnimation(swipedId: string, originRect: FlyRect): void {
    if (isMutating.value || flyToTrashJob.value) return
    const swipedPhoto = memories.value.find((item) => item.id === swipedId)
    if (!swipedPhoto || swipedPhoto.isTrashed) return

    const useMultiSelection = selectedIds.value.length > 1 && selectedIds.value.includes(swipedId)

    const targetIds = useMultiSelection
      ? selectedIds.value.filter((id) => {
          const item = memories.value.find((m) => m.id === id)
          return Boolean(item && !item.isTrashed)
        })
      : [swipedId]

    if (targetIds.length === 0) return

    const orderedIds = [swipedId, ...targetIds.filter((id) => id !== swipedId)]
    const check = evaluateTrashLimit(orderedIds)
    if (check.exceeded) {
      openTrashLimitPrompt(orderedIds, 'exceeded')
      return
    }

    const previews = orderedIds
      .slice(0, 3)
      .map((id) => memories.value.find((m) => m.id === id))
      .filter((m): m is MemoryItem => Boolean(m))
      .map((m) => ({ src: m.src, mediaType: m.mediaType }))

    flyingPhotoIds.value = orderedIds
    flyToTrashJob.value = {
      photoIds: orderedIds,
      previews,
      count: orderedIds.length,
      originRect
    }
  }

  async function finalizeFlyToTrashJob(): Promise<void> {
    const job = flyToTrashJob.value
    if (!job || isMutating.value) return

    const plainIds = [...job.photoIds]
    isMutating.value = true
    try {
      const res = await window.api.memories.moveToTrash(plainIds)
      if (res.ok) {
        applySnapshot(res.data)
        selectedIds.value = selectedIds.value.filter((id) => !plainIds.includes(id))
        if (selectedPhotoId.value && plainIds.includes(selectedPhotoId.value)) {
          selectedPhotoId.value =
            selectedIds.value.length > 0 ? selectedIds.value[selectedIds.value.length - 1] : null
        }
        showToast('success', `Moved ${job.count} ${job.count === 1 ? 'item' : 'items'} to Trash`)
      } else {
        flyingPhotoIds.value = []
        showToast('error', res.error)
      }
    } catch (error) {
      flyingPhotoIds.value = []
      showToast('error', error instanceof Error ? error.message : 'Failed to move to Trash.')
    } finally {
      isMutating.value = false
    }
  }

  function clearFlyToTrashJob(): void {
    flyToTrashJob.value = null
    flyingPhotoIds.value = []
  }

  async function movePhotoToTrash(id: string): Promise<void> {
    if (isMutating.value) return
    const check = evaluateTrashLimit([id])
    if (check.exceeded) {
      openTrashLimitPrompt([id], 'exceeded')
      return
    }
    isMutating.value = true
    try {
      const res = await window.api.memories.moveToTrash([id])
      if (res.ok) {
        applySnapshot(res.data)
        selectedIds.value = selectedIds.value.filter((item) => item !== id)
        if (selectedPhotoId.value === id) {
          selectedPhotoId.value =
            selectedIds.value.length > 0 ? selectedIds.value[selectedIds.value.length - 1] : null
        }
        showToast('success', 'Moved item to Trash')
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to move to Trash.')
    } finally {
      isMutating.value = false
    }
  }

  async function restorePhotos(ids: string[]): Promise<void> {
    const plainIds = [...ids]
    if (plainIds.length === 0 || isMutating.value) return
    isMutating.value = true
    try {
      const res = await window.api.memories.restoreFromTrash(plainIds)
      if (res.ok) {
        applySnapshot(res.data)
        selectedIds.value = selectedIds.value.filter((item) => !plainIds.includes(item))
        if (selectedPhotoId.value && plainIds.includes(selectedPhotoId.value)) {
          selectedPhotoId.value =
            selectedIds.value.length > 0 ? selectedIds.value[selectedIds.value.length - 1] : null
        }
        showToast(
          'success',
          `Restored ${plainIds.length} ${plainIds.length === 1 ? 'item' : 'items'}`
        )
      } else {
        showToast('error', res.error)
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to restore items.')
    } finally {
      isMutating.value = false
    }
  }

  function openViewer(id?: string): void {
    if (id) {
      selectedPhotoId.value = id
      if (!selectedIds.value.includes(id)) {
        selectedIds.value = [id]
      }
    }
    if (selectedPhoto.value) {
      isMemoryViewerOpen.value = true
    }
  }

  function closeViewer(): void {
    isMemoryViewerOpen.value = false
  }

  function viewerStep(delta: number): void {
    const list = visibleMemories.value
    if (list.length === 0) return
    const idx = list.findIndex((item) => item.id === selectedPhotoId.value)
    const nextIdx = idx === -1 ? 0 : (idx + delta + list.length) % list.length
    selectedPhotoId.value = list[nextIdx].id
    selectedIds.value = [list[nextIdx].id]
  }

  function adjustColumns(delta: number): void {
    gridColumns.value = Math.max(2, Math.min(5, gridColumns.value + delta))
  }

  function cycleMediaFilter(): void {
    const order: MediaFilter[] = ['all', 'photo', 'video']
    const next = (order.indexOf(mediaFilter.value) + 1) % order.length
    mediaFilter.value = order[next]
  }

  function cycleSortMode(): void {
    const order: SortMode[] = ['newest', 'oldest', 'name']
    const next = (order.indexOf(sortBy.value) + 1) % order.length
    sortBy.value = order[next]
  }

  function toggleDetailsPanel(): void {
    isDetailsOpen.value = !isDetailsOpen.value
  }

  function openImportPlaceholder(): void {
    isImportModalOpen.value = true
  }

  function closeImportPlaceholder(): void {
    isImportModalOpen.value = false
  }

  function openCreateAlbumModal(): void {
    isCreateAlbumModalOpen.value = true
  }

  function closeCreateAlbumModal(): void {
    isCreateAlbumModalOpen.value = false
  }

  function openAddToAlbumSheet(): void {
    if (selectedIds.value.length === 0) return
    isAddToAlbumSheetOpen.value = true
  }

  function closeAddToAlbumSheet(): void {
    isAddToAlbumSheetOpen.value = false
  }

  function openTrashConfirm(): void {
    if (selectedIds.value.length === 0) return
    const check = evaluateTrashLimit(selectedIds.value)
    if (check.exceeded) {
      openTrashLimitPrompt(selectedIds.value, 'exceeded')
      return
    }
    isConfirmTrashOpen.value = true
  }

  function closeTrashConfirm(): void {
    isConfirmTrashOpen.value = false
  }

  function openRenameAlbumModal(albumId: string): void {
    albumActionTargetId.value = albumId
    isRenameAlbumModalOpen.value = true
  }

  function closeRenameAlbumModal(): void {
    isRenameAlbumModalOpen.value = false
    albumActionTargetId.value = null
  }

  function openDeleteAlbumModal(albumId: string): void {
    albumActionTargetId.value = albumId
    isDeleteAlbumModalOpen.value = true
  }

  function closeDeleteAlbumModal(): void {
    isDeleteAlbumModalOpen.value = false
    albumActionTargetId.value = null
  }

  function openAddPhotosToAlbumModal(albumId: string): void {
    albumActionTargetId.value = albumId
    isAddPhotosToAlbumModalOpen.value = true
  }

  function closeAddPhotosToAlbumModal(): void {
    isAddPhotosToAlbumModalOpen.value = false
    albumActionTargetId.value = null
  }

  function revealAlbumsLock(): void {
    isAlbumsLockVisible.value = true
  }

  function hideAlbumsLock(): void {
    isAlbumsLockVisible.value = false
  }

  async function openVaultPasscodeModal(): Promise<void> {
    if (isVaultUnlocked.value) {
      isAlbumsLockVisible.value = false
      selectedAlbumId.value = null
      activeSection.value = 'hidden'
      clearSelection()
      return
    }
    try {
      const res = await window.api.memories.getVaultStatus()
      if (res.ok) {
        hasVaultPasscode.value = res.data.hasPasscode
        isVaultUnlocked.value = res.data.isUnlocked
      }
    } catch {
      // fall back to cached state
    }
    passcodeModalMode.value = hasVaultPasscode.value ? 'unlock' : 'setup'
    isPasscodeModalOpen.value = true
  }

  function openChangePasscodeModal(): void {
    if (!isVaultUnlocked.value) return
    passcodeModalMode.value = 'change'
    isPasscodeModalOpen.value = true
  }

  function closePasscodeModal(): void {
    isPasscodeModalOpen.value = false
  }

  async function submitVaultPasscode(passcode: string): Promise<{ ok: boolean; error?: string }> {
    if (isMutating.value) return { ok: false, error: 'Busy' }
    isMutating.value = true
    try {
      const res =
        passcodeModalMode.value === 'setup'
          ? await window.api.memories.setupVaultPasscode(passcode)
          : await window.api.memories.unlockVault(passcode)

      if (res.ok) {
        hasVaultPasscode.value = true
        isVaultUnlocked.value = true
        isAlbumsLockVisible.value = false
        isPasscodeModalOpen.value = false
        applySnapshot(res.data)
        selectedAlbumId.value = null
        activeSection.value = 'hidden'
        clearSelection()
        showToast(
          'success',
          passcodeModalMode.value === 'setup'
            ? 'Passcode set · Hidden Vault unlocked'
            : 'Hidden Vault unlocked'
        )
        return { ok: true }
      }
      return { ok: false, error: res.error }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to unlock vault.'
      }
    } finally {
      isMutating.value = false
    }
  }

  async function changeVaultPasscode(
    currentPasscode: string,
    newPasscode: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (isMutating.value) return { ok: false, error: 'Busy' }
    isMutating.value = true
    try {
      const res = await window.api.memories.changeVaultPasscode(currentPasscode, newPasscode)
      if (res.ok) {
        isPasscodeModalOpen.value = false
        showToast('success', 'Vault passcode updated')
        return { ok: true }
      }
      return { ok: false, error: res.error }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to update passcode.'
      }
    } finally {
      isMutating.value = false
    }
  }

  async function lockVault(navigateToAlbums = true): Promise<void> {
    isVaultUnlocked.value = false
    isAlbumsLockVisible.value = false
    isAddHiddenModalOpen.value = false
    hiddenFavoritesOnly.value = false
    if (isMemoryViewerOpen.value && selectedPhoto.value?.isHidden) {
      isMemoryViewerOpen.value = false
    }
    clearSelection()
    if (navigateToAlbums) {
      selectedAlbumId.value = null
      activeSection.value = 'albums'
    }
    try {
      const res = await window.api.memories.lockVault()
      if (res.ok) {
        applySnapshot(res.data)
      }
    } catch {
      // ignore lock cleanup failure
    }
  }

  async function hidePhotos(photoIds: string[], closeAddModal = false): Promise<boolean> {
    const plainIds = [...photoIds]
    if (plainIds.length === 0 || isMutating.value) return false
    isMutating.value = true
    try {
      const res = await window.api.memories.setHidden(plainIds, true)
      if (res.ok) {
        applySnapshot(res.data)
        selectedIds.value = selectedIds.value.filter((id) => !plainIds.includes(id))
        if (selectedPhotoId.value && plainIds.includes(selectedPhotoId.value)) {
          selectedPhotoId.value =
            selectedIds.value.length > 0 ? selectedIds.value[selectedIds.value.length - 1] : null
        }
        if (closeAddModal) {
          isAddHiddenModalOpen.value = false
        }
        showToast(
          'success',
          `Hidden ${plainIds.length} ${plainIds.length === 1 ? 'item' : 'items'}`
        )
        return true
      } else {
        showToast('error', res.error)
        return false
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to hide items.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function unhidePhotos(photoIds: string[]): Promise<boolean> {
    const plainIds = [...photoIds]
    if (plainIds.length === 0 || isMutating.value) return false
    isMutating.value = true
    try {
      const res = await window.api.memories.setHidden(plainIds, false)
      if (res.ok) {
        applySnapshot(res.data)
        selectedIds.value = selectedIds.value.filter((id) => !plainIds.includes(id))
        if (selectedPhotoId.value && plainIds.includes(selectedPhotoId.value)) {
          selectedPhotoId.value =
            selectedIds.value.length > 0 ? selectedIds.value[selectedIds.value.length - 1] : null
        }
        showToast(
          'success',
          `Unhidden ${plainIds.length} ${plainIds.length === 1 ? 'item' : 'items'} back to Library`
        )
        return true
      } else {
        showToast('error', res.error)
        return false
      }
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to unhide items.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  async function importIntoHidden(): Promise<boolean> {
    if (!isVaultUnlocked.value || isMutating.value) return false
    isMutating.value = true
    try {
      const res = await window.api.memories.pickAndImportHidden()
      if (!res.ok) {
        showToast('error', res.error)
        return false
      }
      applySnapshot(res.data.snapshot)
      if (res.data.canceled) return false

      if (res.data.importedCount > 0) {
        showToast(
          'success',
          `Added ${res.data.importedCount} ${res.data.importedCount === 1 ? 'item' : 'items'} to Hidden Vault`
        )
        isAddHiddenModalOpen.value = false
        return true
      }
      if (res.data.skippedCount > 0) {
        showToast('success', 'Moved matching files into Hidden Vault')
        isAddHiddenModalOpen.value = false
        return true
      }
      showToast('error', 'No supported image or video files found')
      return false
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to import hidden media.')
      return false
    } finally {
      isMutating.value = false
    }
  }

  function openAddHiddenModal(): void {
    if (!isVaultUnlocked.value) return
    isAddHiddenModalOpen.value = true
  }

  function closeAddHiddenModal(): void {
    isAddHiddenModalOpen.value = false
  }

  function toggleHiddenFavoritesFilter(): void {
    hiddenFavoritesOnly.value = !hiddenFavoritesOnly.value
    clearSelection()
  }

  function sortMemoriesList(list: MemoryItem[]): MemoryItem[] {
    return [...list].sort((a, b) => {
      if (sortBy.value === 'oldest') return a.capturedAt.localeCompare(b.capturedAt)
      if (sortBy.value === 'name') return a.filename.localeCompare(b.filename)
      return b.capturedAt.localeCompare(a.capturedAt)
    })
  }

  function startSlideshow(albumId?: string): void {
    if (albumId) {
      const album = albums.value.find((a) => a.id === albumId)
      if (!album) return
      const albumList = sortMemoriesList(
        activeMemories.value.filter((item) => !item.isDuplicate && item.albumIds.includes(albumId))
      )
      if (albumList.length === 0) {
        showToast('error', `“${album.name}” has no photos or videos yet.`)
        return
      }
      slideshowTitle.value = album.name
      slideshowItems.value = albumList
      slideshowStartIndex.value = 0
      isSlideshowOpen.value = true
      return
    }

    const baseList = visibleMemories.value
    if (baseList.length === 0) {
      showToast('error', 'No photos or videos to play in slideshow.')
      return
    }

    if (selectedIds.value.length > 1) {
      const selectedSet = new Set(selectedIds.value)
      const picked = baseList.filter((item) => selectedSet.has(item.id))
      if (picked.length > 0) {
        slideshowTitle.value = selectedAlbum.value ? selectedAlbum.value.name : 'Library Slideshow'
        slideshowItems.value = picked
        slideshowStartIndex.value = 0
        isSlideshowOpen.value = true
        return
      }
    }

    const startIdx = selectedPhotoId.value
      ? Math.max(
          0,
          baseList.findIndex((item) => item.id === selectedPhotoId.value)
        )
      : 0

    slideshowTitle.value = selectedAlbum.value ? selectedAlbum.value.name : 'Library'
    slideshowItems.value = [...baseList]
    slideshowStartIndex.value = startIdx
    isSlideshowOpen.value = true
  }

  function closeSlideshow(): void {
    isSlideshowOpen.value = false
    slideshowItems.value = []
    slideshowStartIndex.value = 0
  }

  return {
    memories,
    albums,
    photoAlbumLinks,
    isLoading,
    isMutating,
    activeSection,
    searchQuery,
    selectedPhotoId,
    selectedIds,
    selectedAlbumId,
    viewMode,
    sortBy,
    mediaFilter,
    gridColumns,
    groupByDate,
    isDetailsOpen,
    isImportModalOpen,
    isMemoryViewerOpen,
    isCreateAlbumModalOpen,
    isAddToAlbumSheetOpen,
    isConfirmTrashOpen,
    trashLimitBytes,
    trashLimitPrompt,
    restoreImportPrompt,
    trashUsedBytes,
    trashUsageSummary,
    albumActionTargetId,
    isRenameAlbumModalOpen,
    isDeleteAlbumModalOpen,
    isAddPhotosToAlbumModalOpen,
    hasVaultPasscode,
    isVaultUnlocked,
    isAlbumsLockVisible,
    isPasscodeModalOpen,
    passcodeModalMode,
    isAddHiddenModalOpen,
    hiddenFavoritesOnly,
    isSlideshowOpen,
    slideshowTitle,
    slideshowItems,
    slideshowStartIndex,
    flyToTrashJob,
    flyingPhotoIds,
    toast,
    activeMemories,
    hiddenMemories,
    hiddenFavoritesCount,
    libraryCount,
    videosCount,
    favoritesCount,
    recentlyAddedCount,
    duplicatesCount,
    trashCount,
    selectedPhotos,
    selectedPhoto,
    selectedAlbum,
    albumsWithLiveCounts,
    allSelectedAreFavorites,
    visibleMemories,
    dateRangeLabel,
    storageSummary,
    initializeLibrary,
    importFiles,
    importFolder,
    importDroppedFiles,
    showToast,
    setActiveSection,
    clearSelection,
    setSelection,
    selectPhoto,
    stepSelection,
    selectAlbum,
    toggleFavorite,
    bulkToggleFavorites,
    createAlbum,
    addSelectedToAlbum,
    importIntoAlbum,
    renameAlbum,
    deleteAlbum,
    toggleAlbumPin,
    startSwipeTrashAnimation,
    finalizeFlyToTrashJob,
    clearFlyToTrashJob,
    movePhotoToTrash,
    confirmMoveSelectedToTrash,
    restorePhotos,
    openViewer,
    closeViewer,
    viewerStep,
    adjustColumns,
    cycleMediaFilter,
    cycleSortMode,
    toggleDetailsPanel,
    openImportPlaceholder,
    closeImportPlaceholder,
    openCreateAlbumModal,
    closeCreateAlbumModal,
    openAddToAlbumSheet,
    closeAddToAlbumSheet,
    openTrashConfirm,
    closeTrashConfirm,
    openTrashLimitPrompt,
    closeTrashLimitPrompt,
    confirmTrashLimitPermanentDelete,
    cycleTrashLimit,
    closeRestoreImportPrompt,
    confirmRestoreFromImportPrompt,
    openRenameAlbumModal,
    closeRenameAlbumModal,
    openDeleteAlbumModal,
    closeDeleteAlbumModal,
    openAddPhotosToAlbumModal,
    closeAddPhotosToAlbumModal,
    revealAlbumsLock,
    hideAlbumsLock,
    openVaultPasscodeModal,
    openChangePasscodeModal,
    closePasscodeModal,
    submitVaultPasscode,
    changeVaultPasscode,
    lockVault,
    hidePhotos,
    unhidePhotos,
    importIntoHidden,
    openAddHiddenModal,
    closeAddHiddenModal,
    toggleHiddenFavoritesFilter,
    startSlideshow,
    closeSlideshow
  }
})
