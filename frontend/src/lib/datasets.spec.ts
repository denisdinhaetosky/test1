import { describe, expect, it } from 'vitest'
import type { RasterMetadata, VectorMetadata } from './api'
import { datasetInfo, datasetLayerId, mergeDatasets } from './datasets'

function raster(id: string, createdAt: string, extra: Partial<RasterMetadata> = {}): RasterMetadata {
  return { id, filename: `${id}.tif`, createdAt, width: 100, height: 50, crs: 'EPSG:4326', ...extra } as RasterMetadata
}

function vector(id: string, createdAt: string, extra: Partial<VectorMetadata> = {}): VectorMetadata {
  return {
    id,
    filename: `${id}.geojson`,
    createdAt,
    featureCount: 3,
    geometryTypes: ['Point', 'Polygon'],
    ...extra,
  } as VectorMetadata
}

describe('mergeDatasets', () => {
  it('puts rasters and vectors in one list, newest first, with the right kind', () => {
    const items = mergeDatasets(
      [raster('r-old', '2026-12-26T08:00:00Z'), raster('r-new', '2026-12-29T08:00:00Z')],
      [vector('v-mid', '2026-12-28T08:00:00Z')],
    )
    expect(items.map((i) => [i.kind, i.meta.id])).toEqual([
      ['raster', 'r-new'],
      ['vector', 'v-mid'],
      ['raster', 'r-old'],
    ])
  })

  it('compares times, not strings (different offsets, milliseconds)', () => {
    const items = mergeDatasets(
      [raster('a', '2026-12-28T10:00:00+07:00')], // 03:00Z
      [vector('b', '2026-12-28T04:00:00.000Z')],
    )
    expect(items.map((i) => i.meta.id)).toEqual(['b', 'a'])
  })

  it('keeps rasters before vectors when the time is equal, and does not fail on a bad time', () => {
    const t = '2026-12-28T08:00:00Z'
    expect(mergeDatasets([raster('r', t)], [vector('v', t)]).map((i) => i.kind)).toEqual(['raster', 'vector'])
    expect(mergeDatasets([raster('r', 'not a date')], [vector('v', t)]).map((i) => i.meta.id)).toEqual(['v', 'r'])
  })

  it('returns an empty list when there is nothing', () => {
    expect(mergeDatasets([], [])).toEqual([])
  })

  it('does not change its inputs', () => {
    const rasters = [raster('a', '2026-12-27T00:00:00Z'), raster('b', '2026-12-28T00:00:00Z')]
    mergeDatasets(rasters, [])
    expect(rasters.map((r) => r.id)).toEqual(['a', 'b'])
  })
})

describe('datasetInfo and datasetLayerId', () => {
  it('describes a raster with pixel size and CRS, or says there is no CRS', () => {
    expect(datasetInfo({ kind: 'raster', meta: raster('a', 'x') })).toBe('100 × 50 px · EPSG:4326')
    expect(datasetInfo({ kind: 'raster', meta: raster('a', 'x', { crs: null }) })).toBe('100 × 50 px · Không có CRS')
  })

  it('describes a vector with feature count and geometry types', () => {
    expect(datasetInfo({ kind: 'vector', meta: vector('a', 'x') })).toBe('3 feature · Point, Polygon')
  })

  it('maps a dataset to the id of its layer', () => {
    expect(datasetLayerId({ kind: 'raster', meta: raster('abc', 'x') })).toBe('layer-raster-abc')
    expect(datasetLayerId({ kind: 'vector', meta: vector('abc', 'x') })).toBe('layer-vector-abc')
  })
})
