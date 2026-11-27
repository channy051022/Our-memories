<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, Film, FolderPlus, ImagePlus, Loader2, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const pickedIds = ref<string[]>([])

const targetAlbum = computed(
  () => store.albums.find((a) => a.id === store.albumActionTargetId) ?? null
)

const candidates = computed(() => store.activeMemories.filter((item) => !item.isDuplicate))

const alreadyInAlbumSet = computed(() => {
  const albumId = targetAlbum.value?.id
  if (!albumId) return new Set<string>()
  return new Set(store.photoAlbumLinks.filter((l) => l.albumId === albumId).map((l) => l.photoId))
})

const addableCount = computed(
  () => pickedIds.value.filter((id) => !alreadyInAlbumSet.value.has(id)).length
)

watch(
  () => store.isAddPhotosToAlbumModalOpen,
  (open) => {
    if (open) {
      pickedIds.value = []
    }
  }
)

function togglePick(photoId: string): void {
  if (alreadyInAlbumSet.value.has(photoId) || store.isMutating) return
  if (pickedIds.value.includes(photoId)) {
    pickedIds.value = pickedIds.value.filter((id) => id !== photoId)
  } else {
    pickedIds.value = [...pickedIds.value, photoId]
  }
}

async function handleAddPicked(): Promise<void> {
  if (!targetAlbum.value || addableCount.value === 0) return
  const ok = await store.addSelectedToAlbum(targetAlbum.value.id, pickedIds.value)
  if (ok) {
    store.closeAddPhotosToAlbumModal()
  }
}

async function handleImportFromDisk(): Promise<void> {
  if (!targetAlbum.value) return
  await store.importIntoAlbum(targetAlbum.value.id)
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isAddPhotosToAlbumModalOpen && !store.isMutating) {
    store.closeAddPhotosToAlbumModal()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-100 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="store.isAddPhotosToAlbumModalOpen && targetAlbum"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-photos-album-title"
      @click.self="!store.isMutating && store.closeAddPhotosToAlbumModal()"
    >
      <div class="glass-dialog flex max-h-[82vh] w-full max-w-xl flex-col rounded-2xl p-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800"
            >
              <ImagePlus class="size-4" />
            </div>
            <div>
              <h2 id="add-photos-album-title" class="text-[13.5px] font-semibold text-neutral-900">
                Add Photos to “{{ targetAlbum.name }}”
              </h2>
              <p class="text-[11px] text-neutral-500">
                Choose from your Library or import files directly
              </p>
            </div>
          </div>

          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeAddPhotosToAlbumModal()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <div class="mt-3.5 min-h-0 flex-1 overflow-y-auto pr-1">
          <div v-if="candidates.length > 0" class="grid grid-cols-4 gap-2 sm:grid-cols-5">
            <button
              v-for="item in candidates"
              :key="item.id"
              type="button"
              :disabled="alreadyInAlbumSet.has(item.id) || store.isMutating"
              class="group relative aspect-square overflow-hidden rounded-xl border text-left transition-all disabled:cursor-default"
              :class="
                alreadyInAlbumSet.has(item.id)
                  ? 'border-neutral-900/10 opacity-55'
                  : pickedIds.includes(item.id)
                    ? 'border-neutral-900 ring-2 ring-neutral-900/20'
                    : 'border-neutral-900/10 hover:border-neutral-900/30'
              "
              @click="togglePick(item.id)"
            >
              <video
                v-if="item.mediaType === 'video'"
                :src="`${item.src}#t=0.5`"
                preload="metadata"
                muted
                playsinline
                class="h-full w-full object-cover"
              />
              <img v-else :src="item.src" :alt="item.title" class="h-full w-full object-cover" />

              <div
                v-if="pickedIds.includes(item.id)"
                class="absolute inset-0 bg-black/25 backdrop-blur-[1px]"
              />

              <span
                v-if="item.mediaType === 'video'"
                class="absolute bottom-1 left-1 flex size-4 items-center justify-center rounded-full bg-black/55 text-white"
              >
                <Film class="size-2.5" />
              </span>

              <span
                v-if="alreadyInAlbumSet.has(item.id)"
                class="absolute right-1 bottom-1 rounded-full bg-black/65 px-1.5 py-0.5 text-[9.5px] font-medium text-white"
              >
                Added
              </span>
              <span
                v-else
                class="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full border shadow-xs transition-all"
                :class="
                  pickedIds.includes(item.id)
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-white/80 bg-black/25 text-transparent group-hover:bg-black/40'
                "
              >
                <Check class="size-3" />
              </span>
            </button>
          </div>

          <div
            v-else
            class="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-900/15 bg-neutral-900/2 text-center"
          >
            <p class="text-[12.5px] font-medium text-neutral-600">
              No photos or videos in your Library yet
            </p>
            <p class="text-[11px] text-neutral-500">
              Use Import from Computer below to add files directly into this album.
            </p>
          </div>
        </div>

        <div
          class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-900/8 pt-3"
        >
          <button
            type="button"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full border border-neutral-900/12 bg-white/80 px-3.5 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/5 disabled:opacity-50"
            @click="handleImportFromDisk"
          >
            <FolderPlus class="size-3.5" />
            <span>Import from Computer</span>
          </button>

          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="store.isMutating"
              class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
              @click="store.closeAddPhotosToAlbumModal()"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="store.isMutating || addableCount === 0"
              class="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-45"
              @click="handleAddPicked"
            >
              <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
              <span> Add{{ addableCount > 0 ? ` (${addableCount})` : '' }} </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
