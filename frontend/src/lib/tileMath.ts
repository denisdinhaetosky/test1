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
