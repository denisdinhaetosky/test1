/**
 * The layer that shows the result of an index computation on the map (CR-10 spec §5, §6). Pure: no Vue, no MapLibre.
 * One polygon (the region that was computed), flat properties (the result), a fill colour taken from the index ramp.
 */
import type { AnalysisResponse, Ramp, RegionGeometry } from './api'
import { colorAt } from './analysis'
import { INDEX_LABEL } from './analysisMessages'
import type { Bounds } from './layerStack'

export type ResultValue = string | number | boolean
export type ResultProperties = Record<string, ResultValue>

export interface ResultDisplay {
  /** Name shown in the layer name and the popup. */
  name: string
  /** Id of the colour ramp of the server and the index values that map to its two ends. */
  ramp: string
  min: number
  max: number
}

/** How each index is shown. A new index adds one line (spec §6). */
export const RESULT_DISPLAY: Record<string, ResultDisplay> = {
  ndvi: { name: INDEX_LABEL, ramp: 'rdylgn', min: -1, max: 1 },
}

/** Fill colour for `mean` on the ramp of the index; `null` when the ramp is not loaded (the caller takes another colour). */
export function resultColor(index: string, mean: number, ramps: Ramp[]): string | null {
  const display = RESULT_DISPLAY[index]
  const ramp = display ? ramps.find((r) => r.id === display.ramp) : undefined
  if (!display || !ramp || ramp.stops.length === 0 || !Number.isFinite(mean)) return null
  return colorAt(ramp.stops, (mean - display.min) / (display.max - display.min))
}

/** "NDVI · Vùng 1 · sentinel2_small.tif". */
export function resultName(index: string, regionLabel: string, rasterName: string): string {
  return `${RESULT_DISPLAY[index]?.name ?? index.toUpperCase()} · ${regionLabel} · ${rasterName}`
}

/** `name`, or `name (2)`, `name (3)`… when another result layer already has it. */
export function uniqueResultName(name: string, taken: string[]): string {
  if (!taken.includes(name)) return name
  let n = 2
  while (taken.includes(`${name} (${n})`)) n++
  return `${name} (${n})`
}

/** [west, south, east, north] of a Polygon or MultiPolygon; `null` when it has no position. */
export function geometryBbox(geometry: RegionGeometry): Bounds | null {
  const positions: number[][] = []
  const collect = (node: unknown): void => {
    if (!Array.isArray(node)) return
    if (typeof node[0] === 'number') positions.push(node as number[])
    else for (const child of node) collect(child)
  }
  collect(geometry.coordinates)
  if (positions.length === 0) return null
  const lons = positions.map((p) => p[0])
  const lats = positions.map((p) => p[1])
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]
}

export interface ResultSource {
  response: AnalysisResponse
  rasterName: string
  regionLabel: string
  /** ISO 8601. */
  computedAt: string
}

/** The flat properties of the result feature (spec §5.3). */
export function resultProperties({ response, rasterName, regionLabel, computedAt }: ResultSource): ResultProperties {
  const { region, stats, pixels, bands, scaling } = response
  const properties: ResultProperties = {
    index: response.index,
    indexName: RESULT_DISPLAY[response.index]?.name ?? response.index.toUpperCase(),
    rasterId: response.rasterId,
    rasterName,
    bandRed: bands.red,
    bandNir: bands.nir,
    scaleRed: scaling.red.scale,
    offsetRed: scaling.red.offset,
    scaleSourceRed: scaling.red.source,
    scaleNir: scaling.nir.scale,
    offsetNir: scaling.nir.offset,
    scaleSourceNir: scaling.nir.source,
    regionLabel,
    regionSource: region.type === 'geometry' ? 'drawn' : 'feature',
  }
  if (region.type === 'vectorFeature' && region.vectorId !== undefined && region.fid !== undefined) {
    properties.vectorId = region.vectorId
    properties.fid = region.fid
  }
  Object.assign(properties, {
    mean: stats.mean,
    median: stats.median,
    min: stats.min,
    max: stats.max,
    std: stats.std,
    p10: stats.p10,
    p90: stats.p90,
    pixelsValid: pixels.valid,
    pixelsInRegion: pixels.inRegion,
    regionAreaM2: region.regionAreaM2,
    validAreaM2: region.validAreaM2,
    coverage: region.coverage,
    outOfRange: response.outOfRange,
    estimated: response.resolution.estimated,
    computedAt,
  })
  for (const c of response.classes) properties[`class_${c.id}`] = c.percent
  return properties
}

/** GeoJSON for the source of the layer: one feature, `id` 0. */
export function resultFeatureCollection(geometry: RegionGeometry, properties: ResultProperties): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: [{ type: 'Feature', id: 0, geometry, properties }] }
}
