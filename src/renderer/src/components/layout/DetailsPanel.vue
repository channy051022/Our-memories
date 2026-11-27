<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { animate } from 'motion'
import { Heart, Maximize2, PanelRightClose, RotateCcw, Trash2 } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const photo = computed(() => store.selectedPhoto)
const previewEl = ref<HTMLElement | null>(null)

watch(
  () => photo.value?.id,
  () => {
    if (previewEl.value) {
      animate(
        previewEl.value,
        { opacity: [0.7, 1], scale: [0.99, 1] },
        { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
      )
    }
  }
)

function handleAlbumChange(event: Event): void {
  if (!photo.value) return
  const target = event.target as HTMLSelectElement
  store.assignAlbum(photo.value.id, target.value)
}
</script>

<template>
  <aside
    v-if="store.isDetailsOpen"
    class="glass-inspector flex h-full w-[248px] shrink-0 flex-col p-3.5 xl:w-[268px]"
    aria-label="Photo details"
  >
    <!-- Compact Panel Header -->
    <div class="mb-2.5 flex items-center justify-between px-0.5">
      <span class="text-[12px] font-semibold text-neutral-800">
        {{ store.selectedIds.length > 1 ? `${store.selectedIds.length} Selected` : 'Details' }}
      </span>
      <button
        type="button"
        aria-label="Hide details panel"
        class="flex size-6 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-900/6 hover:text-neutral-800"
        @click="store.toggleDetailsPanel()"
      >
        <PanelRightClose class="size-3.5" />
      </button>
    </div>

    <div v-if="photo" class="minimal-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <!-- Larger Photo Preview -->
      <div
        ref="previewEl"
        class="group relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-neutral-100"
      >
        <img :src="photo.src" :alt="photo.filename" class="h-full w-full object-cover" />
        <button
          type="button"
          aria-label="Open photo viewer"
          class="absolute right-2 bottom-2 flex size-7 items-center justify-center rounded-full bg-white/85 text-neutral-900 opacity-0 shadow-xs backdrop-blur-md transition-opacity group-hover:opacity-100 hover:bg-white"
          @click="store.openViewer(photo.id)"
        >
          <Maximize2 class="size-3.5" />
        </button>
      </div>

      <!-- Filename & Favorite Action -->
      <div class="flex items-start justify-between gap-2 px-0.5">
        <div class="min-w-0">
          <div class="select-all truncate text-[12.5px] font-semibold text-neutral-900">
            {{ photo.filename }}
          </div>
          <div class="mt-0.5 text-[11px] text-neutral-500">
            {{ photo.capturedDateLabel }} · {{ photo.capturedTimeLabel }}
          </div>
        </div>

        <button
          type="button"
          :aria-label="photo.isFavorite ? 'Unfavorite' : 'Favorite'"
          class="flex size-7 shrink-0 items-center justify-center rounded-full border border-neutral-900/8 bg-white/80 transition-colors hover:bg-white"
          :class="photo.isFavorite ? 'text-rose-500' : 'text-neutral-400 hover:text-rose-500'"
          @click="store.toggleFavorite(photo.id)"
        >
          <Heart class="size-3.5" :fill="photo.isFavorite ? 'currentColor' : 'none'" />
        </button>
      </div>

      <!-- Basic Image Information -->
      <div
        class="flex flex-col gap-1.5 rounded-xl border border-neutral-900/6 bg-white/85 p-2.5 text-[11.5px]"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-neutral-600">Kind</span>
          <span class="font-medium text-neutral-900">{{ photo.fileType }}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-neutral-600">Dimensions</span>
          <span class="tabular-nums font-medium text-neutral-900">{{ photo.dimensions }}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-neutral-600">Size</span>
          <span class="tabular-nums font-medium text-neutral-900">{{ photo.fileSizeLabel }}</span>
        </div>
      </div>

      <!-- Album Assignment -->
      <div class="flex flex-col gap-1.5 rounded-xl border border-neutral-900/6 bg-white/85 p-2.5">
        <label class="text-[11px] font-medium text-neutral-600">
          {{ store.selectedIds.length > 1 ? 'Assign album to selection' : 'Album' }}
        </label>
        <select
          :value="photo.albumId"
          aria-label="Assign album"
          class="h-8 w-full rounded-lg border border-neutral-900/10 bg-white px-2 text-[12px] font-medium text-neutral-900 focus:border-neutral-900/25 focus:outline-none"
          @change="handleAlbumChange"
        >
          <option v-for="album in store.albums" :key="album.id" :value="album.id">
            {{ album.name }}
          </option>
        </select>
      </div>

      <!-- Trash / Restore Action -->
      <button
        v-if="!photo.isTrashed"
        type="button"
        class="mt-auto flex items-center justify-center gap-1.5 rounded-xl border border-neutral-900/8 bg-white/60 py-1.5 text-[11.5px] font-medium text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-600"
        @click="store.moveToTrash(photo.id)"
      >
        <Trash2 class="size-3.5" />
        <span>Move to Trash</span>
      </button>
      <button
        v-else
        type="button"
        class="mt-auto flex items-center justify-center gap-1.5 rounded-xl border border-neutral-900/10 bg-white/80 py-1.5 text-[11.5px] font-medium text-neutral-800 transition-colors hover:bg-white"
        @click="store.restoreFromTrash(photo.id)"
      >
        <RotateCcw class="size-3.5" />
        <span>Restore</span>
      </button>
    </div>

    <div
      v-else
      class="flex flex-1 items-center justify-center text-center text-[12px] text-neutral-400"
    >
      No photo selected
    </div>
  </aside>
</template>
