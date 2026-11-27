<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { FolderPlus, Loader2, X } from 'lucide-vue-next'
import AlbumFolder from '@/components/albums/AlbumFolder.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const selectedCountLabel = computed(() => {
  const n = store.selectedIds.length
  return `${n} ${n === 1 ? 'photo' : 'photos'}`
})

function isAllSelectedInAlbum(albumId: string): boolean {
  if (store.selectedPhotos.length === 0) return false
  return store.selectedPhotos.every((photo) => photo.albumIds.includes(albumId))
}

function handleNewAlbumFromSheet(): void {
  store.closeAddToAlbumSheet()
  store.openCreateAlbumModal()
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isAddToAlbumSheetOpen) {
    store.closeAddToAlbumSheet()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="store.isAddToAlbumSheetOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-to-album-title"
      @click.self="store.closeAddToAlbumSheet()"
    >
      <Transition
        appear
        enter-active-class="transition duration-250 ease-out"
        enter-from-class="translate-y-full"
        enter-to-class="translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="translate-y-0"
        leave-to-class="translate-y-full"
      >
        <div class="glass-dialog w-full max-w-3xl rounded-t-3xl border-b-0 p-5 shadow-2xl">
          <!-- Compact Header -->
          <div class="mb-2 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <h2 id="add-to-album-title" class="text-[14px] font-semibold text-neutral-900">
                Add to Album
              </h2>
              <span
                class="tabular-nums rounded-full bg-neutral-900/6 px-2 py-0.5 text-[11px] font-medium text-neutral-600"
              >
                {{ selectedCountLabel }}
              </span>
              <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin text-neutral-500" />
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="inline-flex h-7 items-center gap-1 rounded-full border border-neutral-900/10 bg-white/80 px-2.5 text-[11.5px] font-medium text-neutral-800 transition-colors hover:bg-white"
                @click="handleNewAlbumFromSheet"
              >
                <FolderPlus class="size-3.5" />
                <span>New Album</span>
              </button>

              <button
                type="button"
                aria-label="Close"
                class="flex size-7 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-900/6 hover:text-neutral-900"
                @click="store.closeAddToAlbumSheet()"
              >
                <X class="size-4" />
              </button>
            </div>
          </div>

          <!-- Responsive White Glass Folder Grid -->
          <div
            class="minimal-scroll grid max-h-72 grid-cols-2 gap-x-5 gap-y-5 overflow-y-auto px-2 pt-3 pb-2 sm:grid-cols-4"
          >
            <AlbumFolder
              v-for="album in store.albumsWithLiveCounts"
              :key="album.id"
              :album="album"
              :cover-photos="album.coverPhotos"
              :added="isAllSelectedInAlbum(album.id)"
              :disabled="store.isMutating"
              @open="store.addSelectedToAlbum($event)"
            />
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>
