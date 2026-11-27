<script setup lang="ts">
import AppLayout from '@/components/layout/AppLayout.vue'
import ImportPlaceholderModal from '@/components/modals/ImportPlaceholderModal.vue'
import MemoryViewerModal from '@/components/modals/MemoryViewerModal.vue'
import LibraryPage from '@/pages/LibraryPage.vue'
</script>

<template>
  <AppLayout>
    <LibraryPage />
  </AppLayout>

  <ImportPlaceholderModal />
  <MemoryViewerModal />
</template>
