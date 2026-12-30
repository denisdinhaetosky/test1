/**
 * Display style of one raster layer on the map and the rules to change it (CR-07, spec §4, §5).
 * Pure: no Vue, no MapLibre. Every function returns a new object and never changes its arguments.
 *
 * `RasterStyle` is what the user chose. A style whose `min`/`max` are null has a range that is not known yet; the
 * server then uses its default for the mode (the stretch stored at upload for the upload's own mode and bands,
 * otherwise the pooled P2–98), which is what such a style stands for until the statistics arrive.
 */
import type { RasterMetadata, RasterStats } from './api'
import { absoluteUrl } from './layerStyles'

export type RasterMode = 'rgb' | 'gray' | 'gray-inverted' | 'palette' | 'ramp'
export type StretchPreset = 'default' | 'minmax' | 'p2_98' | 'mean_std2' | 'none' | 'custom'
/** The presets whose range comes from the statistics endpoint. */
export type StatsPreset = 'minmax' | 'p2_98' | 'mean_std2'

export interface RasterStyle {
  mode: RasterMode
  /** rgb: red, green, blue; palette: [1]; every other mode: one band. 1-based. */
  bands: number[]
  ramp: string
  preset: StretchPreset
  /** Shared by all bands. Null for the `default` preset and while the statistics are not loaded. */
  min: number | null
  max: number | null
}

export const DEFAULT_RAMP_ID = 'viridis'
/** Largest absolute value the server accepts for min and max. */
export const RANGE_LIMIT = 1e38
/** "Không stretch": the data values as they are, clipped to 0–255. */
export const NO_STRETCH_RANGE = { min: 0, max: 255 }

const SINGLE_BAND_MODES: RasterMode[] = ['gray', 'gray-inverted', 'ramp']
const STATS_PRESETS: StretchPreset[] = ['minmax', 'p2_98', 'mean_std2']

/** The style mode that matches how the upload rendered the raster (spec §4.1). */
function uploadMode(meta: RasterMetadata): RasterMode {
  switch (meta.render.mode) {
    case 'rgb':
    case 'rgba':
      return 'rgb'
    case 'palette':
      return 'palette'
    default:
      return 'gray' // gray and fallback-gray (band 1)
  }
}

function sameBands(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((band, i) => band === b[i])
}

/** The style a raster starts with: what the upload chose, preset "Mặc định". */
export function defaultStyle(meta: RasterMetadata): RasterStyle {
  return {
    mode: uploadMode(meta),
    bands: [...meta.render.bands],
    ramp: DEFAULT_RAMP_ID,
    preset: 'default',
    min: null,
    max: null,
  }
}

/** True when mode and bands are the ones the upload chose (the only case where the preset "Mặc định" exists). */
export function isUploadCombination(meta: RasterMetadata, style: RasterStyle): boolean {
  return style.mode === uploadMode(meta) && sameBands(style.bands, meta.render.bands)
}

/** True when the map should show exactly what it showed before CR-07 (the default tile URL). */
export function isDefaultStyle(meta: RasterMetadata, style: RasterStyle): boolean {
  return style.preset === 'default' && isUploadCombination(meta, style)
}

/** Presets offered for the current mode; Palette has no stretch at all. */
export function availablePresets(meta: RasterMetadata, style: RasterStyle): StretchPreset[] {
  if (style.mode === 'palette') return []
  const presets: StretchPreset[] = ['minmax', 'p2_98', 'mean_std2', 'none', 'custom']
  return isUploadCombination(meta, style) ? ['default', ...presets] : presets
}

/** Bands for the statistics request: sorted, without repeats; Palette needs band 1 (for `hasColormap`). */
export function statsBands(style: RasterStyle): number[] {
  return style.mode === 'palette' ? [1] : [...new Set(style.bands)].sort((a, b) => a - b)
}

/** True while a preset that comes from the statistics has no range yet. */
export function needsStats(style: RasterStyle): boolean {
  return STATS_PRESETS.includes(style.preset) && (style.min === null || style.max === null)
}

/** After a change of mode or bands: "Mặc định" when back on the upload's own combination, else P2–98 (range later). */
function resetStretch(meta: RasterMetadata, style: RasterStyle): RasterStyle {
  const preset: StretchPreset = isUploadCombination(meta, style) ? 'default' : 'p2_98'
  return { ...style, preset, min: null, max: null }
}

function rgbBandsFor(meta: RasterMetadata): number[] {
  if (uploadMode(meta) === 'rgb') return [...meta.render.bands]
  return meta.bandCount >= 3 ? [1, 2, 3] : [1, 1, 1]
}

/**
 * Spec §5.2: changing between Gray, Gray inverted and Color ramp on the same band keeps the range; any other change of
 * mode starts again (the band set changes). "Mặc định" cannot survive a move off the upload's combination.
 */
export function withMode(meta: RasterMetadata, style: RasterStyle, mode: RasterMode): RasterStyle {
  if (mode === style.mode) return style
  if (mode === 'palette') return { ...style, mode, bands: [1], preset: 'default', min: null, max: null }
  const wasSingle = SINGLE_BAND_MODES.includes(style.mode)
  const bands = mode === 'rgb' ? (style.mode === 'rgb' ? style.bands : rgbBandsFor(meta)) : wasSingle ? style.bands : [1]
  const next = { ...style, mode, bands }
  if (wasSingle && SINGLE_BAND_MODES.includes(mode)) {
    return style.preset === 'default' && !isUploadCombination(meta, next) ? resetStretch(meta, next) : next
  }
  return resetStretch(meta, next)
}

/** Another band (or R/G/B set); the old range may mean nothing for it, so the stretch starts again (spec §5.2). */
export function withBands(meta: RasterMetadata, style: RasterStyle, bands: number[]): RasterStyle {
  const expected = style.mode === 'rgb' ? 3 : 1
  const valid = bands.length === expected && bands.every((b) => Number.isInteger(b) && b >= 1 && b <= meta.bandCount)
  if (style.mode === 'palette' || !valid || sameBands(bands, style.bands)) return style
  return resetStretch(meta, { ...style, bands: [...bands] })
}

/** A new ramp keeps the stretch (spec §5.3). */
export function withRamp(style: RasterStyle, ramp: string): RasterStyle {
  return ramp === style.ramp ? style : { ...style, ramp }
}

/**
 * Chooses a preset. Presets from the statistics take their range from `stats` (null while they load: the range is then
 * filled in later by `applyStats`). "Custom" keeps the current range; "Không stretch" is always 0–255.
 */
export function withPreset(
  meta: RasterMetadata,
  style: RasterStyle,
  preset: StretchPreset,
  stats: RasterStats | null,
): RasterStyle {
  if (style.mode === 'palette') return style
  switch (preset) {
    case 'default':
      return isUploadCombination(meta, style) ? { ...style, preset, min: null, max: null } : style
    case 'none':
      return { ...style, preset, ...NO_STRETCH_RANGE }
    case 'custom':
      return { ...style, preset }
    default: {
      const range = stats?.presets[preset as StatsPreset]
      return { ...style, preset, min: range?.min ?? null, max: range?.max ?? null }
    }
  }
}

/** Fills in the range of a preset that was chosen before the statistics arrived. */
export function applyStats(style: RasterStyle, stats: RasterStats): RasterStyle {
  if (!needsStats(style)) return style
  const range = stats.presets[style.preset as StatsPreset]
  return { ...style, min: range.min, max: range.max }
}

function finiteInRange(value: number): number | null {
  return Number.isFinite(value) ? Math.min(RANGE_LIMIT, Math.max(-RANGE_LIMIT, value)) : null
}

/** Hand-edited minimum (spec §5.4): the preset becomes Custom and min stays at least `step` below max. */
export function withMin(style: RasterStyle, value: number, step: number): RasterStyle {
  const limited = finiteInRange(value)
  if (limited === null || style.max === null) return style
  const min = Math.min(limited, style.max - (step > 0 ? step : 1))
  return min < style.max ? { ...style, preset: 'custom', min } : style
}

/** Hand-edited maximum: the preset becomes Custom and max stays at least `step` above min. */
export function withMax(style: RasterStyle, value: number, step: number): RasterStyle {
  const limited = finiteInRange(value)
  if (limited === null || style.min === null) return style
  const max = Math.max(limited, style.min + (step > 0 ? step : 1))
  return max > style.min ? { ...style, preset: 'custom', max } : style
}

export interface EffectiveRequest {
  style: RasterStyle
  /** The file has no colormap although Palette was chosen; the UI shows a notice (spec §4.1). */
  noColormap: boolean
  /** Palette was chosen on a file that is not a palette upload and `hasColormap` is not known yet. */
  pending: boolean
}

/**
 * The style to ask the server for. Palette on a file without a colormap is drawn as Gray on band 1 with P2–98, as the
 * spec says (the server would answer 422). `stats` are the statistics of band 1 (`statsBands`).
 */
export function effectiveRequest(
  meta: RasterMetadata,
  style: RasterStyle,
  stats: RasterStats | null,
): EffectiveRequest {
  if (style.mode !== 'palette') return { style, noColormap: false, pending: false }
  const hasColormap = meta.render.mode === 'palette' ? true : (stats?.hasColormap ?? null)
  if (hasColormap) return { style, noColormap: false, pending: false }
  const range = stats?.presets.p2_98
  const gray: RasterStyle = {
    mode: 'gray',
    bands: [1],
    ramp: style.ramp,
    preset: 'p2_98',
    min: range?.min ?? null,
    max: range?.max ?? null,
  }
  return { style: gray, noColormap: hasColormap === false, pending: hasColormap === null }
}

/**
 * Tile URL template for a style (MapLibre fills in {z}/{x}/{y}). The default style gives exactly
 * `map.tileUrlTemplate`, so the URL, the browser cache and the tiles cached on the server stay as before CR-07. Otherwise
 * the parameters follow in a fixed order (`mode, bands, min, max, ramp`) so equal styles give equal URLs.
 */
export function styledTileUrl(meta: RasterMetadata, style: RasterStyle, origin?: string): string {
  if (!meta.map) throw new Error(`Raster ${meta.id} cannot be shown on the map.`)
  const base = absoluteUrl(meta.map.tileUrlTemplate, origin)
  if (isDefaultStyle(meta, style)) return base
  const params = [`mode=${style.mode}`]
  if (style.mode !== 'palette') params.push(`bands=${style.bands.join(',')}`)
  if (style.mode !== 'palette' && style.min !== null && style.max !== null) {
    params.push(`min=${style.min}`, `max=${style.max}`)
  }
  if (style.mode === 'ramp') params.push(`ramp=${encodeURIComponent(style.ramp)}`)
  return `${base}${base.includes('?') ? '&' : '?'}${params.join('&')}`
}

/** The URL the map should use for a layer: effective request, then URL. */
export function tileUrlFor(meta: RasterMetadata, style: RasterStyle, stats: RasterStats | null, origin?: string): string {
  return styledTileUrl(meta, effectiveRequest(meta, style, stats).style, origin)
}

export function isIntegerDtype(dtype: string): boolean {
  return /^u?int\d+$/.test(dtype)
}

/** Number as shown in the Min/Max boxes (spec §8.2): integers for integer data, 4 significant digits for floats. */
export function formatStretchValue(dtype: string, value: number): string {
  if (!Number.isFinite(value)) return ''
  return isIntegerDtype(dtype) ? String(Math.round(value)) : String(Number(value.toPrecision(4)))
}

/** Slider step: 1 for integer data, 1/256 of the range for floats. */
export function sliderStep(dtype: string, min: number, max: number): number {
  if (isIntegerDtype(dtype)) return 1
  const step = (max - min) / 256
  return Number.isFinite(step) && step > 0 ? step : 1
}
