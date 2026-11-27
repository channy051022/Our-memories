<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { animate } from 'motion'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const dockEl = ref<HTMLElement | null>(null)
const trashTargetEl = ref<HTMLElement | null>(null)
const lidEl = ref<SVGElement | null>(null)
const flyerEl = ref<HTMLElement | null>(null)

watch(
  () => store.flyToTrashJob,
  async (job) => {
    if (!job) return
    await nextTick()

    const dock = dockEl.value
    const target = trashTargetEl.value
    const flyer = flyerEl.value
    const lid = lidEl.value
    if (!dock || !target || !flyer) {
      await store.finalizeFlyToTrashJob()
      return
    }

    const targetRect = target.getBoundingClientRect()
    const originCenterX = job.originRect.left + job.originRect.width / 2
    const originCenterY = job.originRect.top + job.originRect.height / 2
    const targetCenterX = targetRect.left + targetRect.width / 2
    const targetCenterY = targetRect.top + targetRect.height * 0.44

    const dx = targetCenterX - originCenterX
    const dy = targetCenterY - originCenterY
    const startRotate = job.originRect.initialRotate ?? 3

    // Launch dock entrance, lid opening, and curved photo flight simultaneously for zero-lag smoothness
    const dockAnim = animate(
      dock,
      { opacity: [0, 1], y: [22, 0], scale: [0.85, 1] },
      { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
    )

    const lidOpenAnim = lid
      ? animate(
          lid,
          { rotate: [0, -38], y: [0, -3] },
          { duration: 0.24, delay: 0.12, ease: [0.22, 1, 0.36, 1] }
        )
      : Promise.resolve()

    const flightAnim = animate(
      flyer,
      {
        x: [0, 12, dx * 0.52, dx],
        y: [0, -14, Math.min(-34, dy * 0.35 - 38), dy],
        scale: [1.02, 1.07, 0.68, 0.28],
        rotate: [startRotate, startRotate + 4, 14, 8]
      },
      {
        duration: 0.48,
        ease: [0.22, 1, 0.36, 1],
        times: [0, 0.2, 0.58, 1]
      }
    )

    await Promise.all([dockAnim, lidOpenAnim, flightAnim])

    // Smooth drop into trash can & close lid with subtle bounce
    await animate(
      flyer,
      {
        y: [dy, dy + 14],
        scale: [0.28, 0.08],
        opacity: [1, 0]
      },
      { duration: 0.14, ease: [0.4, 0, 1, 1] }
    )

    await Promise.all([
      lid
        ? animate(lid, { rotate: 0, y: 0 }, { duration: 0.18, ease: [0.22, 1, 0.36, 1] })
        : Promise.resolve(),
      animate(target, { scale: [1, 1.1, 0.97, 1] }, { duration: 0.22, ease: [0.22, 1, 0.36, 1] })
    ])

    // Commit Move to Trash in SQLite and fade out dock
    await store.finalizeFlyToTrashJob()

    if (dockEl.value) {
      await animate(
        dockEl.value,
        { opacity: [1, 0], y: [0, 12], scale: [1, 0.92] },
        { duration: 0.18, ease: [0.4, 0, 1, 1] }
      )
    }

    store.clearFlyToTrashJob()
  }
)
</script>

<template>
  <div
    v-if="store.flyToTrashJob"
    class="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    aria-hidden="true"
  >
    <!-- Flying Photo or Stacked Multi-Select Preview -->
    <div
      ref="flyerEl"
      class="fixed will-change-transform"
      :style="{
        left: `${store.flyToTrashJob.originRect.left}px`,
        top: `${store.flyToTrashJob.originRect.top}px`,
        width: `${store.flyToTrashJob.originRect.width}px`,
        height: `${store.flyToTrashJob.originRect.height}px`
      }"
    >
      <!-- Back stacked cards when multiple photos are selected -->
      <div
        v-if="store.flyToTrashJob.previews.length > 2"
        class="absolute inset-0 translate-x-2 -translate-y-1.5 rotate-6 overflow-hidden rounded-xl border-2 border-white bg-neutral-100 shadow-lg"
      >
        <video
          v-if="store.flyToTrashJob.previews[2].mediaType === 'video'"
          :src="`${store.flyToTrashJob.previews[2].src}#t=0.5`"
          preload="metadata"
          muted
          playsinline
          class="h-full w-full object-cover"
        />
        <img
          v-else
          :src="store.flyToTrashJob.previews[2].src"
          alt=""
          class="h-full w-full object-cover"
        />
      </div>

      <div
        v-if="store.flyToTrashJob.previews.length > 1"
        class="absolute inset-0 -translate-x-1.5 -translate-y-1 -rotate-5 overflow-hidden rounded-xl border-2 border-white bg-neutral-100 shadow-lg"
      >
        <video
          v-if="store.flyToTrashJob.previews[1].mediaType === 'video'"
          :src="`${store.flyToTrashJob.previews[1].src}#t=0.5`"
          preload="metadata"
          muted
          playsinline
          class="h-full w-full object-cover"
        />
        <img
          v-else
          :src="store.flyToTrashJob.previews[1].src"
          alt=""
          class="h-full w-full object-cover"
        />
      </div>

      <!-- Primary Front Flying Photo / Video -->
      <div
        class="relative h-full w-full overflow-hidden rounded-xl border-2 border-white bg-neutral-100 shadow-[0_20px_44px_rgba(15,23,42,0.26)]"
      >
        <video
          v-if="store.flyToTrashJob.previews[0].mediaType === 'video'"
          :src="`${store.flyToTrashJob.previews[0].src}#t=0.5`"
          preload="metadata"
          muted
          playsinline
          class="h-full w-full object-cover"
        />
        <img
          v-else
          :src="store.flyToTrashJob.previews[0].src"
          alt=""
          class="h-full w-full object-cover"
        />

        <!-- Multi-select Count Pill -->
        <span
          v-if="store.flyToTrashJob.count > 1"
          class="tabular-nums absolute top-2 right-2 flex min-w-6 items-center justify-center rounded-full bg-neutral-900 px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-md"
        >
          {{ store.flyToTrashJob.count }}
        </span>
      </div>
    </div>

    <!-- Floating Bottom-Center Frosted Glass Trash Can -->
    <div class="fixed bottom-7 left-1/2 -translate-x-1/2">
      <div
        ref="dockEl"
        class="glass-dialog flex size-16 items-center justify-center rounded-full shadow-2xl"
      >
        <div ref="trashTargetEl" class="flex size-16 items-center justify-center">
          <svg
            viewBox="0 0 36 36"
            class="size-8 text-neutral-800"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <!-- Animated Trash Lid -->
            <g ref="lidEl" style="transform-origin: 8px 11px">
              <path d="M7 11h22" />
              <path d="M14 11V8.5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 22 8.5V11" />
            </g>
            <!-- Trash Can Body -->
            <path d="M10 13l1.3 14.2A2 2 0 0 0 13.3 29h9.4a2 2 0 0 0 2-1.8L26 13" />
            <path d="M15 17v8" />
            <path d="M21 17v8" />
          </svg>
        </div>
      </div>
    </div>
  </div>
</template>
