import { describe, expect, it } from 'vitest'
import type { RasterMetadata, VectorMetadata } from '../lib/api'
import type { LogicalLayer } from '../lib/layerStack'
import { rasterDefinition, vectorDefinition } from '../lib/layerStyles'
import { addToMap, applyOpacity, applyOrder, applyStyle, applyVisibility, removeFromMap, zoomToLayer, type MapLike } from './layerSync'

const ORIGIN = 'http://localhost:5173'

/** Records calls and keeps the sources and style layers that exist, like a real map would. */
function fakeMap() {
  const calls: unknown[][] = []
  const sources = new Set<string>()
  const layers: string[] = []
  const map: MapLike = {
    getSource: (id) => (sources.has(id) ? {} : undefined),
    addSource: (id) => {
      calls.push(['addSource', id])
      sources.add(id)
    },
    addLayer: (layer) => {
      calls.push(['addLayer', layer.id])
      layers.push(layer.id)
    },
    moveLayer: (id) => {
      calls.push(['moveLayer', id])
      layers.splice(layers.indexOf(id), 1)
      layers.push(id)
    },
    removeLayer: (id) => {
      calls.push(['removeLayer', id])
      layers.splice(layers.indexOf(id), 1)
    },
    removeSource: (id) => {
      calls.push(['removeSource', id])
      sources.delete(id)
    },
    getLayer: (id) => (layers.includes(id) ? {} : undefined),
    setLayoutProperty: (...args) => calls.push(['setLayoutProperty', ...args]),
    setPaintProperty: (...args) => calls.push(['setPaintProperty', ...args]),
    fitBounds: (...args) => calls.push(['fitBounds', ...args]),
    flyTo: (...args) => calls.push(['flyTo', ...args]),
    jumpTo: (...args) => calls.push(['jumpTo', ...args]),
  }
  return { map, calls, sources, layers }
}

const rasterMeta = (id: string, maxZoom = 18) =>
  ({
    id,
    filename: `${id}.tif`,
    mapDisplayable: true,
    mapReason: null,
    map: {
      bounds: [10, 20, 30, 40],
      tileMatrixSet: 'WebMercatorQuad',
      scheme: 'xyz',
      tileSize: 256,
      minZoom: 0,
      maxZoom,
      renderVersion: 'v',
      tileUrlTemplate: `/api/rasters/${id}/map-tiles/{z}/{x}/{y}.png?v=v`,
    },
  }) as unknown as RasterMetadata

const vectorMeta = (id: string, bounds: VectorMetadata['bounds'] = [1, 2, 3, 4]): VectorMetadata => ({
  id,
  filename: `${id}.geojson`,
  sizeBytes: 1,
  createdAt: '',
  geometryTypes: [],
  featureCount: 1,
  bounds,
  dataUrl: `/api/vectors/${id}/data.geojson`,
})

describe('layerSync', () => {
  it('adds the source first, then its style layers, without a beforeId', () => {
    const { map, calls } = fakeMap()
    addToMap(map, vectorDefinition(vectorMeta('v1'), '#000', ORIGIN))
    expect(calls.map((c) => c[0])).toEqual(['addSource', 'addLayer', 'addLayer', 'addLayer', 'addLayer'])
    expect(calls[0][1]).toBe('src-vector-v1')
  })

  it('does not add a source that is already on the map', () => {
    const { map, calls } = fakeMap()
    const definition = rasterDefinition(rasterMeta('r1'), ORIGIN)
    addToMap(map, definition)
    addToMap(map, definition)
    expect(calls.filter((c) => c[0] === 'addSource')).toHaveLength(1)
    expect(calls.filter((c) => c[0] === 'addLayer')).toHaveLength(1)
  })

  it('puts style layers in panel order, bottom first, vector groups intact', () => {
    const { map, layers } = fakeMap()
    const a = rasterDefinition(rasterMeta('a'), ORIGIN)
    const b = vectorDefinition(vectorMeta('b'), '#111', ORIGIN)
    addToMap(map, a)
    addToMap(map, b)
    // Panel order: raster 'a' on top, vector 'b' below it.
    applyOrder(map, [a.layer, b.layer])
    expect(layers).toEqual([...b.layer.styleLayerIds, ...a.layer.styleLayerIds])
    // Swap the panel order.
    applyOrder(map, [b.layer, a.layer])
    expect(layers).toEqual([...a.layer.styleLayerIds, ...b.layer.styleLayerIds])
  })

  it('sets visibility on every style layer of the group', () => {
    const { map, calls } = fakeMap()
    const definition = vectorDefinition(vectorMeta('v1'), '#000', ORIGIN)
    addToMap(map, definition)
    applyVisibility(map, { ...definition.layer, visible: false })
    const changes = calls.filter((c) => c[0] === 'setLayoutProperty')
    expect(changes).toHaveLength(4)
    expect(changes.every((c) => c[2] === 'visibility' && c[3] === 'none')).toBe(true)
    calls.length = 0
    applyVisibility(map, definition.layer)
    expect(calls.every((c) => c[3] === 'visible')).toBe(true)
  })

  it('sets raster opacity and vector fill at a quarter of the opacity', () => {
    const { map, calls } = fakeMap()
    const raster = rasterDefinition(rasterMeta('r1'), ORIGIN)
    const vector = vectorDefinition(vectorMeta('v1'), '#000', ORIGIN)
    addToMap(map, raster)
    addToMap(map, vector)
    applyOpacity(map, { ...raster.layer, opacity: 0.5 })
    applyOpacity(map, { ...vector.layer, opacity: 0.8 })
    expect(calls).toContainEqual(['setPaintProperty', 'layer-raster-r1-raster', 'raster-opacity', 0.5])
    expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-fill', 'fill-opacity', 0.25 * 0.8])
    expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-line', 'line-opacity', 0.8])
  })

  it('removes every style layer before the source', () => {
    const { map, calls, sources, layers } = fakeMap()
    const definition = vectorDefinition(vectorMeta('v1'), '#000', ORIGIN)
    addToMap(map, definition)
    calls.length = 0
    removeFromMap(map, definition.layer)
    expect(calls.map((c) => c[0])).toEqual(['removeLayer', 'removeLayer', 'removeLayer', 'removeLayer', 'removeSource'])
    expect(sources.size).toBe(0)
    expect(layers).toEqual([])
  })

  it('tolerates removing a layer that is not on the map', () => {
    const { map, calls } = fakeMap()
    removeFromMap(map, rasterDefinition(rasterMeta('r1'), ORIGIN).layer)
    expect(calls).toEqual([])
  })

  it('flying zooms to a raster up to its max zoom and to a vector up to zoom 16, as before CR-11', () => {
    const { map, calls } = fakeMap()
    zoomToLayer(map, rasterDefinition(rasterMeta('r1', 12), ORIGIN).layer, 'fly')
    zoomToLayer(map, vectorDefinition(vectorMeta('v1'), '#000', ORIGIN).layer, 'fly')
    expect(calls[0]).toEqual(['fitBounds', [[10, 20], [30, 40]], { padding: 40, maxZoom: 12 }])
    expect(calls[1]).toEqual(['fitBounds', [[1, 2], [3, 4]], { padding: 40, maxZoom: 16 }])
  })

  it('flies to a single point instead of fitting degenerate bounds', () => {
    const { map, calls } = fakeMap()
    const layer: LogicalLayer = vectorDefinition(vectorMeta('p', [105.8, 21.0, 105.8, 21.0]), '#000', ORIGIN).layer
    zoomToLayer(map, layer, 'fly')
    expect(calls).toEqual([['flyTo', { center: [105.8, 21.0], zoom: 14 }]])
  })

  it('jumping keeps the same frame and turns the animation off (TC-FE38-01)', () => {
    const { map, calls } = fakeMap()
    zoomToLayer(map, rasterDefinition(rasterMeta('r1', 12), ORIGIN).layer, 'jump')
    zoomToLayer(map, vectorDefinition(vectorMeta('v1'), '#000', ORIGIN).layer, 'jump')
    expect(calls[0]).toEqual(['fitBounds', [[10, 20], [30, 40]], { padding: 40, maxZoom: 12, animate: false }])
    expect(calls[1]).toEqual(['fitBounds', [[1, 2], [3, 4]], { padding: 40, maxZoom: 16, animate: false }])
  })

  it('jumps to a single point with the same zoom as the flight (TC-FE38-01)', () => {
    const { map, calls } = fakeMap()
    const layer: LogicalLayer = vectorDefinition(vectorMeta('p', [105.8, 21.0, 105.8, 21.0]), '#000', ORIGIN).layer
    zoomToLayer(map, layer, 'jump')
    expect(calls).toEqual([['jumpTo', { center: [105.8, 21.0], zoom: 14 }]])
  })
})

describe('applyStyle', () => {
  const layer = rasterDefinition(rasterMeta('r1'), ORIGIN).layer

  function tileMap(source: unknown): MapLike {
    return { getSource: () => source } as unknown as MapLike
  }

  it('points the source at a new URL', () => {
    const setTiles: string[][] = []
    const source = { tiles: ['old'], setTiles: (tiles: string[]) => setTiles.push(tiles) }
    expect(applyStyle(tileMap(source), layer, 'new')).toBe(true)
    expect(setTiles).toEqual([['new']])
  })

  it('does nothing when the URL is already in use (TC-FE21-07)', () => {
    const setTiles: string[][] = []
    const source = { tiles: ['same'], setTiles: (tiles: string[]) => setTiles.push(tiles) }
    expect(applyStyle(tileMap(source), layer, 'same')).toBe(false)
    expect(setTiles).toEqual([])
  })

  it('does nothing when the source is not on the map or cannot change its tiles', () => {
    expect(applyStyle(tileMap(undefined), layer, 'new')).toBe(false)
    expect(applyStyle(tileMap({}), layer, 'new')).toBe(false)
  })
})
