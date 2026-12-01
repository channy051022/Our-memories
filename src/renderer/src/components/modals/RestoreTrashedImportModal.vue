<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { Loader2, RotateCcw, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const prompt = computed(() => store.restoreImportPrompt)
const items = computed(() => prompt.value?.items ?? [])

const countLabel = computed(() => {
  const n = items.value.length
  return `${n} ${n === 1 ? 'item' : 'items'}`
})

const singleFilename = computed(() => (items.value.length === 1 ? items.value[0].filename : ''))

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && prompt.value && !store.isMutating) {
    store.closeRestoreImportPrompt()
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
      v-if="prompt"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-import-title"
      @click.self="!store.isMutating && store.closeRestoreImportPrompt()"
    >
      <div class="glass-dialog w-full max-w-sm rounded-2xl p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800"
            >
              <RotateCcw class="size-4" />
            </div>
            <h2 id="restore-import-title" class="text-[13.5px] font-semibold text-neutral-900">
              {{
                items.length === 1
                  ? 'Already in Trash — Restore?'
                  : `${countLabel} Already in Trash`
              }}
            </h2>
          </div>

          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeRestoreImportPrompt()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <p v-if="items.length === 1" class="mt-3 text-[12px] leading-relaxed text-neutral-600">
          <span class="font-semibold text-neutral-900">“{{ singleFilename }}”</span> is currently in
          Trash. Do you want to restore it back to your library?
        </p>

        <p v-else class="mt-3 text-[12px] leading-relaxed text-neutral-600">
          {{ countLabel }} you selected are currently in Trash. Do you want to restore them back to
          your library?
        </p>

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :disabled="store.isMutating"
            class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
            @click="store.closeRestoreImportPrompt()"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
            @click="store.confirmRestoreFromImportPrompt()"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <span>Restore</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
