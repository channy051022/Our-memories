<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Heart, Pause, Play, Repeat, Shuffle, X } from 'lucide-vue-next'
import VideoVolumeControl from '@/components/ui/VideoVolumeControl.vue'
import { useMemoriesStore } from '@/stores/memories'
import type { MemoryItem } from '@/types/memory'

const store = useMemoriesStore()

const SPEED_OPTIONS = [
  { label: '3s', ms: 3000 },
  { label: '5s', ms: 5000 },
  { label: '8s', ms: 8000 }
]

const playlist = ref<MemoryItem[]>([])
const currentIndex = ref(0)
const isPlaying = ref(true)
const isLooping = ref(true)
const isShuffled = ref(false)
const isMuted = ref(false)
const videoVolume = ref(1)
const isVolumeMenuOpen = ref(false)
const intervalMs = ref(5000)
const progress = ref(0)
const controlsVisible = ref(true)
const videoEl = ref<HTMLVideoElement | null>(null)

let rafId: number | null = null
let slideStartedAt = 0
let accumulatedElapsed = 0
let hideControlsTimer: number | null = null

const currentSlide = computed<MemoryItem | null>(() => playlist.value[currentIndex.value] ?? null)

const liveSlide = computed<MemoryItem | null>(() => {
  const slide = currentSlide.value
  if (!slide) return null
  return store.memories.find((item) => item.id === slide.id) ?? slide
})

function buildPlaylist(shuffled: boolean): void {
  const source = [...store.slideshowItems]
  if (!shuffled) {
    playlist.value = source
    return
  }

  const active = currentSlide.value ?? source[store.slideshowStartIndex]
  const rest = active ? source.filter((item) => item.id !== active.id) : [...source]
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  playlist.value = active ? [active, ...rest] : rest
  currentIndex.value = 0
}

function stopTimerLoop(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

function clearHideControlsTimer(): void {
  if (hideControlsTimer !== null) {
    window.clearTimeout(hideControlsTimer)
    hideControlsTimer = null
  }
}

function bumpControlsVisibility(): void {
  controlsVisible.value = true
  clearHideControlsTimer()
  if (store.isSlideshowOpen && isPlaying.value && !isVolumeMenuOpen.value) {
    hideControlsTimer = window.setTimeout(() => {
      controlsVisible.value = false
    }, 2800)
  }
}

function tickPhotoProgress(now: number): void {
  if (!store.isSlideshowOpen || !isPlaying.value || liveSlide.value?.mediaType !== 'photo') {
    rafId = null
    return
  }

  const elapsed = accumulatedElapsed + (now - slideStartedAt)
  const ratio = Math.min(1, elapsed / intervalMs.value)
  progress.value = ratio

  if (ratio >= 1) {
    goToNext(true)
    return
  }

  rafId = window.requestAnimationFrame(tickPhotoProgress)
}

function startPhotoTimer(resetElapsed: boolean): void {
  stopTimerLoop()
  if (resetElapsed) {
    accumulatedElapsed = 0
    progress.value = 0
  }
  if (!store.isSlideshowOpen || !isPlaying.value || liveSlide.value?.mediaType !== 'photo') return
  slideStartedAt = performance.now()
  rafId = window.requestAnimationFrame(tickPhotoProgress)
}

function pausePhotoTimer(): void {
  if (rafId !== null) {
    accumulatedElapsed += performance.now() - slideStartedAt
  }
  stopTimerLoop()
}

function resetAndSyncPlayback(resetElapsed = true): void {
  const slide = liveSlide.value
  if (!slide || !store.isSlideshowOpen) {
    stopTimerLoop()
    return
  }

  if (slide.mediaType === 'photo') {
    if (isPlaying.value) {
      startPhotoTimer(resetElapsed)
    } else {
      pausePhotoTimer()
    }
    return
  }

  stopTimerLoop()
  progress.value = 0
  window.requestAnimationFrame(() => {
    const el = videoEl.value
    if (!el) return
    if (isPlaying.value) {
      void el.play().catch(() => {
        // ignore autoplay blocks
      })
    } else {
      el.pause()
    }
  })
}

function goToSlide(index: number): void {
  if (playlist.value.length === 0) return
  currentIndex.value = index
  accumulatedElapsed = 0
  progress.value = 0
  bumpControlsVisibility()
  resetAndSyncPlayback(true)
}

function goToNext(fromAutoAdvance = false): void {
  const total = playlist.value.length
  if (total === 0) return

  if (currentIndex.value + 1 < total) {
    goToSlide(currentIndex.value + 1)
    return
  }

  if (isLooping.value) {
    goToSlide(0)
    return
  }

  if (fromAutoAdvance) {
    isPlaying.value = false
    progress.value = 1
    stopTimerLoop()
    controlsVisible.value = true
  }
}

function goToPrev(): void {
  const total = playlist.value.length
  if (total === 0) return
  const prevIdx = currentIndex.value > 0 ? currentIndex.value - 1 : total - 1
  goToSlide(prevIdx)
}

function togglePlay(): void {
  if (!store.isSlideshowOpen) return
  if (
    !isPlaying.value &&
    !isLooping.value &&
    currentIndex.value === playlist.value.length - 1 &&
    progress.value >= 1
  ) {
    currentIndex.value = 0
    accumulatedElapsed = 0
    progress.value = 0
  }
  isPlaying.value = !isPlaying.value
  bumpControlsVisibility()
  resetAndSyncPlayback(false)
}

function toggleShuffle(): void {
  isShuffled.value = !isShuffled.value
  buildPlaylist(isShuffled.value)
  bumpControlsVisibility()
  resetAndSyncPlayback(true)
}

function toggleLoop(): void {
  isLooping.value = !isLooping.value
  bumpControlsVisibility()
}

function cycleSpeed(): void {
  const idx = SPEED_OPTIONS.findIndex((opt) => opt.ms === intervalMs.value)
  const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]
  intervalMs.value = next.ms
  bumpControlsVisibility()
  if (liveSlide.value?.mediaType === 'photo' && isPlaying.value) {
    startPhotoTimer(true)
  }
}

function updateVideoVolume(nextVolume: number): void {
  videoVolume.value = nextVolume
  if (videoEl.value) {
    videoEl.value.volume = nextVolume
  }
  bumpControlsVisibility()
}

function updateVideoMuted(nextMuted: boolean): void {
  isMuted.value = nextMuted
  if (videoEl.value) {
    videoEl.value.muted = nextMuted
  }
  bumpControlsVisibility()
}

function onVolumeMenuOpenChange(open: boolean): void {
  isVolumeMenuOpen.value = open
  bumpControlsVisibility()
}

function onVideoLoadedMetadata(): void {
  if (videoEl.value) {
    videoEl.value.volume = videoVolume.value
    videoEl.value.muted = isMuted.value
  }
}

function onVideoTimeUpdate(): void {
  const el = videoEl.value
  if (!el || !el.duration || !Number.isFinite(el.duration)) return
  progress.value = Math.min(1, el.currentTime / el.duration)
}

function onVideoEnded(): void {
  if (isPlaying.value) {
    goToNext(true)
  }
}

function close(): void {
  stopTimerLoop()
  clearHideControlsTimer()
  store.closeSlideshow()
}

function onKeyDown(event: KeyboardEvent): void {
  if (!store.isSlideshowOpen) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  } else if (event.key === ' ') {
    event.preventDefault()
    togglePlay()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    goToNext()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    goToPrev()
  }
}

watch(
  () => store.isSlideshowOpen,
  (open) => {
    if (open) {
      isShuffled.value = false
      isPlaying.value = true
      isVolumeMenuOpen.value = false
      accumulatedElapsed = 0
      progress.value = 0
      buildPlaylist(false)
      currentIndex.value = Math.min(
        Math.max(0, store.slideshowStartIndex),
        Math.max(0, playlist.value.length - 1)
      )
      bumpControlsVisibility()
      resetAndSyncPlayback(true)
    } else {
      stopTimerLoop()
      clearHideControlsTimer()
      playlist.value = []
    }
  }
)

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  stopTimerLoop()
  clearHideControlsTimer()
})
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
      v-if="store.isSlideshowOpen && liveSlide"
      class="fixed inset-0 z-50 flex flex-col overflow-hidden bg-neutral-950 text-white select-none"
      role="dialog"
      aria-modal="true"
      :aria-label="`${store.slideshowTitle} slideshow`"
      @mousemove="bumpControlsVisibility"
      @mousedown="bumpControlsVisibility"
    >
      <!-- Top HUD Bar -->
      <div
        class="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 bg-gradient-to-b from-black/70 via-black/30 to-transparent px-5 py-4 transition-opacity duration-300"
        :class="controlsVisible ? 'opacity-100' : 'opacity-0'"
      >
        <div class="pointer-events-auto flex min-w-0 items-center gap-3">
          <span
            class="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-md"
          >
            {{ store.slideshowTitle }}
          </span>
          <span class="truncate text-[13px] font-medium text-white/90">
            {{ liveSlide.filename }}
          </span>
          <span class="tabular-nums text-[12px] text-white/55">
            {{ currentIndex + 1 }} / {{ playlist.length }}
          </span>
        </div>

        <div class="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            :aria-label="liveSlide.isFavorite ? 'Remove favorite' : 'Favorite'"
            class="flex size-8 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
            :class="liveSlide.isFavorite ? 'text-rose-400' : 'text-white/85'"
            @click="store.toggleFavorite(liveSlide.id)"
          >
            <Heart class="size-4" :fill="liveSlide.isFavorite ? 'currentColor' : 'none'" />
          </button>

          <button
            type="button"
            aria-label="Exit slideshow"
            class="flex size-8 items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
            @click="close"
          >
            <X class="size-4" />
          </button>
        </div>
      </div>

      <!-- Fullscreen Stage with Smooth Crossfade -->
      <div
        class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 sm:p-10"
        @click="togglePlay"
      >
        <Transition
          mode="out-in"
          enter-active-class="transition duration-500 ease-out"
          enter-from-class="opacity-0 scale-[0.985]"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition duration-350 ease-in"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-[1.01]"
        >
          <div :key="liveSlide.id" class="flex h-full w-full items-center justify-center">
            <video
              v-if="liveSlide.mediaType === 'video'"
              ref="videoEl"
              :src="liveSlide.src"
              :muted="isMuted"
              autoplay
              playsinline
              class="max-h-full max-w-full rounded-xl shadow-2xl"
              @loadedmetadata="onVideoLoadedMetadata"
              @timeupdate="onVideoTimeUpdate"
              @ended="onVideoEnded"
              @click.stop="togglePlay"
            />
            <img
              v-else
              :src="liveSlide.src"
              :alt="liveSlide.filename"
              class="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
              :class="isPlaying ? 'slideshow-kenburns' : ''"
            />
          </div>
        </Transition>
      </div>

      <!-- Bottom Floating Glass Control Dock -->
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 pb-5 pt-8 transition-opacity duration-300"
        :class="controlsVisible ? 'opacity-100' : 'opacity-0'"
      >
        <div class="text-[11.5px] text-white/75">
          {{ liveSlide.capturedDateLabel }}
          <span
            v-if="liveSlide.albumName && liveSlide.albumName !== 'Library'"
            class="text-white/45"
          >
            · {{ liveSlide.albumName }}
          </span>
        </div>

        <div
          class="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl"
          @click.stop
        >
          <button
            type="button"
            aria-label="Shuffle"
            :title="isShuffled ? 'Shuffle on' : 'Shuffle off'"
            class="flex size-8 items-center justify-center rounded-full transition-colors"
            :class="
              isShuffled
                ? 'bg-white/20 text-white'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            "
            @click="toggleShuffle"
          >
            <Shuffle class="size-3.5" />
          </button>

          <button
            type="button"
            aria-label="Previous slide"
            class="flex size-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            @click="goToPrev()"
          >
            <ChevronLeft class="size-4" />
          </button>

          <button
            type="button"
            :aria-label="isPlaying ? 'Pause slideshow' : 'Play slideshow'"
            class="flex size-9 items-center justify-center rounded-full bg-white text-neutral-900 shadow-sm transition-transform hover:scale-105"
            @click="togglePlay"
          >
            <Pause v-if="isPlaying" class="size-4 fill-current" />
            <Play v-else class="ml-0.5 size-4 fill-current" />
          </button>

          <button
            type="button"
            aria-label="Next slide"
            class="flex size-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            @click="goToNext(false)"
          >
            <ChevronRight class="size-4" />
          </button>

          <button
            type="button"
            aria-label="Loop"
            :title="isLooping ? 'Loop on' : 'Loop off'"
            class="flex size-8 items-center justify-center rounded-full transition-colors"
            :class="
              isLooping
                ? 'bg-white/20 text-white'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            "
            @click="toggleLoop"
          >
            <Repeat class="size-3.5" />
          </button>

          <div class="mx-0.5 h-4 w-px bg-white/15" />

          <button
            type="button"
            aria-label="Slide duration"
            title="Change slide speed"
            class="tabular-nums flex h-7 items-center rounded-full px-2.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/12 hover:text-white"
            @click="cycleSpeed"
          >
            {{ intervalMs / 1000 }}s
          </button>

          <VideoVolumeControl
            v-if="liveSlide.mediaType === 'video'"
            :volume="videoVolume"
            :muted="isMuted"
            @update:volume="updateVideoVolume"
            @update:muted="updateVideoMuted"
            @open-change="onVolumeMenuOpenChange"
          />
        </div>

        <!-- Subtle Slide Progress Bar -->
        <div class="h-0.5 w-full max-w-md overflow-hidden rounded-full bg-white/15">
          <div
            class="h-full bg-white/85 transition-[width] duration-75 ease-linear"
            :style="{ width: `${Math.round(progress * 100)}%` }"
          />
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
@keyframes kenBurnsZoom {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.045);
  }
}

.slideshow-kenburns {
  animation: kenBurnsZoom 8s ease-out forwards;
}
</style>
