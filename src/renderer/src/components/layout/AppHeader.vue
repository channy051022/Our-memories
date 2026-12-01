<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowLeft,
  ArrowUpDown,
  CalendarDays,
  EyeOff,
  FolderPlus,
  Heart,
  KeyRound,
  LayoutGrid,
  List,
  Lock,
  Minus,
  PanelRight,
  Play,
  Plus,
  Trash2,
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

function handleAlbumsTitleDblClick(): void {
  if (store.activeSection === 'albums' && !store.selectedAlbum) {
    store.revealAlbumsLock()
  }
}
</script>

<template>
  <header class="relative z-20 flex flex-wrap items-center justify-between gap-2.5 pb-3">
    <!-- Minimal Title + Back for Opened Album/Vault + Date Range -->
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

      <button
        v-else-if="store.activeSection === 'hidden'"
        type="button"
        aria-label="Lock and return to Albums"
        class="glass-pill flex size-7 shrink-0 items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-white hover:text-neutral-900"
        @click="store.lockVault(true)"
      >
        <ArrowLeft class="size-3.5" />
      </button>

      <div class="min-w-0">
        <div class="flex items-center gap-1.5">
          <h1
            class="truncate text-[15px] font-semibold tracking-tight text-neutral-900"
            :class="store.activeSection === 'albums' && !store.selectedAlbum ? 'select-none' : ''"
            @dblclick="handleAlbumsTitleDblClick"
          >
            {{ store.selectedAlbum ? store.selectedAlbum.name : currentRoute.label }}
          </h1>

          <!-- Secret Lock Icon (only shown after double-clicking Albums text) -->
          <Transition
            enter-active-class="transition duration-150 ease-out"
            enter-from-class="scale-75 opacity-0"
            enter-to-class="scale-100 opacity-100"
            leave-active-class="transition duration-100 ease-in"
            leave-from-class="scale-100 opacity-100"
            leave-to-class="scale-75 opacity-0"
          >
            <button
              v-if="
                store.isAlbumsLockVisible &&
                store.activeSection === 'albums' &&
                !store.selectedAlbum
              "
              type="button"
              aria-label="Open Hidden Vault"
              title="Open Hidden Vault"
              class="-mt-1 flex size-6 shrink-0 items-center justify-center rounded-full border border-neutral-900/12 bg-white/85 text-neutral-700 shadow-xs backdrop-blur-md transition-all hover:scale-105 hover:bg-white hover:text-neutral-900"
              @click="store.openVaultPasscodeModal()"
            >
              <Lock class="size-3" />
            </button>
          </Transition>
        </div>
        <p class="tabular-nums text-[11.5px] text-neutral-600">
          {{ store.dateRangeLabel }}
        </p>
      </div>
    </div>

    <!-- Floating Translucent Toolbar Controls -->
    <div class="flex flex-wrap items-center gap-1.5">
      <!-- Selected Count Pill (right-click any selected image/video for actions) -->
      <div
        v-if="store.selectedIds.length > 0"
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
            aria-label="Zoom out (smaller thumbnails)"
            title="Zoom out"
            :disabled="store.gridColumns >= 5"
            class="flex size-6 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-900/6 disabled:opacity-35"
            @click="store.adjustColumns(1)"
          >
            <Minus class="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom in (larger thumbnails)"
            title="Zoom in"
            :disabled="store.gridColumns <= 2"
            class="flex size-6 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-900/6 disabled:opacity-35"
            @click="store.adjustColumns(-1)"
          >
            <Plus class="size-3.5" />
          </button>
        </div>

        <button
          v-if="store.activeSection === 'hidden'"
          type="button"
          class="flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors"
          :class="
            store.hiddenFavoritesOnly
              ? 'bg-neutral-900 text-white shadow-xs hover:bg-neutral-800'
              : 'glass-pill text-neutral-700 hover:bg-white'
          "
          @click="store.toggleHiddenFavoritesFilter()"
        >
          <Heart
            class="size-3.5"
            :class="store.hiddenFavoritesOnly ? 'text-rose-400' : 'text-rose-500'"
            :fill="store.hiddenFavoritesOnly ? 'currentColor' : 'none'"
          />
          <span>Favorites</span>
          <span
            class="tabular-nums text-[11px]"
            :class="store.hiddenFavoritesOnly ? 'text-white/75' : 'text-neutral-500'"
          >
            {{ store.hiddenFavoritesCount }}
          </span>
        </button>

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

      <!-- Slideshow Trigger (Library & Opened Album) -->
      <button
        v-if="
          (store.activeSection === 'library' ||
            (store.activeSection === 'albums' && Boolean(store.selectedAlbum))) &&
          store.visibleMemories.length > 0
        "
        type="button"
        class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-white"
        @click="store.startSlideshow()"
      >
        <Play class="size-3 fill-current" />
        <span>Slideshow</span>
      </button>

      <!-- Hidden Vault Controls OR Regular Import Button -->
      <template v-if="store.activeSection === 'hidden'">
        <button
          type="button"
          class="flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-3 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-neutral-800"
          @click="store.openAddHiddenModal()"
        >
          <EyeOff class="size-3.5" />
          <span>Hide Media</span>
        </button>

        <button
          type="button"
          aria-label="Change Vault Passcode"
          title="Change Passcode"
          class="glass-pill flex size-8 items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-white hover:text-neutral-900"
          @click="store.openChangePasscodeModal()"
        >
          <KeyRound class="size-3.5" />
        </button>

        <button
          type="button"
          class="glass-pill flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-white"
          @click="store.lockVault(true)"
        >
          <Lock class="size-3.5" />
          <span>Lock</span>
        </button>
      </template>

      <template v-else-if="store.activeSection === 'trash'">
        <button
          type="button"
          title="Click to adjust Trash size limit"
          class="glass-pill tabular-nums flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors hover:bg-white"
          :class="
            store.trashUsageSummary.isOverLimit
              ? 'text-red-600'
              : store.trashUsageSummary.isNearLimit
                ? 'text-amber-600'
                : 'text-neutral-700'
          "
          @click="store.cycleTrashLimit()"
        >
          <span>
            Trash: {{ store.trashUsageSummary.usedLabel }} /
            {{ store.trashUsageSummary.limitLabel }}
          </span>
        </button>

        <button
          v-if="store.trashCount > 0"
          type="button"
          class="flex h-8 items-center gap-1.5 rounded-full bg-red-600 px-3 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-red-700"
          @click="
            store.openTrashLimitPrompt(
              store.visibleMemories.map((item) => item.id),
              'permanent'
            )
          "
        >
          <Trash2 class="size-3.5" />
          <span>Empty Trash</span>
        </button>
      </template>

      <button
        v-else-if="store.activeSection !== 'duplicates'"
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
