import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POPOVER_INTENT_MS } from '../lib/config'
import { popoverRect, POPOVER_SIZE } from '../lib/popoverPlacement'
import { createTileHover, type HoverRaster } from './useTileHover'

const raster: HoverRaster = { id: 'r1', width: 4096, height: 4096, tileSize: 512 }
const image = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 512, height: 512 }) }
// Displayed 512 px for 4096 raster px: 8 raster pixels per displayed pixel.
const at = (px: number, py: number) => ({ clientX: px / 8, clientY: py / 8 })
const blob = () => new Blob(['png'], { type: 'image/png' })

type FetchTile = (id: string, x: number, y: number, size: number, signal: AbortSignal) => Promise<Blob>

const bigScreen = { width: 1366, height: 768 }

function setup(fetchTile: FetchTile, r: HoverRaster = raster, box = image, viewport = bigScreen) {
  return createTileHover({ getRaster: () => r, getImage: () => box, fetchTile, getViewport: () => viewport })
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

    hover.onMove(at(100, 1100)) // tile (0, 2), straight down: old request must be aborted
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
    expect(hover.tile.value).toEqual({ x: 0, y: 2 })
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
    // the popover goes beside the image (right edge at 50 + 512), not over the tile
    expect(hover.placement.value!.side).toBe('right')
    expect(hover.placement.value!.left).toBe(50 + 512)
  })

})

// --- Popover beside the image (CR: popover placement) ---------------------------------------

type Rect = { left: number; top: number; right: number; bottom: number }
type Walker = { x: number; y: number; region: 'image' | 'popover' | 'gap' }
const inRect = (x: number, y: number, r: Rect) => x >= r.left && x < r.right && y >= r.top && y < r.bottom

/** A thumbnail of the given size placed at (left, top), as the box the hover logic measures. */
function thumbnail(left: number, top: number, width: number, height: number) {
  const rect: Rect = { left, top, right: left + width, bottom: top + height }
  return { rect, box: { getBoundingClientRect: () => ({ left, top, width, height }) } }
}

/** Move the pointer in 5 px steps, 5 ms apart (~1000 px/s), sending the events the DOM would. */
async function walk(hover: ReturnType<typeof createTileHover>, image: Rect, w: Walker, to: { x: number; y: number }) {
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - w.x, to.y - w.y) / 5))
  const [sx, sy] = [w.x, w.y]
  for (let i = 1; i <= n; i++) {
    const x = sx + ((to.x - sx) * i) / n
    const y = sy + ((to.y - sy) * i) / n
    const pop = hover.placement.value ? popoverRect(hover.placement.value, POPOVER_SIZE) : null
    const next = pop && hover.popoverVisible.value && inRect(x, y, pop) ? 'popover' : inRect(x, y, image) ? 'image' : 'gap'
    if (next !== w.region) {
      if (w.region === 'image') hover.onLeaveImage()
      if (w.region === 'popover') hover.onLeavePopover()
      if (next === 'popover') hover.onEnterPopover()
      w.region = next
    }
    if (w.region === 'image') hover.onMove({ clientX: x, clientY: y })
    ;[w.x, w.y] = [x, y]
    await tick(5)
  }
}

describe('popover beside the image', () => {
  const small: HoverRaster = { id: 'r3', width: 1000, height: 700, tileSize: 512 }

  // TC-FE03-05: from any row of the hovered tile, the pointer reaches the popover without the
  // preview switching to a tile crossed on the way.
  it.each([
    { name: 'top row of the tile', y: 56 },
    { name: 'middle row of the tile', y: 180 },
    { name: 'bottom row of the tile', y: 306 },
  ])('keeps the tile while the pointer goes right into the popover ($name)', async ({ y }) => {
    const { rect, box } = thumbnail(100, 50, 512, 358) // tile (0,0) is 262 x 262 displayed
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), small, box)
    const w: Walker = { x: 160, y, region: 'image' }
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)
    expect(hover.tile.value).toEqual({ x: 0, y: 0 })

    await walk(hover, rect, w, { x: 700, y }) // out of the image, into the popover
    expect(w.region).toBe('popover')
    await tick(1000)
    expect(hover.popoverVisible.value).toBe(true)
    expect(hover.tile.value).toEqual({ x: 0, y: 0 })
  })

  it('keeps the tile when the popover is flipped to the left of the image', async () => {
    const { rect, box } = thumbnail(700, 50, 512, 358)
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), small, box)
    const w: Walker = { x: 1100, y: 180, region: 'image' } // tile (1,0)
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)
    expect(hover.placement.value!.side).toBe('left')

    await walk(hover, rect, w, { x: 600, y: 180 })
    expect(w.region).toBe('popover')
    expect(hover.tile.value).toEqual({ x: 1, y: 0 })
  })

  it('re-centres the popover on the pointer in a tile taller than the popover', async () => {
    // One 400 px tall tile: the pointer enters at the top, then goes to the bottom row.
    const one: HoverRaster = { id: 'r4', width: 512, height: 512, tileSize: 512 }
    const { rect, box } = thumbnail(100, 50, 400, 400)
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), one, box)
    const w: Walker = { x: 150, y: 60, region: 'image' }
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)

    await walk(hover, rect, w, { x: 150, y: 440 }) // same tile, 380 px lower
    const placed = hover.placement.value!
    expect(placed.top).toBeLessThanOrEqual(440)
    expect(placed.top + POPOVER_SIZE.height).toBeGreaterThanOrEqual(440)

    await walk(hover, rect, w, { x: 600, y: 440 })
    expect(w.region).toBe('popover')
    expect(hover.tile.value).toEqual({ x: 0, y: 0 })
  })

  it('on a narrow screen the popover goes below the image and is reachable', async () => {
    const { rect, box } = thumbnail(20, 50, 360, 252)
    const narrow = { width: 400, height: 900 }
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), small, box, narrow)
    const w: Walker = { x: 100, y: 100, region: 'image' } // tile (0,0): 184 px displayed
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)
    expect(hover.placement.value!.side).toBe('below')
    expect(hover.placement.value!.top).toBe(rect.bottom)

    await walk(hover, rect, w, { x: 100, y: 400 })
    expect(w.region).toBe('popover')
    expect(hover.tile.value).toEqual({ x: 0, y: 0 })
  })

  it('moving along the image away from the popover switches tile at once', async () => {
    const { rect, box } = thumbnail(100, 50, 512, 358)
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), small, box)
    const w: Walker = { x: 160, y: 100, region: 'image' }
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)
    expect(hover.popoverVisible.value).toBe(true)

    await walk(hover, rect, w, { x: 160, y: 380 }) // straight down into tile (0,1)
    expect(hover.tile.value).toEqual({ x: 0, y: 1 })
  })

  it('pausing while crossing tiles towards the popover switches tile after the intent wait', async () => {
    const { rect, box } = thumbnail(100, 50, 512, 358)
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), small, box)
    const w: Walker = { x: 160, y: 100, region: 'image' }
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)

    await walk(hover, rect, w, { x: 450, y: 100 }) // inside tile (1,0), still moving right at the end
    expect(hover.tile.value).toEqual({ x: 0, y: 0 }) // held
    await tick(POPOVER_INTENT_MS - 6) // the last step already waited 5 ms
    expect(hover.tile.value).toEqual({ x: 0, y: 0 })
    await tick(1)
    expect(hover.tile.value).toEqual({ x: 1, y: 0 }) // the pointer stayed: it is a new tile
  })

  it('leaving the image drops a switch that was waiting', async () => {
    const { rect, box } = thumbnail(100, 50, 512, 358)
    const hover = setup(vi.fn<FetchTile>().mockResolvedValue(blob()), small, box)
    const w: Walker = { x: 160, y: 100, region: 'image' }
    hover.onMove({ clientX: w.x, clientY: w.y })
    await tick(250)

    await walk(hover, rect, w, { x: 450, y: 100 })
    hover.onLeaveImage() // e.g. the pointer left through the popover side
    await tick(POPOVER_INTENT_MS + 10) // longer than the intent wait, shorter than the close delay
    expect(hover.popoverVisible.value).toBe(true)
    expect(hover.tile.value).toEqual({ x: 0, y: 0 })
  })
})
