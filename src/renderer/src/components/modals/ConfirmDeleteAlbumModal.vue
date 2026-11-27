<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { Loader2, Trash2, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const targetAlbum = computed(
  () => store.albums.find((a) => a.id === store.albumActionTargetId) ?? null
)

async function handleDelete(): Promise<void> {
  if (!targetAlbum.value) return
  await store.deleteAlbum(targetAlbum.value.id)
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isDeleteAlbumModalOpen && !store.isMutating) {
    store.closeDeleteAlbumModal()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-100 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="store.isDeleteAlbumModalOpen && targetAlbum"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-album-title"
      @click.self="!store.isMutating && store.closeDeleteAlbumModal()"
    >
      <div class="glass-dialog w-full max-w-sm rounded-2xl p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="flex size-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <Trash2 class="size-4" />
            </div>
            <h2 id="delete-album-title" class="text-[13.5px] font-semibold text-neutral-900">
              Delete “{{ targetAlbum.name }}”?
            </h2>
          </div>

          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeDeleteAlbumModal()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <p class="mt-3 text-[12px] leading-relaxed text-neutral-600">
          This removes the album folder only. All photos and videos inside stay safe in your Library
          and on your computer.
        </p>

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :disabled="store.isMutating"
            class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
            @click="store.closeDeleteAlbumModal()"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full bg-red-600 px-4 text-[12px] font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            @click="handleDelete"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <span>Delete Album</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
