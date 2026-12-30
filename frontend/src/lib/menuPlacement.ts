import type { ScreenRect, Size } from './popoverPlacement'

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * Viewport position of a dropdown menu: under the button with the right edges aligned; above the button when it
 * does not fit below and there is more room above; never outside the viewport.
 */
export function placeMenu(
  anchor: ScreenRect,
  menu: Size,
  viewport: Size,
  gap = 4,
  margin = 8,
): { left: number; top: number } {
  const left = clamp(anchor.right - menu.width, margin, Math.max(margin, viewport.width - menu.width - margin))
  const below = anchor.bottom + gap
  const fitsBelow = below + menu.height <= viewport.height - margin
  const above = anchor.top - gap - menu.height
  const top = fitsBelow || above < margin ? below : above
  return { left, top: clamp(top, margin, Math.max(margin, viewport.height - menu.height - margin)) }
}
