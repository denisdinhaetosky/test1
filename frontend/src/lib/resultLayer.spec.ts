import { describe, expect, it } from 'vitest'
import type { AnalysisResponse, Ramp, RegionGeometry } from './api'
import { geometryBbox, resultColor, resultFeatureCollection, resultName, resultProperties, uniqueResultName } from './resultLayer'

const RDYLGN: Ramp = { id: 'rdylgn', name: 'RdYlGn', stops: [[0, '#a50026'], [0.5, '#ffffbf'], [1, '#006837']] }

describe('resultColor (TC-FE34-01)', () => {
  it('takes the colour of the ramp at the mean, on [−1, 1]', () => {
    expect(resultColor('ndvi', -1, [RDYLGN])).toBe('#a50026')
    expect(resultColor('ndvi', 0, [RDYLGN])).toBe('#ffffbf')
    expect(resultColor('ndvi', 1, [RDYLGN])).toBe('#006837')
    expect(resultColor('ndvi', 0.54, [RDYLGN])).toBe(resultColor('ndvi', 0.54, [RDYLGN]))
    expect(resultColor('ndvi', 0.54, [RDYLGN])).not.toBe('#ffffbf')
  })

  it('keeps a mean outside the range on the ends', () => {
    expect(resultColor('ndvi', 3, [RDYLGN])).toBe('#006837')
    expect(resultColor('ndvi', -7, [RDYLGN])).toBe('#a50026')
  })

  it('gives null without the ramp, with an empty ramp, for an index without display or a mean that is not a number', () => {
    expect(resultColor('ndvi', 0.5, [])).toBeNull()
    expect(resultColor('ndvi', 0.5, [{ ...RDYLGN, id: 'viridis' }])).toBeNull()
    expect(resultColor('ndvi', 0.5, [{ ...RDYLGN, stops: [] }])).toBeNull()
    expect(resultColor('evi', 0.5, [RDYLGN])).toBeNull()
    expect(resultColor('ndvi', Number.NaN, [RDYLGN])).toBeNull()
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
const response = (region: Partial<AnalysisResponse['region']> = {}): AnalysisResponse => ({
  index: 'ndvi',
  rasterId: 'r1',
  bands: { red: 3, nir: 4 },
  scaling: { red: { scale: 1, offset: 0, source: 'file' }, nir: { scale: 0.0001, offset: -0.1, source: 'override' } },
  region: { type: 'geometry', geometry: SQUARE, regionAreaM2: 5000, validAreaM2: 4800, coverage: 0.97, ...region },
  pixels: { inRegion: 50, valid: 48, nodata: 2, zeroDenominator: 0 },
  resolution: { pixelSizeX: 10, pixelSizeY: 10, unit: 'metre', decimation: 2, estimated: true },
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
      pixelsValid: 48, pixelsInRegion: 50, regionAreaM2: 5000, validAreaM2: 4800, coverage: 0.97, outOfRange: 3, estimated: true,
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
  it('has one feature with id 0 and the properties', () => {
    expect(resultFeatureCollection(SQUARE, { mean: 1 })).toEqual({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', id: 0, geometry: SQUARE, properties: { mean: 1 } }],
    })
  })
})
