/** Pure helpers for drawing the Style block: ranges, slider domain, histogram and ramp preview. */
import type { Ramp, RasterMetadata, RasterStats } from './api'
import type { RasterStyle } from './rasterStyle'

export interface Range {
  min: number
  max: number
}

/**
 * The min and max the controls show. A style with a range shows it. "Mặc định" has no range of its own: it stands for
 * the stretch stored at upload (one pair per band, `null` for 8-bit data = 0–255), shown here as one pair that covers
 * the bands in use. Any other preset waits for the statistics (null).
 */
export function displayRange(meta: RasterMetadata, style: RasterStyle): Range | null {
  if (style.min !== null && style.max !== null) return { min: style.min, max: style.max }
  if (style.preset !== 'default') return null
  const stored = meta.render.stretch
  if (!stored || stored.length === 0) return { min: 0, max: 255 }
  const used = style.bands.map((band) => stored[Math.max(0, meta.render.bands.indexOf(band))] ?? stored[0])
  const min = Math.min(...used.map((s) => s.min))
  const max = Math.max(...used.map((s) => s.max))
  return min < max ? { min, max } : { min, max: min + 1 }
}

/** Start range for an edit: the style as it is, with the shown range written into it when it had none (default). */
export function withDisplayedRange(meta: RasterMetadata, style: RasterStyle): RasterStyle {
  if (style.min !== null && style.max !== null) return style
  const range = displayRange(meta, style)
  return range ? { ...style, min: range.min, max: range.max } : style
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

/** The data type of the first band in use, for number formats. */
export function styleDtype(meta: RasterMetadata, style: RasterStyle, stats: RasterStats | null): string {
  return stats?.dtype ?? meta.dtypes[(style.bands[0] ?? 1) - 1] ?? 'float32'
}
