/** Pure helpers for drawing the Style block: ranges, slider domain, histogram and ramp preview. */
import type { Ramp, RasterMetadata, RasterStats } from './api'
import type { RasterStyle, StretchRange } from './rasterStyle'

export interface Range {
  min: number
  max: number
}

/**
 * The min and max of every channel the controls show. A style with ranges shows them. "Mặc định" has none of its own:
 * it stands for the stretch stored at upload, one pair per band (`null` for 8-bit data = 0–255), and each channel shows
 * the pair of its own band. Any other preset waits for the statistics (null).
 */
export function displayRanges(meta: RasterMetadata, style: RasterStyle): Range[] | null {
  if (style.ranges) return style.ranges
  if (style.preset !== 'default') return null
  const stored = meta.render.stretch
  return style.bands.map((band): Range => {
    if (!stored || stored.length === 0) return { min: 0, max: 255 }
    const own = stored[Math.max(0, meta.render.bands.indexOf(band))] ?? stored[0]
    return own.min < own.max ? { min: own.min, max: own.max } : { min: own.min, max: own.min + 1 }
  })
}

/** The shown range of one channel, or null while it is not known. */
export function displayRange(meta: RasterMetadata, style: RasterStyle, channel: number): Range | null {
  return displayRanges(meta, style)?.[channel] ?? null
}

/** Start ranges for an edit: the style as it is, with the shown ranges written into it when it had none (default). */
export function withDisplayedRange(meta: RasterMetadata, style: RasterStyle): RasterStyle {
  if (style.ranges) return style
  const ranges = displayRanges(meta, style)
  return ranges ? { ...style, ranges: ranges.map((r): StretchRange => ({ ...r })) } : style
}

/** What the sliders span: the data range, widened to include the current range so the thumbs are never off the track. */
export function sliderDomain(stats: RasterStats | null, current: Range): Range {
  const lo = Math.min(stats ? stats.min : current.min, current.min)
  const hi = Math.max(stats ? stats.max : current.max, current.max)
  return hi > lo ? { min: lo, max: hi } : { min: lo, max: lo + 1 }
}

export interface HistogramBar {
  /** 0..1, relative to the tallest bin. */
  height: number
  /** False when the bin lies outside the current min–max (drawn dimmed). */
  inRange: boolean
}

export interface HistogramView {
  bars: HistogramBar[]
  /** 0..1 position of the min and max marks along the histogram, clamped to its ends. */
  minMark: number
  maxMark: number
}

export function histogramView(histogram: RasterStats['histogram'], range: Range): HistogramView {
  const { counts, min, max } = histogram
  const peak = Math.max(1, ...counts)
  const span = max - min || 1
  const at = (value: number) => Math.min(1, Math.max(0, (value - min) / span))
  const n = counts.length || 1
  return {
    bars: counts.map((count, i) => {
      const lo = min + (i / n) * span
      const hi = min + ((i + 1) / n) * span
      return { height: count / peak, inRange: hi > range.min && lo < range.max }
    }),
    minMark: at(range.min),
    maxMark: at(range.max),
  }
}

/** CSS `background` for the ramp preview strip, from the stops of the API. */
export function rampGradient(ramp: Ramp | undefined): string {
  if (!ramp || ramp.stops.length === 0) return 'none'
  const stops = ramp.stops.map(([at, color]) => `${color} ${Math.round(at * 1000) / 10}%`)
  return `linear-gradient(to right, ${stops.join(', ')})`
}

/** The data type of a band (the one of the channel being edited), for number formats. */
export function styleDtype(meta: RasterMetadata, band: number, stats: RasterStats | null): string {
  return stats?.dtype ?? meta.dtypes[band - 1] ?? 'float32'
}
