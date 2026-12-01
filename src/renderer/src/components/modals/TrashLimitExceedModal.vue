<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-vue-next'
import { formatStorageBytes } from '@/lib/utils'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const prompt = computed(() => store.trashLimitPrompt)
const isExceededMode = computed(() => prompt.value?.mode === 'exceeded')

const countLabel = computed(() => {
  const n = prompt.value?.photoIds.length ?? 0
  return `${n} ${n === 1 ? 'item' : 'items'}`
})

const incomingLabel = computed(() => formatStorageBytes(prompt.value?.incomingBytes ?? 0))
const projectedLabel = computed(() =>
  formatStorageBytes((prompt.value?.currentTrashBytes ?? 0) + (prompt.value?.incomingBytes ?? 0))
)
const limitLabel = computed(() => formatStorageBytes(prompt.value?.limitBytes ?? 0))

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && prompt.value && !store.isMutating) {
    store.closeTrashLimitPrompt()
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
      aria-labelledby="trash-limit-title"
      @click.self="!store.isMutating && store.closeTrashLimitPrompt()"
    >
      <div class="glass-dialog w-full max-w-sm rounded-2xl p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-lg"
              :class="isExceededMode ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'"
            >
              <AlertTriangle v-if="isExceededMode" class="size-4" />
              <Trash2 v-else class="size-4" />
            </div>
            <h2 id="trash-limit-title" class="text-[13.5px] font-semibold text-neutral-900">
              {{
                isExceededMode ? 'Trash Size Limit Exceeded' : `Delete ${countLabel} Permanently?`
              }}
            </h2>
          </div>

          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeTrashLimitPrompt()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <p v-if="isExceededMode" class="mt-3 text-[12px] leading-relaxed text-neutral-700">
          Moving {{ countLabel }} ({{ incomingLabel }}) will bring Trash to
          <span class="font-semibold text-neutral-900">{{ projectedLabel }}</span>, exceeding your
          <span class="font-semibold text-neutral-900">{{ limitLabel }}</span> Trash limit. Do you
          want to delete {{ prompt.photoIds.length === 1 ? 'it' : 'them' }} permanently?
        </p>

        <p v-else class="mt-3 text-[12px] leading-relaxed text-neutral-700">
          This will permanently remove {{ countLabel }} ({{ incomingLabel }}) from Trash.
        </p>

        <p class="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
          Permanently deleted items are removed from Our Memories and cannot be restored from Trash.
        </p>

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :disabled="store.isMutating"
            class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
            @click="store.closeTrashLimitPrompt()"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full bg-red-600 px-4 text-[12px] font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            @click="store.confirmTrashLimitPermanentDelete()"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <span>Delete Permanently</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
