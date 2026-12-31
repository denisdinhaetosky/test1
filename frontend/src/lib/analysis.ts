import type { AnalysisRequest, AnalysisResponse, BandScaling, RasterMetadata } from './api'
import type { PolygonGeometry } from './drawRegions'
import type { LogicalLayer } from './layerStack'
import {
  areaLine,
  BLOCKED_REASON,
  coverageSuffix,
  NDVI_CLASS_INFO,
  NO_SUGGESTION_HINT,
  skippedLine,
  SUGGESTION_SOURCE_LABEL,
  suggestionHint,
  type BlockedReason,
} from './analysisMessages'

/** A raster layer that can be analysed: on the map, with at least two bands. */
export interface AnalysableRaster {
  layer: LogicalLayer
  meta: RasterMetadata
}

export function analysableRasters(layers: LogicalLayer[], metaOf: (layerId: string) => RasterMetadata | undefined): AnalysableRaster[] {
  const result: AnalysableRaster[] = []
  for (const layer of layers) {
    if (layer.kind !== 'raster') continue
    const meta = metaOf(layer.id)
    if (meta && meta.mapDisplayable && meta.bandCount >= 2) result.push({ layer, meta })
  }
  return result
}

/** `null` = nothing chosen yet: the form never guesses a band from its position (spec §3 #4). */
export interface BandChoice {
  red: number | null
  nir: number | null
}

export interface BandOption {
  value: number
  label: string
}

export const bandOptions = (meta: RasterMetadata): BandOption[] =>
  Array.from({ length: meta.bandCount }, (_, i) => {
    const description = meta.bandInfo?.find((b) => b.band === i + 1)?.description?.trim()
    return { value: i + 1, label: description ? `${i + 1} · ${description}` : `${i + 1}` }
  })

const inRange = (meta: RasterMetadata, band: number | null | undefined): band is number =>
  typeof band === 'number' && Number.isInteger(band) && band >= 1 && band <= meta.bandCount

/** The bands the file itself names as Red and NIR; the user can change them. */
export function suggestedBands(meta: RasterMetadata): BandChoice {
  const s = meta.indexBandSuggestion
  return { red: inRange(meta, s?.red) ? s.red : null, nir: inRange(meta, s?.nir) ? s.nir : null }
}

/** Text under the band selects: where the filled values came from, or that there is no suggestion. */
export function bandHint(meta: RasterMetadata, bands: BandChoice): string | null {
  const s = meta.indexBandSuggestion
  const suggested = suggestedBands(meta)
  if (suggested.red === null && suggested.nir === null) return NO_SUGGESTION_HINT
  const parts: string[] = []
  if (suggested.red !== null && bands.red === suggested.red && s.source.red) parts.push(`Red từ ${SUGGESTION_SOURCE_LABEL[s.source.red]}`)
  if (suggested.nir !== null && bands.nir === suggested.nir && s.source.nir) parts.push(`NIR từ ${SUGGESTION_SOURCE_LABEL[s.source.nir]}`)
  return parts.length ? suggestionHint(parts) : null
}

export interface ScaleFields {
  scale: string
  offset: string
}

export interface ScaleOverride {
  enabled: boolean
  red: ScaleFields
  nir: ScaleFields
}

export const noOverride = (): ScaleOverride => ({ enabled: false, red: { scale: '', offset: '' }, nir: { scale: '', offset: '' } })

/** Value of a number box: a comma or a dot is the decimal mark; empty or not finite gives `null`. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '' || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

export const formatPlain = (value: number): string => String(value).replace('.', ',')

/** Scale and offset the file declares for a band (GDAL defaults when it declares none). */
export function fileScaling(meta: RasterMetadata, band: number | null): BandScaling {
  if (band === null) return { scale: 1, offset: 0 }
  const info = meta.bandInfo?.find((b) => b.band === band)
  return { scale: info?.scale ?? meta.scales?.[band - 1] ?? 1, offset: info?.offset ?? meta.offsets?.[band - 1] ?? 0 }
}

/** The boxes start with the file's values, so the user changes only what is wrong. */
export function overrideFromFile(meta: RasterMetadata, bands: BandChoice): ScaleOverride {
  const fields = (band: number | null): ScaleFields => {
    const s = fileScaling(meta, band)
    return { scale: formatPlain(s.scale), offset: formatPlain(s.offset) }
  }
  return { enabled: true, red: fields(bands.red), nir: fields(bands.nir) }
}

const sameScaling = (a: BandScaling, b: BandScaling): boolean => a.scale === b.scale && a.offset === b.offset

/** "Từ file: 1 / 0", or one line per band when the two bands differ. */
export function fileScalingText(meta: RasterMetadata, bands: BandChoice): string {
  const red = fileScaling(meta, bands.red)
  const nir = fileScaling(meta, bands.nir)
  const one = (s: BandScaling) => `${formatPlain(s.scale)} / ${formatPlain(s.offset)}`.replace(/-/g, '−')
  return sameScaling(red, nir) ? `Từ file: ${one(red)}` : `Từ file: Red ${one(red)} · NIR ${one(nir)}`
}

/** Line of the result card: the scale and offset the server used for one band, not rounded, and where they came from. */
export function resultScalingText(band: number, s: { scale: number; offset: number; source: string }): string {
  return `Band ${band}: scale ${formatPlain(s.scale)} · offset ${formatPlain(s.offset)} (${s.source === 'override' ? 'ghi đè' : 'từ file'})`.replace(/-/g, '−')
}

function parseScaling(fields: ScaleFields): BandScaling | null {
  const scale = parseDecimal(fields.scale)
  const offset = parseDecimal(fields.offset)
  return scale === null || offset === null || scale === 0 ? null : { scale, offset }
}

/** The region to analyse, already resolved from the drawn regions or the picked feature. */
export type AnalysisRegionChoice =
  | { kind: 'drawn'; id: string; geometry: PolygonGeometry }
  | { kind: 'feature'; vectorId: string; fid: number }

export interface AnalysisInputs {
  raster: { id: string; meta: RasterMetadata } | null
  bands: BandChoice
  override: ScaleOverride
  region: AnalysisRegionChoice | null
}

const validFileScale = (s: BandScaling): boolean => Number.isFinite(s.scale) && s.scale !== 0 && Number.isFinite(s.offset)

/** Why the compute button cannot act, in the order the form is filled; `null` when it can. */
export function blockedReason(inputs: AnalysisInputs): BlockedReason | null {
  if (!inputs.raster) return 'noRaster'
  const { red, nir } = inputs.bands
  if (red === null || nir === null) return 'noBands'
  if (red === nir) return 'sameBand'
  if (inputs.override.enabled) {
    if (!parseScaling(inputs.override.red) || !parseScaling(inputs.override.nir)) return 'badScale'
  } else if (!validFileScale(fileScaling(inputs.raster.meta, red)) || !validFileScale(fileScaling(inputs.raster.meta, nir))) {
    return 'fileScaleZero'
  }
  if (!inputs.region) return 'noRegion'
  return null
}

export const blockedText = (reason: BlockedReason | null): string | null => (reason ? BLOCKED_REASON[reason] : null)

/** The body of `POST /analysis/index` (spec §6.1); `null` while an input is missing or wrong. */
export function buildRequest(inputs: AnalysisInputs): AnalysisRequest | null {
  if (blockedReason(inputs) !== null || !inputs.region) return null
  const { red, nir } = inputs.bands as { red: number; nir: number }
  const request: AnalysisRequest = {
    index: 'ndvi',
    bands: { red, nir },
    region:
      inputs.region.kind === 'drawn'
        ? { type: 'geometry', geometry: { type: 'Polygon', coordinates: inputs.region.geometry.coordinates } }
        : { type: 'vectorFeature', vectorId: inputs.region.vectorId, fid: inputs.region.fid },
  }
  if (inputs.override.enabled) {
    request.scaling = { red: parseScaling(inputs.override.red)!, nir: parseScaling(inputs.override.nir)! }
  }
  return request
}

/** Identity of the inputs of a result: when it differs from the current one the result is stale (spec §7.4). */
export function analysisKey(inputs: AnalysisInputs): string | null {
  const request = buildRequest(inputs)
  return request && inputs.raster ? JSON.stringify([inputs.raster.id, request]) : null
}

/**
 * Identity of the result layer on the map (CR-13): the raster and the region (id of a drawn region, or vector and fid
 * of a feature), not the shape of the region nor the bands. A new computation with the same key replaces the result of
 * the layer before it; another raster or region makes another layer. `null` while the raster or the region is missing.
 */
export function resultLayerKey(inputs: AnalysisInputs): string | null {
  const { raster, region } = inputs
  if (!raster || !region) return null
  return JSON.stringify([raster.id, region.kind === 'drawn' ? ['drawn', region.id] : ['feature', region.vectorId, region.fid]])
}

export const isStale = (resultKey: string | null, currentKey: string | null): boolean => resultKey !== null && resultKey !== currentKey

// ---------- number formats (vi-VN, real minus sign) ----------

const formatters = new Map<string, Intl.NumberFormat>()
function formatter(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`
  let f = formatters.get(key)
  if (!f) formatters.set(key, (f = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: min, maximumFractionDigits: max })))
  return f
}

function format(value: number, min: number, max: number): string {
  const rounded = Number(value.toFixed(max))
  return formatter(min, max).format(rounded === 0 ? 0 : value).replace('-', '−')
}

/** Index values: two decimals, "−0,12". */
export const formatIndex = (value: number): string => format(value, 2, 2)
export const formatCount = (value: number): string => format(value, 0, 0)
/** Percent without a trailing ",0": "6", "0,8". */
export const formatPercent = (value: number): string => format(value, 0, 1)

/** Area of a region: m² below 1 ha, then hectares. */
export function formatArea(m2: number): string {
  if (m2 < 10_000) return `${format(m2, 0, 0)} m²`
  const ha = m2 / 10_000
  return `${format(ha, 0, ha >= 100 ? 1 : 2)} ha`
}

/**
 * The two lines under the numbers of a result (spec CR-11 §5): the area counted, and, only when pixels were left out,
 * how many and why. The counts come from the server as they are; nothing is derived from a difference.
 */
export function pixelLines(pixels: { valid: number; nodata: number; zeroDenominator: number }, validAreaM2: number): { area: string; skipped: string | null } {
  const skipped = pixels.nodata + pixels.zeroDenominator
  return {
    area: areaLine(formatArea(validAreaM2), formatCount(pixels.valid)),
    skipped:
      skipped > 0
        ? skippedLine(
            formatCount(skipped),
            { count: pixels.nodata, text: formatCount(pixels.nodata) },
            { count: pixels.zeroDenominator, text: formatCount(pixels.zeroDenominator) },
          )
        : null,
  }
}

// ---------- histogram and classes ----------

export type RampStops = [number, string][]

const channel = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)

/** Colour of a colour ramp at position 0..1 (linear between stops). */
export function colorAt(stops: RampStops, t: number): string {
  if (stops.length === 0) return 'currentColor'
  const x = Math.min(1, Math.max(0, t))
  let i = 0
  while (i < stops.length - 1 && stops[i + 1][0] < x) i++
  const [p0, c0] = stops[i]
  const [p1, c1] = stops[Math.min(i + 1, stops.length - 1)]
  const f = p1 === p0 ? 0 : Math.min(1, Math.max(0, (x - p0) / (p1 - p0)))
  const mix = (k: number) => Math.round(channel(c0, k) + (channel(c1, k) - channel(c0, k)) * f)
  return `#${[0, 1, 2].map((k) => mix(k).toString(16).padStart(2, '0')).join('')}`
}

export interface HistogramBar {
  /** 0..1, relative to the tallest bin. */
  height: number
  /** Position of the bin centre on the [−1, 1] axis, 0..1: the colour comes from here. */
  at: number
}

export function histogramBars(histogram: AnalysisResponse['histogram']): HistogramBar[] {
  const peak = Math.max(1, ...histogram.counts)
  const n = histogram.counts.length || 1
  return histogram.counts.map((count, i) => ({ height: count / peak, at: (i + 0.5) / n }))
}

export interface ClassRow {
  id: string
  short: string
  range: string
  color: string
  percent: number
}

export function classRows<T extends { id: string; percent: number }>(classes: T[]): ClassRow[] {
  return classes.map((c) => ({ id: c.id, ...pick(c.id), percent: c.percent }))
}

function pick(id: string): { short: string; range: string; color: string } {
  const info = NDVI_CLASS_INFO[id as keyof typeof NDVI_CLASS_INFO]
  return info ? { short: info.short, range: info.range, color: info.color } : { short: id, range: '', color: 'currentColor' }
}

/** Text for screen readers: the histogram is also told by class, never by colour alone. */
export function histogramSummary(result: AnalysisResponse): string {
  const parts = classRows(result.classes).map((c) => `${c.short.toLowerCase()} ${formatPercent(c.percent)} %`)
  return `Phân bố NDVI từ −1 đến 1 trong vùng: ${parts.join(', ')}.`
}

/** "Vùng 2 · Red 3 · NIR 4": what the shown result was computed from. */
export function resultContext(regionLabel: string, bands: AnalysisResponse['bands']): string {
  return `${regionLabel} · Red ${bands.red} · NIR ${bands.nir}`
}

/** Sentence for the live region when a result arrives (the card itself is not read out in full). */
export function resultAnnouncement(result: AnalysisResponse): string {
  const { mean, median } = result.stats
  return `Đã tính NDVI. Trung bình ${formatIndex(mean)}, trung vị ${formatIndex(median)}, ${formatCount(result.pixels.valid)} pixel hợp lệ.`
}

/**
 * The server's `coverage` is approximate (pixels against the geodesic area), so a region that lies fully inside the
 * raster can still give 0,97–1. The warning starts below this value, to stay a signal and not noise.
 */
export const COVERAGE_WARNING_BELOW = 0.95

/** Percent of the region that lies inside the raster when that is worth a warning, else `null`. */
export function coverageWarningPercent(coverage: number): number | null {
  return coverage < COVERAGE_WARNING_BELOW ? Math.round(coverage * 100) : null
}

// ---------- rasters that cover the region (FE-30) ----------

/** [west, south, east, north] in lon/lat. */
export type Bbox = [number, number, number, number]

export function polygonBbox(geometry: PolygonGeometry): Bbox | null {
  const points = geometry.coordinates.flat()
  if (points.length === 0) return null
  const lons = points.map((p) => p[0])
  const lats = points.map((p) => p[1])
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]
}

/**
 * Share of the region's bounding box that the raster's bounding box covers, 0..1 (plane lon/lat: enough to rank
 * and filter; the server still checks the real overlap). A region with no width or height counts as covered when
 * it touches the raster.
 */
export function bboxCoverage(region: Bbox, raster: Bbox): number {
  const w = Math.min(region[2], raster[2]) - Math.max(region[0], raster[0])
  const h = Math.min(region[3], raster[3]) - Math.max(region[1], raster[1])
  if (w < 0 || h < 0) return 0
  const area = (region[2] - region[0]) * (region[3] - region[1])
  if (area <= 0) return 1
  return Math.min(1, (w * h) / area)
}

export interface RasterCandidate {
  raster: AnalysableRaster
  /** Share of the region it covers, or `null` when there is no region to compare with. */
  coverage: number | null
}

export interface RasterCandidates {
  candidates: RasterCandidate[]
  /** Analysable rasters left out because they do not cover the region. */
  hidden: number
}

/** The rasters to offer for a region: only those that cover it, the most covering first (map order on a tie). */
export function rasterCandidates(rasters: AnalysableRaster[], region: Bbox | null): RasterCandidates {
  if (!region) return { candidates: rasters.map((raster) => ({ raster, coverage: null })), hidden: 0 }
  const covering = rasters
    .map((raster, order) => ({ raster, coverage: bboxCoverage(region, raster.layer.bounds), order }))
    .filter((c) => c.coverage > 0)
    .sort((a, b) => b.coverage - a.coverage || a.order - b.order)
  return { candidates: covering.map(({ raster, coverage }) => ({ raster, coverage })), hidden: rasters.length - covering.length }
}

/** Keeps the chosen raster while it still covers the region; otherwise the most covering one. */
export function chooseRaster(current: string | null, candidates: RasterCandidate[]): string | null {
  if (current !== null && candidates.some((c) => c.raster.layer.id === current)) return current
  return candidates[0]?.raster.layer.id ?? null
}

/** Name in the raster list; a raster that covers only part of the region says how much. */
export function candidateLabel(candidate: RasterCandidate): string {
  const c = candidate.coverage
  return candidate.raster.layer.name + (c !== null && c < COVERAGE_WARNING_BELOW ? coverageSuffix(Math.max(1, Math.round(c * 100))) : '')
}
