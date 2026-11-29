<script setup lang="ts">
import { computed, useId } from 'vue'
import { Check, Folder, Pin } from 'lucide-vue-next'
import { buildAlbumGlassStyles } from '@/lib/albumColors'
import type { AlbumItem } from '@/types/memory'

interface Props {
  album: AlbumItem
  coverPhotos?: string[]
  added?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  added: false,
  disabled: false
})

const emit = defineEmits<{
  open: [albumId: string]
  contextmenu: [payload: { albumId: string; x: number; y: number }]
}>()

const rawId = useId()
const clipId = `album-folder-pocket-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

const photos = computed(() => {
  const list = props.coverPhotos ?? props.album.coverPhotos ?? []
  return list.slice(0, 3)
})

const glassStyles = computed(() => buildAlbumGlassStyles(props.album.color))
</script>

<template>
  <button
    type="button"
    :disabled="props.disabled"
    class="group flex w-full flex-col items-center text-center focus-visible:outline-none disabled:opacity-60"
    :aria-label="`Open album ${album.name}`"
    @click="emit('open', album.id)"
    @contextmenu.prevent="
      emit('contextmenu', { albumId: album.id, x: $event.clientX, y: $event.clientY })
    "
  >
    <!-- Layered Physical Frosted White Glass Folder -->
    <div
      class="relative aspect-[6/5] w-full transition-transform duration-300 ease-out group-hover:-translate-y-1.5"
    >
      <!-- Hidden SVG ClipPath Definition (responsive objectBoundingBox) -->
      <svg class="pointer-events-none absolute size-0 overflow-hidden" aria-hidden="true">
        <defs>
          <clipPath :id="clipId" clipPathUnits="objectBoundingBox">
            <path
              d="M 0 0.088 Q 0 0 0.05 0 L 0.367 0 C 0.421 0 0.442 0.162 0.5 0.162 L 0.95 0.162 Q 1 0.162 1 0.25 L 1 0.912 Q 1 1 0.95 1 L 0.05 1 Q 0 1 0 0.912 Z"
            />
          </clipPath>
        </defs>
      </svg>

      <!-- Layer 1: Rear Folder Tab (visible cleanly at upper-left) -->
      <div
        class="absolute top-[7%] left-[6.5%] z-0 h-[14%] w-[34%] rounded-t-[11px] border border-b-0 border-white/75 shadow-2xs transition-all duration-300 group-hover:brightness-[1.03]"
        :style="{ background: glassStyles.tabBackground }"
      />

      <!-- Layer 2: Rear Folder Body -->
      <div
        class="absolute inset-x-[6.5%] top-[14%] bottom-[2%] z-0 rounded-[18px] border border-white/75 shadow-sm transition-shadow duration-300 group-hover:shadow-md"
        :style="{ background: glassStyles.bodyBackground }"
      />

      <!-- Layer 3: Overlapping Fanned Photo Thumbnails (real album photos only) -->
      <div v-if="photos.length === 3" class="pointer-events-none absolute inset-0 z-10">
        <!-- Left Photo -->
        <div
          class="absolute top-[18%] left-[5%] aspect-[4/4.6] w-[44%] -rotate-[11deg] overflow-hidden rounded-xl border-2 border-white/95 bg-neutral-100 shadow-[0_6px_16px_rgba(15,23,42,0.14)] transition-all duration-300 ease-out group-hover:-translate-y-2.5 group-hover:-rotate-[14deg]"
        >
          <img :src="photos[1]" :alt="album.name" class="h-full w-full object-cover" />
        </div>

        <!-- Right Photo -->
        <div
          class="absolute top-[20%] right-[5%] aspect-[4/4.6] w-[44%] rotate-[10deg] overflow-hidden rounded-xl border-2 border-white/95 bg-neutral-100 shadow-[0_6px_16px_rgba(15,23,42,0.14)] transition-all duration-300 ease-out group-hover:-translate-y-2.5 group-hover:rotate-[13deg]"
        >
          <img :src="photos[2]" :alt="album.name" class="h-full w-full object-cover" />
        </div>

        <!-- Center Featured Photo -->
        <div
          class="absolute top-[3%] left-1/2 z-20 aspect-[4/4.8] w-[48%] -translate-x-1/2 overflow-hidden rounded-xl border-2 border-white bg-neutral-100 shadow-[0_10px_24px_rgba(15,23,42,0.16)] transition-all duration-300 ease-out group-hover:-translate-y-3"
        >
          <img :src="photos[0]" :alt="album.name" class="h-full w-full object-cover" />
        </div>
      </div>

      <div v-else-if="photos.length === 2" class="pointer-events-none absolute inset-0 z-10">
        <!-- Back-Left Photo -->
        <div
          class="absolute top-[16%] left-[10%] aspect-[4/4.6] w-[45%] -rotate-[9deg] overflow-hidden rounded-xl border-2 border-white/95 bg-neutral-100 shadow-[0_6px_16px_rgba(15,23,42,0.14)] transition-all duration-300 ease-out group-hover:-translate-y-2.5 group-hover:-rotate-[12deg]"
        >
          <img :src="photos[1]" :alt="album.name" class="h-full w-full object-cover" />
        </div>

        <!-- Front-Right Photo -->
        <div
          class="absolute top-[6%] right-[10%] z-20 aspect-[4/4.7] w-[47%] rotate-[6deg] overflow-hidden rounded-xl border-2 border-white bg-neutral-100 shadow-[0_10px_22px_rgba(15,23,42,0.16)] transition-all duration-300 ease-out group-hover:-translate-y-3 group-hover:rotate-[8deg]"
        >
          <img :src="photos[0]" :alt="album.name" class="h-full w-full object-cover" />
        </div>
      </div>

      <div v-else-if="photos.length === 1" class="pointer-events-none absolute inset-0 z-10">
        <!-- Single Centered Photo -->
        <div
          class="absolute top-[5%] left-1/2 z-20 aspect-[4/4.8] w-[49%] -translate-x-1/2 -rotate-[2deg] overflow-hidden rounded-xl border-2 border-white bg-neutral-100 shadow-[0_10px_22px_rgba(15,23,42,0.15)] transition-all duration-300 ease-out group-hover:-translate-y-3 group-hover:rotate-0"
        >
          <img :src="photos[0]" :alt="album.name" class="h-full w-full object-cover" />
        </div>
      </div>

      <!-- Empty Folder Cue (no fake photos) -->
      <div
        v-else
        class="pointer-events-none absolute inset-x-[6.5%] top-[22%] bottom-[48%] z-10 flex items-center justify-center"
      >
        <Folder
          class="size-6 text-neutral-400/70"
          :style="glassStyles.emptyIconColor ? { color: glassStyles.emptyIconColor } : undefined"
          :stroke-width="1.5"
        />
      </div>

      <!-- Layer 4: Front Frosted White Glass Folder Surface -->
      <div
        class="pointer-events-none absolute inset-x-[2.5%] bottom-0 z-30 h-[62%] drop-shadow-[0_10px_22px_rgba(15,23,42,0.13)] transition-all duration-300 group-hover:drop-shadow-[0_14px_28px_rgba(15,23,42,0.18)]"
      >
        <!-- Clipped Translucent Glass Surface -->
        <div
          class="h-full w-full"
          :style="{
            clipPath: `url(#${clipId})`,
            backdropFilter: 'blur(25px) saturate(110%)',
            WebkitBackdropFilter: 'blur(25px) saturate(110%)',
            background: glassStyles.frontBackground
          }"
        />

        <!-- Crisp White Glass Edge Rim & Specular Top Highlight -->
        <svg
          viewBox="0 0 240 136"
          preserveAspectRatio="none"
          class="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M 0.8 12.5 Q 0.8 0.8 12.5 0.8 L 88 0.8 C 101 0.8 106 22 120 22 L 227.5 22 Q 239.2 22 239.2 34 L 239.2 123.5 Q 239.2 135.2 227.5 135.2 L 12.5 135.2 Q 0.8 135.2 0.8 123.5 Z"
            fill="none"
            stroke="rgba(15, 23, 42, 0.12)"
            stroke-width="1.6"
          />
          <path
            d="M 1.2 12.5 Q 1.2 1.2 12.5 1.2 L 88 1.2 C 101 1.2 106 22 120 22 L 227.5 22 Q 238.8 22 238.8 34 L 238.8 123.5 Q 238.8 134.8 227.5 134.8 L 12.5 134.8 Q 1.2 134.8 1.2 123.5 Z"
            fill="none"
            stroke="rgba(255, 255, 255, 0.76)"
            stroke-width="1.5"
          />
        </svg>

        <!-- Pinned Album Badge -->
        <span
          v-if="album.isPinned"
          title="Pinned album"
          class="absolute right-2.5 bottom-2.5 flex size-6 items-center justify-center rounded-full border border-white/75 bg-white/70 text-neutral-700 shadow-xs backdrop-blur-md"
        >
          <Pin class="size-3 fill-neutral-700/20" />
        </span>
      </div>
    </div>

    <!-- Minimal Album Info Below Folder -->
    <div class="mt-2.5 w-full px-1">
      <div class="truncate text-[13px] font-semibold tracking-tight text-neutral-900">
        {{ album.name }}
      </div>
      <div
        class="tabular-nums mt-0.5 flex items-center justify-center gap-1.5 text-[11.5px] text-neutral-500"
      >
        <span>{{ album.photoCount }} {{ album.photoCount === 1 ? 'photo' : 'photos' }}</span>
        <span
          v-if="props.added"
          class="inline-flex items-center gap-0.5 font-medium text-neutral-700"
        >
          <Check class="size-3" />
          Added
        </span>
      </div>
    </div>
  </button>
</template>
