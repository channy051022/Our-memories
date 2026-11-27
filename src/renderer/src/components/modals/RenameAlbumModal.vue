<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Loader2, Pencil, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const albumName = ref('')
const validationError = ref<string | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)

const targetAlbum = computed(
  () => store.albums.find((a) => a.id === store.albumActionTargetId) ?? null
)

watch(
  () => store.isRenameAlbumModalOpen,
  async (open) => {
    if (open && targetAlbum.value) {
      albumName.value = targetAlbum.value.name
      validationError.value = null
      await nextTick()
      inputEl.value?.focus()
      inputEl.value?.select()
    }
  }
)

watch(albumName, () => {
  if (validationError.value) {
    validationError.value = null
  }
})

async function handleRename(): Promise<void> {
  if (!targetAlbum.value) return
  const trimmed = albumName.value.trim()
  if (!trimmed) {
    validationError.value = 'Please enter an album name.'
    return
  }

  const duplicate = store.albums.some(
    (album) =>
      album.id !== targetAlbum.value?.id && album.name.toLowerCase() === trimmed.toLowerCase()
  )
  if (duplicate) {
    validationError.value = `An album named “${trimmed}” already exists.`
    return
  }

  if (trimmed === targetAlbum.value.name) {
    store.closeRenameAlbumModal()
    return
  }

  const ok = await store.renameAlbum(targetAlbum.value.id, trimmed)
  if (!ok && store.toast?.type === 'error') {
    validationError.value = store.toast.text
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isRenameAlbumModalOpen && !store.isMutating) {
    store.closeRenameAlbumModal()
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
      v-if="store.isRenameAlbumModalOpen && targetAlbum"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-album-title"
      @click.self="!store.isMutating && store.closeRenameAlbumModal()"
    >
      <form class="glass-dialog w-full max-w-sm rounded-2xl p-4" @submit.prevent="handleRename">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800"
            >
              <Pencil class="size-4" />
            </div>
            <h2 id="rename-album-title" class="text-[13.5px] font-semibold text-neutral-900">
              Rename Album
            </h2>
          </div>
          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closeRenameAlbumModal()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <div class="mt-3.5">
          <label class="mb-1 block text-[11.5px] font-medium text-neutral-700">
            Album name <span class="text-red-500">*</span>
          </label>
          <input
            ref="inputEl"
            v-model="albumName"
            type="text"
            placeholder="Album name"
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

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :disabled="store.isMutating"
            class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
            @click="store.closeRenameAlbumModal()"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <span>Save Name</span>
          </button>
        </div>
      </form>
    </div>
  </Transition>
</template>
