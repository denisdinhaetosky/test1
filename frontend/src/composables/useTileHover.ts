/**
 * Hover preview logic for one raster thumbnail (spec §3.2).
 *
 * - The pointer maps to a tile; the highlight follows it immediately.
 * - Loading the preview waits HOVER_DELAY_MS; the same tile never triggers a second request.
 * - Moving to another tile cancels the pending timer and aborts the request in flight, and a
 *   late result for an old tile is ignored.
 * - Leaving closes after CLOSE_DELAY_MS so the pointer can travel into the popover.
 * - The popover sits beside the image, never on it. While it is open, a move towards it does not
 *   switch tiles at once: the switch waits until the pointer has paused for POPOVER_INTENT_MS, so
 *   crossing tiles on the way to the popover keeps the current preview.
 *
 * createTileHover has no component lifecycle so it can be unit-tested with fake timers;
 * useTileHover adds the cleanup for use in a component.
 */
import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { getTileBlob } from '../lib/api'
import { CLOSE_DELAY_MS, HOVER_DELAY_MS, POPOVER_INTENT_MS, PREVIEW_SIZE } from '../lib/config'
import {
  isHeadingTo, needsRealign, placePopover, popoverRect, POPOVER_SIZE,
  type PopoverPlacement, type ScreenPoint, type Size,
} from '../lib/popoverPlacement'
import { pointerToTile, tileRectOnDisplay, type Point } from '../lib/tileMath'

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
  getViewport?: () => Size
}

export type PreviewStatus = 'loading' | 'ready' | 'error'

export function createTileHover({ getRaster, getImage, fetchTile, getViewport }: TileHoverOptions) {
  const viewport = getViewport ?? (() => ({ width: window.innerWidth, height: window.innerHeight }))
  const tile = ref<Point | null>(null)
  const box = ref<{ left: number; top: number; width: number; height: number } | null>(null)
  const popoverVisible = ref(false)
  const status = ref<PreviewStatus>('loading')
  const previewSrc = ref<string | null>(null)
  /** Pointer position the popover is centred on; set when the tile changes, moved by realign. */
  const anchorPoint = ref<ScreenPoint | null>(null)

  let currentKey: string | null = null
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | null = null
  let intentTimer: ReturnType<typeof setTimeout> | undefined
  let lastPointer: ScreenPoint | null = null

  /** Highlight rectangle relative to the displayed thumbnail. */
  const highlight = computed(() => {
    if (!tile.value || !box.value) return null
    const r = getRaster()
    return tileRectOnDisplay(
      tile.value.x, tile.value.y, r.tileSize, r.width, r.height, box.value.width, box.value.height,
    )
  })

  /** Where the popover goes (viewport coordinates), beside the image; null while there is no tile. */
  const placement = computed<PopoverPlacement | null>(() => {
    if (!box.value || !anchorPoint.value) return null
    const b = box.value
    return placePopover(
      { left: b.left, top: b.top, right: b.left + b.width, bottom: b.top + b.height },
      anchorPoint.value, POPOVER_SIZE, viewport(),
    )
  })

  function revokePreview() {
    if (previewSrc.value) URL.revokeObjectURL(previewSrc.value)
    previewSrc.value = null
  }

  function cancelIntent() {
    clearTimeout(intentTimer)
    intentTimer = undefined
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
    const pointer = { x: event.clientX, y: event.clientY }
    const previous = lastPointer
    lastPointer = pointer
    const key = tileKeyAt(pointer)
    if (key === null) return
    if (key === currentKey) {
      cancelIntent() // back in the tile that is shown: nothing to switch to
      realign(pointer)
      return // same tile: no new request
    }
    // Heading for the popover: keep the shown tile for a moment so the pointer can get there.
    if (popoverVisible.value && previous && placement.value
      && isHeadingTo(previous, pointer, popoverRect(placement.value, POPOVER_SIZE))) {
      // Debounce: every move towards the popover restarts the wait, so the tile only changes once
      // the pointer pauses or turns away.
      clearTimeout(intentTimer)
      intentTimer = setTimeout(() => {
        intentTimer = undefined
        if (lastPointer) switchTile(lastPointer)
      }, POPOVER_INTENT_MS)
      return
    }
    cancelIntent()
    switchTile(pointer)
  }

  function tileKeyAt(pointer: ScreenPoint): string | null {
    const image = getImage()
    if (!image) return null
    const rect = image.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const raster = getRaster()
    const point = pointerToTile(
      pointer.x - rect.left, pointer.y - rect.top, rect.width, rect.height,
      raster.width, raster.height, raster.tileSize,
    )
    return `${raster.id}:${point.x}:${point.y}`
  }

  function switchTile(pointer: ScreenPoint) {
    const image = getImage()
    if (!image) return
    const rect = image.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const raster = getRaster()
    const point = pointerToTile(
      pointer.x - rect.left, pointer.y - rect.top, rect.width, rect.height,
      raster.width, raster.height, raster.tileSize,
    )
    const key = `${raster.id}:${point.x}:${point.y}`
    if (key === currentKey) return

    currentKey = key
    tile.value = point
    box.value = { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    anchorPoint.value = pointer
    cancelLoad()
    revokePreview()
    status.value = 'loading'
    hoverTimer = setTimeout(() => void load(raster, point, key), HOVER_DELAY_MS)
  }

  /** Re-centre the popover when the pointer drifts to its end (tile taller than the popover). */
  function realign(pointer: ScreenPoint) {
    if (!popoverVisible.value || !placement.value) return
    if (needsRealign(placement.value, pointer, POPOVER_SIZE)) anchorPoint.value = pointer
  }

  function closeNow() {
    clearTimeout(closeTimer)
    closeTimer = undefined
    cancelLoad()
    cancelIntent()
    revokePreview()
    popoverVisible.value = false
    tile.value = null
    box.value = null
    anchorPoint.value = null
    currentKey = null
    lastPointer = null
  }

  function scheduleClose() {
    clearTimeout(closeTimer)
    closeTimer = setTimeout(closeNow, CLOSE_DELAY_MS)
  }

  function onLeaveImage() {
    // The pointer left the image: any tile switch still waiting would be for a tile it only crossed.
    cancelIntent()
    // Nothing visible yet: there is nothing to travel to, so drop the pending preview at once.
    if (!popoverVisible.value) closeNow()
    else scheduleClose()
  }

  function onEnterPopover() {
    clearTimeout(closeTimer)
  }

  return {
    tile, popoverVisible, status, previewSrc, highlight, placement,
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
