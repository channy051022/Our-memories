<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Clock, Copy, Film, Folder, Heart, Images, Search, Trash2, X } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useMemoriesStore } from '@/stores/memories'
import type { NavSectionId } from '@/types/memory'

interface NavItem {
  id: NavSectionId
  label: string
  icon: Component
  count?: () => number
}

const store = useMemoriesStore()
const searchInputEl = ref<HTMLInputElement | null>(null)

const primaryNav: NavItem[] = [
  { id: 'library', label: 'Library', icon: Images, count: () => store.libraryCount },
  { id: 'albums', label: 'Albums', icon: Folder, count: () => store.albums.length },
  {
    id: 'recently-added',
    label: 'Recently Added',
    icon: Clock,
    count: () => store.recentlyAddedCount
  },
  { id: 'favorites', label: 'Favorites', icon: Heart, count: () => store.favoritesCount },
  { id: 'videos', label: 'Videos', icon: Film, count: () => store.videosCount }
]

const secondaryNav: NavItem[] = [
  { id: 'duplicates', label: 'Duplicates', icon: Copy, count: () => store.duplicatesCount },
  { id: 'trash', label: 'Trash', icon: Trash2, count: () => store.trashCount }
]

const storage = computed(() => store.storageSummary)

function onGlobalShortcut(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    searchInputEl.value?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onGlobalShortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalShortcut))
</script>

<template>
  <aside
    class="glass-sidebar flex h-full w-[212px] shrink-0 flex-col justify-between p-3.5 xl:w-[228px]"
    aria-label="Library navigation"
  >
    <div class="flex min-h-0 flex-1 flex-col gap-3">
      <!-- Brand Header -->
      <button
        type="button"
        class="flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
        @click="store.setActiveSection('library')"
      >
        <div
          class="flex size-7 shrink-0 items-center justify-center rounded-lg border border-neutral-900/10 bg-white text-neutral-900 shadow-xs"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="5" width="18" height="14" rx="3.5" />
            <circle cx="12" cy="12" r="3.2" />
          </svg>
        </div>
        <span class="truncate text-[13.5px] font-semibold tracking-tight text-neutral-900">
          Our Memories
        </span>
      </button>

      <!-- Sidebar Search Input -->
      <label class="relative flex items-center">
        <Search class="pointer-events-none absolute left-2.5 size-3.5 text-neutral-400" />
        <input
          ref="searchInputEl"
          v-model="store.searchQuery"
          type="text"
          placeholder="Search"
          aria-label="Search photos"
          class="h-8 w-full rounded-lg border border-neutral-900/8 bg-white/70 pl-8 pr-11 text-[12.5px] text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-neutral-900/20 focus:bg-white focus:outline-none"
        />
        <button
          v-if="store.searchQuery"
          type="button"
          aria-label="Clear search"
          class="absolute right-2 flex size-4 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-800"
          @click="store.searchQuery = ''"
        >
          <X class="size-3" />
        </button>
        <span
          v-else
          class="pointer-events-none absolute right-2 text-[10px] font-medium text-neutral-500"
        >
          ⌘K
        </span>
      </label>

      <!-- Navigation Lists -->
      <nav class="minimal-scroll flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto pr-0.5">
        <div class="flex flex-col gap-0.5">
          <button
            v-for="item in primaryNav"
            :key="item.id"
            type="button"
            class="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15"
            :class="
              store.activeSection === item.id && !store.selectedAlbumId
                ? 'bg-white text-neutral-900 shadow-xs ring-1 ring-neutral-900/6'
                : 'text-neutral-700 hover:bg-white/75 hover:text-neutral-900'
            "
            @click="store.setActiveSection(item.id)"
          >
            <span class="flex min-w-0 items-center gap-2">
              <component
                :is="item.icon"
                class="size-3.5 shrink-0"
                :class="
                  store.activeSection === item.id && !store.selectedAlbumId
                    ? 'text-neutral-900'
                    : 'text-neutral-500'
                "
                :stroke-width="1.9"
              />
              <span class="truncate">{{ item.label }}</span>
            </span>
            <span v-if="item.count" class="tabular-nums text-[11px] font-normal text-neutral-500">
              {{ item.count() }}
            </span>
          </button>
        </div>

        <!-- Secondary Utility Items -->
        <div class="flex flex-col gap-0.5 border-t border-neutral-900/8 pt-2.5">
          <button
            v-for="item in secondaryNav"
            :key="item.id"
            type="button"
            class="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15"
            :class="
              store.activeSection === item.id
                ? 'bg-white text-neutral-900 shadow-xs ring-1 ring-neutral-900/6'
                : 'text-neutral-700 hover:bg-white/75 hover:text-neutral-900'
            "
            @click="store.setActiveSection(item.id)"
          >
            <span class="flex min-w-0 items-center gap-2">
              <component
                :is="item.icon"
                class="size-3.5 shrink-0"
                :class="store.activeSection === item.id ? 'text-neutral-900' : 'text-neutral-500'"
                :stroke-width="1.9"
              />
              <span class="truncate">{{ item.label }}</span>
            </span>
            <span v-if="item.count" class="tabular-nums text-[11px] font-normal text-neutral-500">
              {{ item.count() }}
            </span>
          </button>
        </div>

        <!-- Quick Albums List -->
        <div class="flex flex-col gap-0.5 border-t border-neutral-900/8 pt-2.5">
          <div class="px-2.5 pb-1 text-[10.5px] font-medium text-neutral-500">Albums</div>
          <button
            v-for="album in store.albumsWithLiveCounts"
            :key="album.id"
            type="button"
            class="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150"
            :class="
              store.selectedAlbumId === album.id
                ? 'bg-white text-neutral-900 shadow-xs ring-1 ring-neutral-900/6'
                : 'text-neutral-700 hover:bg-white/75 hover:text-neutral-900'
            "
            @click="
              () => {
                store.setActiveSection('albums')
                store.selectAlbum(album.id)
              }
            "
          >
            <span class="flex min-w-0 items-center gap-2">
              <span class="size-2 shrink-0 rounded-full bg-neutral-400" />
              <span class="truncate">{{ album.name }}</span>
            </span>
            <span class="tabular-nums text-[10.5px] font-normal text-neutral-500">
              {{ album.photoCount }}
            </span>
          </button>
        </div>
      </nav>
    </div>

    <!-- Compact Bottom Storage Pill -->
    <div class="mt-2 rounded-xl border border-neutral-900/6 bg-white/80 p-2.5">
      <div class="h-1 w-full overflow-hidden rounded-full bg-neutral-900/12">
        <div
          class="h-full rounded-full bg-neutral-800 transition-all duration-300"
          :style="{ width: `${storage.percent}%` }"
        />
      </div>
      <div class="mt-1.5 flex items-center justify-between text-[10.5px] text-neutral-600">
        <span class="tabular-nums">{{ storage.usedLabel }} of {{ storage.totalLabel }}</span>
        <span class="tabular-nums">{{ storage.percent }}%</span>
      </div>
    </div>
  </aside>
</template>
