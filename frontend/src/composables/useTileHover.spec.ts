import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { placePopover, POPOVER_SIZE } from '../lib/popoverPlacement'
import { createTileHover, type HoverRaster } from './useTileHover'

const raster: HoverRaster = { id: 'r1', width: 4096, height: 4096, tileSize: 512 }
const image = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 512, height: 512 }) }
// Displayed 512 px for 4096 raster px: 8 raster pixels per displayed pixel.
const at = (px: number, py: number) => ({ clientX: px / 8, clientY: py / 8 })
const blob = () => new Blob(['png'], { type: 'image/png' })

type FetchTile = (id: string, x: number, y: number, size: number, signal: AbortSignal) => Promise<Blob>

function setup(fetchTile: FetchTile, r: HoverRaster = raster, box = image) {
  return createTileHover({ getRaster: () => r, getImage: () => box, fetchTile })
}

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createTileHover', () => {
  // TC-FE03-01 (logic): tile (4, 2) after ~250 ms, 128 px preview
  it('requests the preview of the tile under the pointer only after the delay', async () => {
    const fetchTile = vi.fn<FetchTile>().mockResolvedValue(blob())
    const hover = setup(fetchTile)

    hover.onMove(at(2100, 1100))
    expect(hover.tile.value).toEqual({ x: 4, y: 2 }) // highlight state is immediate
    await tick(249)
    expect(fetchTile).not.toHaveBeenCalled()
    expect(hover.popoverVisible.value).toBe(false)

    await tick(1)
    expect(fetchTile).toHaveBeenCalledTimes(1)
    expect(fetchTile).toHaveBeenCalledWith('r1', 4, 2, 128, expect.any(AbortSignal))
    expect(hover.popoverVisible.value).toBe(true)
    expect(hover.status.value).toBe('ready')
    expect(hover.previewSrc.value).toMatch(/^blob:/)
  })

  // TC-FE03-02
  it('does not request again while the pointer stays in the same tile', async () => {
    const fetchTile = vi.fn<FetchTile>().mockResolvedValue(blob())
    const hover = setup(fetchTile)
    for (let i = 0; i < 30; i++) {
      hover.onMove(at(2060 + i * 15, 1030 + i * 15)) // always inside tile (4, 2)
      await tick(100)
    }
    expect(fetchTile).toHaveBeenCalledTimes(1)
  })

  // TC-FE03-03
  it('sweeping across many tiles only loads the last one', async () => {
    const fetchTile = vi.fn<FetchTile>().mockResolvedValue(blob())
    const hover = setup(fetchTile)
    for (let tx = 0; tx < 8; tx++) {
      hover.onMove(at(tx * 512 + 100, 1100))
      await tick(30)
    }
    await tick(300)
    expect(fetchTile).toHaveBeenCalledTimes(1)
    expect(fetchTile).toHaveBeenCalledWith('r1', 7, 2, 128, expect.any(AbortSignal))
  })

  it('aborts the request in flight and ignores its late result', async () => {
    const pending: { signal: AbortSignal; resolve: (b: Blob) => void }[] = []
    const fetchTile = vi.fn<FetchTile>(
      (_id, _x, _y, _size, signal) => new Promise<Blob>((resolve) => pending.push({ signal, resolve })),
    )
    const hover = setup(fetchTile)

    hover.onMove(at(100, 100)) // tile (0, 0)
    await tick(250)
    expect(pending).toHaveLength(1)

    hover.onMove(at(1100, 100)) // tile (2, 0): old request must be aborted
    expect(pending[0].signal.aborted).toBe(true)
    expect(hover.status.value).toBe('loading')
    expect(hover.previewSrc.value).toBeNull()

    pending[0].resolve(blob()) // the old response arrives late
    await tick(0)
    expect(hover.previewSrc.value).toBeNull() // not shown
    expect(hover.status.value).toBe('loading')

    await tick(250)
    pending[1].resolve(blob())
    await tick(0)
    expect(hover.tile.value).toEqual({ x: 2, y: 0 })
    expect(hover.status.value).toBe('ready')
  })

  // TC-FE03-05 / 06
  it('closes 200 ms after leaving, unless the pointer reaches the popover', async () => {
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()))
    hover.onMove(at(2100, 1100))
    await tick(250)
    expect(hover.popoverVisible.value).toBe(true)

    hover.onLeaveImage()
    await tick(199)
    expect(hover.popoverVisible.value).toBe(true)
    hover.onEnterPopover() // pointer reached the popover in time
    await tick(1000)
    expect(hover.popoverVisible.value).toBe(true)

    hover.onLeavePopover()
    await tick(199)
    expect(hover.popoverVisible.value).toBe(true)
    await tick(1)
    expect(hover.popoverVisible.value).toBe(false)
    expect(hover.tile.value).toBeNull()
    expect(hover.highlight.value).toBeNull()
  })

  it('coming back to the thumbnail cancels the pending close', async () => {
    const fetchTile = vi.fn<FetchTile>().mockResolvedValue(blob())
    const hover = setup(fetchTile)
    hover.onMove(at(2100, 1100))
    await tick(250)

    hover.onLeaveImage()
    await tick(100)
    hover.onMove(at(2110, 1110)) // same tile again
    await tick(1000)
    expect(hover.popoverVisible.value).toBe(true)
    expect(fetchTile).toHaveBeenCalledTimes(1)
  })

  it('leaving before the delay never sends a request', async () => {
    const fetchTile = vi.fn<FetchTile>().mockResolvedValue(blob())
    const hover = setup(fetchTile)
    hover.onMove(at(2100, 1100))
    hover.onLeaveImage()
    await tick(1000)
    expect(fetchTile).not.toHaveBeenCalled()
    expect(hover.highlight.value).toBeNull()
    expect(hover.popoverVisible.value).toBe(false)
  })

  // TC-FE03-07
  it('shows an error state and does not throw when the request fails', async () => {
    const hover = setup(vi.fn<FetchTile>().mockRejectedValue(new Error('offline')))
    hover.onMove(at(2100, 1100))
    await tick(250)
    expect(hover.popoverVisible.value).toBe(true)
    expect(hover.status.value).toBe('error')
  })

  it('closing while a request is in flight aborts it and shows nothing', async () => {
    let signal: AbortSignal | undefined
    let resolve: (b: Blob) => void = () => {}
    const fetchTile = vi.fn<FetchTile>((_i, _x, _y, _s, s) => {
      signal = s
      return new Promise<Blob>((r) => (resolve = r))
    })
    const hover = setup(fetchTile)
    hover.onMove(at(2100, 1100))
    await tick(250)
    hover.closeNow()
    expect(signal?.aborted).toBe(true)
    resolve(blob())
    await tick(0)
    expect(hover.previewSrc.value).toBeNull()
  })

  // TC-FE03-04 / 08: edge tile and pointer exactly on the right/bottom edge
  it('highlights the cropped corner tile of a 1000x700 raster', () => {
    const small: HoverRaster = { id: 'r2', width: 1000, height: 700, tileSize: 512 }
    const box = { getBoundingClientRect: () => ({ left: 50, top: 20, width: 512, height: 358 }) }
    const hover = setup(vi.fn<FetchTile>(), small, box)

    hover.onMove({ clientX: 50 + 512, clientY: 20 + 358 }) // on the border: clamped into the image
    expect(hover.tile.value).toEqual({ x: 1, y: 1 })
    const h = hover.highlight.value!
    expect(h.left).toBeCloseTo(262.14, 1)
    expect(h.width).toBeCloseTo(249.86, 1)
    expect(h.height).toBeCloseTo(96.14, 1)
    expect(h.left + h.width).toBeCloseTo(512, 5)
    expect(h.top + h.height).toBeCloseTo(358, 5)
    // anchor is the same rectangle in viewport coordinates
    expect(hover.anchor.value!.left).toBeCloseTo(50 + h.left, 5)
    expect(hover.anchor.value!.bottom).toBeCloseTo(20 + 358, 5)
  })

  // TC-FE03-05: the pointer must be able to travel from the tile into the popover
  // without the preview switching to a tile that is crossed on the way.
  it.each([
    { name: 'popover on the right', boxLeft: 100, direction: 1 },
    { name: 'popover flipped to the left', boxLeft: 700, direction: -1 },
  ])('keeps the same tile while the pointer moves into the popover ($name)', async ({ boxLeft, direction }) => {
    const r: HoverRaster = { id: 'r3', width: 1000, height: 700, tileSize: 512 }
    const box = { getBoundingClientRect: () => ({ left: boxLeft, top: 50, width: 512, height: 358 }) }
    const viewport = { width: 1366, height: 768 }
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), r, box)

    // Start in the middle of tile (0,0) for a right popover, of tile (1,0) for a flipped one.
    const startX = direction === 1 ? boxLeft + 100 : boxLeft + 400
    const expected = direction === 1 ? { x: 0, y: 0 } : { x: 1, y: 0 }
    const y = 50 + 100
    hover.onMove({ clientX: startX, clientY: y })
    await tick(250)
    expect(hover.tile.value).toEqual(expected)

    const pos = placePopover(hover.anchor.value!, POPOVER_SIZE, viewport)
    const inside = (x: number) => x >= pos.left && x < pos.left + POPOVER_SIZE.width
    const target = pos.left + (direction === 1 ? 20 : POPOVER_SIZE.width - 20)
    let region: 'image' | 'popover' | 'gap' = 'image'
    for (let x = startX; direction === 1 ? x <= target : x >= target; x += direction) {
      const next = inside(x) ? 'popover' : x >= boxLeft && x < boxLeft + 512 ? 'image' : 'gap'
      if (next !== region) {
        if (region === 'image') hover.onLeaveImage()
        if (region === 'popover') hover.onLeavePopover()
        if (next === 'popover') hover.onEnterPopover()
        region = next
      }
      if (region === 'image') hover.onMove({ clientX: x, clientY: y })
      await tick(5)
      expect(hover.tile.value, `tile changed at x=${x}`).toEqual(expected)
    }
    expect(region).toBe('popover')
    await tick(1000)
    expect(hover.popoverVisible.value).toBe(true)
    expect(hover.tile.value).toEqual(expected)
  })
})
