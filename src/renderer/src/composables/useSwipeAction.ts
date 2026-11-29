import { computed, ref, type ComputedRef, type Ref } from 'vue'

export interface UseSwipeActionOptions {
  allowRight: () => boolean
  allowLeft: () => boolean
  onSwipeRight: () => void
  onSwipeLeft: () => void
  rightThreshold?: number
  leftThreshold?: number
}

export interface UseSwipeActionReturn {
  offsetX: Ref<number>
  isDragging: Ref<boolean>
  isArmedLeft: ComputedRef<boolean>
  onPointerDown: (event: PointerEvent) => void
  onPointerMove: (event: PointerEvent) => void
  onPointerUp: (event: PointerEvent) => void
  onPointerCancel: (event: PointerEvent) => void
  consumeSuppressedClick: () => boolean
}

/**
 * Detects horizontal pointer drag/touch swipes without blocking clicks or vertical scroll.
 * Rightward swipes trigger immediately upon crossing rightThreshold (no drop target needed).
 */
export function useSwipeAction(options: UseSwipeActionOptions): UseSwipeActionReturn {
  const rightThreshold = options.rightThreshold ?? 52
  const leftThreshold = options.leftThreshold ?? 68
  const offsetX = ref(0)
  const isDragging = ref(false)

  let activePointerId: number | null = null
  let startX = 0
  let startY = 0
  let axisLocked: 'x' | 'y' | null = null
  let triggeredRight = false
  let suppressClick = false

  const isArmedLeft = computed(() => options.allowLeft() && offsetX.value <= -leftThreshold)

  function onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    if (event.pointerType === 'mouse' && (event.shiftKey || event.ctrlKey || event.metaKey)) return
    const target = event.target as HTMLElement | null
    if (target?.closest('button')) return

    activePointerId = event.pointerId
    startX = event.clientX
    startY = event.clientY
    axisLocked = null
    triggeredRight = false
    isDragging.value = false
    offsetX.value = 0
  }

  function onPointerMove(event: PointerEvent): void {
    if (activePointerId !== event.pointerId || triggeredRight) return
    const dx = event.clientX - startX
    const dy = event.clientY - startY

    if (!axisLocked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        axisLocked = 'x'
        isDragging.value = true
        try {
          ;(event.currentTarget as HTMLElement | null)?.setPointerCapture(event.pointerId)
        } catch {
          // ignore capture errors
        }
      } else {
        axisLocked = 'y'
        activePointerId = null
        return
      }
    }

    if (axisLocked !== 'x') return

    if (dx > 0 && options.allowRight()) {
      offsetX.value = Math.min(rightThreshold, dx * 0.92)
      if (dx >= rightThreshold) {
        triggeredRight = true
        activePointerId = null
        axisLocked = null
        isDragging.value = false
        suppressClick = true
        window.setTimeout(() => {
          suppressClick = false
        }, 120)
        try {
          ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture(event.pointerId)
        } catch {
          // ignore release errors
        }
        // Trigger while visual offset is still at threshold so originRect matches seamlessly
        options.onSwipeRight()
        window.requestAnimationFrame(() => {
          offsetX.value = 0
        })
      }
      return
    }

    if (dx < 0 && options.allowLeft()) {
      offsetX.value = Math.max(-108, dx)
      return
    }

    offsetX.value = Math.max(-14, Math.min(14, dx * 0.14))
  }

  function finishPointer(event: PointerEvent, commit: boolean): void {
    if (activePointerId !== event.pointerId) return

    const finalX = offsetX.value
    const didLockX = axisLocked === 'x'

    activePointerId = null
    axisLocked = null
    isDragging.value = false
    offsetX.value = 0

    if (didLockX && Math.abs(finalX) >= 8) {
      suppressClick = true
      window.setTimeout(() => {
        suppressClick = false
      }, 80)
    }

    if (!commit || !didLockX || triggeredRight) return

    if (options.allowLeft() && finalX <= -leftThreshold) {
      options.onSwipeLeft()
    }
  }

  function consumeSuppressedClick(): boolean {
    if (!suppressClick) return false
    suppressClick = false
    return true
  }

  return {
    offsetX,
    isDragging,
    isArmedLeft,
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: PointerEvent) => finishPointer(e, true),
    onPointerCancel: (e: PointerEvent) => finishPointer(e, false),
    consumeSuppressedClick
  }
}
