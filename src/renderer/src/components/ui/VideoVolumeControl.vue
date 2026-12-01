<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Volume1, Volume2, VolumeX } from 'lucide-vue-next'

interface Props {
  volume: number
  muted: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:volume': [value: number]
  'update:muted': [value: boolean]
  'open-change': [open: boolean]
}>()

const isOpen = ref(false)
const wrapperEl = ref<HTMLElement | null>(null)
const trackEl = ref<HTMLElement | null>(null)
const isDragging = ref(false)

const effectiveLevel = computed(() => (props.muted ? 0 : Math.max(0, Math.min(1, props.volume))))
const percentLabel = computed(() => `${Math.round(effectiveLevel.value * 100)}%`)

function setOpen(next: boolean): void {
  if (isOpen.value === next) return
  isOpen.value = next
  emit('open-change', next)
}

function togglePopover(): void {
  setOpen(!isOpen.value)
}

function toggleMute(): void {
  if (props.muted || props.volume === 0) {
    emit('update:muted', false)
    if (props.volume === 0) {
      emit('update:volume', 0.8)
    }
  } else {
    emit('update:muted', true)
  }
}

function applyClientX(clientX: number): void {
  const track = trackEl.value
  if (!track) return
  const rect = track.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = (clientX - rect.left) / rect.width
  const clamped = Math.max(0, Math.min(1, Number(ratio.toFixed(2))))
  emit('update:volume', clamped)
  emit('update:muted', clamped === 0)
}

function onTrackPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return
  isDragging.value = true
  applyClientX(event.clientX)
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
  window.addEventListener('pointercancel', onWindowPointerUp)
}

function onWindowPointerMove(event: PointerEvent): void {
  if (!isDragging.value) return
  applyClientX(event.clientX)
}

function onWindowPointerUp(): void {
  isDragging.value = false
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerUp)
}

function onWheelAdjust(event: WheelEvent): void {
  const delta = event.deltaY < 0 ? 0.05 : -0.05
  const base = props.muted ? 0 : props.volume
  const next = Math.max(0, Math.min(1, Number((base + delta).toFixed(2))))
  emit('update:volume', next)
  emit('update:muted', next === 0)
}

function onDocumentPointerDown(event: PointerEvent): void {
  if (!isOpen.value || isDragging.value) return
  if (wrapperEl.value && !wrapperEl.value.contains(event.target as Node)) {
    setOpen(false)
  }
}

onMounted(() => window.addEventListener('pointerdown', onDocumentPointerDown))
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onDocumentPointerDown)
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerUp)
})
</script>

<template>
  <div ref="wrapperEl" data-volume-control class="relative flex items-center">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="translate-y-1.5 scale-95 opacity-0"
      enter-to-class="translate-y-0 scale-100 opacity-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="translate-y-0 scale-100 opacity-100"
      leave-to-class="translate-y-1.5 scale-95 opacity-0"
    >
      <div
        v-if="isOpen"
        class="absolute right-0 bottom-full mb-3 flex items-center gap-2.5 rounded-full border border-white/15 bg-black/75 px-3 py-2 shadow-2xl backdrop-blur-xl"
        @click.stop
        @wheel.prevent.stop="onWheelAdjust"
      >
        <button
          type="button"
          :aria-label="muted || volume === 0 ? 'Unmute video' : 'Mute video'"
          :title="muted || volume === 0 ? 'Unmute' : 'Mute'"
          class="flex size-6 shrink-0 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white"
          @click="toggleMute"
        >
          <VolumeX v-if="muted || volume === 0" class="size-3.5" />
          <Volume1 v-else-if="volume < 0.5" class="size-3.5" />
          <Volume2 v-else class="size-3.5" />
        </button>

        <!-- Horizontal Sound Level Bar -->
        <div
          ref="trackEl"
          role="slider"
          aria-label="Volume level"
          :aria-valuemin="0"
          :aria-valuemax="100"
          :aria-valuenow="Math.round(effectiveLevel * 100)"
          class="relative flex h-5 w-24 cursor-pointer items-center touch-none"
          @pointerdown.stop="onTrackPointerDown"
        >
          <div class="relative h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              class="absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-75 ease-out"
              :style="{ width: `${Math.round(effectiveLevel * 100)}%` }"
            />
          </div>
          <div
            class="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm ring-1 ring-black/20 transition-[left] duration-75 ease-out"
            :style="{ left: `${Math.round(effectiveLevel * 100)}%` }"
          />
        </div>

        <span class="tabular-nums w-8 text-right text-[10.5px] font-medium text-white/75">
          {{ percentLabel }}
        </span>
      </div>
    </Transition>

    <button
      type="button"
      aria-label="Adjust volume"
      :aria-expanded="isOpen"
      title="Volume"
      class="flex size-8 items-center justify-center rounded-full transition-colors"
      :class="
        isOpen ? 'bg-white/20 text-white' : 'text-white/85 hover:bg-white/12 hover:text-white'
      "
      @click="togglePopover"
      @wheel.prevent.stop="onWheelAdjust"
    >
      <VolumeX v-if="muted || volume === 0" class="size-3.5" />
      <Volume1 v-else-if="volume < 0.5" class="size-3.5" />
      <Volume2 v-else class="size-3.5" />
    </button>
  </div>
</template>
