import type { Map as MapLibreMap } from 'maplibre-gl'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import type { RasterMetadata, VectorMetadata } from '../lib/api'
import { RECOVERY_QUIET_MS } from '../lib/sourceHealth'
import { LAYER_ERROR_MESSAGE, useLayers } from './useLayers'

type Handler = (event: Record<string, unknown>) => void

/** A map that remembers its sources and layers and lets a test fire events. */
function fakeMap() {
  const sources = new Set<string>()
  const layers: string[] = []
  const handlers: Record<string, Handler[]> = {}
  const flies: unknown[] = []
  const calls: unknown[][] = []
  const map = {
    getSource: (id: string) => (sources.has(id) ? {} : undefined),
    addSource: (id: string) => sources.add(id),
    addLayer: (layer: { id: string }) => layers.push(layer.id),
    moveLayer: (id: string) => {
      layers.splice(layers.indexOf(id), 1)
      layers.push(id)
    },
    removeLayer: (id: string) => layers.splice(layers.indexOf(id), 1),
    removeSource: (id: string) => sources.delete(id),
    getLayer: (id: string) => (layers.includes(id) ? {} : undefined),
    setLayoutProperty: (...args: unknown[]) => calls.push(['setLayoutProperty', ...args]),
    setPaintProperty: (...args: unknown[]) => calls.push(['setPaintProperty', ...args]),
    fitBounds: (...args: unknown[]) => flies.push(args),
    flyTo: (...args: unknown[]) => flies.push(args),
    on: (type: string, handler: Handler) => (handlers[type] ??= []).push(handler),
  }
  const fire = (type: string, event: Record<string, unknown>) => handlers[type]?.forEach((h) => h(event))
  return { map: map as unknown as MapLibreMap, sources, layers, fire, flies, calls, listeners: handlers }
}

const rasterMeta = (id: string, displayable = true) =>
  ({
    id,
    filename: `${id}.tif`,
    mapDisplayable: displayable,
    mapReason: null,
    map: displayable
      ? {
          bounds: [0, 0, 1, 1],
          tileMatrixSet: 'WebMercatorQuad',
          scheme: 'xyz',
          tileSize: 256,
          minZoom: 0,
          maxZoom: 10,
          renderVersion: 'v',
          tileUrlTemplate: `/api/rasters/${id}/map-tiles/{z}/{x}/{y}.png?v=v`,
        }
      : null,
  }) as unknown as RasterMetadata

const vectorMeta = (id: string): VectorMetadata => ({
  id,
  filename: `${id}.geojson`,
  sizeBytes: 1,
  createdAt: '',
  geometryTypes: [],
  featureCount: 1,
  bounds: [0, 0, 1, 1],
  dataUrl: `/api/vectors/${id}/data.geojson`,
})

function setup(isReady: boolean) {
  const fake = fakeMap()
  const map = shallowRef<MapLibreMap | null>(fake.map)
  const ready = ref(isReady)
  return { fake, ready, api: useLayers(map, ready) }
}

describe('useLayers', () => {
  // Tests run in Node; tile and data URLs are made absolute from window.location.
  beforeAll(() => vi.stubGlobal('window', { location: { origin: 'http://localhost:5173' } }))
  afterAll(() => vi.unstubAllGlobals())

  it('adds layers to the state and the map when the map is ready', () => {
    const { fake, api } = setup(true)
    expect(api.addRaster(rasterMeta('r1'))).toBe('added')
    expect(api.addVector(vectorMeta('v1'))).toBe('added')
    expect(api.layers.value.map((l) => l.id)).toEqual(['layer-vector-v1', 'layer-raster-r1'])
    expect(fake.layers[0]).toBe('layer-raster-r1-raster')
    expect(fake.layers.at(-1)).toBe('layer-vector-v1-circle')
  })

  it('keeps the state but waits for the map to be ready before touching it', async () => {
    const { fake, ready, api } = setup(false)
    api.addVector(vectorMeta('v1'))
    expect(api.layers.value).toHaveLength(1)
    expect(fake.layers).toEqual([])
    ready.value = true
    await nextTick()
    expect(fake.layers).toHaveLength(4)
    expect(fake.sources.has('src-vector-v1')).toBe(true)
  })

  it('applies visibility and opacity changed before the map was ready', async () => {
    const { fake, ready, api } = setup(false)
    api.addVector(vectorMeta('v1'))
    api.setVisible('layer-vector-v1', false)
    api.setOpacity('layer-vector-v1', 0.5)
    ready.value = true
    await nextTick()
    expect(fake.calls).toContainEqual(['setLayoutProperty', 'layer-vector-v1-fill', 'visibility', 'none'])
    expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-fill', 'fill-opacity', 0.125])
    expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-line', 'line-opacity', 0.5])
  })

  it('does not add a layer that was removed before the map became ready', async () => {
    const { fake, ready, api } = setup(false)
    api.addVector(vectorMeta('v1'))
    api.remove('layer-vector-v1')
    ready.value = true
    await nextTick()
    expect(api.layers.value).toEqual([])
    expect(fake.layers).toEqual([])
  })

  it('reports a duplicate and a raster that cannot be shown', () => {
    const { api } = setup(true)
    expect(api.addRaster(rasterMeta('r1'))).toBe('added')
    expect(api.addRaster(rasterMeta('r1'))).toBe('existed')
    expect(api.addRaster(rasterMeta('bad', false))).toBe('not-displayable')
    expect(api.layers.value).toHaveLength(1)
  })

  it('removes a layer from the state and the map', () => {
    const { fake, api } = setup(true)
    api.addRaster(rasterMeta('r1'))
    api.remove('layer-raster-r1')
    expect(api.layers.value).toEqual([])
    expect(fake.layers).toEqual([])
    expect(fake.sources.size).toBe(0)
  })

  it('moves a layer and reorders the map', () => {
    const { fake, api } = setup(true)
    api.addRaster(rasterMeta('a'))
    api.addRaster(rasterMeta('b'))
    // Panel: b (top), a. Map bottom to top: a, b.
    expect(fake.layers).toEqual(['layer-raster-a-raster', 'layer-raster-b-raster'])
    api.moveDown('layer-raster-b')
    expect(api.layers.value.map((l) => l.datasetId)).toEqual(['a', 'b'])
    expect(fake.layers).toEqual(['layer-raster-b-raster', 'layer-raster-a-raster'])
  })

  it('records a source error at once and clears it once a tile loaded and failures stayed quiet', () => {
    vi.useFakeTimers()
    try {
      const { fake, api } = setup(true)
      api.addRaster(rasterMeta('a'))
      api.addRaster(rasterMeta('b'))
      const error = (id: string) => api.layers.value.find((l) => l.datasetId === id)?.error
      const tileLoaded = (id: string) => fake.fire('sourcedata', { sourceId: id, isSourceLoaded: false, tile: { state: 'loaded' } })
      fake.fire('error', { sourceId: 'src-raster-a' })
      expect(error('a')).toBe(LAYER_ERROR_MESSAGE)
      expect(error('b')).toBeUndefined()
      // Events MapLibre fires for a failed source, or for tiles that did not load, are no recovery.
      fake.fire('sourcedata', { sourceId: 'src-raster-a', sourceDataType: 'visibility', isSourceLoaded: true })
      fake.fire('sourcedata', { sourceId: 'src-raster-a', sourceDataType: 'content', isSourceLoaded: true })
      fake.fire('sourcedata', { sourceId: 'src-raster-a', isSourceLoaded: false, tile: { state: 'errored' } })
      tileLoaded('src-raster-b') // a tile of another layer
      vi.advanceTimersByTime(10_000)
      expect(error('a')).toBe(LAYER_ERROR_MESSAGE)
      // Fails again, and a tile of its own loads right after: the failure is recent, so not yet.
      fake.fire('error', { sourceId: 'src-raster-a' })
      tileLoaded('src-raster-a')
      expect(error('a')).toBe(LAYER_ERROR_MESSAGE)
      // No timer needed from the outside: the layer looks again after the quiet period.
      vi.advanceTimersByTime(RECOVERY_QUIET_MS + 100)
      expect(error('a')).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the error while some tiles of the source keep failing, however many others load', () => {
    vi.useFakeTimers()
    try {
      const { fake, api } = setup(true)
      api.addRaster(rasterMeta('a'))
      for (let i = 0; i < 6; i++) {
        fake.fire('error', { sourceId: 'src-raster-a' })
        fake.fire('sourcedata', { sourceId: 'src-raster-a', isSourceLoaded: false, tile: { state: 'loaded' } })
        fake.fire('sourcedata', { sourceId: 'src-raster-a', isSourceLoaded: false, tile: { state: 'loaded' } })
        vi.advanceTimersByTime(RECOVERY_QUIET_MS / 2)
        expect(api.layers.value[0].error).toBe(LAYER_ERROR_MESSAGE)
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('stops tracking a removed layer: no timer left, a re-added layer starts clean', () => {
    vi.useFakeTimers()
    try {
      const { fake, api } = setup(true)
      api.addRaster(rasterMeta('a'))
      fake.fire('error', { sourceId: 'src-raster-a' })
      fake.fire('sourcedata', { sourceId: 'src-raster-a', isSourceLoaded: false, tile: { state: 'loaded' } })
      expect(vi.getTimerCount()).toBe(1)
      api.remove('layer-raster-a')
      expect(vi.getTimerCount()).toBe(0)
      api.addRaster(rasterMeta('a'))
      expect(api.layers.value[0].error).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('sets no timer for a source that failed and never loaded a tile (e.g. GeoJSON data)', () => {
    vi.useFakeTimers()
    try {
      const { fake, api } = setup(true)
      api.addVector(vectorMeta('v'))
      fake.fire('error', { sourceId: 'src-vector-v' })
      expect(api.layers.value[0].error).toBe(LAYER_ERROR_MESSAGE)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('ignores errors without a source id (those belong to the basemap)', () => {
    const { fake, api } = setup(true)
    api.addRaster(rasterMeta('a'))
    fake.fire('error', {})
    expect(api.layers.value[0].error).toBeUndefined()
  })

  it('registers its map listeners once however many layers are added', () => {
    const { fake, api } = setup(true)
    api.addRaster(rasterMeta('a'))
    api.addRaster(rasterMeta('b'))
    api.addVector(vectorMeta('c'))
    expect(fake.listeners.error).toHaveLength(1)
    expect(fake.listeners.sourcedata).toHaveLength(1)
  })

  it('zooms to a layer only when the map is ready', async () => {
    const { fake, ready, api } = setup(false)
    api.addVector(vectorMeta('v1'))
    api.zoomTo('layer-vector-v1')
    expect(fake.flies).toEqual([])
    ready.value = true
    await nextTick()
    api.zoomTo('layer-vector-v1')
    expect(fake.flies).toHaveLength(1)
  })
})
