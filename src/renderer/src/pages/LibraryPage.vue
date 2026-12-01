<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Eye,
  EyeOff,
  FolderPlus,
  Heart,
  ImagePlus,
  Pencil,
  Pin,
  PinOff,
  Play,
  RotateCcw,
  Trash2
} from 'lucide-vue-next'
import AlbumFolder from '@/components/albums/AlbumFolder.vue'
import PhotoGrid from '@/components/gallery/PhotoGrid.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

interface AlbumMenuState {
  albumId: string
  x: number
  y: number
}

interface MediaMenuState {
  x: number
  y: number
}

const albumContextMenu = ref<AlbumMenuState | null>(null)
const mediaContextMenu = ref<MediaMenuState | null>(null)

const contextAlbum = computed(() =>
  albumContextMenu.value
    ? (store.albums.find((a) => a.id === albumContextMenu.value?.albumId) ?? null)
    : null
)

const mediaMenuLabel = computed(() => {
  const n = store.selectedIds.length
  if (n === 1 && store.selectedPhoto) {
    return store.selectedPhoto.filename
  }
  return `${n} ${n === 1 ? 'item' : 'items'} selected`
})

const hasActiveFilters = computed(
  () =>
    Boolean(store.searchQuery.trim()) ||
    store.mediaFilter !== 'all' ||
    Boolean(store.selectedAlbumId) ||
    (store.activeSection === 'hidden' && store.hiddenFavoritesOnly)
)

function clearFilters(): void {
  store.searchQuery = ''
  store.selectedAlbumId = null
  store.mediaFilter = 'all'
  store.hiddenFavoritesOnly = false
}

function openAlbumMenu(payload: { albumId: string; x: number; y: number }): void {
  closeMediaMenu()
  const menuWidth = 216
  const menuHeight = 228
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

function openMediaMenu(payload: { id: string; x: number; y: number }): void {
  closeAlbumMenu()
  if (!store.selectedIds.includes(payload.id)) {
    store.selectPhoto(payload.id)
  }
  const menuWidth = 224
  const menuHeight = store.activeSection === 'trash' ? 132 : 216
  const clampedX = Math.max(12, Math.min(payload.x, window.innerWidth - menuWidth - 12))
  const clampedY = Math.max(12, Math.min(payload.y, window.innerHeight - menuHeight - 12))
  mediaContextMenu.value = {
    x: clampedX,
    y: clampedY
  }
}

function closeMediaMenu(): void {
  mediaContextMenu.value = null
}

function closeAllMenus(): void {
  closeAlbumMenu()
  closeMediaMenu()
}

async function handleMediaMenuFavorites(): Promise<void> {
  closeMediaMenu()
  await store.bulkToggleFavorites()
}

function handleMediaMenuAddToAlbum(): void {
  closeMediaMenu()
  store.openAddToAlbumSheet()
}

async function handleMediaMenuHide(): Promise<void> {
  closeMediaMenu()
  await store.hidePhotos([...store.selectedIds])
}

async function handleMediaMenuUnhide(): Promise<void> {
  closeMediaMenu()
  await store.unhidePhotos([...store.selectedIds])
}

function handleMediaMenuMoveToTrash(): void {
  closeMediaMenu()
  store.openTrashConfirm()
}

async function handleMediaMenuRestore(): Promise<void> {
  closeMediaMenu()
  await store.restorePhotos([...store.selectedIds])
}

function handleMediaMenuDeletePermanently(): void {
  closeMediaMenu()
  store.openTrashLimitPrompt([...store.selectedIds], 'permanent')
}

function handleOpenAlbum(albumId: string): void {
  closeAlbumMenu()
  store.selectAlbum(albumId)
}

function handleOpenPhoto(photoId: string): void {
  closeAllMenus()
  store.openViewer(photoId)
}

function handleMenuAddPhotos(): void {
  const albumId = albumContextMenu.value?.albumId
  closeAlbumMenu()
  if (albumId) store.openAddPhotosToAlbumModal(albumId)
}

function handleMenuPlaySlideshow(): void {
  const albumId = albumContextMenu.value?.albumId
  closeAlbumMenu()
  if (albumId) store.startSlideshow(albumId)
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
  const target = event.target as HTMLElement | null
  if (albumContextMenu.value && !target?.closest('[data-album-context-menu]')) {
    closeAlbumMenu()
  }
  if (mediaContextMenu.value && !target?.closest('[data-media-context-menu]')) {
    closeMediaMenu()
  }
}

function onGlobalKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    closeAllMenus()
  }
}

onMounted(() => {
  window.addEventListener('pointerdown', onGlobalPointerDown)
  window.addEventListener('keydown', onGlobalKeyDown)
  window.addEventListener('scroll', closeAllMenus, true)
  window.addEventListener('resize', closeAllMenus)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onGlobalPointerDown)
  window.removeEventListener('keydown', onGlobalKeyDown)
  window.removeEventListener('scroll', closeAllMenus, true)
  window.removeEventListener('resize', closeAllMenus)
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
      :is-hidden="store.activeSection === 'hidden'"
      :is-duplicates="store.activeSection === 'duplicates'"
      :has-filters="hasActiveFilters"
      :view-mode="store.viewMode"
      :columns="store.gridColumns"
      :group-by-date="store.groupByDate"
      @select="store.selectPhoto($event.id, { multi: $event.multi, range: $event.range })"
      @open="handleOpenPhoto($event)"
      @toggle-favorite="store.toggleFavorite($event)"
      @swipe-trash="store.startSwipeTrashAnimation($event.id, $event.rect)"
      @swipe-restore="store.restorePhotos([$event])"
      @contextmenu="openMediaMenu($event)"
      @clear-filters="clearFilters"
      @request-import="store.openImportPlaceholder()"
      @request-add-hidden="store.openAddHiddenModal()"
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
            @click="handleMenuPlaySlideshow"
          >
            <Play class="size-3.5 text-neutral-600" />
            <span>Play slideshow</span>
          </button>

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

      <!-- Right-Click Media Context Menu -->
      <Transition
        enter-active-class="transition duration-120 ease-out"
        enter-from-class="scale-95 opacity-0"
        enter-to-class="scale-100 opacity-100"
        leave-active-class="transition duration-75 ease-in"
        leave-from-class="scale-100 opacity-100"
        leave-to-class="scale-95 opacity-0"
      >
        <div
          v-if="mediaContextMenu && store.selectedIds.length > 0"
          data-media-context-menu
          role="menu"
          aria-label="Selected media actions"
          class="glass-dialog fixed z-50 w-56 origin-top-left rounded-2xl p-1.5"
          :style="{
            left: `${mediaContextMenu.x}px`,
            top: `${mediaContextMenu.y}px`
          }"
        >
          <div class="mb-1 truncate px-2.5 py-1 text-[11px] font-medium text-neutral-500">
            {{ mediaMenuLabel }}
          </div>

          <button
            v-if="store.activeSection === 'hidden'"
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMediaMenuUnhide"
          >
            <Eye class="size-3.5 text-neutral-600" />
            <span>Unhide to Library</span>
          </button>

          <button
            v-if="store.activeSection !== 'trash'"
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMediaMenuFavorites"
          >
            <Heart
              class="size-3.5"
              :class="store.allSelectedAreFavorites ? 'text-neutral-600' : 'text-rose-500'"
              :fill="store.allSelectedAreFavorites ? 'none' : 'currentColor'"
            />
            <span>
              {{ store.allSelectedAreFavorites ? 'Remove from Favorites' : 'Add to Favorites' }}
            </span>
          </button>

          <button
            v-if="store.activeSection !== 'trash' && store.activeSection !== 'hidden'"
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMediaMenuAddToAlbum"
          >
            <FolderPlus class="size-3.5 text-neutral-600" />
            <span>Add to Album</span>
          </button>

          <button
            v-if="store.activeSection !== 'trash' && store.activeSection !== 'hidden'"
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
            @click="handleMediaMenuHide"
          >
            <EyeOff class="size-3.5 text-neutral-600" />
            <span>Hide Photos / Videos</span>
          </button>

          <div v-if="store.activeSection !== 'trash'" class="my-1 h-px bg-neutral-900/8" />

          <button
            v-if="store.activeSection !== 'trash'"
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-red-600 transition-colors hover:bg-red-500/10"
            @click="handleMediaMenuMoveToTrash"
          >
            <Trash2 class="size-3.5" />
            <span>Move to Trash</span>
          </button>

          <template v-else>
            <button
              type="button"
              role="menuitem"
              class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
              @click="handleMediaMenuRestore"
            >
              <RotateCcw class="size-3.5 text-neutral-600" />
              <span>Restore from Trash</span>
            </button>

            <div class="my-1 h-px bg-neutral-900/8" />

            <button
              type="button"
              role="menuitem"
              class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] font-medium text-red-600 transition-colors hover:bg-red-500/10"
              @click="handleMediaMenuDeletePermanently"
            >
              <Trash2 class="size-3.5" />
              <span>Delete Permanently</span>
            </button>
          </template>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
