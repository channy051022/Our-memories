<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Copy, Minus, Square, X } from 'lucide-vue-next'

const isMaximized = ref(false)
let cleanupListener: (() => void) | undefined

onMounted(async () => {
  const controls = window.api?.windowControls
  if (!controls) return
  isMaximized.value = await controls.isMaximized()
  cleanupListener = controls.onMaximizedChange((maximized) => {
    isMaximized.value = maximized
  })
})

onBeforeUnmount(() => {
  cleanupListener?.()
})

function handleMinimize(): void {
  window.api?.windowControls?.minimize()
}

async function handleToggleMaximize(): Promise<void> {
  const controls = window.api?.windowControls
  if (!controls) return
  isMaximized.value = await controls.toggleMaximize()
}

function handleClose(): void {
  window.api?.windowControls?.close()
}
</script>

<template>
  <div
    class="glass-toolbar app-drag flex h-9 shrink-0 items-center justify-between px-4"
    @dblclick="handleToggleMaximize"
  >
    <!-- Minimal Frameless App Title -->
    <div class="flex items-center gap-2 text-[12px] font-medium text-neutral-700">
      <span class="size-2 rounded-full bg-neutral-900/65" />
      <span>Our Memories</span>
    </div>

    <!-- Window Controls (no-drag so clicks work cleanly) -->
    <div class="app-no-drag flex items-center gap-1">
      <button
        type="button"
        aria-label="Minimize window"
        class="flex size-7 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-white/60 hover:text-neutral-900"
        @click="handleMinimize"
      >
        <Minus class="size-3.5" />
      </button>
      <button
        type="button"
        :aria-label="isMaximized ? 'Restore window' : 'Maximize window'"
        class="flex size-7 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-white/60 hover:text-neutral-900"
        @click="handleToggleMaximize"
      >
        <Copy v-if="isMaximized" class="size-3" />
        <Square v-else class="size-3" />
      </button>
      <button
        type="button"
        aria-label="Close window"
        class="flex size-7 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-red-500/85 hover:text-white"
        @click="handleClose"
      >
        <X class="size-3.5" />
      </button>
    </div>
  </div>
</template>
