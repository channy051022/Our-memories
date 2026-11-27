<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { FolderPlus, ImagePlus, Pencil, Pin, PinOff, Trash2 } from 'lucide-vue-next'
import AlbumFolder from '@/components/albums/AlbumFolder.vue'
import PhotoGrid from '@/components/gallery/PhotoGrid.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

interface AlbumMenuState {
  albumId: string
  x: number
  y: number
}

const albumContextMenu = ref<AlbumMenuState | null>(null)

const contextAlbum = computed(() =>
  albumContextMenu.value
    ? (store.albums.find((a) => a.id === albumContextMenu.value?.albumId) ?? null)
    : null
)

const hasActiveFilters = computed(
  () =>
    Boolean(store.searchQuery.trim()) ||
    store.mediaFilter !== 'all' ||
    Boolean(store.selectedAlbumId)
)

function clearFilters(): void {
  store.searchQuery = ''
  store.selectedAlbumId = null
  store.mediaFilter = 'all'
}

function openAlbumMenu(payload: { albumId: string; x: number; y: number }): void {
  const menuWidth = 216
  const menuHeight = 188
  const clampedX = Math.max(12, Math.min(payload.x, window.innerWidth - menuWidth - 12))
  const clampedY = Math.max(12, Math.min(payload.y, window.innerHeight - menuHeight - 12))
  albumContextMenu.value = {
    albumId: payload.albumId,
    x: clampedX,
    y: clampedY
  }
}

function closeAlbumMenu(): void {
  albumContextMenu.value = null
}

function handleOpenAlbum(albumId: string): void {
  closeAlbumMenu()
  store.selectAlbum(albumId)
}

function handleMenuAddPhotos(): void {
  const albumId = albumContextMenu.value?.albumId
  closeAlbumMenu()
  if (albumId) store.openAddPhotosToAlbumModal(albumId)
}

function handleMenuRename(): void {
  const albumId = albumContextMenu.value?.albumId
  closeAlbumMenu()
  if (albumId) store.openRenameAlbumModal(albumId)
}

function handleMenuDelete(): void {
  const albumId = albumContextMenu.value?.albumId
  closeAlbumMenu()
  if (albumId) store.openDeleteAlbumModal(albumId)
}

async function handleMenuTogglePin(): Promise<void> {
  const albumId = albumContextMenu.value?.albumId
  closeAlbumMenu()
  if (albumId) await store.toggleAlbumPin(albumId)
}

function onGlobalPointerDown(event: PointerEvent): void {
  if (!albumContextMenu.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('[data-album-context-menu]')) return
  closeAlbumMenu()
}

function onGlobalKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && albumContextMenu.value) {
    closeAlbumMenu()
  }
}

onMounted(() => {
  window.addEventListener('pointerdown', onGlobalPointerDown)
  window.addEventListener('keydown', onGlobalKeyDown)
  window.addEventListener('scroll', closeAlbumMenu, true)
  window.addEventListener('resize', closeAlbumMenu)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onGlobalPointerDown)
  window.removeEventListener('keydown', onGlobalKeyDown)
  window.removeEventListener('scroll', closeAlbumMenu, true)
  window.removeEventListener('resize', closeAlbumMenu)
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- White Frosted Glass Folder Collection (Albums Page) -->
    <template v-if="store.activeSection === 'albums' && !store.selectedAlbumId">
      <div
        v-if="store.albumsWithLiveCounts.length > 0"
        class="grid grid-cols-2 gap-x-6 gap-y-7 px-2 pt-3 pb-6 sm:grid-cols-3 lg:grid-cols-4"
      >
        <AlbumFolder
          v-for="album in store.albumsWithLiveCounts"
          :key="album.id"
          :album="album"
          :cover-photos="album.coverPhotos"
          @open="handleOpenAlbum($event)"
          @contextmenu="openAlbumMenu($event)"
        />
      </div>

      <div v-else class="flex h-72 flex-col items-center justify-center gap-2.5 text-center">
        <p class="text-[13px] font-medium text-neutral-600">No albums yet</p>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-[12px] font-medium text-white shadow-xs hover:bg-neutral-800"
          @click="store.openCreateAlbumModal()"
        >
          <FolderPlus class="size-3.5" />
          <span>Add Album</span>
        </button>
      </div>
    </template>

    <!-- Photo Gallery (Library, Favorites, Videos, Opened Album, etc.) -->
    <PhotoGrid
      v-else
      :memories="store.visibleMemories"
      :selected-ids="store.selectedIds"
      :flying-ids="store.flyingPhotoIds"
      :is-trash="store.activeSection === 'trash'"
      :has-filters="hasActiveFilters"
      :view-mode="store.viewMode"
      :columns="store.gridColumns"
      :group-by-date="store.groupByDate"
      @select="store.selectPhoto($event.id, { multi: $event.multi, range: $event.range })"
      @open="store.openViewer($event)"
      @toggle-favorite="store.toggleFavorite($event)"
      @swipe-trash="store.startSwipeTrashAnimation($event.id, $event.rect)"
      @swipe-restore="store.restorePhotos([$event])"
      @clear-filters="clearFilters"
      @request-import="store.openImportPlaceholder()"
    />

    <!-- Right-Click Album Folder Context Menu -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-120 ease-out"
        enter-from-class="scale-95 opacity-0"
        enter-to-class="scale-100 opacity-100"
        leave-active-class="transition duration-75 ease-in"
        leave-from-class="scale-100 opacity-100"
        leave-to-class="scale-95 opacity-0"
      >
        <div
          v-if="albumContextMenu && contextAlbum"
          data-album-context-menu
          role="menu"
          :aria-label="`Actions for ${contextAlbum.name}`"
          class="glass-dialog fixed z-50 w-54 origin-top-left rounded-2xl p-1.5"
          :style="{
            left: `${albumContextMenu.x}px`,
            top: `${albumContextMenu.y}px`
          }"
        >
          <div class="mb-1 truncate px-2.5 py-1 text-[11px] font-medium text-neutral-500">
            {{ contextAlbum.name }}
          </div>

          <button
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMenuAddPhotos"
          >
            <ImagePlus class="size-3.5 text-neutral-600" />
            <span>Add photos in this folder</span>
          </button>

          <button
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMenuTogglePin"
          >
            <PinOff v-if="contextAlbum.isPinned" class="size-3.5 text-neutral-600" />
            <Pin v-else class="size-3.5 text-neutral-600" />
            <span>{{ contextAlbum.isPinned ? 'Unpin album' : 'Pin album' }}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMenuRename"
          >
            <Pencil class="size-3.5 text-neutral-600" />
            <span>Rename album</span>
          </button>

          <div class="my-1 h-px bg-neutral-900/8" />

          <button
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-red-600 transition-colors hover:bg-red-500/10"
            @click="handleMenuDelete"
          >
            <Trash2 class="size-3.5" />
            <span>Delete album</span>
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
