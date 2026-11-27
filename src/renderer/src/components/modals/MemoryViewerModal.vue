<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Heart, Info, Minus, Plus, RotateCcw, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const photo = computed(() => store.selectedPhoto)
const zoom = ref(1)
const showInfo = ref(true)

const currentIndex = computed(() => {
  if (!photo.value) return -1
  return store.visibleMemories.findIndex((item) => item.id === photo.value?.id)
})

watch(
  () => [store.isMemoryViewerOpen, photo.value?.id],
  () => {
    zoom.value = 1
  }
)

function zoomIn(): void {
  zoom.value = Math.min(3, Number((zoom.value + 0.25).toFixed(2)))
}

function zoomOut(): void {
  zoom.value = Math.max(0.5, Number((zoom.value - 0.25).toFixed(2)))
}

function resetZoom(): void {
  zoom.value = 1
}

function onWheel(event: WheelEvent): void {
  if (!store.isMemoryViewerOpen) return
  if (event.deltaY < 0) zoomIn()
  else zoomOut()
}

function onKeyDown(event: KeyboardEvent): void {
  if (!store.isMemoryViewerOpen) return
  if (event.key === 'Escape') {
    store.closeViewer()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    store.viewerStep(1)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    store.viewerStep(-1)
  } else if (event.key.toLowerCase() === 'f' && photo.value) {
    event.preventDefault()
    store.toggleFavorite(photo.value.id)
  } else if (event.key.toLowerCase() === 'i') {
    event.preventDefault()
    showInfo.value = !showInfo.value
  } else if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    zoomIn()
  } else if (event.key === '-') {
    event.preventDefault()
    zoomOut()
  } else if (event.key === '0') {
    event.preventDefault()
    resetZoom()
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
      v-if="store.isMemoryViewerOpen && photo"
      class="fixed inset-0 z-50 flex flex-col bg-neutral-950/94 text-white backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      :aria-label="photo.filename"
      @wheel.prevent="onWheel"
    >
      <!-- Minimal Top Control Bar -->
      <div class="flex items-center justify-between gap-4 px-5 py-3.5">
        <div class="flex min-w-0 items-center gap-3">
          <span class="truncate text-[13px] font-medium text-white/95">
            {{ photo.filename }}
          </span>
          <span v-if="currentIndex !== -1" class="tabular-nums text-[12px] text-white/50">
            {{ currentIndex + 1 }} / {{ store.visibleMemories.length }}
          </span>
        </div>

        <div class="flex items-center gap-1.5">
          <!-- Zoom Controls (images only) -->
          <div
            v-if="photo.mediaType === 'photo'"
            class="flex h-8 items-center gap-0.5 rounded-full bg-white/10 px-1 backdrop-blur-md"
          >
            <button
              type="button"
              aria-label="Zoom out"
              class="flex size-6 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
              @click="zoomOut"
            >
              <Minus class="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset zoom"
              class="tabular-nums px-1.5 text-[11px] font-medium text-white/85 hover:text-white"
              @click="resetZoom"
            >
              {{ Math.round(zoom * 100) }}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              class="flex size-6 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
              @click="zoomIn"
            >
              <Plus class="size-3.5" />
            </button>
            <button
              v-if="zoom !== 1"
              type="button"
              aria-label="Reset zoom"
              class="flex size-6 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white"
              @click="resetZoom"
            >
              <RotateCcw class="size-3" />
            </button>
          </div>

          <!-- Toggle Minimal Info Overlay -->
          <button
            type="button"
            aria-label="Toggle info overlay"
            class="flex size-8 items-center justify-center rounded-full transition-colors"
            :class="
              showInfo ? 'bg-white/20 text-white' : 'bg-white/10 text-white/70 hover:bg-white/15'
            "
            @click="showInfo = !showInfo"
          >
            <Info class="size-4" />
          </button>

          <!-- Favorite Toggle -->
          <button
            type="button"
            :aria-label="photo.isFavorite ? 'Remove favorite' : 'Favorite photo'"
            class="flex size-8 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
            :class="photo.isFavorite ? 'text-rose-400' : 'text-white/85'"
            @click="store.toggleFavorite(photo.id)"
          >
            <Heart class="size-4" :fill="photo.isFavorite ? 'currentColor' : 'none'" />
          </button>

          <!-- Close -->
          <button
            type="button"
            aria-label="Close viewer"
            class="flex size-8 items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
            @click="store.closeViewer()"
          >
            <X class="size-4" />
          </button>
        </div>
      </div>

      <!-- Centered Photograph Stage -->
      <div
        class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-14 pb-6"
        @click.self="store.closeViewer()"
      >
        <button
          v-if="store.visibleMemories.length > 1"
          type="button"
          aria-label="Previous photo"
          class="absolute left-4 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white/85 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white"
          @click="store.viewerStep(-1)"
        >
          <ChevronLeft class="size-5" />
        </button>

        <video
          v-if="photo.mediaType === 'video'"
          :key="photo.id"
          :src="photo.src"
          controls
          autoplay
          playsinline
          class="max-h-full max-w-full rounded-lg shadow-2xl"
        />
        <img
          v-else
          :src="photo.src"
          :alt="photo.filename"
          class="max-h-full max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-200 ease-out"
          :style="{ transform: `scale(${zoom})` }"
          @dblclick="zoom === 1 ? zoomIn() : resetZoom()"
        />

        <button
          v-if="store.visibleMemories.length > 1"
          type="button"
          aria-label="Next photo"
          class="absolute right-4 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white/85 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white"
          @click="store.viewerStep(1)"
        >
          <ChevronRight class="size-5" />
        </button>

        <!-- Minimal Information Overlay Pill -->
        <Transition
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="opacity-0 translate-y-1"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition duration-100 ease-in"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 translate-y-1"
        >
          <div
            v-if="showInfo"
            class="tabular-nums pointer-events-none absolute bottom-4 flex items-center gap-3 rounded-full bg-black/55 px-4 py-1.5 text-[11.5px] text-white/85 backdrop-blur-md"
          >
            <span>{{ photo.capturedDateLabel }}</span>
            <span class="text-white/35">·</span>
            <span>{{ photo.dimensions }}</span>
            <span class="text-white/35">·</span>
            <span>{{ photo.fileSizeLabel }}</span>
            <span class="text-white/35">·</span>
            <span>{{ photo.albumName }}</span>
          </div>
        </Transition>
      </div>
    </div>
  </Transition>
</template>
