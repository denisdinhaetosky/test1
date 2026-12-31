/** What the result layer shows in the panel (CR-10 spec §8): pure, so Vitest can check it without a DOM. */
import type { Ramp } from './api'
import { classRows, formatCount, formatIndex, formatPercent, coverageWarningPercent, pixelLines, type ClassRow, type RampStops } from './analysis'
import { coverageNotice, outOfRangeNotice, NDVI_CLASS_INFO } from './analysisMessages'
import { BAND_LINE, RESULT_ESTIMATED_BADGE, resultSubtitle, zonesEstimatedNote } from './resultMessages'
import { defaultResultStyle, displayOf, zoneColor, type ResultProperties, type ResultStyle } from './resultLayer'

/** Cells of the legend: one for each value band of the map. */
export const LEGEND_CELLS = 20

const num = (p: ResultProperties, key: string): number => (typeof p[key] === 'number' ? (p[key] as number) : Number.NaN)
const text = (p: ResultProperties, key: string): string => (typeof p[key] === 'string' ? (p[key] as string) : '')

/** Colour of each legend cell: the ramp at the middle of the band, which is what the map draws for it. */
export function legendCells(stops: RampStops, min: number, max: number, count = LEGEND_CELLS): string[] {
  const step = (max - min) / count
  return Array.from({ length: count }, (_, i) => zoneColor(stops, min, max, min + (i + 0.5) * step))
}

/** Width of one legend cell in index units, formatted ("0,1"). */
export const legendStep = (min: number, max: number, count = LEGEND_CELLS): string => formatPercent((max - min) / count)

/** CSS `background` of a ramp strip. */
export function gradientOf(stops: RampStops): string {
  if (stops.length === 0) return 'none'
  return `linear-gradient(to right, ${stops.map(([at, color]) => `${color} ${Math.round(at * 1000) / 10}%`).join(', ')})`
}

/** "Kết quả NDVI · mean 0,54", with "· ước lượng" when the numbers come from a reduced read. */
export function subtitleOf(p: ResultProperties): string {
  const mean = num(p, 'mean')
  return resultSubtitle(text(p, 'indexName') || text(p, 'index').toUpperCase(), Number.isFinite(mean) ? formatIndex(mean) : '–', p.estimated === true)
}

export interface RampOption {
  value: string
  label: string
}

/** Names of the ramps the code knows without the server: shown while the list is not loaded. */
const KNOWN_NAMES: Record<string, string> = { rdylgn: 'RdYlGn' }

export function rampName(rampId: string, ramps: Ramp[]): string {
  return ramps.find((r) => r.id === rampId)?.name ?? KNOWN_NAMES[rampId] ?? rampId
}

/** The ramps of the server; while they are not loaded only the one in use, so the select still shows it. */
export function rampOptions(ramps: Ramp[], currentId: string): RampOption[] {
  if (ramps.length === 0) return [{ value: currentId, label: rampName(currentId, ramps) }]
  const options = ramps.map((r) => ({ value: r.id, label: r.name }))
  return options.some((o) => o.value === currentId) ? options : [{ value: currentId, label: rampName(currentId, ramps) }, ...options]
}

export function isDefaultResultStyle(style: ResultStyle, index: string): boolean {
  const d = defaultResultStyle(index)
  return style.rampId === d.rampId && style.fillOpacity === d.fillOpacity
}

export function formatFill(value: number): string {
  return `${Math.round(value * 100)}%`
}

/** Class shares (water, bare, sparse, dense) from the `class_{id}` properties; a class without a number is left out. */
export function resultClassRows(p: ResultProperties): ClassRow[] {
  const ids = Object.keys(NDVI_CLASS_INFO)
  return classRows(ids.filter((id) => Number.isFinite(num(p, `class_${id}`))).map((id) => ({ id, percent: num(p, `class_${id}`) })))
}

export interface Notice {
  title: string
  text: string
}

export interface ResultSummaryView {
  /** "NDVI · a.tif" and "Band Red 3 · NIR 4". */
  context: string
  bands: string
  stats: { label: string; value: string }[]
  /** "Diện tích tính: …" and, when pixels were left out, "Bỏ qua …" (spec CR-11 §5). */
  pixels: { area: string; skipped: string | null }
  classes: ClassRow[]
  coverage: Notice | null
  outOfRange: Notice | null
  estimated: boolean
}

/** The numbers of a result, formatted for the Kết quả block and the popup. */
export function resultSummary(p: ResultProperties): ResultSummaryView {
  const stat = (label: string, key: string) => ({ label, value: Number.isFinite(num(p, key)) ? formatIndex(num(p, key)) : '–' })
  const valid = num(p, 'pixelsValid')
  const outOfRange = num(p, 'outOfRange')
  const coverage = coverageWarningPercent(num(p, 'coverage'))
  return {
    context: `${text(p, 'indexName')} · ${text(p, 'rasterName')}`,
    bands: BAND_LINE(num(p, 'bandRed'), num(p, 'bandNir')),
    stats: [stat('Mean', 'mean'), stat('Median', 'median'), stat('Min', 'min'), stat('Max', 'max')],
    pixels: pixelLines(
      { valid, nodata: num(p, 'pixelsNodata') || 0, zeroDenominator: num(p, 'pixelsZeroDenominator') || 0 },
      num(p, 'validAreaM2'),
    ),
    classes: resultClassRows(p),
    coverage: coverage === null ? null : coverageNotice(coverage),
    outOfRange: outOfRange > 0 ? outOfRangeNotice(formatCount(outOfRange), formatPercent((outOfRange / Math.max(1, valid)) * 100)) : null,
    estimated: p.estimated === true,
  }
}

/** The label under the legend when the band polygons come from a grid coarser than the file; `null` otherwise (spec §10, §11 #8). */
export function zonesEstimated(p: ResultProperties): { badge: string; note: string } | null {
  if (p.zonesEstimated !== true) return null
  const decimation = Number(p.zonesDecimation)
  return { badge: RESULT_ESTIMATED_BADGE, note: zonesEstimatedNote(Number.isFinite(decimation) && decimation > 1 ? decimation : 2) }
}

/** Index range the ramp is mapped on, for the legend labels. */
export const rangeOf = (index: string): { min: number; max: number } => {
  const { min, max } = displayOf(index)
  return { min, max }
}
