/**
 * The layer that shows the result of an index computation on the map (CR-10 spec §4, §6, §7). Pure: no Vue, no MapLibre.
 * Polygons by value band (from the backend) plus the outline of the region that was computed, flat properties (the
 * result), and a fill colour taken from a colour ramp at the middle value of each band.
 */
import type { ExpressionSpecification } from 'maplibre-gl'
import type { AnalysisResponse, AnalysisZones, Ramp, RegionGeometry } from './api'
import { colorAt, type RampStops } from './analysis'
import { INDEX_LABEL } from './analysisMessages'
import type { Bounds } from './layerStack'
import type { Range } from './vectorStyle'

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

/** How `index` is shown; an index without a line here is shown like NDVI. */
export function displayOf(index: string): ResultDisplay {
  return RESULT_DISPLAY[index] ?? { ...RESULT_DISPLAY.ndvi, name: index.toUpperCase() }
}

/** Colour ramp and opacity of the area fill, chosen while viewing (session only, spec §7). */
export interface ResultStyle {
  rampId: string
  /** Opacity of the area fill, 0–1 (before the opacity of the whole layer). */
  fillOpacity: number
}

export const RESULT_FILL_OPACITY: Range = { min: 0, max: 1, step: 0.05, default: 0.8 }

export function defaultResultStyle(index: string): ResultStyle {
  return { rampId: displayOf(index).ramp, fillOpacity: RESULT_FILL_OPACITY.default }
}

/** The style with `patch` applied: the opacity is rounded to its step and kept in range, an empty ramp id is ignored. */
export function withResultStyle(style: ResultStyle, patch: Partial<ResultStyle>): ResultStyle {
  const { min, max, step, default: fallback } = RESULT_FILL_OPACITY
  const stepped = patch.fillOpacity === undefined ? style.fillOpacity : Number((Math.round(patch.fillOpacity / step) * step).toFixed(4))
  return {
    rampId: typeof patch.rampId === 'string' && patch.rampId !== '' ? patch.rampId : style.rampId,
    fillOpacity: Number.isFinite(stepped) ? Math.min(max, Math.max(min, stepped)) : fallback,
  }
}

/** Id of the feature that holds the outline of the region and the result; the band features have ids 0…count-1. */
export const RESULT_REGION_ID = 1000

/**
 * The RdYlGn ramp of the server (`backend/app/services/ramps.py`), used while the ramps are not loaded: the colours are
 * the same, so nothing needs to be redrawn when the ramps arrive.
 */
export const FALLBACK_RDYLGN: RampStops = [
  [0, '#a50026'],
  [0.1, '#d73027'],
  [0.2, '#f46d43'],
  [0.3, '#fdae61'],
  [0.4, '#fee08b'],
  [0.5, '#ffffbf'],
  [0.6, '#d9ef8b'],
  [0.7, '#a6d96a'],
  [0.8, '#66bd63'],
  [0.9, '#1a9850'],
  [1, '#006837'],
]

/** Stops of the ramp `rampId`: the server's when it is loaded, else RdYlGn (the ramp list is empty before it is). */
export function rampStops(rampId: string, ramps: Ramp[]): RampStops {
  const ramp = ramps.find((r) => r.id === rampId)
  return ramp && ramp.stops.length > 0 ? ramp.stops : FALLBACK_RDYLGN
}

/**
 * `fill-color` of the bands: the ramp at the middle value of each band. `interpolate` needs strictly increasing input,
 * so a stop at the same position as the next one is dropped (the later one stays); a ramp with one stop is one colour.
 */
export function zoneFillExpression(stops: RampStops, min: number, max: number): ExpressionSpecification | string {
  const points: [number, string][] = []
  for (const [position, color] of stops) {
    const value = min + position * (max - min)
    if (points.length > 0 && points[points.length - 1][0] >= value) points.pop()
    points.push([value, color])
  }
  if (points.length === 0) return FALLBACK_RDYLGN[0][1]
  if (points.length === 1) return points[0][1]
  return ['interpolate', ['linear'], ['get', 'mid'], ...points.flat()] as unknown as ExpressionSpecification
}

/** The colour a band gets: what the map shows for `mid`; the swatch of the row and the popup take it from here. */
export function zoneColor(stops: RampStops, min: number, max: number, mid: number): string {
  return colorAt(stops, (mid - min) / (max - min))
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
    pixelsNodata: pixels.nodata,
    pixelsZeroDenominator: pixels.zeroDenominator,
    regionAreaM2: region.regionAreaM2,
    validAreaM2: region.validAreaM2,
    coverage: region.coverage,
    outOfRange: response.outOfRange,
    estimated: response.resolution.estimated,
    zonesEstimated: response.zones.estimated,
    zonesDecimation: response.zones.decimation,
    computedAt,
  })
  for (const c of response.classes) properties[`class_${c.id}`] = c.percent
  return properties
}

/**
 * GeoJSON for the source of the layer (spec §6.1): a feature per value band (`kind: 'zone'`) and one feature with the
 * region and the flat properties of the result (`kind: 'region'`, `id` `RESULT_REGION_ID`).
 */
export function resultFeatureCollection(
  zones: AnalysisZones,
  geometry: RegionGeometry,
  properties: ResultProperties,
): GeoJSON.FeatureCollection {
  const bands: GeoJSON.Feature[] = zones.geojson.features.map((feature) => ({
    type: 'Feature',
    id: feature.id,
    geometry: feature.geometry,
    properties: { kind: 'zone', ...feature.properties },
  }))
  const region: GeoJSON.Feature = {
    type: 'Feature',
    id: RESULT_REGION_ID,
    geometry,
    properties: { kind: 'region', ...properties },
  }
  return { type: 'FeatureCollection', features: [...bands, region] }
}
