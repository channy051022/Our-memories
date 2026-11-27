<script setup lang="ts">
import { Check, Film, Heart } from 'lucide-vue-next'
import type { MemoryItem } from '@/types/memory'

interface Props {
  memory: MemoryItem
  selected?: boolean
  multiCount?: number
}

const props = withDefaults(defineProps<Props>(), {
  selected: false,
  multiCount: 1
})

const emit = defineEmits<{
  select: [payload: { id: string; multi: boolean; range: boolean }]
  open: [id: string]
  toggleFavorite: [id: string]
}>()

function handleClick(event: MouseEvent): void {
  emit('select', {
    id: props.memory.id,
    multi: event.metaKey || event.ctrlKey,
    range: event.shiftKey
  })
}
</script>

<template>
  <div
    class="group relative aspect-square w-full cursor-pointer overflow-hidden rounded-xl bg-neutral-100 transition-all duration-200 focus-visible:outline-none"
    :class="
      props.selected
        ? 'ring-2 ring-neutral-900 ring-offset-2 ring-offset-white/90'
        : 'hover:shadow-md'
    "
    tabindex="0"
    role="button"
    :aria-pressed="props.selected"
    :aria-label="memory.filename"
    @click="handleClick"
    @dblclick="emit('open', memory.id)"
    @keydown.enter.prevent="emit('open', memory.id)"
  >
    <img
      :src="memory.src"
      :alt="memory.filename"
      loading="lazy"
      class="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
    />

    <!-- Subtle bottom gradient only on hover -->
    <div
      class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
    />

    <!-- Multi-select Checkbox Indicator -->
    <button
      type="button"
      aria-label="Select photo"
      class="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full border transition-all duration-150"
      :class="
        props.selected
          ? 'border-neutral-900 bg-neutral-900 text-white opacity-100 shadow-xs'
          : 'border-white/80 bg-black/20 text-transparent opacity-0 backdrop-blur-sm group-hover:opacity-100 hover:bg-black/35'
      "
      @click.stop="emit('select', { id: memory.id, multi: true, range: false })"
    >
      <Check class="size-3" :stroke-width="2.5" />
    </button>

    <!-- Bottom-Left Favorite Heart (matches screenshot) -->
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
      <Heart class="size-4" :fill="memory.isFavorite ? 'currentColor' : 'none'" :stroke-width="2" />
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
</template>
