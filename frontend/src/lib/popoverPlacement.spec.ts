import { describe, expect, it } from 'vitest'
import { isHeadingTo, needsRealign, placePopover, popoverRect } from './popoverPlacement'

const popover = { width: 176, height: 240 }
const viewport = { width: 1366, height: 768 }
const image = { left: 100, top: 100, right: 374, bottom: 374 }

describe('placePopover', () => {
  it('goes to the right of the image, flush with its edge, centred on the pointer row', () => {
    const placed = placePopover(image, { x: 150, y: 200 }, popover, viewport)
    expect(placed).toEqual({ side: 'right', left: 374, top: 200 - 120 })
  })

  it('never covers the image: it starts where the image ends', () => {
    for (const y of [101, 250, 373]) {
      const placed = placePopover(image, { x: 150, y }, popover, viewport)
      expect(placed.left).toBeGreaterThanOrEqual(image.right)
    }
  })

  // TC-FE03-09: near the right edge of a 1366 px wide screen
  it('flips to the left when the right side has no room, and stays inside the viewport', () => {
    const right = { left: 1100, top: 100, right: 1300, bottom: 300 }
    const placed = placePopover(right, { x: 1150, y: 200 }, popover, viewport)
    expect(placed.side).toBe('left')
    expect(placed.left).toBe(1100 - 176)
    expect(placed.left + popover.width).toBeLessThanOrEqual(right.left)
  })

  it('keeps the pointer row inside the popover even when the tile is taller than the popover', () => {
    const tall = { left: 100, top: 20, right: 600, bottom: 1000 }
    for (const y of [30, 400, 700]) {
      const placed = placePopover(tall, { x: 150, y }, popover, { width: 1366, height: 1080 })
      expect(placed.top).toBeLessThanOrEqual(y)
      expect(placed.top + popover.height).toBeGreaterThanOrEqual(y)
    }
  })

  it('moves up when the popover would pass the bottom edge', () => {
    const placed = placePopover(image, { x: 150, y: 750 }, popover, viewport)
    expect(placed.top).toBe(768 - 240 - 8)
    expect(placed.top + popover.height).toBeGreaterThanOrEqual(750 - 120) // still near the pointer
  })

  it('never goes above or left of the margin', () => {
    const placed = placePopover({ left: 0, top: -50, right: 10, bottom: -40 }, { x: 5, y: -45 }, popover, {
      width: 150,
      height: 200,
    })
    expect(placed.left).toBeGreaterThanOrEqual(8)
    expect(placed.top).toBeGreaterThanOrEqual(8)
  })

  // Narrow screen (< 640 px): no room on either side, so it must not sit on the image.
  it('goes below the image on a narrow screen', () => {
    const narrow = { width: 400, height: 900 }
    const img = { left: 20, top: 100, right: 380, bottom: 400 }
    const placed = placePopover(img, { x: 100, y: 200 }, popover, narrow)
    expect(placed.side).toBe('below')
    expect(placed.top).toBe(img.bottom)
    expect(placed.left).toBe(100 - 88)
    expect(placed.left + popover.width).toBeLessThanOrEqual(narrow.width)
  })

  it('goes above the image when there is no room below', () => {
    const narrow = { width: 400, height: 600 }
    const img = { left: 20, top: 300, right: 380, bottom: 560 }
    const placed = placePopover(img, { x: 100, y: 400 }, popover, narrow)
    expect(placed.side).toBe('below')
    expect(placed.top + popover.height).toBe(img.top)
  })
})

describe('needsRealign', () => {
  it('is false while the pointer row is well inside the popover, true near its ends', () => {
    const placement = placePopover(image, { x: 150, y: 300 }, popover, viewport) // top 180
    expect(needsRealign(placement, { x: 150, y: 300 }, popover)).toBe(false)
    expect(needsRealign(placement, { x: 150, y: 185 }, popover)).toBe(true)
    expect(needsRealign(placement, { x: 150, y: 415 }, popover)).toBe(true)
  })

  it('uses the horizontal span for a popover below the image', () => {
    const narrow = { width: 400, height: 900 }
    const img = { left: 20, top: 100, right: 380, bottom: 400 }
    const placement = placePopover(img, { x: 200, y: 200 }, popover, narrow)
    expect(needsRealign(placement, { x: 200, y: 200 }, popover)).toBe(false)
    expect(needsRealign(placement, { x: 20, y: 200 }, popover)).toBe(true)
  })
})

describe('isHeadingTo', () => {
  const rect = popoverRect({ side: 'right', left: 374, top: 180, }, popover)

  it('is true when the movement points at the rectangle', () => {
    expect(isHeadingTo({ x: 200, y: 300 }, { x: 210, y: 300 }, rect)).toBe(true)
    expect(isHeadingTo({ x: 200, y: 290 }, { x: 210, y: 295 }, rect)).toBe(true) // slightly diagonal
  })

  it('is false when moving away or past it', () => {
    expect(isHeadingTo({ x: 210, y: 300 }, { x: 200, y: 300 }, rect)).toBe(false)
    expect(isHeadingTo({ x: 200, y: 300 }, { x: 205, y: 700 }, rect)).toBe(false) // mostly downward
  })

  it('is false without movement and for movement along the wrong axis', () => {
    expect(isHeadingTo({ x: 200, y: 300 }, { x: 200, y: 300 }, rect)).toBe(false)
    expect(isHeadingTo({ x: 200, y: 500 }, { x: 210, y: 500 }, rect)).toBe(false) // row below the popover
  })
})
