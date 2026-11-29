<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Film, Heart, RotateCcw } from 'lucide-vue-next'
import { useSwipeAction } from '@/composables/useSwipeAction'
import type { FlyRect, MemoryItem } from '@/types/memory'

interface Props {
  memory: MemoryItem
  selected?: boolean
  isTrash?: boolean
  isHidden?: boolean
  isFlyingOut?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  selected: false,
  isTrash: false,
  isHidden: false,
  isFlyingOut: false
})

const emit = defineEmits<{
  select: [payload: { id: string; multi: boolean; range: boolean }]
  open: [id: string]
  toggleFavorite: [id: string]
  swipeTrash: [payload: { id: string; rect: FlyRect }]
  swipeRestore: [id: string]
  contextmenu: [payload: { id: string; x: number; y: number }]
}>()

const foregroundEl = ref<HTMLElement | null>(null)

const {
  offsetX,
  isDragging,
  isArmedLeft,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  consumeSuppressedClick
} = useSwipeAction({
  allowRight: () => !props.isTrash && !props.isHidden && !props.isFlyingOut,
  allowLeft: () => props.isTrash && !props.isFlyingOut,
  onSwipeRight: () => {
    const el = foregroundEl.value
    const domRect = el?.getBoundingClientRect()
    if (!el || !domRect) return
    const width = el.offsetWidth
    const height = el.offsetHeight
    emit('swipeTrash', {
      id: props.memory.id,
      rect: {
        left: domRect.left + (domRect.width - width) / 2,
        top: domRect.top + (domRect.height - height) / 2,
        width,
        height,
        initialRotate: currentRotate.value
      }
    })
  },
  onSwipeLeft: () => emit('swipeRestore', props.memory.id)
})

const currentRotate = computed(() =>
  offsetX.value !== 0 ? Math.min(3.5, Math.max(-3.5, offsetX.value * 0.06)) : 0
)

function handleClick(event: MouseEvent): void {
  if (consumeSuppressedClick()) return
  emit('select', {
    id: props.memory.id,
    multi: event.metaKey || event.ctrlKey,
    range: event.shiftKey
  })
}
</script>

<template>
  <div
    :data-memory-id="memory.id"
    class="relative aspect-square w-full overflow-hidden rounded-xl transition-opacity duration-150"
    :class="props.isFlyingOut ? 'pointer-events-none scale-95 opacity-0' : 'hover:shadow-md'"
  >
    <!-- Restore Hint Backdrop (Trash view swipe-left only) -->
    <div
      v-if="props.isTrash && offsetX < -4"
      class="pointer-events-none absolute inset-0 flex items-center justify-end rounded-xl px-3 transition-colors duration-150"
      :class="isArmedLeft ? 'bg-emerald-600/85 text-white' : 'bg-emerald-500/18 text-emerald-700'"
    >
      <div class="flex flex-col items-center gap-1">
        <RotateCcw class="size-4" />
        <span class="text-[10px] font-semibold">Restore</span>
      </div>
    </div>

    <!-- Foreground Interactive Photo Card -->
    <div
      ref="foregroundEl"
      class="group relative h-full w-full cursor-pointer touch-pan-y overflow-hidden rounded-xl bg-neutral-100 focus-visible:outline-none"
      :class="isDragging ? '' : 'transition-transform duration-200 ease-out'"
      :style="{
        transform:
          offsetX !== 0
            ? `translateX(${offsetX}px) rotate(${currentRotate}deg) scale(1.02)`
            : undefined
      }"
      tabindex="0"
      role="button"
      :aria-pressed="props.selected"
      :aria-label="memory.filename"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @click="handleClick"
      @dblclick="emit('open', memory.id)"
      @contextmenu.prevent="
        emit('contextmenu', { id: memory.id, x: $event.clientX, y: $event.clientY })
      "
      @keydown.enter.prevent="emit('open', memory.id)"
    >
      <video
        v-if="memory.mediaType === 'video'"
        :src="`${memory.src}#t=0.5`"
        preload="metadata"
        muted
        playsinline
        draggable="false"
        class="pointer-events-none h-full w-full select-none object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
      <img
        v-else
        :src="memory.src"
        :alt="memory.filename"
        loading="lazy"
        draggable="false"
        class="h-full w-full select-none object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        @dragstart.prevent
      />

      <!-- Dark Frosted Glass Selected State (no outer border ring) -->
      <div
        class="pointer-events-none absolute inset-0 transition-all duration-200"
        :class="
          props.selected
            ? 'bg-neutral-950/32 backdrop-blur-[1.5px] opacity-100'
            : 'bg-gradient-to-t from-black/30 via-transparent to-black/10 opacity-0 group-hover:opacity-100'
        "
      />

      <!-- Small Selection Checkmark -->
      <button
        type="button"
        aria-label="Toggle selection"
        class="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full border transition-all duration-150"
        :class="
          props.selected
            ? 'border-white/90 bg-neutral-900/90 text-white opacity-100 shadow-sm backdrop-blur-md'
            : 'border-white/80 bg-black/25 text-transparent opacity-0 backdrop-blur-sm group-hover:opacity-100 hover:bg-black/40'
        "
        @click.stop="emit('select', { id: memory.id, multi: true, range: false })"
      >
        <Check class="size-3" :stroke-width="2.5" />
      </button>

      <!-- Bottom-Left Favorite Heart -->
      <button
        type="button"
        :aria-label="memory.isFavorite ? 'Remove favorite' : 'Favorite photo'"
        class="absolute bottom-2 left-2 flex size-6 items-center justify-center rounded-full transition-all duration-150"
        :class="
          memory.isFavorite
            ? 'text-rose-500 opacity-100 drop-shadow-sm'
            : 'text-white/95 opacity-0 drop-shadow-sm group-hover:opacity-100 hover:scale-110'
        "
        @click.stop="emit('toggleFavorite', memory.id)"
      >
        <Heart
          class="size-4"
          :fill="memory.isFavorite ? 'currentColor' : 'none'"
          :stroke-width="2"
        />
      </button>

      <!-- Video Duration Pill -->
      <span
        v-if="memory.mediaType === 'video'"
        class="tabular-nums pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm"
      >
        <Film class="size-2.5" />
        {{ memory.durationLabel ?? 'Video' }}
      </span>
    </div>
  </div>
</template>
