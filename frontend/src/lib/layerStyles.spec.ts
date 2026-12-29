import { describe, expect, it } from 'vitest'
import type { RasterMetadata, VectorMetadata } from './api'
import { absoluteUrl, opacityPaint, rasterDefinition, vectorDefinition, VECTOR_FILL_RATIO } from './layerStyles'

const ORIGIN = 'http://localhost:5173'

const raster = {
  id: 'r1',
  filename: 'city.tif',
  mapDisplayable: true,
  mapReason: null,
  map: {
    bounds: [105.6, 21.0, 105.8, 21.2],
    tileMatrixSet: 'WebMercatorQuad',
    scheme: 'xyz',
    tileSize: 256,
    minZoom: 0,
    maxZoom: 18,
    renderVersion: 'abc',
    tileUrlTemplate: '/api/rasters/r1/map-tiles/{z}/{x}/{y}.png?v=abc',
  },
} as unknown as RasterMetadata

const vector: VectorMetadata = {
  id: 'v1',
  filename: 'zones.geojson',
  sizeBytes: 10,
  createdAt: '2026-12-29T00:00:00Z',
  geometryTypes: ['Polygon'],
  featureCount: 1,
  bounds: [1, 2, 3, 4],
  dataUrl: '/api/vectors/v1/data.geojson',
}

describe('layerStyles', () => {
  it('builds an absolute URL without encoding the {z}/{x}/{y} placeholders', () => {
    const url = absoluteUrl('/api/rasters/r1/map-tiles/{z}/{x}/{y}.png?v=abc', ORIGIN)
    expect(url).toBe(`${ORIGIN}/api/rasters/r1/map-tiles/{z}/{x}/{y}.png?v=abc`)
    expect(absoluteUrl('https://cdn.example/x', ORIGIN)).toBe('https://cdn.example/x')
  })

  it('builds a raster source from the map info', () => {
    const { layer, source, styleLayers } = rasterDefinition(raster, ORIGIN)
    expect(source).toEqual({
      type: 'raster',
      tiles: [`${ORIGIN}/api/rasters/r1/map-tiles/{z}/{x}/{y}.png?v=abc`],
      scheme: 'xyz',
      tileSize: 256,
      bounds: [105.6, 21.0, 105.8, 21.2],
      minzoom: 0,
      maxzoom: 18,
    })
    expect(layer).toMatchObject({ id: 'layer-raster-r1', sourceId: 'src-raster-r1', kind: 'raster', maxZoom: 18, visible: true, opacity: 1 })
    expect(layer.styleLayerIds).toEqual(['layer-raster-r1-raster'])
    expect(styleLayers).toHaveLength(1)
    expect(styleLayers[0]).toMatchObject({ id: 'layer-raster-r1-raster', type: 'raster', source: 'src-raster-r1' })
    expect((styleLayers[0] as { paint: Record<string, unknown> }).paint).toEqual({ 'raster-opacity': 1, 'raster-fade-duration': 0 })
  })

  it('refuses a raster that cannot be shown on the map', () => {
    expect(() => rasterDefinition({ ...raster, mapDisplayable: false, map: null }, ORIGIN)).toThrow()
  })

  it('builds a vector source and four style layers filtered by geometry type', () => {
    const { layer, source, styleLayers } = vectorDefinition(vector, '#d62728', ORIGIN)
    expect(source).toEqual({ type: 'geojson', data: `${ORIGIN}/api/vectors/v1/data.geojson` })
    expect(layer.styleLayerIds).toEqual([
      'layer-vector-v1-fill',
      'layer-vector-v1-outline',
      'layer-vector-v1-line',
      'layer-vector-v1-circle',
    ])
    expect(styleLayers.map((l) => l.type)).toEqual(['fill', 'line', 'line', 'circle'])
    expect(layer.color).toBe('#d62728')
    const filters = styleLayers.map((l) => JSON.stringify((l as { filter: unknown }).filter))
    expect(filters[0]).toContain('"Polygon","MultiPolygon"')
    expect(filters[1]).toBe(filters[0])
    expect(filters[2]).toContain('"LineString","MultiLineString"')
    expect(filters[3]).toContain('"Point","MultiPoint"')
  })

  it('maps opacity to the right paint properties', () => {
    const r = opacityPaint({ id: 'layer-raster-r1', kind: 'raster', opacity: 0.5 })
    expect(r).toEqual([{ styleLayerId: 'layer-raster-r1-raster', property: 'raster-opacity', value: 0.5 }])
    const v = opacityPaint({ id: 'layer-vector-v1', kind: 'vector', opacity: 0.5 })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-fill', property: 'fill-opacity', value: VECTOR_FILL_RATIO * 0.5 })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-outline', property: 'line-opacity', value: 0.5 })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-line', property: 'line-opacity', value: 0.5 })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-circle', property: 'circle-opacity', value: 0.5 })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-circle', property: 'circle-stroke-opacity', value: 0.5 })
  })
})
