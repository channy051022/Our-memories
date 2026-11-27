<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowLeft,
  ArrowUpDown,
  CalendarDays,
  FolderPlus,
  Heart,
  LayoutGrid,
  List,
  Loader2,
  Minus,
  MoreHorizontal,
  PanelRight,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X
} from 'lucide-vue-next'
import { getRouteMeta } from '@/router'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const isActionMenuOpen = ref(false)
const menuWrapperEl = ref<HTMLElement | null>(null)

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

function handleDocumentClick(event: MouseEvent): void {
  if (!isActionMenuOpen.value) return
  if (menuWrapperEl.value && !menuWrapperEl.value.contains(event.target as Node)) {
    isActionMenuOpen.value = false
  }
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isActionMenuOpen.value) {
    isActionMenuOpen.value = false
  }
}

async function onBulkFavorites(): Promise<void> {
  isActionMenuOpen.value = false
  await store.bulkToggleFavorites()
}

function onOpenAddToAlbum(): void {
  isActionMenuOpen.value = false
  store.openAddToAlbumSheet()
}

function onOpenMoveToTrash(): void {
  isActionMenuOpen.value = false
  store.openTrashConfirm()
}

async function onRestoreSelected(): Promise<void> {
  isActionMenuOpen.value = false
  await store.restorePhotos([...store.selectedIds])
}

onMounted(() => {
  window.addEventListener('click', handleDocumentClick)
  window.addEventListener('keydown', handleEscape)
})

onBeforeUnmount(() => {
  window.removeEventListener('click', handleDocumentClick)
  window.removeEventListener('keydown', handleEscape)
})
</script>

<template>
  <header class="relative z-20 flex flex-wrap items-center justify-between gap-2.5 pb-3">
    <!-- Minimal Title + Back for Opened Album + Date Range -->
    <div class="flex min-w-0 items-center gap-2">
      <button
        v-if="store.activeSection === 'albums' && store.selectedAlbum"
        type="button"
        aria-label="Back to Albums"
        class="glass-pill flex size-7 shrink-0 items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-white hover:text-neutral-900"
        @click="store.selectAlbum(null)"
      >
        <ArrowLeft class="size-3.5" />
      </button>

      <div class="min-w-0">
        <h1 class="truncate text-[15px] font-semibold tracking-tight text-neutral-900">
          {{ store.selectedAlbum ? store.selectedAlbum.name : currentRoute.label }}
        </h1>
        <p class="tabular-nums text-[11.5px] text-neutral-600">
          {{ store.dateRangeLabel }}
        </p>
      </div>
    </div>

    <!-- Floating Translucent Toolbar Controls -->
    <div class="flex flex-wrap items-center gap-1.5">
      <!-- Selected Count + Single Three-Dot Action Menu (only when 1+ photos selected) -->
      <template v-if="store.selectedIds.length > 0">
        <div
          class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium text-neutral-800"
        >
          <span class="tabular-nums">{{ store.selectedIds.length }} selected</span>
          <button
            type="button"
            aria-label="Clear selection"
            class="flex size-4 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-900/10 hover:text-neutral-900"
            @click="store.clearSelection()"
          >
            <X class="size-3" />
          </button>
        </div>

        <div ref="menuWrapperEl" class="relative">
          <button
            type="button"
            aria-label="Selection actions"
            aria-haspopup="menu"
            :aria-expanded="isActionMenuOpen"
            :disabled="store.isMutating"
            class="flex size-8 items-center justify-center rounded-full bg-neutral-900 text-white shadow-xs transition-colors hover:bg-neutral-800 disabled:opacity-60"
            @click.stop="isActionMenuOpen = !isActionMenuOpen"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <MoreHorizontal v-else class="size-4" />
          </button>

          <Transition
            enter-active-class="transition duration-150 ease-out"
            enter-from-class="opacity-0 scale-95 -translate-y-1"
            enter-to-class="opacity-100 scale-100 translate-y-0"
            leave-active-class="transition duration-100 ease-in"
            leave-from-class="opacity-100 scale-100 translate-y-0"
            leave-to-class="opacity-0 scale-95 -translate-y-1"
          >
            <div
              v-if="isActionMenuOpen"
              role="menu"
              class="glass-dialog absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl p-1.5"
            >
              <button
                v-if="store.activeSection !== 'trash'"
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
                @click="onBulkFavorites"
              >
                <Heart
                  class="size-3.5"
                  :class="store.allSelectedAreFavorites ? 'text-neutral-600' : 'text-rose-500'"
                  :fill="store.allSelectedAreFavorites ? 'none' : 'currentColor'"
                />
                <span>
                  {{ store.allSelectedAreFavorites ? 'Remove from Favorites' : 'Add to Favorites' }}
                </span>
              </button>

              <button
                v-if="store.activeSection !== 'trash'"
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
                @click="onOpenAddToAlbum"
              >
                <FolderPlus class="size-3.5 text-neutral-600" />
                <span>Add to Album</span>
              </button>

              <div
                v-if="store.activeSection !== 'trash'"
                class="my-1 border-t border-neutral-900/8"
              />

              <button
                v-if="store.activeSection !== 'trash'"
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-red-600 transition-colors hover:bg-red-50"
                @click="onOpenMoveToTrash"
              >
                <Trash2 class="size-3.5" />
                <span>Move to Trash</span>
              </button>

              <button
                v-else
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/6"
                @click="onRestoreSelected"
              >
                <RotateCcw class="size-3.5 text-neutral-600" />
                <span>Restore from Trash</span>
              </button>
            </div>
          </Transition>
        </div>
      </template>

      <!-- Albums Page Add Album Action -->
      <button
        v-if="store.activeSection === 'albums' && !store.selectedAlbum"
        type="button"
        class="flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-3 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-neutral-800"
        @click="store.openCreateAlbumModal()"
      >
        <FolderPlus class="size-3.5" />
        <span>Add Album</span>
      </button>

      <!-- Normal View Controls (hidden only when viewing album folders grid) -->
      <template v-if="!(store.activeSection === 'albums' && !store.selectedAlbum)">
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

        <button
          v-if="store.activeSection !== 'videos'"
          type="button"
          class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-white"
          @click="store.cycleMediaFilter()"
        >
          <span>{{ filterLabel }}</span>
        </button>

        <button
          type="button"
          class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-white"
          @click="store.cycleSortMode()"
        >
          <ArrowUpDown class="size-3 text-neutral-500" />
          <span>{{ sortLabel }}</span>
        </button>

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
      </template>

      <!-- Import Button -->
      <button
        type="button"
        class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-white"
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
