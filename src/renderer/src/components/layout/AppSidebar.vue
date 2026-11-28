<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Clock, Copy, Film, Folder, Heart, Images, Search, Trash2, X } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useMemoriesStore } from '@/stores/memories'
import brandLogo from '@/images/Glassy Camera Gallery Icon.png'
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
    class="glass-sidebar flex h-full w-[212px] shrink-0 flex-col justify-between py-3.5 xl:w-[228px]"
    aria-label="Library navigation"
  >
    <div class="flex min-h-0 flex-1 flex-col gap-3">
      <!-- Brand Header -->
      <button
        type="button"
        class="flex w-full items-center gap-2.5 rounded-none px-3.5 py-1.5 text-left transition-colors hover:bg-white/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/20"
        @click="store.setActiveSection('library')"
      >
        <img
          :src="brandLogo"
          alt="Our Memories"
          class="size-8 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(15,23,42,0.12)]"
        />
        <span class="truncate text-[13.5px] font-semibold tracking-tight text-neutral-900">
          Our Memories
        </span>
      </button>

      <!-- Sidebar Search Input -->
      <div class="px-3.5">
        <label class="relative flex items-center">
          <Search class="pointer-events-none absolute left-2.5 size-3.5 text-neutral-400" />
          <input
            ref="searchInputEl"
            v-model="store.searchQuery"
            type="text"
            placeholder="Search"
            aria-label="Search photos"
            class="h-8 w-full rounded-lg border border-neutral-900/8 bg-white/75 pl-8 pr-11 text-[12.5px] text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-neutral-900/20 focus:bg-white focus:outline-none"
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
      </div>

      <!-- Navigation Lists (flush square hover/active without border-radius) -->
      <nav class="minimal-scroll flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto">
        <div class="flex flex-col gap-0.5">
          <button
            v-for="item in primaryNav"
            :key="item.id"
            type="button"
            class="flex w-full items-center justify-between rounded-none px-4 py-1.5 text-[12.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/15"
            :class="
              store.activeSection === item.id && !store.selectedAlbumId
                ? 'bg-white text-neutral-900 shadow-2xs'
                : 'text-neutral-700 hover:bg-white/75 hover:text-neutral-900'
            "
            @click="store.setActiveSection(item.id)"
            @dblclick="item.id === 'albums' && !store.selectedAlbumId && store.revealAlbumsLock()"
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
            class="flex w-full items-center justify-between rounded-none px-4 py-1.5 text-[12.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/15"
            :class="
              store.activeSection === item.id
                ? 'bg-white text-neutral-900 shadow-2xs'
                : 'text-neutral-700 hover:bg-white/75 hover:text-neutral-900'
            "
            @click="store.setActiveSection(item.id)"
            @dblclick="item.id === 'albums' && !store.selectedAlbumId && store.revealAlbumsLock()"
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
      </nav>
    </div>

    <!-- Compact Bottom Storage Pill -->
    <div class="mt-2 px-3.5">
      <div class="rounded-xl border border-neutral-900/6 bg-white/80 p-2.5">
        <div class="flex items-center justify-between text-[11px] text-neutral-700">
          <span class="font-medium">Library Size</span>
          <span class="tabular-nums font-semibold text-neutral-900">{{ storage.usedLabel }}</span>
        </div>
        <div class="mt-0.5 text-[10.5px] text-neutral-500">
          <span class="tabular-nums">{{ storage.itemCount }}</span>
          {{ storage.itemCount === 1 ? 'imported item' : 'imported items' }}
        </div>
      </div>
    </div>
  </aside>
</template>
