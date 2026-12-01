<script setup lang="ts">
import { onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import AddHiddenMediaModal from '@/components/modals/AddHiddenMediaModal.vue'
import AddPhotosToAlbumModal from '@/components/modals/AddPhotosToAlbumModal.vue'
import AddToAlbumBottomSheet from '@/components/modals/AddToAlbumBottomSheet.vue'
import ConfirmDeleteAlbumModal from '@/components/modals/ConfirmDeleteAlbumModal.vue'
import ConfirmTrashModal from '@/components/modals/ConfirmTrashModal.vue'
import CreateAlbumModal from '@/components/modals/CreateAlbumModal.vue'
import FlyToTrashOverlay from '@/components/modals/FlyToTrashOverlay.vue'
import HiddenPasscodeModal from '@/components/modals/HiddenPasscodeModal.vue'
import ImportPlaceholderModal from '@/components/modals/ImportPlaceholderModal.vue'
import MemoryViewerModal from '@/components/modals/MemoryViewerModal.vue'
import RenameAlbumModal from '@/components/modals/RenameAlbumModal.vue'
import RestoreTrashedImportModal from '@/components/modals/RestoreTrashedImportModal.vue'
import SlideshowModal from '@/components/modals/SlideshowModal.vue'
import TrashLimitExceedModal from '@/components/modals/TrashLimitExceedModal.vue'
import LibraryPage from '@/pages/LibraryPage.vue'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

onMounted(() => {
  store.initializeLibrary()
})
</script>

<template>
  <AppLayout>
    <LibraryPage />
  </AppLayout>

  <AddHiddenMediaModal />
  <AddPhotosToAlbumModal />
  <AddToAlbumBottomSheet />
  <ConfirmDeleteAlbumModal />
  <ConfirmTrashModal />
  <CreateAlbumModal />
  <FlyToTrashOverlay />
  <HiddenPasscodeModal />
  <ImportPlaceholderModal />
  <MemoryViewerModal />
  <RenameAlbumModal />
  <RestoreTrashedImportModal />
  <SlideshowModal />
  <TrashLimitExceedModal />
</template>
