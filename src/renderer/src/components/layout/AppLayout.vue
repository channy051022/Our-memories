<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import DetailsPanel from '@/components/layout/DetailsPanel.vue'
import WindowTitleBar from '@/components/layout/WindowTitleBar.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()
const isMaximized = ref(false)
let cleanupListener: (() => void) | undefined

function onKeyDown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null
  const isTyping =
    target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT'
  if (isTyping || store.isMemoryViewerOpen || store.isImportModalOpen) return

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
  } else if (event.key.toLowerCase() === 'f' && store.selectedPhoto) {
    event.preventDefault()
    store.toggleFavoriteSelected()
  } else if (event.key === 'Escape' && store.selectedIds.length > 1) {
    store.clearMultiSelection()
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
    >
      <!-- Full-window non-blocking milky frosted glass base layer -->
      <div class="glass-base-layer pointer-events-none absolute inset-0 z-0" aria-hidden="true" />

      <!-- Draggable Custom Glass Title Bar -->
      <WindowTitleBar class="relative z-10" />

      <!-- Three-Panel Milky Frosted Workspace -->
      <div class="relative z-10 flex min-h-0 flex-1">
        <!-- Left Sidebar -->
        <AppSidebar />

        <!-- Center Photo Library -->
        <main class="glass-canvas flex min-w-0 flex-1 flex-col p-4 xl:p-5">
          <AppHeader />
          <div class="minimal-scroll min-h-0 flex-1 overflow-y-auto pr-1">
            <slot />
          </div>
        </main>

        <!-- Right Collapsible Details Inspector -->
        <DetailsPanel />
      </div>
    </div>
  </div>
</template>
