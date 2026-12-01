<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Info,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  X
} from 'lucide-vue-next'
import VideoVolumeControl from '@/components/ui/VideoVolumeControl.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const photo = computed(() => store.selectedPhoto)
const zoom = ref(1)
const showInfo = ref(true)

const PLAYBACK_RATES = [1, 1.5, 2, 0.5]

const videoEl = ref<HTMLVideoElement | null>(null)
const progressBarEl = ref<HTMLElement | null>(null)
const isVideoPlaying = ref(true)
const isVideoMuted = ref(false)
const videoVolume = ref(1)
const isVideoLooping = ref(false)
const playbackRate = ref(1)
const videoCurrentTime = ref(0)
const videoDuration = ref(0)
const isScrubbing = ref(false)
const isVolumeMenuOpen = ref(false)
const videoControlsVisible = ref(true)

let hideControlsTimer: number | null = null

const currentIndex = computed(() => {
  if (!photo.value) return -1
  return store.visibleMemories.findIndex((item) => item.id === photo.value?.id)
})

const videoProgress = computed(() => {
  if (!videoDuration.value || !Number.isFinite(videoDuration.value)) return 0
  return Math.max(0, Math.min(1, videoCurrentTime.value / videoDuration.value))
})

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function clearHideControlsTimer(): void {
  if (hideControlsTimer !== null) {
    window.clearTimeout(hideControlsTimer)
    hideControlsTimer = null
  }
}

function bumpVideoControls(): void {
  videoControlsVisible.value = true
  clearHideControlsTimer()
  if (
    store.isMemoryViewerOpen &&
    photo.value?.mediaType === 'video' &&
    isVideoPlaying.value &&
    !isScrubbing.value &&
    !isVolumeMenuOpen.value
  ) {
    hideControlsTimer = window.setTimeout(() => {
      videoControlsVisible.value = false
    }, 2800)
  }
}

watch(
  () => [store.isMemoryViewerOpen, photo.value?.id],
  () => {
    zoom.value = 1
    videoCurrentTime.value = 0
    videoDuration.value = 0
    playbackRate.value = 1
    isVideoPlaying.value = true
    isVolumeMenuOpen.value = false
    videoControlsVisible.value = true
    clearHideControlsTimer()
    if (store.isMemoryViewerOpen && photo.value?.mediaType === 'video') {
      bumpVideoControls()
    }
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

function toggleVideoPlay(): void {
  const el = videoEl.value
  if (!el) return
  if (el.paused || el.ended) {
    if (el.ended) {
      el.currentTime = 0
    }
    void el.play().catch(() => {
      // ignore play rejection
    })
  } else {
    el.pause()
  }
  bumpVideoControls()
}

function updateVideoVolume(nextVolume: number): void {
  videoVolume.value = nextVolume
  if (videoEl.value) {
    videoEl.value.volume = nextVolume
  }
  bumpVideoControls()
}

function updateVideoMuted(nextMuted: boolean): void {
  isVideoMuted.value = nextMuted
  if (videoEl.value) {
    videoEl.value.muted = nextMuted
  }
  bumpVideoControls()
}

function onVolumeMenuOpenChange(open: boolean): void {
  isVolumeMenuOpen.value = open
  bumpVideoControls()
}

function toggleVideoLoop(): void {
  isVideoLooping.value = !isVideoLooping.value
  if (videoEl.value) {
    videoEl.value.loop = isVideoLooping.value
  }
  bumpVideoControls()
}

function cyclePlaybackRate(): void {
  const idx = PLAYBACK_RATES.indexOf(playbackRate.value)
  const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length]
  playbackRate.value = next
  if (videoEl.value) {
    videoEl.value.playbackRate = next
  }
  bumpVideoControls()
}

function onVideoLoadedMetadata(): void {
  const el = videoEl.value
  if (!el) return
  videoDuration.value = Number.isFinite(el.duration) ? el.duration : 0
  el.volume = videoVolume.value
  el.muted = isVideoMuted.value
  el.loop = isVideoLooping.value
  el.playbackRate = playbackRate.value
}

function onVideoTimeUpdate(): void {
  const el = videoEl.value
  if (!el || isScrubbing.value) return
  videoCurrentTime.value = el.currentTime
  if (Number.isFinite(el.duration)) {
    videoDuration.value = el.duration
  }
}

function onVideoPlay(): void {
  isVideoPlaying.value = true
  bumpVideoControls()
}

function onVideoPause(): void {
  isVideoPlaying.value = false
  videoControlsVisible.value = true
  clearHideControlsTimer()
}

function onVideoEnded(): void {
  if (!isVideoLooping.value) {
    isVideoPlaying.value = false
    videoControlsVisible.value = true
    clearHideControlsTimer()
  }
}

function seekToClientX(clientX: number): void {
  const bar = progressBarEl.value
  const el = videoEl.value
  if (!bar || !el || !videoDuration.value) return
  const rect = bar.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  const targetTime = ratio * videoDuration.value
  el.currentTime = targetTime
  videoCurrentTime.value = targetTime
}

function onScrubPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return
  isScrubbing.value = true
  clearHideControlsTimer()
  seekToClientX(event.clientX)
  window.addEventListener('pointermove', onScrubPointerMove)
  window.addEventListener('pointerup', onScrubPointerUp)
  window.addEventListener('pointercancel', onScrubPointerUp)
}

function onScrubPointerMove(event: PointerEvent): void {
  if (!isScrubbing.value) return
  seekToClientX(event.clientX)
}

function onScrubPointerUp(): void {
  isScrubbing.value = false
  window.removeEventListener('pointermove', onScrubPointerMove)
  window.removeEventListener('pointerup', onScrubPointerUp)
  window.removeEventListener('pointercancel', onScrubPointerUp)
  bumpVideoControls()
}

function onWheel(event: WheelEvent): void {
  if (!store.isMemoryViewerOpen || photo.value?.mediaType !== 'photo') return
  if (event.deltaY < 0) zoomIn()
  else zoomOut()
}

function onKeyDown(event: KeyboardEvent): void {
  if (!store.isMemoryViewerOpen) return
  if (event.key === 'Escape') {
    store.closeViewer()
  } else if (event.key === ' ' && photo.value?.mediaType === 'video') {
    event.preventDefault()
    toggleVideoPlay()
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
  } else if ((event.key === '+' || event.key === '=') && photo.value?.mediaType === 'photo') {
    event.preventDefault()
    zoomIn()
  } else if (event.key === '-' && photo.value?.mediaType === 'photo') {
    event.preventDefault()
    zoomOut()
  } else if (event.key === '0' && photo.value?.mediaType === 'photo') {
    event.preventDefault()
    resetZoom()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('pointermove', onScrubPointerMove)
  window.removeEventListener('pointerup', onScrubPointerUp)
  window.removeEventListener('pointercancel', onScrubPointerUp)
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
      v-if="store.isMemoryViewerOpen && photo"
      class="fixed inset-0 z-50 flex flex-col bg-neutral-950/94 text-white backdrop-blur-xl select-none"
      role="dialog"
      aria-modal="true"
      :aria-label="photo.filename"
      @wheel.prevent="onWheel"
      @mousemove="photo.mediaType === 'video' && bumpVideoControls()"
    >
      <!-- Minimal Top Control Bar -->
      <div
        class="flex items-center justify-between gap-4 px-5 py-3.5 transition-opacity duration-300"
        :class="photo.mediaType === 'video' && !videoControlsVisible ? 'opacity-0' : 'opacity-100'"
      >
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

      <!-- Centered Media Stage -->
      <div
        class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-14 pb-6"
        @click.self="store.closeViewer()"
      >
        <button
          v-if="store.visibleMemories.length > 1"
          type="button"
          aria-label="Previous photo"
          class="absolute left-4 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white/85 backdrop-blur-md transition-all hover:bg-white/20 hover:text-white"
          :class="
            photo.mediaType === 'video' && !videoControlsVisible
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100'
          "
          @click="store.viewerStep(-1)"
        >
          <ChevronLeft class="size-5" />
        </button>

        <video
          v-if="photo.mediaType === 'video'"
          :key="photo.id"
          ref="videoEl"
          :src="photo.src"
          :muted="isVideoMuted"
          :loop="isVideoLooping"
          autoplay
          playsinline
          class="max-h-full max-w-full cursor-pointer rounded-xl shadow-2xl"
          @loadedmetadata="onVideoLoadedMetadata"
          @timeupdate="onVideoTimeUpdate"
          @play="onVideoPlay"
          @pause="onVideoPause"
          @ended="onVideoEnded"
          @click="toggleVideoPlay"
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
          class="absolute right-4 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white/85 backdrop-blur-md transition-all hover:bg-white/20 hover:text-white"
          :class="
            photo.mediaType === 'video' && !videoControlsVisible
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100'
          "
          @click="store.viewerStep(1)"
        >
          <ChevronRight class="size-5" />
        </button>

        <!-- Video Floating Slideshow-Style Control Dock -->
        <div
          v-if="photo.mediaType === 'video'"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 pb-5 pt-8 transition-opacity duration-300"
          :class="videoControlsVisible ? 'opacity-100' : 'opacity-0'"
        >
          <div
            v-if="showInfo"
            class="tabular-nums flex items-center gap-2.5 text-[11.5px] text-white/75"
          >
            <span
              >{{ formatDuration(videoCurrentTime) }} / {{ formatDuration(videoDuration) }}</span
            >
            <span class="text-white/35">·</span>
            <span>{{ photo.capturedDateLabel }}</span>
            <span v-if="photo.albumName && photo.albumName !== 'Library'" class="text-white/45">
              · {{ photo.albumName }}
            </span>
          </div>

          <div
            class="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl"
            @click.stop
          >
            <button
              type="button"
              aria-label="Loop video"
              :title="isVideoLooping ? 'Loop on' : 'Loop off'"
              class="flex size-8 items-center justify-center rounded-full transition-colors"
              :class="
                isVideoLooping
                  ? 'bg-white/20 text-white'
                  : 'text-white/65 hover:bg-white/10 hover:text-white'
              "
              @click="toggleVideoLoop"
            >
              <Repeat class="size-3.5" />
            </button>

            <button
              type="button"
              aria-label="Previous media"
              :disabled="store.visibleMemories.length <= 1"
              class="flex size-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-35"
              @click="store.viewerStep(-1)"
            >
              <ChevronLeft class="size-4" />
            </button>

            <button
              type="button"
              :aria-label="isVideoPlaying ? 'Pause video' : 'Play video'"
              class="flex size-9 items-center justify-center rounded-full bg-white text-neutral-900 shadow-sm transition-transform hover:scale-105"
              @click="toggleVideoPlay"
            >
              <Pause v-if="isVideoPlaying" class="size-4 fill-current" />
              <Play v-else class="ml-0.5 size-4 fill-current" />
            </button>

            <button
              type="button"
              aria-label="Next media"
              :disabled="store.visibleMemories.length <= 1"
              class="flex size-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-35"
              @click="store.viewerStep(1)"
            >
              <ChevronRight class="size-4" />
            </button>

            <div class="mx-0.5 h-4 w-px bg-white/15" />

            <button
              type="button"
              aria-label="Playback speed"
              title="Change playback speed"
              class="tabular-nums flex h-7 items-center rounded-full px-2.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/12 hover:text-white"
              @click="cyclePlaybackRate"
            >
              {{ playbackRate }}x
            </button>

            <VideoVolumeControl
              :volume="videoVolume"
              :muted="isVideoMuted"
              @update:volume="updateVideoVolume"
              @update:muted="updateVideoMuted"
              @open-change="onVolumeMenuOpenChange"
            />
          </div>

          <!-- Interactive Seek Progress Bar -->
          <div
            ref="progressBarEl"
            role="slider"
            aria-label="Seek video"
            :aria-valuemin="0"
            :aria-valuemax="Math.round(videoDuration)"
            :aria-valuenow="Math.round(videoCurrentTime)"
            class="group/seek pointer-events-auto flex h-3 w-full max-w-md cursor-pointer items-center"
            @pointerdown.stop="onScrubPointerDown"
          >
            <div
              class="h-0.5 w-full overflow-hidden rounded-full bg-white/18 transition-[height] duration-150 group-hover/seek:h-1"
            >
              <div
                class="h-full bg-white/90 transition-[width] duration-75 ease-linear"
                :style="{ width: `${Math.round(videoProgress * 1000) / 10}%` }"
              />
            </div>
          </div>
        </div>

        <!-- Minimal Information Overlay Pill (Photos only) -->
        <Transition
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="opacity-0 translate-y-1"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition duration-100 ease-in"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 translate-y-1"
        >
          <div
            v-if="photo.mediaType === 'photo' && showInfo"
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
