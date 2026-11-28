<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, EyeOff, Film, FolderPlus, Loader2, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const pickedIds = ref<string[]>([])

const candidates = computed(() => store.activeMemories.filter((item) => !item.isDuplicate))

watch(
  () => store.isAddHiddenModalOpen,
  (open) => {
    if (open) {
      pickedIds.value = []
    }
  }
)

function togglePick(photoId: string): void {
  if (store.isMutating) return
  if (pickedIds.value.includes(photoId)) {
    pickedIds.value = pickedIds.value.filter((id) => id !== photoId)
  } else {
    pickedIds.value = [...pickedIds.value, photoId]
  }
}

async function handleHidePicked(): Promise<void> {
  if (pickedIds.value.length === 0) return
  await store.hidePhotos(pickedIds.value, true)
}

async function handleImportDirect(): Promise<void> {
  await store.importIntoHidden()
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isAddHiddenModalOpen && !store.isMutating) {
    store.closeAddHiddenModal()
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
      v-if="store.isAddHiddenModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-hidden-title"
      @click.self="!store.isMutating && store.closeAddHiddenModal()"
    >
      <div class="glass-dialog flex max-h-[82vh] w-full max-w-xl flex-col rounded-2xl p-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 items-center justify-center rounded-lg bg-neutral-900 text-white"
            >
              <EyeOff class="size-4" />
            </div>
            <div>
              <h2 id="add-hidden-title" class="text-[13.5px] font-semibold text-neutral-900">
                Hide Photos & Videos
              </h2>
              <p class="text-[11px] text-neutral-500">
                Select items from your Library or import files straight into Hidden Vault
              </p>
            </div>
          </div>

          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeAddHiddenModal()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <div class="mt-3.5 min-h-0 flex-1 overflow-y-auto pr-1">
          <div v-if="candidates.length > 0" class="grid grid-cols-4 gap-2 sm:grid-cols-5">
            <button
              v-for="item in candidates"
              :key="item.id"
              type="button"
              :disabled="store.isMutating"
              class="group relative aspect-square overflow-hidden rounded-xl border text-left transition-all"
              :class="
                pickedIds.includes(item.id)
                  ? 'border-neutral-900 ring-2 ring-neutral-900/20'
                  : 'border-neutral-900/10 hover:border-neutral-900/30'
              "
              @click="togglePick(item.id)"
            >
              <video
                v-if="item.mediaType === 'video'"
                :src="`${item.src}#t=0.5`"
                preload="metadata"
                muted
                playsinline
                class="h-full w-full object-cover"
              />
              <img v-else :src="item.src" :alt="item.title" class="h-full w-full object-cover" />

              <div
                v-if="pickedIds.includes(item.id)"
                class="absolute inset-0 bg-black/25 backdrop-blur-[1px]"
              />

              <span
                v-if="item.mediaType === 'video'"
                class="absolute bottom-1 left-1 flex size-4 items-center justify-center rounded-full bg-black/55 text-white"
              >
                <Film class="size-2.5" />
              </span>

              <span
                class="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full border shadow-xs transition-all"
                :class="
                  pickedIds.includes(item.id)
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-white/80 bg-black/25 text-transparent group-hover:bg-black/40'
                "
              >
                <Check class="size-3" />
              </span>
            </button>
          </div>

          <div
            v-else
            class="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-900/15 bg-neutral-900/2 text-center"
          >
            <p class="text-[12.5px] font-medium text-neutral-600">No items in Library to hide</p>
            <p class="text-[11px] text-neutral-500">
              Use Import from Computer below to add photos or videos straight into Hidden Vault.
            </p>
          </div>
        </div>

        <div
          class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-900/8 pt-3"
        >
          <button
            type="button"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full border border-neutral-900/12 bg-white/80 px-3.5 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-neutral-900/5 disabled:opacity-50"
            @click="handleImportDirect"
          >
            <FolderPlus class="size-3.5" />
            <span>Import from Computer</span>
          </button>

          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="store.isMutating"
              class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
              @click="store.closeAddHiddenModal()"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="store.isMutating || pickedIds.length === 0"
              class="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-45"
              @click="handleHidePicked"
            >
              <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
              <span> Hide{{ pickedIds.length > 0 ? ` (${pickedIds.length})` : '' }} </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
