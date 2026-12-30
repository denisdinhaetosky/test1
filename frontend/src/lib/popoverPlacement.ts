export interface ScreenRect {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Size {
  width: number
  height: number
}

export interface ScreenPoint {
  x: number
  y: number
}

export type PopoverSide = 'right' | 'left' | 'below'

export interface PopoverPlacement {
  left: number
  top: number
  side: PopoverSide
}

/** Popover box used for placement. Width matches the `w-44` class; height is an upper estimate. */
export const POPOVER_SIZE: Size = { width: 176, height: 250 }

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * Position (viewport coordinates) of the popover next to the thumbnail, never on top of it, so it
 * does not hide any tile or the cursor.
 *
 * - Right of the image when there is room, otherwise left of it, flush with the image edge.
 * - Vertically centred on `pointer`, so the row the pointer came from is always inside the popover,
 *   even when the hovered tile is taller than the popover.
 * - When neither side has room (narrow screen) it goes below the image, centred on the pointer
 *   column; if that does not fit either, above the image; as a last resort it is kept inside the
 *   viewport and may overlap the image.
 */
export function placePopover(
  image: ScreenRect,
  pointer: ScreenPoint,
  popover: Size,
  viewport: Size,
  margin = 8,
): PopoverPlacement {
  const maxLeft = Math.max(margin, viewport.width - popover.width - margin)
  const maxTop = Math.max(margin, viewport.height - popover.height - margin)

  if (image.right + popover.width <= viewport.width - margin) {
    return { side: 'right', left: image.right, top: clamp(pointer.y - popover.height / 2, margin, maxTop) }
  }
  if (image.left - popover.width >= margin) {
    return { side: 'left', left: image.left - popover.width, top: clamp(pointer.y - popover.height / 2, margin, maxTop) }
  }
  const left = clamp(pointer.x - popover.width / 2, margin, maxLeft)
  if (image.bottom + popover.height <= viewport.height - margin) {
    return { side: 'below', left, top: image.bottom }
  }
  if (image.top - popover.height >= margin) {
    return { side: 'below', left, top: image.top - popover.height }
  }
  return { side: 'below', left, top: clamp(image.bottom, margin, maxTop) }
}

/**
 * True when the pointer has drifted close to the end of the popover along the axis it is aligned
 * on, so the popover should be re-centred on the pointer. Without this, a tall tile would let the
 * pointer leave the image on a row beside the popover instead of into it.
 */
export function needsRealign(
  placement: PopoverPlacement,
  pointer: ScreenPoint,
  popover: Size,
  edge = 16,
): boolean {
  if (placement.side === 'below') {
    return pointer.x < placement.left + edge || pointer.x > placement.left + popover.width - edge
  }
  return pointer.y < placement.top + edge || pointer.y > placement.top + popover.height - edge
}

/** Rectangle covered by a placed popover. */
export function popoverRect(placement: PopoverPlacement, popover: Size): ScreenRect {
  return {
    left: placement.left,
    top: placement.top,
    right: placement.left + popover.width,
    bottom: placement.top + popover.height,
  }
}

/**
 * True when moving from `from` to `to` and continuing in the same direction reaches `rect`.
 * Used to tell "going to the popover" apart from "sweeping across the thumbnail".
 */
export function isHeadingTo(from: ScreenPoint, to: ScreenPoint, rect: ScreenRect): boolean {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) return false
  let near = 0 // the ray starts at `to` and only looks forward
  let far = Infinity
  const axes: [number, number, number, number][] = [
    [to.x, dx, rect.left, rect.right],
    [to.y, dy, rect.top, rect.bottom],
  ]
  for (const [position, delta, low, high] of axes) {
    if (delta === 0) {
      if (position < low || position > high) return false
      continue
    }
    const t1 = (low - position) / delta
    const t2 = (high - position) / delta
    near = Math.max(near, Math.min(t1, t2))
    far = Math.min(far, Math.max(t1, t2))
    if (near > far) return false
  }
  return true
}
