import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { SAMPLE_ALBUMS, SAMPLE_MEMORIES } from '@/data/sampleMemories'
import type {
  AlbumItem,
  MediaFilter,
  MemoryItem,
  NavSectionId,
  SortMode,
  ViewMode
} from '@/types/memory'

export const useMemoriesStore = defineStore('memories', () => {
  const memories = ref<MemoryItem[]>(SAMPLE_MEMORIES.map((item) => ({ ...item })))
  const albums = ref<AlbumItem[]>(SAMPLE_ALBUMS.map((album) => ({ ...album })))

  const activeSection = ref<NavSectionId>('library')
  const searchQuery = ref('')
  const selectedPhotoId = ref<string>('mem-01')
  const selectedIds = ref<string[]>(['mem-01'])
  const selectedAlbumId = ref<string | null>(null)

  const viewMode = ref<ViewMode>('grid')
  const sortBy = ref<SortMode>('newest')
  const mediaFilter = ref<MediaFilter>('all')
  const gridColumns = ref<number>(4)
  const groupByDate = ref<boolean>(false)

  const isDetailsOpen = ref<boolean>(true)
  const isImportModalOpen = ref<boolean>(false)
  const isMemoryViewerOpen = ref<boolean>(false)

  const activeMemories = computed(() => memories.value.filter((item) => !item.isTrashed))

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

  const trashCount = computed(() => memories.value.filter((item) => item.isTrashed).length)

  const selectedPhoto = computed<MemoryItem | null>(() => {
    return (
      memories.value.find((item) => item.id === selectedPhotoId.value) ??
      visibleMemories.value[0] ??
      null
    )
  })

  const selectedAlbum = computed<AlbumItem | null>(() => {
    if (!selectedAlbumId.value) return null
    return albums.value.find((album) => album.id === selectedAlbumId.value) ?? null
  })

  const albumsWithLiveCounts = computed<AlbumItem[]>(() => {
    return albums.value.map((album) => ({
      ...album,
      photoCount: activeMemories.value.filter(
        (item) => !item.isDuplicate && item.albumId === album.id
      ).length
    }))
  })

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
        list = memories.value.filter((item) => item.isTrashed)
        break
      case 'albums':
        list = selectedAlbumId.value
          ? activeMemories.value.filter(
              (item) => !item.isDuplicate && item.albumId === selectedAlbumId.value
            )
          : activeMemories.value.filter((item) => !item.isDuplicate)
        break
      case 'library':
      default:
        list = selectedAlbumId.value
          ? activeMemories.value.filter(
              (item) => !item.isDuplicate && item.albumId === selectedAlbumId.value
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
    const usedBytes = memories.value.reduce((sum, item) => sum + item.fileSizeBytes, 0)
    const usedGb = 18.4 + usedBytes / 1_000_000_000
    const totalGb = 64
    const percent = Math.min(100, Math.round((usedGb / totalGb) * 100))
    return {
      usedLabel: `${usedGb.toFixed(1)} GB`,
      totalLabel: `${totalGb} GB`,
      percent
    }
  })

  function setActiveSection(section: NavSectionId): void {
    activeSection.value = section
    if (section !== 'albums' && section !== 'library') {
      selectedAlbumId.value = null
    }
    const first = visibleMemories.value[0]
    if (first && !visibleMemories.value.some((item) => item.id === selectedPhotoId.value)) {
      selectedPhotoId.value = first.id
      selectedIds.value = [first.id]
    }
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

    if (options?.multi) {
      if (selectedIds.value.includes(id)) {
        const next = selectedIds.value.filter((item) => item !== id)
        selectedIds.value = next.length > 0 ? next : [id]
        if (selectedPhotoId.value === id) {
          selectedPhotoId.value = selectedIds.value[selectedIds.value.length - 1]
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

  function clearMultiSelection(): void {
    if (selectedPhotoId.value) {
      selectedIds.value = [selectedPhotoId.value]
    } else {
      selectedIds.value = []
    }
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

  function toggleFavorite(id: string): void {
    const target = memories.value.find((item) => item.id === id)
    if (!target) return
    target.isFavorite = !target.isFavorite
  }

  function toggleFavoriteSelected(): void {
    const targets = memories.value.filter((item) => selectedIds.value.includes(item.id))
    if (targets.length === 0) return
    const shouldFavorite = targets.some((item) => !item.isFavorite)
    targets.forEach((item) => {
      item.isFavorite = shouldFavorite
    })
  }

  function selectAlbum(albumId: string | null): void {
    selectedAlbumId.value = selectedAlbumId.value === albumId ? null : albumId
    const first = visibleMemories.value[0]
    if (first) {
      selectedPhotoId.value = first.id
      selectedIds.value = [first.id]
    }
  }

  function assignAlbum(photoId: string, albumId: string): void {
    const album = albums.value.find((a) => a.id === albumId)
    if (!album) return
    const idsToUpdate = selectedIds.value.includes(photoId) ? selectedIds.value : [photoId]
    memories.value.forEach((photo) => {
      if (idsToUpdate.includes(photo.id)) {
        photo.albumId = album.id
        photo.albumName = album.name
      }
    })
  }

  function moveToTrash(id: string): void {
    const ids = selectedIds.value.includes(id) ? selectedIds.value : [id]
    memories.value.forEach((item) => {
      if (ids.includes(item.id)) {
        item.isTrashed = true
      }
    })
    const next = visibleMemories.value[0]
    if (next) {
      selectedPhotoId.value = next.id
      selectedIds.value = [next.id]
    }
  }

  function restoreFromTrash(id: string): void {
    const ids = selectedIds.value.includes(id) ? selectedIds.value : [id]
    memories.value.forEach((item) => {
      if (ids.includes(item.id)) {
        item.isTrashed = false
      }
    })
    const next = visibleMemories.value[0]
    if (next) {
      selectedPhotoId.value = next.id
      selectedIds.value = [next.id]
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

  return {
    memories,
    albums,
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
    activeMemories,
    libraryCount,
    videosCount,
    favoritesCount,
    recentlyAddedCount,
    duplicatesCount,
    trashCount,
    selectedPhoto,
    selectedAlbum,
    albumsWithLiveCounts,
    visibleMemories,
    dateRangeLabel,
    storageSummary,
    setActiveSection,
    selectPhoto,
    clearMultiSelection,
    stepSelection,
    toggleFavorite,
    toggleFavoriteSelected,
    selectAlbum,
    assignAlbum,
    moveToTrash,
    restoreFromTrash,
    openViewer,
    closeViewer,
    viewerStep,
    adjustColumns,
    cycleMediaFilter,
    cycleSortMode,
    toggleDetailsPanel,
    openImportPlaceholder,
    closeImportPlaceholder
  }
})
