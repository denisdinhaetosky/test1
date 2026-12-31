import { describe, expect, it } from 'vitest'
import type { AnalysisResponse, AnalysisZones, Ramp, RegionGeometry, ZoneFeature } from './api'
import {
  defaultResultStyle,
  displayOf,
  FALLBACK_RDYLGN,
  geometryBbox,
  RESULT_FILL_OPACITY,
  RESULT_REGION_ID,
  rampStops,
  resultFeatureCollection,
  resultName,
  resultProperties,
  uniqueResultName,
  withResultStyle,
  zoneColor,
  zoneFillExpression,
} from './resultLayer'

const RDYLGN: Ramp = { id: 'rdylgn', name: 'RdYlGn', stops: [[0, '#a50026'], [0.5, '#ffffbf'], [1, '#006837']] }
const VIRIDIS: Ramp = { id: 'viridis', name: 'Viridis', stops: [[0, '#440154'], [1, '#fde725']] }

describe('style and display (TC-FE36-01)', () => {
  it('has the ramp of the index and 0.8 as defaults', () => {
    expect(defaultResultStyle('ndvi')).toEqual({ rampId: 'rdylgn', fillOpacity: 0.8 })
    expect(RESULT_FILL_OPACITY).toEqual({ min: 0, max: 1, step: 0.05, default: 0.8 })
    expect(displayOf('ndvi')).toMatchObject({ name: 'NDVI', ramp: 'rdylgn', min: -1, max: 1 })
  })
  it('shows an index without a line like NDVI, with its own name', () => {
    expect(displayOf('evi')).toMatchObject({ name: 'EVI', ramp: 'rdylgn', min: -1, max: 1 })
    expect(defaultResultStyle('evi').rampId).toBe('rdylgn')
  })
})

describe('withResultStyle (TC-FE37-01)', () => {
  const style = { rampId: 'rdylgn', fillOpacity: 0.8 }
  it('takes the ramp and rounds the opacity to its step of 0.05, kept in 0–1', () => {
    expect(withResultStyle(style, { rampId: 'viridis' })).toEqual({ rampId: 'viridis', fillOpacity: 0.8 })
    expect(withResultStyle(style, { fillOpacity: 0.33 }).fillOpacity).toBe(0.35)
    expect(withResultStyle(style, { fillOpacity: 0 }).fillOpacity).toBe(0)
    expect(withResultStyle(style, { fillOpacity: 7 }).fillOpacity).toBe(1)
    expect(withResultStyle(style, { fillOpacity: -2 }).fillOpacity).toBe(0)
  })
  it('keeps the style for an empty ramp id and goes back to the default for a number that is not one', () => {
    expect(withResultStyle(style, { rampId: '' })).toEqual(style)
    expect(withResultStyle(style, {})).toEqual(style)
    expect(withResultStyle(style, { fillOpacity: Number.NaN }).fillOpacity).toBe(0.8)
  })
})

describe('rampStops', () => {
  it('takes the stops of the ramp from the server', () => {
    expect(rampStops('viridis', [RDYLGN, VIRIDIS])).toBe(VIRIDIS.stops)
  })
  it('falls back to RdYlGn while the ramps are not loaded, or the ramp is unknown or empty', () => {
    expect(rampStops('rdylgn', [])).toBe(FALLBACK_RDYLGN)
    expect(rampStops('nope', [RDYLGN])).toBe(FALLBACK_RDYLGN)
    expect(rampStops('viridis', [{ ...VIRIDIS, stops: [] }])).toBe(FALLBACK_RDYLGN)
  })
  it('has the 11 evenly spaced colours of the server ramp (spec §7), checked on Chrome against GET /api/render/ramps', () => {
    expect(FALLBACK_RDYLGN).toHaveLength(11)
    expect(FALLBACK_RDYLGN.map(([position]) => position)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1])
    expect(FALLBACK_RDYLGN[0][1]).toBe('#a50026')
    expect(FALLBACK_RDYLGN[10][1]).toBe('#006837')
    expect(FALLBACK_RDYLGN.every(([, color]) => /^#[0-9a-f]{6}$/.test(color))).toBe(true)
  })
})

describe('zoneFillExpression', () => {
  it('interpolates by mid from the ramp mapped on [min, max]', () => {
    expect(zoneFillExpression(RDYLGN.stops, -1, 1)).toEqual(['interpolate', ['linear'], ['get', 'mid'], -1, '#a50026', 0, '#ffffbf', 1, '#006837'])
    expect(zoneFillExpression(VIRIDIS.stops, 0, 2)).toEqual(['interpolate', ['linear'], ['get', 'mid'], 0, '#440154', 2, '#fde725'])
  })
  it('drops a stop at the same position as the next (the later stays), so the input strictly increases', () => {
    const stops: [number, string][] = [[0, '#111111'], [0.5, '#222222'], [0.5, '#333333'], [1, '#444444']]
    expect(zoneFillExpression(stops, -1, 1)).toEqual(['interpolate', ['linear'], ['get', 'mid'], -1, '#111111', 0, '#333333', 1, '#444444'])
    const all = zoneFillExpression(FALLBACK_RDYLGN, -1, 1) as unknown[]
    const values = all.slice(3).filter((_, i) => i % 2 === 0) as number[]
    expect(values.every((v, i) => i === 0 || v > values[i - 1])).toBe(true)
    expect(values).toHaveLength(11)
  })
  it('is one colour for a ramp with one stop and a safe colour for none', () => {
    expect(zoneFillExpression([[0.3, '#abcdef']], -1, 1)).toBe('#abcdef')
    expect(zoneFillExpression([[0, '#111111'], [0, '#222222']], -1, 1)).toBe('#222222')
    expect(zoneFillExpression([], -1, 1)).toBe('#a50026')
  })
})

describe('zoneColor', () => {
  it('is the colour of the ramp at the middle value of the band', () => {
    expect(zoneColor(RDYLGN.stops, -1, 1, -1)).toBe('#a50026')
    expect(zoneColor(RDYLGN.stops, -1, 1, 0)).toBe('#ffffbf')
    expect(zoneColor(RDYLGN.stops, -1, 1, 1)).toBe('#006837')
    expect(zoneColor(RDYLGN.stops, -1, 1, 0.55)).not.toBe('#ffffbf')
  })
  it('keeps a value outside the range on the ends', () => {
    expect(zoneColor(RDYLGN.stops, -1, 1, 3)).toBe('#006837')
    expect(zoneColor(RDYLGN.stops, -1, 1, -7)).toBe('#a50026')
  })
})

describe('names', () => {
  it('is index, region and raster (spec §5.2)', () => {
    expect(resultName('ndvi', 'Vùng 1', 'sentinel2_small.tif')).toBe('NDVI · Vùng 1 · sentinel2_small.tif')
  })
  it('adds (2), (3) after the same name', () => {
    expect(uniqueResultName('a', [])).toBe('a')
    expect(uniqueResultName('a', ['a'])).toBe('a (2)')
    expect(uniqueResultName('a', ['a', 'a (2)'])).toBe('a (3)')
    expect(uniqueResultName('a', ['a (2)'])).toBe('a')
  })
})

describe('geometryBbox', () => {
  it('covers a polygon with a hole and a multipolygon', () => {
    const polygon: RegionGeometry = { type: 'Polygon', coordinates: [[[0, 0], [4, 0], [4, 3], [0, 0]], [[1, 1], [2, 1], [2, 2], [1, 1]]] }
    expect(geometryBbox(polygon)).toEqual([0, 0, 4, 3])
    const multi: RegionGeometry = { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]], [[[5, -2], [6, -2], [6, 7], [5, -2]]]] }
    expect(geometryBbox(multi)).toEqual([0, -2, 6, 7])
  })
  it('is null without positions', () => {
    expect(geometryBbox({ type: 'Polygon', coordinates: [] })).toBeNull()
  })
})

const SQUARE: RegionGeometry = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }
const round = (v: number) => Number(v.toFixed(2))
const zoneFeature = (zone: number): ZoneFeature => ({
  type: 'Feature',
  id: zone,
  geometry: { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]] },
  properties: { zone, min: round(-1 + zone * 0.1), max: round(-0.9 + zone * 0.1), mid: round(-0.95 + zone * 0.1), pixels: 10 + zone },
})
const ZONES: AnalysisZones = {
  min: -1, max: 1, step: 0.1, decimation: 4, estimated: true,
  geojson: { type: 'FeatureCollection', features: [zoneFeature(8), zoneFeature(15)] },
}
const response = (region: Partial<AnalysisResponse['region']> = {}): AnalysisResponse => ({
  index: 'ndvi',
  rasterId: 'r1',
  bands: { red: 3, nir: 4 },
  scaling: { red: { scale: 1, offset: 0, source: 'file' }, nir: { scale: 0.0001, offset: -0.1, source: 'override' } },
  region: { type: 'geometry', geometry: SQUARE, regionAreaM2: 5000, validAreaM2: 4800, coverage: 0.97, ...region },
  pixels: { inRegion: 50, valid: 48, nodata: 2, zeroDenominator: 0 },
  resolution: { pixelSizeX: 10, pixelSizeY: 10, unit: 'metre', decimation: 2, estimated: true },
  zones: ZONES,
  stats: { min: -0.1, max: 0.9, mean: 0.54, median: 0.58, std: 0.17, p10: 0.29, p90: 0.74 },
  outOfRange: 3,
  histogram: { min: -1, max: 1, counts: [] },
  classes: [{ id: 'water', min: null, max: 0, count: 1, percent: 2 }, { id: 'dense', min: 0.5, max: null, count: 47, percent: 98 }],
})

describe('resultProperties', () => {
  const source = (r = response()) => ({ response: r, rasterName: 'a.tif', regionLabel: 'Vùng 1', computedAt: '2026-12-31T03:00:00.000Z' })

  it('is flat and has the groups of spec §5.3', () => {
    const p = resultProperties(source())
    expect(p).toEqual({
      index: 'ndvi', indexName: 'NDVI', rasterId: 'r1', rasterName: 'a.tif', bandRed: 3, bandNir: 4,
      scaleRed: 1, offsetRed: 0, scaleSourceRed: 'file', scaleNir: 0.0001, offsetNir: -0.1, scaleSourceNir: 'override',
      regionLabel: 'Vùng 1', regionSource: 'drawn',
      mean: 0.54, median: 0.58, min: -0.1, max: 0.9, std: 0.17, p10: 0.29, p90: 0.74,
      pixelsValid: 48, pixelsInRegion: 50, pixelsNodata: 2, pixelsZeroDenominator: 0, regionAreaM2: 5000, validAreaM2: 4800, coverage: 0.97, outOfRange: 3, estimated: true,
      zonesEstimated: true, zonesDecimation: 4,
      computedAt: '2026-12-31T03:00:00.000Z', class_water: 2, class_dense: 98,
    })
    expect(Object.values(p).every((v) => ['string', 'number', 'boolean'].includes(typeof v))).toBe(true)
  })

  it('adds the vector id and fid for a picked feature', () => {
    const p = resultProperties(source(response({ type: 'vectorFeature', vectorId: 'v1', fid: 4 })))
    expect(p).toMatchObject({ regionSource: 'feature', vectorId: 'v1', fid: 4 })
    expect(resultProperties(source())).not.toHaveProperty('vectorId')
  })
})

describe('resultFeatureCollection', () => {
  it('has a feature per band (kind zone, own id) and then the region with the properties (id 1000)', () => {
    const collection = resultFeatureCollection(ZONES, SQUARE, { mean: 1 })
    expect(collection.type).toBe('FeatureCollection')
    expect(collection.features).toHaveLength(3)
    expect(collection.features.slice(0, 2).map((f) => f.id)).toEqual([8, 15])
    expect(collection.features[0]).toEqual({
      type: 'Feature',
      id: 8,
      geometry: ZONES.geojson.features[0].geometry,
      properties: { kind: 'zone', zone: 8, min: -0.2, max: -0.1, mid: -0.15, pixels: 18 },
    })
    expect(collection.features[2]).toEqual({
      type: 'Feature',
      id: RESULT_REGION_ID,
      geometry: SQUARE,
      properties: { kind: 'region', mean: 1 },
    })
    expect(RESULT_REGION_ID).toBe(1000)
  })
  it('has only the region when no band has pixels', () => {
    const empty: AnalysisZones = { ...ZONES, geojson: { type: 'FeatureCollection', features: [] } }
    expect(resultFeatureCollection(empty, SQUARE, { mean: 1 }).features.map((f) => f.id)).toEqual([RESULT_REGION_ID])
  })
})
