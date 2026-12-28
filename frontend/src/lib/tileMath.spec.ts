import { describe, expect, it } from 'vitest'
import { MIN_HIGHLIGHT_PX } from './config'
import {
  isTileInRange,
  parseTileCoordinate,
  pixelToTile,
  pointerToPixel,
  tileRectOnDisplay,
  tileWindow,
} from './tileMath'

describe('pointerToPixel + pixelToTile', () => {
  // TC-FE01-01: example from spec §4.3
  it('maps the spec example to pixel (2048, 1024) and tile (4, 2)', () => {
    const px = pointerToPixel(256, 128, 512, 512, 4096, 4096)
    expect(px).toEqual({ x: 2048, y: 1024 })
    expect(pixelToTile(px.x, px.y, 512)).toEqual({ x: 4, y: 2 })
  })

  // TC-FE01-02
  it('clamps the right/bottom edge to the last pixel', () => {
    const px = pointerToPixel(512, 358, 512, 358, 1000, 700)
    expect(px).toEqual({ x: 999, y: 699 })
    expect(pixelToTile(px.x, px.y, 512)).toEqual({ x: 1, y: 1 })
  })

  // TC-FE01-03
  it('clamps negative offsets to pixel (0, 0)', () => {
    expect(pointerToPixel(-1, -1, 512, 358, 1000, 700)).toEqual({ x: 0, y: 0 })
  })

  it('floors fractional positions', () => {
    expect(pointerToPixel(100.9, 50.2, 512, 512, 1024, 1024)).toEqual({ x: 201, y: 100 })
  })
})

describe('tileWindow', () => {
  // TC-FE01-04
  it('crops the corner tile of a 1000x700 raster', () => {
    expect(tileWindow(1, 1, 512, 1000, 700)).toEqual({ colOff: 512, rowOff: 512, width: 488, height: 188 })
  })

  it('returns a full tile when the raster is large enough', () => {
    expect(tileWindow(4, 2, 512, 4096, 4096)).toEqual({ colOff: 2048, rowOff: 1024, width: 512, height: 512 })
  })

  it('returns the whole raster for a raster smaller than one tile', () => {
    expect(tileWindow(0, 0, 512, 300, 200)).toEqual({ colOff: 0, rowOff: 0, width: 300, height: 200 })
  })
})

describe('tileRectOnDisplay', () => {
  // TC-FE01-05
  it('keeps at least the minimum size for a tiny tile on a huge raster', () => {
    const first = tileRectOnDisplay(0, 0, 512, 40000, 40000, 512, 512)
    expect(first.width).toBeGreaterThanOrEqual(MIN_HIGHLIGHT_PX)
    expect(first.height).toBeGreaterThanOrEqual(MIN_HIGHLIGHT_PX)
    expect(first.left).toBe(0)
    expect(first.top).toBe(0)

    // Last tile column/row is only 64 px of raster (0.8 px displayed): enlarged but inside the image.
    const last = tileRectOnDisplay(78, 78, 512, 40000, 40000, 512, 512)
    expect(last.width).toBe(MIN_HIGHLIGHT_PX)
    expect(last.left + last.width).toBeLessThanOrEqual(512)
    expect(last.top + last.height).toBeLessThanOrEqual(512)
  })

  // TC-FE03-04 numbers
  it('crops the corner tile of 1000x700 on a 512x358 thumbnail', () => {
    const rect = tileRectOnDisplay(1, 1, 512, 1000, 700, 512, 358)
    expect(rect.left).toBeCloseTo(262.14, 1)
    expect(rect.top).toBeCloseTo(261.85, 1)
    expect(rect.width).toBeCloseTo(249.86, 1)
    expect(rect.height).toBeCloseTo(96.14, 1)
    expect(rect.left + rect.width).toBeCloseTo(512, 5)
    expect(rect.top + rect.height).toBeCloseTo(358, 5)
  })
})

describe('isTileInRange', () => {
  // TC-FE01-06
  it('accepts only coordinates inside the grid', () => {
    expect(isTileInRange(2, 0, 2, 2)).toBe(false)
    expect(isTileInRange(-1, 0, 2, 2)).toBe(false)
    expect(isTileInRange(1, 1, 2, 2)).toBe(true)
  })

  it('rejects non-integer coordinates', () => {
    expect(isTileInRange(0.5, 0, 2, 2)).toBe(false)
    expect(isTileInRange(Number.NaN, 0, 2, 2)).toBe(false)
  })
})

describe('parseTileCoordinate', () => {
  it('accepts non-negative integers written as digits', () => {
    expect(parseTileCoordinate('0')).toBe(0)
    expect(parseTileCoordinate('12')).toBe(12)
  })

  // TC-FE04-05: `/tiles/a/0` and friends
  it('rejects anything else', () => {
    for (const raw of ['a', '', '-1', '1.5', '1e2', ' 1', '0x10', '99999999999999999999', undefined, ['1'], null]) {
      expect(parseTileCoordinate(raw)).toBeNull()
    }
  })
})
