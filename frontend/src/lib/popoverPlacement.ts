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

/** Popover box used for placement. Width matches the `w-44` class; height is an upper estimate. */
export const POPOVER_SIZE: Size = { width: 176, height: 250 }

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * Position (viewport coordinates) of a popover next to `anchor`: right of it by default,
 * left when there is no room, never outside the viewport.
 *
 * The anchor is the hovered tile, which contains the cursor, so a popover beside it does
 * not cover the cursor. The default gap is 0 on purpose: any gap would be image area
 * belonging to a neighbouring tile, and crossing it would switch the preview to that tile
 * before the pointer reaches the popover.
 */
export function placePopover(
  anchor: ScreenRect,
  popover: Size,
  viewport: Size,
  gap = 0,
  margin = 8,
): { left: number; top: number } {
  let left = anchor.right + gap
  if (left + popover.width > viewport.width - margin) left = anchor.left - gap - popover.width
  left = clamp(left, margin, Math.max(margin, viewport.width - popover.width - margin))
  const top = clamp(anchor.top, margin, Math.max(margin, viewport.height - popover.height - margin))
  return { left, top }
}
