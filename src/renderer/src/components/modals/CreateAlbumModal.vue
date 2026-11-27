<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, FolderPlus, Loader2, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const albumName = ref('')
const selectedCoverId = ref<string | null>(null)
const attachSelected = ref(false)
const validationError = ref<string | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)

const coverCandidates = computed(() =>
  store.activeMemories.filter((item) => !item.isDuplicate && item.mediaType === 'photo').slice(0, 8)
)

watch(
  () => store.isCreateAlbumModalOpen,
  async (open) => {
    if (open) {
      albumName.value = ''
      selectedCoverId.value = null
      attachSelected.value = store.selectedIds.length > 0
      validationError.value = null
      await nextTick()
      inputEl.value?.focus()
    }
  }
)

watch(albumName, () => {
  if (validationError.value) {
    validationError.value = null
  }
})

async function handleCreate(): Promise<void> {
  const trimmed = albumName.value.trim()
  if (!trimmed) {
    validationError.value = 'Please enter an album name.'
    return
  }

  const duplicate = store.albums.some((album) => album.name.toLowerCase() === trimmed.toLowerCase())
  if (duplicate) {
    validationError.value = `An album named “${trimmed}” already exists.`
    return
  }

  const ok = await store.createAlbum({
    name: trimmed,
    coverPhotoId: selectedCoverId.value,
    attachSelected: attachSelected.value
  })
  if (!ok && store.toast?.type === 'error') {
    validationError.value = store.toast.text
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isCreateAlbumModalOpen && !store.isMutating) {
    store.closeCreateAlbumModal()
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
      v-if="store.isCreateAlbumModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-album-title"
      @click.self="!store.isMutating && store.closeCreateAlbumModal()"
    >
      <form class="glass-dialog w-full max-w-md rounded-2xl p-4" @submit.prevent="handleCreate">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800"
            >
              <FolderPlus class="size-4" />
            </div>
            <h2 id="create-album-title" class="text-[13.5px] font-semibold text-neutral-900">
              Add Album
            </h2>
          </div>
          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeCreateAlbumModal()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <div class="mt-3.5 flex flex-col gap-3">
          <div>
            <label class="mb-1 block text-[11.5px] font-medium text-neutral-700">
              Album name <span class="text-red-500">*</span>
            </label>
            <input
              ref="inputEl"
              v-model="albumName"
              type="text"
              placeholder="e.g. Summer Coastline"
              aria-label="Album name"
              class="h-9 w-full rounded-xl border bg-white px-3 text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              :class="
                validationError
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-neutral-900/12 focus:border-neutral-900/30'
              "
            />
            <p v-if="validationError" class="mt-1 text-[11.5px] text-red-600">
              {{ validationError }}
            </p>
          </div>

          <!-- Optional Cover Photo Picker -->
          <div v-if="coverCandidates.length > 0">
            <div class="mb-1.5 flex items-center justify-between">
              <span class="text-[11.5px] font-medium text-neutral-700">
                Cover photo <span class="text-neutral-400">(optional)</span>
              </span>
              <button
                v-if="selectedCoverId"
                type="button"
                class="text-[11px] font-medium text-neutral-500 hover:text-neutral-900"
                @click="selectedCoverId = null"
              >
                Clear
              </button>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <button
                v-for="item in coverCandidates"
                :key="item.id"
                type="button"
                class="relative aspect-square overflow-hidden rounded-lg border transition-all"
                :class="
                  selectedCoverId === item.id
                    ? 'ring-2 ring-neutral-900 ring-offset-1 border-neutral-900'
                    : 'border-neutral-900/8 opacity-85 hover:opacity-100'
                "
                @click="selectedCoverId = selectedCoverId === item.id ? null : item.id"
              >
                <img :src="item.src" :alt="item.filename" class="h-full w-full object-cover" />
                <span
                  v-if="selectedCoverId === item.id"
                  class="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-neutral-900 text-white"
                >
                  <Check class="size-2.5" :stroke-width="2.5" />
                </span>
              </button>
            </div>
          </div>

          <label
            v-if="store.selectedIds.length > 0"
            class="flex cursor-pointer items-center gap-2 text-[12px] text-neutral-700"
          >
            <input
              v-model="attachSelected"
              type="checkbox"
              class="size-3.5 rounded accent-neutral-900"
            />
            <span>
              Add {{ store.selectedIds.length }} selected
              {{ store.selectedIds.length === 1 ? 'photo' : 'photos' }} to this album
            </span>
          </label>
        </div>

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :disabled="store.isMutating"
            class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
            @click="store.closeCreateAlbumModal()"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <span>Create Album</span>
          </button>
        </div>
      </form>
    </div>
  </Transition>
</template>
