import { describe, expect, it } from 'vitest'
import { placePopover } from './popoverPlacement'

const popover = { width: 176, height: 240 }
const viewport = { width: 1366, height: 768 }

describe('placePopover', () => {
  it('goes to the right of the anchor, touching it, when there is room', () => {
    const anchor = { left: 100, top: 100, right: 150, bottom: 140 }
    expect(placePopover(anchor, popover, viewport)).toEqual({ left: 150, top: 100 })
  })

  it('keeps an explicit gap when asked', () => {
    const anchor = { left: 100, top: 100, right: 150, bottom: 140 }
    expect(placePopover(anchor, popover, viewport, 8)).toEqual({ left: 158, top: 100 })
  })

  // TC-FE03-09: near the right edge of a 1366 px wide screen
  it('flips to the left near the right edge and stays inside the viewport', () => {
    const anchor = { left: 1250, top: 100, right: 1300, bottom: 140 }
    const placed = placePopover(anchor, popover, viewport)
    expect(placed.left).toBe(1250 - 176)
    expect(placed.left + popover.width).toBeLessThanOrEqual(anchor.left)
    expect(placed.left + popover.width).toBeLessThanOrEqual(viewport.width)
  })

  it('moves up when the popover would pass the bottom edge', () => {
    const anchor = { left: 100, top: 700, right: 150, bottom: 740 }
    const placed = placePopover(anchor, popover, viewport)
    expect(placed.top).toBe(768 - 240 - 8)
  })

  it('never goes above or left of the margin', () => {
    const anchor = { left: 0, top: -50, right: 10, bottom: -40 }
    const placed = placePopover(anchor, popover, { width: 150, height: 200 })
    expect(placed.left).toBeGreaterThanOrEqual(8)
    expect(placed.top).toBeGreaterThanOrEqual(8)
  })
})
