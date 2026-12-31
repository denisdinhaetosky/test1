import { describe, expect, it } from 'vitest'
import type { RasterMetadata, VectorMetadata } from './api'
import { absoluteUrl, opacityPaint, rasterDefinition, resultDefinition, vectorDefinition, VECTOR_FILL_RATIO } from './layerStyles'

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

  it('default vector paint is the same as before CR-08 (TC-FE23-01)', () => {
    const { styleLayers } = vectorDefinition(vector, '#d62728', ORIGIN)
    const paint = (suffix: string) => (styleLayers.find((l) => l.id.endsWith(suffix)) as { paint: Record<string, unknown> }).paint
    expect(paint('-fill')).toEqual({ 'fill-color': '#d62728', 'fill-opacity': 0.25 })
    expect(paint('-outline')).toEqual({ 'line-color': '#d62728', 'line-width': 1.5, 'line-opacity': 1 })
    expect(paint('-line')).toEqual({ 'line-color': '#d62728', 'line-width': 2, 'line-opacity': 1 })
    expect(paint('-circle')).toMatchObject({ 'circle-color': '#d62728', 'circle-radius': 5, 'circle-stroke-color': '#ffffff' })
  })

  it('builds a vector from a full style and keeps it on the layer (CR-08)', () => {
    const style = { color: '#1f77b4', lineWidth: 4, pointRadius: 8, fillOpacity: 0.5 }
    const { layer, styleLayers } = vectorDefinition(vector, style, ORIGIN)
    expect(layer).toMatchObject({ color: '#1f77b4', defaultColor: '#1f77b4', vectorStyle: style })
    const paint = (suffix: string) => (styleLayers.find((l) => l.id.endsWith(suffix)) as { paint: Record<string, unknown> }).paint
    expect(paint('-fill')['fill-opacity']).toBe(0.5)
    expect(paint('-outline')['line-width']).toBe(3)
    expect(paint('-line')['line-width']).toBe(4)
    expect(paint('-circle')['circle-radius']).toBe(8)
  })

  it('multiplies the fill opacity of the style with the opacity of the layer (TC-FE23-05)', () => {
    const vectorStyle = { color: '#d62728', lineWidth: 2, pointRadius: 5, fillOpacity: 0.5 }
    const v = opacityPaint({ id: 'layer-vector-v1', kind: 'vector', opacity: 0.5, vectorStyle })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-fill', property: 'fill-opacity', value: 0.25 })
    expect(v).toContainEqual({ styleLayerId: 'layer-vector-v1-line', property: 'line-opacity', value: 0.5 })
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

  describe('result layer (CR-10, TC-FE36-01)', () => {
    const data: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }
    const definition = () =>
      resultDefinition({
        id: 'result-4', name: 'NDVI · Vùng 1 · a.tif', bounds: [1, 2, 3, 4], geometryType: 'MultiPolygon', data,
        style: { rampId: 'rdylgn', fillOpacity: 0.8 }, fillColor: '#123456', swatchColor: '#ffffbf',
        result: { analysisKey: 'k', index: 'ndvi', properties: { mean: 0.5 } },
      })

    it('is a vector layer on an in-memory source, with no dataset of the server and no vector style', () => {
      const { layer, source } = definition()
      expect(layer).toMatchObject({
        id: 'layer-vector-result-4', datasetId: 'result-4', kind: 'vector', sourceId: 'src-vector-result-4', name: 'NDVI · Vùng 1 · a.tif',
        visible: true, opacity: 1, bounds: [1, 2, 3, 4], color: '#ffffbf', geometryTypes: ['MultiPolygon'],
        resultStyle: { rampId: 'rdylgn', fillOpacity: 0.8 }, result: { analysisKey: 'k', index: 'ndvi', properties: { mean: 0.5 } },
      })
      expect(layer.vectorStyle).toBeUndefined()
      expect(layer.defaultColor).toBeUndefined()
      expect(source).toEqual({ type: 'geojson', data })
      expect(source.type === 'geojson' && source.data).toBe(data)
    })

    it('has hit, fill, casing and outline, bottom to top, and no line or circle', () => {
      const { layer, styleLayers } = definition()
      expect(styleLayers.map((l) => l.id)).toEqual(layer.styleLayerIds)
      expect(styleLayers.map((l) => [l.id.replace('layer-vector-result-4', ''), l.type])).toEqual([['-hit', 'fill'], ['-fill', 'fill'], ['-casing', 'line'], ['-outline', 'line']])
      expect(styleLayers.every((l) => 'source' in l && l.source === 'src-vector-result-4')).toBe(true)
    })

    it('opacity of the layer scales the fill opacity of the style, the casing and the outline', () => {
      const changes = opacityPaint({ id: 'layer-vector-result-4', kind: 'vector', opacity: 0.5, resultStyle: { rampId: 'viridis', fillOpacity: 0.6 } })
      expect(changes).toEqual([
        { styleLayerId: 'layer-vector-result-4-fill', property: 'fill-opacity', value: 0.3 },
        { styleLayerId: 'layer-vector-result-4-casing', property: 'line-opacity', value: 0.92 * 0.5 },
        { styleLayerId: 'layer-vector-result-4-outline', property: 'line-opacity', value: 0.5 },
      ])
    })
  })
})
