<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { FolderPlus, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isImportModalOpen) {
    store.closeImportPlaceholder()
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
      v-if="store.isImportModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
      @click.self="store.closeImportPlaceholder()"
    >
      <div class="glass-dialog w-full max-w-sm rounded-2xl p-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800"
            >
              <FolderPlus class="size-4" />
            </div>
            <h2 id="import-dialog-title" class="text-[13.5px] font-semibold text-neutral-900">
              Import Photos
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800"
            @click="store.closeImportPlaceholder()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <p class="mt-3 text-[12px] leading-relaxed text-neutral-600">
          Folder import is not connected yet. The library currently previews local sample media.
        </p>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="h-8 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white hover:bg-neutral-800"
            @click="store.closeImportPlaceholder()"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
