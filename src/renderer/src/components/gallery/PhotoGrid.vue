<script setup lang="ts">
import { computed } from 'vue'
import { CopyCheck, EyeOff, Film, Heart, ImageOff, Upload } from 'lucide-vue-next'
import PhotoCard from '@/components/gallery/PhotoCard.vue'
import type { FlyRect, MemoryItem, ViewMode } from '@/types/memory'

interface Props {
  memories: MemoryItem[]
  selectedIds: string[]
  flyingIds?: string[]
  isTrash?: boolean
  isHidden?: boolean
  isDuplicates?: boolean
  viewMode?: ViewMode
  columns?: number
  groupByDate?: boolean
  hasFilters?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  flyingIds: () => [],
  isTrash: false,
  isHidden: false,
  isDuplicates: false,
  viewMode: 'grid',
  columns: 4,
  groupByDate: false,
  hasFilters: false
})

const emit = defineEmits<{
  select: [payload: { id: string; multi: boolean; range: boolean }]
  open: [id: string]
  toggleFavorite: [id: string]
  swipeTrash: [payload: { id: string; rect: FlyRect }]
  swipeRestore: [id: string]
  contextmenu: [payload: { id: string; x: number; y: number }]
  clearFilters: []
  requestImport: []
  requestAddHidden: []
}>()

interface DateGroup {
  label: string
  items: MemoryItem[]
}

const gridColumnsClass = computed(() => {
  switch (props.columns) {
    case 2:
      return 'grid-cols-2'
    case 3:
      return 'grid-cols-2 sm:grid-cols-3'
    case 5:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
    case 4:
    default:
      return 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
  }
})

const groupedMemories = computed<DateGroup[]>(() => {
  if (!props.groupByDate) {
    return [{ label: '', items: props.memories }]
  }
  const map = new Map<string, MemoryItem[]>()
  for (const item of props.memories) {
    const label = new Date(item.capturedAt).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    })
    const existing = map.get(label) ?? []
    existing.push(item)
    map.set(label, existing)
  }
  return Array.from(map.entries()).map(([label, items]) => ({ label, items }))
})
</script>

<template>
  <div v-if="memories.length > 0" class="flex flex-col gap-5 py-1 pb-5">
    <section
      v-for="group in groupedMemories"
      :key="group.label || 'all'"
      class="flex flex-col gap-2.5"
    >
      <div v-if="group.label" class="flex items-baseline gap-2 px-1.5 pt-1">
        <h2 class="text-[12.5px] font-semibold text-neutral-800">{{ group.label }}</h2>
        <span class="tabular-nums text-[11px] text-neutral-400">{{ group.items.length }}</span>
      </div>

      <!-- Grid Mode -->
      <div v-if="viewMode === 'grid'" class="grid gap-3 p-1.5" :class="gridColumnsClass">
        <PhotoCard
          v-for="item in group.items"
          :key="item.id"
          :memory="item"
          :selected="selectedIds.includes(item.id)"
          :is-trash="props.isTrash"
          :is-hidden="props.isHidden"
          :is-flying-out="props.flyingIds.includes(item.id)"
          @select="emit('select', $event)"
          @open="emit('open', $event)"
          @toggle-favorite="emit('toggleFavorite', $event)"
          @swipe-trash="emit('swipeTrash', $event)"
          @swipe-restore="emit('swipeRestore', $event)"
          @contextmenu="emit('contextmenu', $event)"
        />
      </div>

      <!-- Minimal List Mode -->
      <div
        v-else
        class="flex flex-col divide-y divide-neutral-900/5 rounded-xl border border-neutral-900/6 bg-white/75"
      >
        <div
          v-for="item in group.items"
          :key="item.id"
          :data-memory-id="item.id"
          role="button"
          tabindex="0"
          class="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 transition-colors first:rounded-t-xl last:rounded-b-xl"
          :class="selectedIds.includes(item.id) ? 'bg-neutral-900/6' : 'hover:bg-neutral-900/3'"
          @click="
            emit('select', {
              id: item.id,
              multi: $event.metaKey || $event.ctrlKey,
              range: $event.shiftKey
            })
          "
          @dblclick="emit('open', item.id)"
          @contextmenu.prevent="
            emit('contextmenu', { id: item.id, x: $event.clientX, y: $event.clientY })
          "
          @keydown.enter.prevent="emit('open', item.id)"
        >
          <div class="flex min-w-0 items-center gap-3">
            <video
              v-if="item.mediaType === 'video'"
              :src="`${item.src}#t=0.5`"
              preload="metadata"
              muted
              playsinline
              class="size-10 shrink-0 rounded-lg bg-neutral-200 object-cover"
            />
            <img
              v-else
              :src="item.src"
              :alt="item.filename"
              class="size-10 shrink-0 rounded-lg object-cover"
            />
            <div class="min-w-0">
              <div class="truncate text-[12.5px] font-medium text-neutral-900">
                {{ item.filename }}
              </div>
              <div class="flex items-center gap-2 text-[11px] text-neutral-500">
                <span>{{ item.capturedDateLabel }}</span>
                <span>·</span>
                <span>{{ item.albumName }}</span>
              </div>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-4">
            <span
              v-if="item.mediaType === 'video'"
              class="inline-flex items-center gap-1 text-[11px] text-neutral-500"
            >
              <Film class="size-3" />
              {{ item.durationLabel }}
            </span>
            <span class="tabular-nums hidden text-[11px] text-neutral-500 sm:inline">
              {{ item.dimensions }}
            </span>
            <span class="tabular-nums hidden text-[11px] text-neutral-500 md:inline">
              {{ item.fileSizeLabel }}
            </span>
            <button
              type="button"
              :aria-label="item.isFavorite ? 'Remove favorite' : 'Favorite photo'"
              class="flex size-7 items-center justify-center rounded-full transition-colors hover:bg-neutral-900/6"
              :class="item.isFavorite ? 'text-rose-500' : 'text-neutral-400'"
              @click.stop="emit('toggleFavorite', item.id)"
            >
              <Heart class="size-3.5" :fill="item.isFavorite ? 'currentColor' : 'none'" />
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>

  <!-- Clean Empty State -->
  <div v-else class="flex h-72 flex-col items-center justify-center gap-2.5 text-center">
    <CopyCheck v-if="isDuplicates && !hasFilters" class="size-7 text-emerald-500/80" />
    <EyeOff v-else-if="isHidden" class="size-7 text-neutral-300" />
    <ImageOff v-else class="size-7 text-neutral-300" />
    <p class="text-[13px] font-medium text-neutral-600">
      {{
        hasFilters
          ? 'No matching items'
          : isDuplicates
            ? 'No duplicate images or videos'
            : isHidden
              ? 'No hidden photos or videos yet'
              : 'No images or videos yet'
      }}
    </p>
    <p v-if="isDuplicates && !hasFilters" class="text-[11.5px] text-neutral-500">
      Identical photos and videos are detected automatically when imported.
    </p>
    <button
      v-if="hasFilters"
      type="button"
      class="rounded-full border border-neutral-900/10 bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-neutral-700 hover:bg-neutral-50"
      @click="emit('clearFilters')"
    >
      Clear filters
    </button>
    <button
      v-else-if="isHidden"
      type="button"
      class="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-neutral-800"
      @click="emit('requestAddHidden')"
    >
      <EyeOff class="size-3.5" />
      <span>Hide Photos or Import</span>
    </button>
    <button
      v-else-if="!isTrash && !isDuplicates"
      type="button"
      class="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-neutral-800"
      @click="emit('requestImport')"
    >
      <Upload class="size-3.5" />
      <span>Import Images &amp; Videos</span>
    </button>
  </div>
</template>
