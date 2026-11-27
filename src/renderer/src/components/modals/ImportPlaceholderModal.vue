<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { FileImage, FolderOpen, Loader2, Upload, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isImportModalOpen && !store.isMutating) {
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
      @click.self="!store.isMutating && store.closeImportPlaceholder()"
    >
      <div class="glass-dialog w-full max-w-md rounded-2xl p-5">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800"
            >
              <Upload class="size-4" />
            </div>
            <h2 id="import-dialog-title" class="text-[14px] font-semibold text-neutral-900">
              Import Images &amp; Videos
            </h2>
          </div>
          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeImportPlaceholder()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            :disabled="store.isMutating"
            class="flex flex-col items-center gap-2 rounded-2xl border border-neutral-900/10 bg-white/85 px-3 py-4 text-center transition-all hover:border-neutral-900/25 hover:bg-white disabled:opacity-50"
            @click="store.importFiles()"
          >
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-neutral-900/6 text-neutral-800"
            >
              <Loader2 v-if="store.isMutating" class="size-5 animate-spin" />
              <FileImage v-else class="size-5" />
            </div>
            <div>
              <div class="text-[12.5px] font-semibold text-neutral-900">Select Files</div>
              <div class="mt-0.5 text-[11px] text-neutral-500">Images or videos</div>
            </div>
          </button>

          <button
            type="button"
            :disabled="store.isMutating"
            class="flex flex-col items-center gap-2 rounded-2xl border border-neutral-900/10 bg-white/85 px-3 py-4 text-center transition-all hover:border-neutral-900/25 hover:bg-white disabled:opacity-50"
            @click="store.importFolder()"
          >
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-neutral-900/6 text-neutral-800"
            >
              <Loader2 v-if="store.isMutating" class="size-5 animate-spin" />
              <FolderOpen v-else class="size-5" />
            </div>
            <div>
              <div class="text-[12.5px] font-semibold text-neutral-900">Select Folder</div>
              <div class="mt-0.5 text-[11px] text-neutral-500">Include subfolders</div>
            </div>
          </button>
        </div>

        <p class="mt-3.5 text-center text-[11px] text-neutral-500">
          JPG, PNG, WebP, GIF, AVIF, MP4, MOV, WebM, MKV · Or drag and drop anywhere
        </p>
      </div>
    </div>
  </Transition>
</template>
