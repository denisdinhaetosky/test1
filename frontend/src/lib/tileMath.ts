/**
 * Pure tile-mapping functions (spec §4.3, §4.4). x is the column, y is the row,
 * origin (0, 0) at the top-left corner of the raster.
 */
import { MIN_HIGHLIGHT_PX } from './config'

export interface Point {
  x: number
  y: number
}

export interface PixelWindow {
  colOff: number
  rowOff: number
  width: number
  height: number
}

export interface DisplayRect {
  left: number
  top: number
  width: number
  height: number
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** Pointer position inside the displayed image → pixel in the original raster, clamped to it. */
export function pointerToPixel(
  offsetX: number,
  offsetY: number,
  displayedW: number,
  displayedH: number,
  rasterW: number,
  rasterH: number,
): Point {
  return {
    x: clamp(Math.floor((offsetX / displayedW) * rasterW), 0, rasterW - 1),
    y: clamp(Math.floor((offsetY / displayedH) * rasterH), 0, rasterH - 1),
  }
}

/** Pointer position inside the displayed image → tile (x, y). Hover and click use the same mapping. */
export function pointerToTile(
  offsetX: number,
  offsetY: number,
  displayedW: number,
  displayedH: number,
  rasterW: number,
  rasterH: number,
  tileSize: number,
): Point {
  const pixel = pointerToPixel(offsetX, offsetY, displayedW, displayedH, rasterW, rasterH)
  return pixelToTile(pixel.x, pixel.y, tileSize)
}

export function pixelToTile(px: number, py: number, tileSize: number): Point {
  return { x: Math.floor(px / tileSize), y: Math.floor(py / tileSize) }
}

/** Pixel window of a tile, cropped at the raster edge. */
export function tileWindow(
  x: number,
  y: number,
  tileSize: number,
  rasterW: number,
  rasterH: number,
): PixelWindow {
  const colOff = x * tileSize
  const rowOff = y * tileSize
  return {
    colOff,
    rowOff,
    width: Math.min(tileSize, rasterW - colOff),
    height: Math.min(tileSize, rasterH - rowOff),
  }
}

/** Highlight rectangle of a tile on the displayed thumbnail, kept inside the image. */
export function tileRectOnDisplay(
  x: number,
  y: number,
  tileSize: number,
  rasterW: number,
  rasterH: number,
  displayedW: number,
  displayedH: number,
): DisplayRect {
  const win = tileWindow(x, y, tileSize, rasterW, rasterH)
  const width = Math.min(displayedW, Math.max(MIN_HIGHLIGHT_PX, (win.width / rasterW) * displayedW))
  const height = Math.min(displayedH, Math.max(MIN_HIGHLIGHT_PX, (win.height / rasterH) * displayedH))
  return {
    left: clamp((win.colOff / rasterW) * displayedW, 0, displayedW - width),
    top: clamp((win.rowOff / rasterH) * displayedH, 0, displayedH - height),
    width,
    height,
  }
}

export function isTileInRange(x: number, y: number, tileColumns: number, tileRows: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < tileColumns && y < tileRows
}

/** Route param → tile coordinate. Only plain non-negative integers ("0", "12") are accepted. */
export function parseTileCoordinate(raw: unknown): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) ? value : null
}

/** Inclusive range of tile columns and rows. */
export interface TileRange {
  colMin: number
  colMax: number
  rowMin: number
  rowMax: number
}

/**
 * Rectangle of tile (x, y) inside the detail viewer content, where the raster is drawn at
 * `scale` (output size / tile size). Edges are rounded, not sizes, so neighbours never leave a gap.
 */
export function tileDisplayRect(
  x: number,
  y: number,
  tileSize: number,
  rasterW: number,
  rasterH: number,
  scale: number,
): DisplayRect {
  const win = tileWindow(x, y, tileSize, rasterW, rasterH)
  const left = Math.round(win.colOff * scale)
  const top = Math.round(win.rowOff * scale)
  return {
    left,
    top,
    width: Math.round((win.colOff + win.width) * scale) - left,
    height: Math.round((win.rowOff + win.height) * scale) - top,
  }
}

/**
 * Tiles to load for a scroll position: those touching the view plus `ring` extra tiles on every
 * side, clamped to the grid. null while the view has no size yet.
 */
export function visibleTileRange(
  scrollLeft: number,
  scrollTop: number,
  viewW: number,
  viewH: number,
  tileDisplay: number,
  tileColumns: number,
  tileRows: number,
  ring: number,
): TileRange | null {
  if (viewW <= 0 || viewH <= 0 || tileColumns <= 0 || tileRows <= 0) return null
  return {
    colMin: clamp(Math.floor(scrollLeft / tileDisplay) - ring, 0, tileColumns - 1),
    colMax: clamp(Math.ceil((scrollLeft + viewW) / tileDisplay) - 1 + ring, 0, tileColumns - 1),
    rowMin: clamp(Math.floor(scrollTop / tileDisplay) - ring, 0, tileRows - 1),
    rowMax: clamp(Math.ceil((scrollTop + viewH) / tileDisplay) - 1 + ring, 0, tileRows - 1),
  }
}

export function tilesInRange(range: TileRange): Point[] {
  const tiles: Point[] = []
  for (let y = range.rowMin; y <= range.rowMax; y++) {
    for (let x = range.colMin; x <= range.colMax; x++) tiles.push({ x, y })
  }
  return tiles
}

/** Scroll position that puts `rect` in the middle of the view, kept inside the content. */
export function centeredScroll(
  rect: DisplayRect,
  viewW: number,
  viewH: number,
  contentW: number,
  contentH: number,
): { left: number; top: number } {
  return {
    left: clamp(Math.round(rect.left + rect.width / 2 - viewW / 2), 0, Math.max(0, contentW - viewW)),
    top: clamp(Math.round(rect.top + rect.height / 2 - viewH / 2), 0, Math.max(0, contentH - viewH)),
  }
}

/** Copy of `tiles` ordered by distance to `center` (nearest first; ties by row, then column). */
export function sortByDistance(tiles: Point[], center: Point): Point[] {
  const distance = (t: Point) => (t.x - center.x) ** 2 + (t.y - center.y) ** 2
  return [...tiles].sort((a, b) => distance(a) - distance(b) || a.y - b.y || a.x - b.x)
}

/**
 * Tile that loading order starts from: the selected tile while it is in the loading area
 * (so it is always requested first, also at the raster edge where the view cannot centre it),
 * otherwise the tile in the middle of the view.
 */
export function loadOrderCenter(range: TileRange, selected: Point, viewMiddle: Point): Point {
  const inRange =
    selected.x >= range.colMin && selected.x <= range.colMax && selected.y >= range.rowMin && selected.y <= range.rowMax
  return inRange ? selected : viewMiddle
}
