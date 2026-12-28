/**
 * Hover preview logic for one raster thumbnail (spec §3.2).
 *
 * - The pointer maps to a tile; the highlight follows it immediately.
 * - Loading the preview waits HOVER_DELAY_MS; the same tile never triggers a second request.
 * - Moving to another tile cancels the pending timer and aborts the request in flight, and a
 *   late result for an old tile is ignored.
 * - Leaving closes after CLOSE_DELAY_MS so the pointer can travel into the popover.
 *
 * createTileHover has no component lifecycle so it can be unit-tested with fake timers;
 * useTileHover adds the cleanup for use in a component.
 */
import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { getTileBlob } from '../lib/api'
import { CLOSE_DELAY_MS, HOVER_DELAY_MS, PREVIEW_SIZE } from '../lib/config'
import type { ScreenRect } from '../lib/popoverPlacement'
import { pixelToTile, pointerToPixel, tileRectOnDisplay, type Point } from '../lib/tileMath'

export interface HoverRaster {
  id: string
  width: number
  height: number
  tileSize: number
}

export interface ImageBox {
  getBoundingClientRect(): { left: number; top: number; width: number; height: number }
}

export interface TileHoverOptions {
  getRaster: () => HoverRaster
  getImage: () => ImageBox | null
  fetchTile: (id: string, x: number, y: number, size: number, signal: AbortSignal) => Promise<Blob>
}

export type PreviewStatus = 'loading' | 'ready' | 'error'

export function createTileHover({ getRaster, getImage, fetchTile }: TileHoverOptions) {
  const tile = ref<Point | null>(null)
  const box = ref<{ left: number; top: number; width: number; height: number } | null>(null)
  const popoverVisible = ref(false)
  const status = ref<PreviewStatus>('loading')
  const previewSrc = ref<string | null>(null)

  let currentKey: string | null = null
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | null = null

  /** Highlight rectangle relative to the displayed thumbnail. */
  const highlight = computed(() => {
    if (!tile.value || !box.value) return null
    const r = getRaster()
    return tileRectOnDisplay(
      tile.value.x, tile.value.y, r.tileSize, r.width, r.height, box.value.width, box.value.height,
    )
  })

  /** The same rectangle in viewport coordinates, used to place the popover. */
  const anchor = computed<ScreenRect | null>(() => {
    if (!highlight.value || !box.value) return null
    const left = box.value.left + highlight.value.left
    const top = box.value.top + highlight.value.top
    return { left, top, right: left + highlight.value.width, bottom: top + highlight.value.height }
  })

  function revokePreview() {
    if (previewSrc.value) URL.revokeObjectURL(previewSrc.value)
    previewSrc.value = null
  }

  function cancelLoad() {
    clearTimeout(hoverTimer)
    hoverTimer = undefined
    controller?.abort()
    controller = null
  }

  async function load(raster: HoverRaster, point: Point, key: string) {
    hoverTimer = undefined
    popoverVisible.value = true
    const current = new AbortController()
    controller = current
    try {
      const blob = await fetchTile(raster.id, point.x, point.y, PREVIEW_SIZE, current.signal)
      if (key !== currentKey) return // the user moved on: do not show a stale tile
      previewSrc.value = URL.createObjectURL(blob)
      status.value = 'ready'
    } catch {
      if (key !== currentKey || current.signal.aborted) return
      status.value = 'error'
    }
  }

  function onMove(event: { clientX: number; clientY: number }) {
    clearTimeout(closeTimer)
    const image = getImage()
    if (!image) return
    const rect = image.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const raster = getRaster()
    const pixel = pointerToPixel(
      event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height,
      raster.width, raster.height,
    )
    const point = pixelToTile(pixel.x, pixel.y, raster.tileSize)
    const key = `${raster.id}:${point.x}:${point.y}`
    if (key === currentKey) return // same tile: no new request

    currentKey = key
    tile.value = point
    box.value = { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    cancelLoad()
    revokePreview()
    status.value = 'loading'
    hoverTimer = setTimeout(() => void load(raster, point, key), HOVER_DELAY_MS)
  }

  function closeNow() {
    clearTimeout(closeTimer)
    closeTimer = undefined
    cancelLoad()
    revokePreview()
    popoverVisible.value = false
    tile.value = null
    box.value = null
    currentKey = null
  }

  function scheduleClose() {
    clearTimeout(closeTimer)
    closeTimer = setTimeout(closeNow, CLOSE_DELAY_MS)
  }

  function onLeaveImage() {
    // Nothing visible yet: there is nothing to travel to, so drop the pending preview at once.
    if (!popoverVisible.value) closeNow()
    else scheduleClose()
  }

  function onEnterPopover() {
    clearTimeout(closeTimer)
  }

  return {
    tile, popoverVisible, status, previewSrc, highlight, anchor,
    onMove, onLeaveImage, onEnterPopover, onLeavePopover: scheduleClose, closeNow,
  }
}

export function useTileHover(getRaster: () => HoverRaster, image: Ref<HTMLImageElement | null>) {
  const hover = createTileHover({ getRaster, getImage: () => image.value, fetchTile: getTileBlob })
  // The highlight and popover use viewport coordinates measured at hover time, so they go
  // stale when the page scrolls or the window is resized: close instead of showing them misplaced.
  onMounted(() => {
    window.addEventListener('scroll', hover.closeNow, { passive: true, capture: true })
    window.addEventListener('resize', hover.closeNow, { passive: true })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', hover.closeNow, { capture: true })
    window.removeEventListener('resize', hover.closeNow)
    hover.closeNow()
  })
  return hover
}
