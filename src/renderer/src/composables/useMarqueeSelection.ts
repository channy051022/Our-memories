import { onBeforeUnmount, ref, type Ref } from 'vue'

export interface MarqueeRect {
  left: number
  top: number
  width: number
  height: number
}

export interface UseMarqueeSelectionOptions {
  containerRef: Ref<HTMLElement | null>
  isEnabled: () => boolean
  getSelectedIds: () => string[]
  onUpdateSelection: (ids: string[]) => void
}

export interface UseMarqueeSelectionReturn {
  isSelecting: Ref<boolean>
  marqueeRect: Ref<MarqueeRect | null>
  onPointerDown: (event: PointerEvent) => void
}

const DRAG_THRESHOLD_PX = 6
const EDGE_SCROLL_ZONE_PX = 38
const MAX_SCROLL_STEP_PX = 14

/**
 * Enables rubber-band / marquee drag selection across `[data-memory-id]` elements
 * inside a scrollable gallery container using left-click mouse drag.
 */
export function useMarqueeSelection(
  options: UseMarqueeSelectionOptions
): UseMarqueeSelectionReturn {
  const isSelecting = ref(false)
  const marqueeRect = ref<MarqueeRect | null>(null)

  let activePointerId: number | null = null
  let startClientX = 0
  let startClientY = 0
  let startContentX = 0
  let startContentY = 0
  let lastClientX = 0
  let lastClientY = 0
  let startedOnCard = false
  let additive = false
  let baseSelectedIds: string[] = []
  let scrollRafId: number | null = null

  function stopAutoScroll(): void {
    if (scrollRafId !== null) {
      window.cancelAnimationFrame(scrollRafId)
      scrollRafId = null
    }
  }

  function suppressTrailingClick(event: MouseEvent): void {
    event.preventDefault()
    event.stopPropagation()
  }

  function computeVisibleBox(container: HTMLElement): {
    left: number
    top: number
    right: number
    bottom: number
  } {
    const cRect = container.getBoundingClientRect()
    const originViewportX = startContentX - container.scrollLeft + cRect.left
    const originViewportY = startContentY - container.scrollTop + cRect.top

    const rawLeft = Math.min(originViewportX, lastClientX)
    const rawRight = Math.max(originViewportX, lastClientX)
    const rawTop = Math.min(originViewportY, lastClientY)
    const rawBottom = Math.max(originViewportY, lastClientY)

    return {
      left: Math.max(cRect.left, Math.min(rawLeft, cRect.right)),
      right: Math.max(cRect.left, Math.min(rawRight, cRect.right)),
      top: Math.max(cRect.top, Math.min(rawTop, cRect.bottom)),
      bottom: Math.max(cRect.top, Math.min(rawBottom, cRect.bottom))
    }
  }

  function updateMarqueeAndSelection(): void {
    const container = options.containerRef.value
    if (!container) return

    const box = computeVisibleBox(container)
    marqueeRect.value = {
      left: box.left,
      top: box.top,
      width: Math.max(1, box.right - box.left),
      height: Math.max(1, box.bottom - box.top)
    }

    const hitIds: string[] = []
    const itemEls = container.querySelectorAll<HTMLElement>('[data-memory-id]')
    for (const el of itemEls) {
      const id = el.dataset.memoryId
      if (!id) continue
      const r = el.getBoundingClientRect()
      const intersects =
        r.right >= box.left && r.left <= box.right && r.bottom >= box.top && r.top <= box.bottom
      if (intersects) {
        hitIds.push(id)
      }
    }

    if (additive) {
      options.onUpdateSelection(Array.from(new Set([...baseSelectedIds, ...hitIds])))
    } else {
      options.onUpdateSelection(hitIds)
    }
  }

  function stepAutoScroll(): void {
    const container = options.containerRef.value
    if (!isSelecting.value || !container) {
      scrollRafId = null
      return
    }

    const rect = container.getBoundingClientRect()
    let delta = 0
    if (lastClientY < rect.top + EDGE_SCROLL_ZONE_PX) {
      const ratio = Math.min(
        1,
        (rect.top + EDGE_SCROLL_ZONE_PX - lastClientY) / EDGE_SCROLL_ZONE_PX
      )
      delta = -Math.ceil(ratio * MAX_SCROLL_STEP_PX)
    } else if (lastClientY > rect.bottom - EDGE_SCROLL_ZONE_PX) {
      const ratio = Math.min(
        1,
        (lastClientY - (rect.bottom - EDGE_SCROLL_ZONE_PX)) / EDGE_SCROLL_ZONE_PX
      )
      delta = Math.ceil(ratio * MAX_SCROLL_STEP_PX)
    }

    if (delta !== 0) {
      const prevTop = container.scrollTop
      container.scrollTop += delta
      if (container.scrollTop !== prevTop) {
        updateMarqueeAndSelection()
      }
    }

    scrollRafId = window.requestAnimationFrame(stepAutoScroll)
  }

  function cleanupListeners(): void {
    window.removeEventListener('pointermove', onWindowPointerMove)
    window.removeEventListener('pointerup', onWindowPointerUp)
    window.removeEventListener('pointercancel', onWindowPointerCancel)
    stopAutoScroll()
  }

  function finishDrag(didSelect: boolean): void {
    activePointerId = null
    isSelecting.value = false
    marqueeRect.value = null
    cleanupListeners()

    if (didSelect) {
      window.addEventListener('click', suppressTrailingClick, { capture: true, once: true })
      window.setTimeout(() => {
        window.removeEventListener('click', suppressTrailingClick, { capture: true })
      }, 150)
    }
  }

  function onWindowPointerMove(event: PointerEvent): void {
    if (activePointerId !== event.pointerId) return
    lastClientX = event.clientX
    lastClientY = event.clientY

    if (!isSelecting.value) {
      const dx = event.clientX - startClientX
      const dy = event.clientY - startClientY
      const distance = Math.hypot(dx, dy)
      if (distance < DRAG_THRESHOLD_PX) return

      // Yield horizontal drags starting on a photo card to the card swipe-to-trash/restore gesture
      if (startedOnCard && !additive && Math.abs(dx) >= Math.abs(dy)) {
        finishDrag(false)
        return
      }

      isSelecting.value = true
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(stepAutoScroll)
      }
    }

    updateMarqueeAndSelection()
  }

  function onWindowPointerUp(event: PointerEvent): void {
    if (activePointerId !== event.pointerId) return
    const didSelect = isSelecting.value
    if (didSelect) {
      updateMarqueeAndSelection()
    }
    finishDrag(didSelect)
  }

  function onWindowPointerCancel(event: PointerEvent): void {
    if (activePointerId !== event.pointerId) return
    finishDrag(isSelecting.value)
  }

  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    if (!options.isEnabled()) return

    const container = options.containerRef.value
    if (!container) return

    const target = event.target as HTMLElement | null
    if (
      target?.closest(
        'button, input, textarea, select, a, [data-album-context-menu], [data-media-context-menu]'
      )
    ) {
      return
    }

    const rect = container.getBoundingClientRect()
    // Do not hijack drags starting on the vertical scrollbar
    if (event.clientX >= rect.left + container.clientWidth) return

    activePointerId = event.pointerId
    startClientX = event.clientX
    startClientY = event.clientY
    lastClientX = event.clientX
    lastClientY = event.clientY
    startContentX = event.clientX - rect.left + container.scrollLeft
    startContentY = event.clientY - rect.top + container.scrollTop
    startedOnCard = Boolean(target?.closest('[data-memory-id]'))
    additive = event.shiftKey || event.ctrlKey || event.metaKey
    baseSelectedIds = additive ? [...options.getSelectedIds()] : []
    isSelecting.value = false
    marqueeRect.value = null

    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerUp)
    window.addEventListener('pointercancel', onWindowPointerCancel)
  }

  onBeforeUnmount(() => {
    cleanupListeners()
  })

  return {
    isSelecting,
    marqueeRect,
    onPointerDown
  }
}
