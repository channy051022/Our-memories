<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { AlertCircle, CheckCircle2, Upload, X } from 'lucide-vue-next'
import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import DetailsPanel from '@/components/layout/DetailsPanel.vue'
import WindowTitleBar from '@/components/layout/WindowTitleBar.vue'
import { useMarqueeSelection } from '@/composables/useMarqueeSelection'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const isMaximized = ref(false)
const isDragOver = ref(false)
const galleryScrollEl = ref<HTMLElement | null>(null)
let dragCounter = 0
let cleanupListener: (() => void) | undefined

function isMarqueeEnabled(): boolean {
  if (store.activeSection === 'albums' && !store.selectedAlbumId) return false
  if (store.visibleMemories.length === 0) return false
  return !(
    store.isMemoryViewerOpen ||
    store.isImportModalOpen ||
    store.isCreateAlbumModalOpen ||
    store.isAddToAlbumSheetOpen ||
    store.isConfirmTrashOpen ||
    store.isRenameAlbumModalOpen ||
    store.isDeleteAlbumModalOpen ||
    store.isAddPhotosToAlbumModalOpen ||
    store.isPasscodeModalOpen ||
    store.isAddHiddenModalOpen ||
    store.isSlideshowOpen ||
    Boolean(store.trashLimitPrompt) ||
    Boolean(store.restoreImportPrompt)
  )
}

const {
  isSelecting: isMarqueeSelecting,
  marqueeRect,
  onPointerDown: onGalleryPointerDown
} = useMarqueeSelection({
  containerRef: galleryScrollEl,
  isEnabled: isMarqueeEnabled,
  getSelectedIds: () => store.selectedIds,
  onUpdateSelection: (ids) => store.setSelection(ids)
})

function onCanvasClick(event: MouseEvent): void {
  if (store.selectedIds.length === 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey) return
  const target = event.target as HTMLElement | null
  if (
    target?.closest(
      'header, [data-memory-id], button, input, textarea, select, a, [role="status"], [data-album-context-menu], [data-media-context-menu]'
    )
  ) {
    return
  }
  const scrollEl = galleryScrollEl.value
  if (scrollEl && event.target === scrollEl) {
    const rect = scrollEl.getBoundingClientRect()
    if (event.clientX >= rect.left + scrollEl.clientWidth) return
  }
  store.clearSelection()
}

function onDragEnter(event: DragEvent): void {
  if (!event.dataTransfer?.types.includes('Files')) return
  dragCounter += 1
  isDragOver.value = true
}

function onDragOver(event: DragEvent): void {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
}

function onDragLeave(): void {
  dragCounter = Math.max(0, dragCounter - 1)
  if (dragCounter === 0) {
    isDragOver.value = false
  }
}

async function onDrop(event: DragEvent): Promise<void> {
  dragCounter = 0
  isDragOver.value = false
  const files = event.dataTransfer?.files
  if (!files || files.length === 0) return
  event.preventDefault()
  await store.importDroppedFiles(files)
}

function onKeyDown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null
  const isTyping =
    target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT'
  if (
    isTyping ||
    store.isMemoryViewerOpen ||
    store.isImportModalOpen ||
    store.isCreateAlbumModalOpen ||
    store.isAddToAlbumSheetOpen ||
    store.isConfirmTrashOpen ||
    store.isRenameAlbumModalOpen ||
    store.isDeleteAlbumModalOpen ||
    store.isAddPhotosToAlbumModalOpen ||
    store.isPasscodeModalOpen ||
    store.isAddHiddenModalOpen ||
    store.isSlideshowOpen ||
    Boolean(store.trashLimitPrompt) ||
    Boolean(store.restoreImportPrompt)
  ) {
    return
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    store.stepSelection(1)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    store.stepSelection(-1)
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    store.stepSelection(store.viewMode === 'list' ? 1 : store.gridColumns)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    store.stepSelection(store.viewMode === 'list' ? -1 : -store.gridColumns)
  } else if (event.key === 'Enter' && store.selectedPhoto) {
    event.preventDefault()
    store.openViewer(store.selectedPhoto.id)
  } else if (event.key.toLowerCase() === 'f' && store.selectedIds.length > 0) {
    event.preventDefault()
    store.bulkToggleFavorites()
  } else if (event.key === 'Escape' && store.selectedIds.length > 0) {
    store.clearSelection()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  const controls = window.api?.windowControls
  if (controls) {
    isMaximized.value = await controls.isMaximized()
    cleanupListener = controls.onMaximizedChange((maximized) => {
      isMaximized.value = maximized
    })
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  cleanupListener?.()
})
</script>

<template>
  <div
    class="h-screen w-screen overflow-hidden bg-transparent transition-[padding] duration-150"
    :class="isMaximized ? 'p-0' : 'p-2'"
  >
    <div
      class="glass-shell-frame relative flex h-full w-full flex-col overflow-hidden"
      :class="isMaximized ? 'rounded-none border-0' : 'rounded-[22px]'"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <!-- Full-window non-blocking milky frosted glass base layer -->
      <div class="glass-base-layer pointer-events-none absolute inset-0 z-0" aria-hidden="true" />

      <!-- Drag & Drop Import Overlay -->
      <div
        v-if="isDragOver"
        class="glass-dialog pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-900/25"
      >
        <Upload class="size-7 text-neutral-800" />
        <p class="text-[13.5px] font-semibold text-neutral-900">Drop images or videos to import</p>
      </div>

      <!-- Draggable Custom Glass Title Bar -->
      <WindowTitleBar class="relative z-10" />

      <!-- Three-Panel Milky Frosted Workspace -->
      <div class="relative z-10 flex min-h-0 flex-1">
        <!-- Left Sidebar -->
        <AppSidebar />

        <!-- Center Photo Library -->
        <main
          class="glass-canvas relative flex min-w-0 flex-1 flex-col p-4 xl:p-5"
          @click="onCanvasClick"
        >
          <AppHeader />
          <div
            ref="galleryScrollEl"
            class="minimal-scroll min-h-0 flex-1 overflow-y-auto pr-1"
            :class="isMarqueeSelecting ? 'select-none' : ''"
            @pointerdown="onGalleryPointerDown"
          >
            <slot />
          </div>

          <!-- Marquee Drag-to-Select Overlay -->
          <Teleport to="body">
            <div
              v-if="isMarqueeSelecting && marqueeRect"
              class="pointer-events-none fixed z-40 rounded-lg border border-neutral-900/45 bg-neutral-900/12 shadow-xs backdrop-blur-[1px]"
              :style="{
                left: `${marqueeRect.left}px`,
                top: `${marqueeRect.top}px`,
                width: `${marqueeRect.width}px`,
                height: `${marqueeRect.height}px`
              }"
            />
          </Teleport>

          <!-- Floating Success / Error Toast -->
          <Transition
            enter-active-class="transition duration-200 ease-out"
            enter-from-class="opacity-0 -translate-y-2"
            enter-to-class="opacity-100 translate-y-0"
            leave-active-class="transition duration-150 ease-in"
            leave-from-class="opacity-100 translate-y-0"
            leave-to-class="opacity-0 -translate-y-2"
          >
            <div
              v-if="store.toast"
              role="status"
              class="glass-dialog absolute top-3.5 left-1/2 z-50 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-2 text-[12px] font-medium shadow-lg"
              :class="store.toast.type === 'error' ? 'text-red-600' : 'text-neutral-900'"
            >
              <AlertCircle v-if="store.toast.type === 'error'" class="size-3.5 shrink-0" />
              <CheckCircle2 v-else class="size-3.5 shrink-0 text-emerald-600" />
              <span>{{ store.toast.text }}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                class="ml-1 text-neutral-400 hover:text-neutral-800"
                @click="store.toast = null"
              >
                <X class="size-3" />
              </button>
            </div>
          </Transition>
        </main>

        <!-- Right Collapsible Details Inspector -->
        <DetailsPanel />
      </div>
    </div>
  </div>
</template>
