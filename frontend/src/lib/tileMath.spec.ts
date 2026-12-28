import { describe, expect, it } from 'vitest'
import { MIN_HIGHLIGHT_PX } from './config'
import {
  centeredScroll,
  isTileInRange,
  loadOrderCenter,
  parseTileCoordinate,
  pixelToTile,
  pointerToPixel,
  pointerToTile,
  sortByDistance,
  tileDisplayRect,
  tileRectOnDisplay,
  tilesInRange,
  tileWindow,
  visibleTileRange,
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

describe('tileDisplayRect', () => {
  it('places a full tile at its pixel offset when the scale is 1', () => {
    expect(tileDisplayRect(4, 2, 512, 4096, 4096, 1)).toEqual({ left: 2048, top: 1024, width: 512, height: 512 })
  })

  // TC-FE05-08: the edge tile keeps its real size
  it('crops the edge tile of a 1000x700 raster', () => {
    expect(tileDisplayRect(1, 1, 512, 1000, 700, 1)).toEqual({ left: 512, top: 512, width: 488, height: 188 })
  })

  it('scales positions and sizes without gaps between neighbours', () => {
    const scale = 0.3
    for (let x = 0; x < 3; x++) {
      const a = tileDisplayRect(x, 0, 512, 1300, 512, scale)
      const b = tileDisplayRect(x + 1, 0, 512, 1300, 512, scale)
      if (x < 2) expect(a.left + a.width).toBe(b.left)
    }
    const last = tileDisplayRect(2, 0, 512, 1300, 512, scale)
    expect(last.left + last.width).toBe(Math.round(1300 * scale))
  })
})

describe('visibleTileRange', () => {
  // 8 x 8 grid of 512 px tiles, view 1366 x 768
  const range = (left: number, top: number, ring = 0, cols = 8, rows = 8, w = 1366, h = 768) =>
    visibleTileRange(left, top, w, h, 512, cols, rows, ring)

  // TC-FE05-01
  it('covers the tiles touching the view', () => {
    expect(range(1621, 896)).toEqual({ colMin: 3, colMax: 5, rowMin: 1, rowMax: 3 })
  })

  it('adds the preload ring on every side', () => {
    expect(range(1621, 896, 1)).toEqual({ colMin: 2, colMax: 6, rowMin: 0, rowMax: 4 })
  })

  it('clamps the ring at all four borders', () => {
    expect(range(0, 0, 1)).toEqual({ colMin: 0, colMax: 3, rowMin: 0, rowMax: 2 })
    expect(range(4096 - 1366, 4096 - 768, 1)).toEqual({ colMin: 4, colMax: 7, rowMin: 5, rowMax: 7 })
  })

  it('does not include the next tile when the view ends exactly on a tile boundary', () => {
    expect(visibleTileRange(512, 0, 1024, 512, 512, 8, 8, 0)).toEqual({ colMin: 1, colMax: 2, rowMin: 0, rowMax: 0 })
  })

  it('shows every tile of a raster smaller than the view', () => {
    expect(range(0, 0, 1, 2, 2, 1920, 1080)).toEqual({ colMin: 0, colMax: 1, rowMin: 0, rowMax: 1 })
  })

  it('returns null while the view has no size', () => {
    expect(range(0, 0, 1, 8, 8, 0, 0)).toBeNull()
  })
})

describe('tilesInRange', () => {
  it('lists tiles row by row', () => {
    expect(tilesInRange({ colMin: 1, colMax: 2, rowMin: 0, rowMax: 1 })).toEqual([
      { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 },
    ])
  })
})

describe('centeredScroll', () => {
  const content = 4096

  // TC-FE05-02
  it('centres a tile in the middle of the raster', () => {
    const rect = tileDisplayRect(4, 2, 512, content, content, 1)
    expect(centeredScroll(rect, 1366, 768, content, content)).toEqual({ left: 1621, top: 896 })
  })

  it('stays at 0 for the top-left tile', () => {
    const rect = tileDisplayRect(0, 0, 512, content, content, 1)
    expect(centeredScroll(rect, 1366, 768, content, content)).toEqual({ left: 0, top: 0 })
  })

  it('stops at the right and bottom edge for the last tile', () => {
    const rect = tileDisplayRect(7, 7, 512, content, content, 1)
    expect(centeredScroll(rect, 1366, 768, content, content)).toEqual({ left: content - 1366, top: content - 768 })
  })

  it('uses 0 when the raster is smaller than the view', () => {
    const rect = tileDisplayRect(1, 1, 512, 1000, 700, 1)
    expect(centeredScroll(rect, 1920, 1080, 1000, 700)).toEqual({ left: 0, top: 0 })
  })

  it('works with a scale other than 1', () => {
    const rect = tileDisplayRect(2, 0, 1024, 4096, 1024, 0.5)
    expect(rect).toEqual({ left: 1024, top: 0, width: 512, height: 512 })
    expect(centeredScroll(rect, 800, 400, 2048, 512)).toEqual({ left: 880, top: 56 })
  })
})

describe('sortByDistance', () => {
  // TC-FE05-03
  it('puts the centre tile first, then nearer tiles before farther ones', () => {
    const tiles = tilesInRange({ colMin: 0, colMax: 2, rowMin: 0, rowMax: 2 })
    const sorted = sortByDistance(tiles, { x: 1, y: 1 })
    expect(sorted[0]).toEqual({ x: 1, y: 1 })
    expect(sorted.slice(1, 5)).toEqual([{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }])
    expect(sorted.slice(5)).toEqual([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }, { x: 2, y: 2 }])
  })

  it('does not change the input array', () => {
    const tiles = [{ x: 2, y: 0 }, { x: 0, y: 0 }]
    sortByDistance(tiles, { x: 0, y: 0 })
    expect(tiles).toEqual([{ x: 2, y: 0 }, { x: 0, y: 0 }])
  })
})

describe('loadOrderCenter', () => {
  const range = { colMin: 0, colMax: 3, rowMin: 0, rowMax: 2 }

  // Review finding: at the raster edge the view middle is a neighbour, the selected tile must still be first
  it('uses the selected tile while it is in the loading area', () => {
    expect(loadOrderCenter(range, { x: 0, y: 0 }, { x: 1, y: 0 })).toEqual({ x: 0, y: 0 })
    expect(loadOrderCenter(range, { x: 3, y: 2 }, { x: 2, y: 1 })).toEqual({ x: 3, y: 2 })
  })

  it('falls back to the middle of the view once the selected tile is out of range', () => {
    expect(loadOrderCenter(range, { x: 7, y: 7 }, { x: 1, y: 1 })).toEqual({ x: 1, y: 1 })
  })

  it('puts a corner tile first in the load order', () => {
    const tiles = tilesInRange(range)
    expect(sortByDistance(tiles, loadOrderCenter(range, { x: 0, y: 0 }, { x: 1, y: 0 }))[0]).toEqual({ x: 0, y: 0 })
  })
})

// TC-FE06-03
describe('pointerToTile', () => {
  it('maps the spec §4.3 example (256, 128 on a 512 px thumbnail of 4096 px) to tile (4, 2)', () => {
    expect(pointerToTile(256, 128, 512, 512, 4096, 4096, 512)).toEqual({ x: 4, y: 2 })
  })

  it('maps the right and bottom edge to the last tile of a raster not divisible by the tile size', () => {
    expect(pointerToTile(512, 358, 512, 358, 1000, 700, 512)).toEqual({ x: 1, y: 1 })
  })

  it('maps the top-left corner and clamps outside positions', () => {
    expect(pointerToTile(0, 0, 512, 512, 4096, 4096, 512)).toEqual({ x: 0, y: 0 })
    expect(pointerToTile(-5, 9999, 512, 512, 4096, 4096, 512)).toEqual({ x: 0, y: 7 })
  })
})
