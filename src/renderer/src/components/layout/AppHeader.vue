<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowUpDown,
  CalendarDays,
  LayoutGrid,
  List,
  Minus,
  PanelRight,
  Plus,
  Upload,
  X
} from 'lucide-vue-next'
import { getRouteMeta } from '@/router'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const currentRoute = computed(() => getRouteMeta(store.activeSection))

const filterLabel = computed(() => {
  if (store.mediaFilter === 'photo') return 'Photos'
  if (store.mediaFilter === 'video') return 'Videos'
  return 'All Photos'
})

const sortLabel = computed(() => {
  if (store.sortBy === 'oldest') return 'Oldest'
  if (store.sortBy === 'name') return 'Name'
  return 'Newest'
})
</script>

<template>
  <header class="flex flex-wrap items-center justify-between gap-2.5 pb-3">
    <!-- Minimal Title + Date Range -->
    <div class="flex min-w-0 items-center gap-2.5">
      <div class="min-w-0">
        <h1 class="truncate text-[15px] font-semibold tracking-tight text-neutral-900">
          {{ store.selectedAlbum ? store.selectedAlbum.name : currentRoute.label }}
        </h1>
        <p class="tabular-nums text-[11.5px] text-neutral-600">
          {{ store.dateRangeLabel }}
        </p>
      </div>

      <button
        v-if="store.selectedAlbum"
        type="button"
        class="inline-flex items-center gap-1 rounded-full border border-neutral-900/10 bg-neutral-100/90 px-2 py-0.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-200/70"
        @click="store.selectAlbum(null)"
      >
        <span>Clear</span>
        <X class="size-3" />
      </button>
    </div>

    <!-- Floating Translucent Toolbar Controls -->
    <div class="flex flex-wrap items-center gap-1.5">
      <!-- Column Zoom Controls -->
      <div
        v-if="store.viewMode === 'grid'"
        class="glass-pill flex h-8 items-center rounded-full px-1"
      >
        <button
          type="button"
          aria-label="Larger thumbnails"
          :disabled="store.gridColumns <= 2"
          class="flex size-6 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-900/6 disabled:opacity-35"
          @click="store.adjustColumns(-1)"
        >
          <Minus class="size-3.5" />
        </button>
        <button
          type="button"
          aria-label="Smaller thumbnails"
          :disabled="store.gridColumns >= 5"
          class="flex size-6 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-900/6 disabled:opacity-35"
          @click="store.adjustColumns(1)"
        >
          <Plus class="size-3.5" />
        </button>
      </div>

      <!-- Media Filter Pill -->
      <button
        v-if="store.activeSection !== 'videos'"
        type="button"
        class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-white"
        @click="store.cycleMediaFilter()"
      >
        <span>{{ filterLabel }}</span>
      </button>

      <!-- Sort Pill -->
      <button
        type="button"
        class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-white"
        @click="store.cycleSortMode()"
      >
        <ArrowUpDown class="size-3 text-neutral-500" />
        <span>{{ sortLabel }}</span>
      </button>

      <!-- Date Grouping + View Mode Pill Group -->
      <div class="glass-pill flex h-8 items-center gap-0.5 rounded-full px-1">
        <button
          type="button"
          aria-label="Group by date"
          :title="store.groupByDate ? 'Flat grid' : 'Group by month'"
          class="flex size-6 items-center justify-center rounded-full transition-colors"
          :class="
            store.groupByDate
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:bg-neutral-900/6'
          "
          @click="store.groupByDate = !store.groupByDate"
        >
          <CalendarDays class="size-3.5" />
        </button>

        <button
          type="button"
          aria-label="Grid view"
          class="flex size-6 items-center justify-center rounded-full transition-colors"
          :class="
            store.viewMode === 'grid'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:bg-neutral-900/6'
          "
          @click="store.viewMode = 'grid'"
        >
          <LayoutGrid class="size-3.5" />
        </button>

        <button
          type="button"
          aria-label="List view"
          class="flex size-6 items-center justify-center rounded-full transition-colors"
          :class="
            store.viewMode === 'list'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:bg-neutral-900/6'
          "
          @click="store.viewMode = 'list'"
        >
          <List class="size-3.5" />
        </button>
      </div>

      <!-- Import Button -->
      <button
        type="button"
        class="flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-3 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-neutral-800"
        @click="store.openImportPlaceholder()"
      >
        <Upload class="size-3.5" />
        <span>Import</span>
      </button>

      <!-- Details Panel Toggle -->
      <button
        type="button"
        :aria-label="store.isDetailsOpen ? 'Hide details' : 'Show details'"
        class="glass-pill flex size-8 items-center justify-center rounded-full transition-colors hover:bg-white"
        :class="
          store.isDetailsOpen ? 'text-neutral-900 ring-1 ring-neutral-900/15' : 'text-neutral-500'
        "
        @click="store.toggleDetailsPanel()"
      >
        <PanelRight class="size-3.5" />
      </button>
    </div>
  </header>
</template>
