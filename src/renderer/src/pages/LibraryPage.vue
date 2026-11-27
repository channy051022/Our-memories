<script setup lang="ts">
import { Heart, Trash2, X } from 'lucide-vue-next'
import PhotoGrid from '@/components/gallery/PhotoGrid.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

function clearFilters(): void {
  store.searchQuery = ''
  store.selectedAlbumId = null
  store.mediaFilter = 'all'
}

function handleBatchAlbum(event: Event): void {
  const albumId = (event.target as HTMLSelectElement).value
  if (!albumId || !store.selectedPhoto) return
  store.assignAlbum(store.selectedPhoto.id, albumId)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Multi-Select Action Bar -->
    <div
      v-if="store.selectedIds.length > 1"
      class="glass-pill flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[12px]"
    >
      <div class="flex items-center gap-2 font-medium text-neutral-800">
        <span class="tabular-nums">{{ store.selectedIds.length }} selected</span>
        <button
          type="button"
          aria-label="Clear selection"
          class="flex size-5 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-900/6 hover:text-neutral-800"
          @click="store.clearMultiSelection()"
        >
          <X class="size-3" />
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <select
          aria-label="Add selected to album"
          value=""
          class="h-7 rounded-full border border-neutral-900/10 bg-white px-2.5 text-[11.5px] font-medium text-neutral-700 focus:outline-none"
          @change="handleBatchAlbum"
        >
          <option value="" disabled>Add to Album…</option>
          <option v-for="album in store.albums" :key="album.id" :value="album.id">
            {{ album.name }}
          </option>
        </select>

        <button
          type="button"
          class="inline-flex h-7 items-center gap-1 rounded-full border border-neutral-900/10 bg-white px-2.5 text-[11.5px] font-medium text-neutral-700 hover:bg-neutral-50"
          @click="store.toggleFavoriteSelected()"
        >
          <Heart class="size-3 text-rose-500" />
          <span>Favorite</span>
        </button>

        <button
          v-if="store.selectedPhoto"
          type="button"
          class="inline-flex h-7 items-center gap-1 rounded-full border border-neutral-900/10 bg-white px-2.5 text-[11.5px] font-medium text-neutral-600 hover:text-red-600"
          @click="store.moveToTrash(store.selectedPhoto.id)"
        >
          <Trash2 class="size-3" />
          <span>Trash</span>
        </button>
      </div>
    </div>

    <!-- Compact Album Strip on Albums Section -->
    <div v-if="store.activeSection === 'albums'" class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      <button
        v-for="album in store.albumsWithLiveCounts"
        :key="album.id"
        type="button"
        class="group flex items-center gap-2.5 rounded-xl border p-1.5 text-left transition-all"
        :class="
          store.selectedAlbumId === album.id
            ? 'border-neutral-900/20 bg-neutral-900/5'
            : 'border-neutral-900/6 bg-white/70 hover:bg-white'
        "
        @click="store.selectAlbum(album.id)"
      >
        <img
          :src="album.coverSrc"
          :alt="album.name"
          class="size-10 shrink-0 rounded-lg object-cover"
        />
        <div class="min-w-0">
          <div class="truncate text-[12px] font-medium text-neutral-900">
            {{ album.name }}
          </div>
          <div class="tabular-nums text-[10.5px] text-neutral-400">
            {{ album.photoCount }}
          </div>
        </div>
      </button>
    </div>

    <!-- Main Photo Gallery -->
    <PhotoGrid
      :memories="store.visibleMemories"
      :selected-ids="store.selectedIds"
      :view-mode="store.viewMode"
      :columns="store.gridColumns"
      :group-by-date="store.groupByDate"
      @select="store.selectPhoto($event.id, { multi: $event.multi, range: $event.range })"
      @open="store.openViewer($event)"
      @toggle-favorite="store.toggleFavorite($event)"
      @clear-filters="clearFilters"
    />
  </div>
</template>
