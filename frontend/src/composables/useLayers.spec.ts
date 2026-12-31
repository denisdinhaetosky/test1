import type { Map as MapLibreMap } from 'maplibre-gl'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick, ref, shallowRef, watch } from 'vue'
import type { AnalysisZones, Ramp, RasterMetadata, RasterStats, RegionGeometry, VectorMetadata } from '../lib/api'
import type { CameraMotion } from '../lib/cameraMotion'
import type { RasterStyle } from '../lib/rasterStyle'
import { RECOVERY_QUIET_MS } from '../lib/sourceHealth'
import { LAYER_ERROR_MESSAGE, STYLE_DEBOUNCE_MS, useLayers, type ResultLayerInput } from './useLayers'

type Handler = (event: Record<string, unknown>) => void

/** A map that remembers its sources and layers and lets a test fire events. */
function fakeMap() {
  const sources = new Set<string>()
  const tileSources = new Map<string, { tiles: string[]; setTiles(tiles: string[]): void }>()
  const setTilesCalls: [string, string[]][] = []
  // GeoJSON sources: the data they were added with, and every `setData` since.
  const dataSources = new Map<string, { data: unknown; setData(data: unknown): void }>()
  const setDataCalls: [string, unknown][] = []
  const layers: string[] = []
  const layerSpecs = new Map<string, { paint?: Record<string, unknown>; filter?: unknown; type?: string }>()
  const handlers: Record<string, Handler[]> = {}
  const flies: unknown[] = []
  const calls: unknown[][] = []
  const map = {
    getSource: (id: string) => (sources.has(id) ? (tileSources.get(id) ?? dataSources.get(id) ?? {}) : undefined),
    addSource: (id: string, spec: { type: string; tiles?: string[]; data?: unknown }) => {
      sources.add(id)
      if (spec?.type === 'geojson') {
        const source = {
          data: spec.data,
          setData(data: unknown) {
            source.data = data
            setDataCalls.push([id, data])
          },
        }
        dataSources.set(id, source)
      }
      if (spec?.type !== 'raster') return
      const source = {
        tiles: [...(spec.tiles ?? [])],
        setTiles(tiles: string[]) {
          source.tiles = tiles
          setTilesCalls.push([id, tiles])
        },
      }
      tileSources.set(id, source)
    },
    addLayer: (layer: { id: string; paint?: Record<string, unknown> }) => {
      layerSpecs.set(layer.id, layer)
      return layers.push(layer.id)
    },
    moveLayer: (id: string) => {
      layers.splice(layers.indexOf(id), 1)
      layers.push(id)
    },
    removeLayer: (id: string) => layers.splice(layers.indexOf(id), 1),
    removeSource: (id: string) => {
      sources.delete(id)
      tileSources.delete(id)
      dataSources.delete(id)
    },
    getLayer: (id: string) => (layers.includes(id) ? {} : undefined),
    setLayoutProperty: (...args: unknown[]) => calls.push(['setLayoutProperty', ...args]),
    setPaintProperty: (...args: unknown[]) => calls.push(['setPaintProperty', ...args]),
    fitBounds: (...args: unknown[]) => flies.push(['fitBounds', ...args]),
    flyTo: (...args: unknown[]) => flies.push(['flyTo', ...args]),
    jumpTo: (...args: unknown[]) => flies.push(['jumpTo', ...args]),
    on: (type: string, handler: Handler) => (handlers[type] ??= []).push(handler),
  }
  const fire = (type: string, event: Record<string, unknown>) => handlers[type]?.forEach((h) => h(event))
  return { map: map as unknown as MapLibreMap, sources, tileSources, dataSources, setDataCalls, setTilesCalls, layers, layerSpecs, fire, flies, calls, listeners: handlers }
}

const rasterMeta = (id: string, displayable = true) =>
  ({
    id,
    filename: `${id}.tif`,
    bandCount: 3,
    dtypes: ['uint8', 'uint8', 'uint8'],
    render: { version: 1, mode: 'rgb', bands: [1, 2, 3], stretch: null },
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

function setup(isReady: boolean, ramps: Ramp[] = []) {
  const fake = fakeMap()
  const map = shallowRef<MapLibreMap | null>(fake.map)
  const ready = ref(isReady)
  const rampsRef = ref<Ramp[]>(ramps)
  return { fake, ready, ramps: rampsRef, api: useLayers(map, ready, { ramps: rampsRef }) }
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

  it('zooms to a layer also while the style is loading (TC-FE13-12)', () => {
    const { fake, api } = setup(false)
    api.addVector(vectorMeta('v1'))
    api.zoomTo('layer-vector-v1')
    expect(fake.flies).toHaveLength(1)
  })

  describe('camera motion (CR-11, TC-FE38-01)', () => {
    function withMotion(motion: CameraMotion) {
      const fake = fakeMap()
      const ready = ref(true)
      const choice = ref<CameraMotion>(motion)
      const api = useLayers(shallowRef(fake.map), ready, { motion: choice })
      api.addVector(vectorMeta('v1'))
      return { fake, api, choice }
    }

    it('jumps by default, with no option given', () => {
      const fake = fakeMap()
      const api = useLayers(shallowRef(fake.map), ref(true))
      api.addVector(vectorMeta('v1'))
      api.zoomTo('layer-vector-v1')
      expect(fake.flies[0]).toEqual(['fitBounds', [[0, 0], [1, 1]], { padding: 40, maxZoom: 16, animate: false }])
    })

    it('follows the choice at each move, without a reload', () => {
      const { fake, api, choice } = withMotion('fly')
      api.zoomTo('layer-vector-v1')
      choice.value = 'jump'
      api.zoomTo('layer-vector-v1')
      expect(fake.flies).toEqual([
        ['fitBounds', [[0, 0], [1, 1]], { padding: 40, maxZoom: 16 }],
        ['fitBounds', [[0, 0], [1, 1]], { padding: 40, maxZoom: 16, animate: false }],
      ])
    })
  })

  describe('vector style (CR-08)', () => {
    const paintCalls = (fake: ReturnType<typeof fakeMap>) => fake.calls.filter((c) => c[0] === 'setPaintProperty')

    it('changes colour, widths and radius with paint properties only (TC-FE23-02, TC-FE23-03)', () => {
      const { fake, api } = setup(true)
      api.addVector(vectorMeta('v1'))
      const before = [...fake.layers]
      const sources = [...fake.sources]
      fake.calls.length = 0
      api.setVectorStyle('layer-vector-v1', { color: '#1f77b4', lineWidth: 4, pointRadius: 8, fillOpacity: 0.5 })
      const calls = paintCalls(fake)
      for (const suffix of ['fill', 'outline', 'line', 'circle']) {
        expect(calls.some((c) => c[1] === `layer-vector-v1-${suffix}`)).toBe(true)
      }
      expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-fill', 'fill-color', '#1f77b4'])
      expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-outline', 'line-width', 3])
      expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-line', 'line-width', 4])
      expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-circle', 'circle-radius', 8])
      expect(calls).toContainEqual(['setPaintProperty', 'layer-vector-v1-fill', 'fill-opacity', 0.5])
      expect(api.layers.value[0].color).toBe('#1f77b4')
      expect(fake.layers).toEqual(before)
      expect([...fake.sources]).toEqual(sources)
    })

    it('gives the same fill opacity whichever of style and layer opacity is set first (TC-FE23-05)', () => {
      const a = setup(true)
      a.api.addVector(vectorMeta('v1'))
      a.api.setVectorStyle('layer-vector-v1', { fillOpacity: 0.5 })
      a.api.setOpacity('layer-vector-v1', 0.5)
      a.fake.calls.length = 0
      a.api.setOpacity('layer-vector-v1', 0.5)
      const b = setup(true)
      b.api.addVector(vectorMeta('v1'))
      b.api.setOpacity('layer-vector-v1', 0.5)
      b.api.setVectorStyle('layer-vector-v1', { fillOpacity: 0.5 })
      const last = (f: ReturnType<typeof fakeMap>) =>
        paintCalls(f).filter((c) => c[2] === 'fill-opacity').at(-1)![3]
      expect(last(a.fake)).toBe(0.25)
      expect(last(b.fake)).toBe(0.25)
    })

    it('keeps the style when the basemap changes (TC-FE23-06)', () => {
      const { fake, ready, api } = setup(true)
      api.addVector(vectorMeta('v1'))
      api.setVectorStyle('layer-vector-v1', { color: '#9467bd', lineWidth: 5 })
      ready.value = false
      fake.sources.clear()
      fake.layers.length = 0
      fake.calls.length = 0
      ready.value = true
      expect(fake.layers).toContain('layer-vector-v1-fill')
      expect(paintCalls(fake)).toContainEqual(['setPaintProperty', 'layer-vector-v1-fill', 'fill-color', '#9467bd'])
      expect(paintCalls(fake)).toContainEqual(['setPaintProperty', 'layer-vector-v1-line', 'line-width', 5])
    })

    it('restores the colour the layer got when added, and the default widths (TC-FE23-07)', () => {
      const { api } = setup(true)
      api.addVector(vectorMeta('v1'))
      const first = api.layers.value[0].color
      api.setVectorStyle('layer-vector-v1', { color: '#1f77b4', lineWidth: 6, pointRadius: 10, fillOpacity: 0.9 })
      api.resetVectorStyle('layer-vector-v1')
      expect(api.layers.value[0].vectorStyle).toEqual({ color: first, lineWidth: 2, pointRadius: 5, fillOpacity: 0.25 })
      expect(api.layers.value[0].color).toBe(first)
    })

    it('gives a new vector the first colour not in use, using the current colours (TC-FE23-10)', () => {
      const { api } = setup(true)
      api.addVector(vectorMeta('a'))
      api.addVector(vectorMeta('b'))
      const colours = api.layers.value.map((l) => l.color)
      expect(new Set(colours).size).toBe(2)
      api.setVectorStyle('layer-vector-a', { color: '#e65100' })
      api.addVector(vectorMeta('c'))
      expect(api.layers.value[0].color).not.toBe('#e65100')
    })
  })

  describe('basemap change (CR-05)', () => {
    /** What MapLibre does on setStyle: every source and layer, including the overlays, is gone. */
    function replaceStyle(fake: ReturnType<typeof fakeMap>): void {
      fake.sources.clear()
      fake.tileSources.clear()
      fake.dataSources.clear()
      fake.layers.length = 0
    }

    function threeLayers() {
      const ctx = setup(true)
      ctx.api.addRaster(rasterMeta('a'))
      ctx.api.addRaster(rasterMeta('b'))
      ctx.api.addVector(vectorMeta('c'))
      ctx.api.setVisible('layer-raster-a', false)
      ctx.api.setOpacity('layer-raster-b', 0.5)
      ctx.api.moveDown('layer-vector-c')
      return ctx
    }

    it('adds every overlay again, in the same order, with visibility and opacity (TC-FE13-10)', () => {
      const { fake, ready, api } = threeLayers()
      const before = [...fake.layers]
      const sources = [...fake.sources]
      expect(before.length).toBeGreaterThan(3)

      ready.value = false
      replaceStyle(fake)
      fake.calls.length = 0
      ready.value = true

      expect(fake.layers).toEqual(before)
      expect([...fake.sources].sort()).toEqual(sources.sort())
      const hidden = api.layers.value.find((l) => l.id === 'layer-raster-a')!.styleLayerIds
      for (const id of hidden) expect(fake.calls).toContainEqual(['setLayoutProperty', id, 'visibility', 'none'])
      const dimmed = api.layers.value.find((l) => l.id === 'layer-raster-b')!.styleLayerIds
      expect(fake.calls).toContainEqual(['setPaintProperty', dimmed[0], 'raster-opacity', 0.5])
    })

    it('only changes state while the style loads, then applies the final state (TC-FE13-11)', () => {
      const { fake, ready, api } = threeLayers()
      ready.value = false
      replaceStyle(fake)
      fake.calls.length = 0
      const added: string[] = []
      const guard = (name: string) => () => {
        throw new Error(`map.${name} called while the style is loading`)
      }
      const real = { addSource: (fake.map as any).addSource, addLayer: (fake.map as any).addLayer }
      ;(fake.map as any).addSource = guard('addSource')
      ;(fake.map as any).addLayer = guard('addLayer')
      ;(fake.map as any).moveLayer = guard('moveLayer')

      api.remove('layer-raster-a')
      api.addVector(vectorMeta('d'))
      api.setOpacity('layer-raster-b', 0.25)
      api.setVisible('layer-vector-c', false)
      api.moveUp('layer-raster-b')
      api.moveDown('layer-raster-b')
      expect(fake.layers).toEqual([])
      expect(fake.calls).toEqual([])

      ;(fake.map as any).addSource = (id: string) => (added.push(id), real.addSource(id))
      ;(fake.map as any).addLayer = real.addLayer
      ;(fake.map as any).moveLayer = (id: string) => {
        fake.layers.splice(fake.layers.indexOf(id), 1)
        fake.layers.push(id)
      }
      ready.value = true

      expect(added.some((id) => id.includes('raster-a'))).toBe(false)
      expect(added.filter((id) => id.includes('vector-d'))).toHaveLength(1)
      expect(new Set(added).size).toBe(added.length)
      const b = api.layers.value.find((l) => l.id === 'layer-raster-b')!
      expect(fake.calls).toContainEqual(['setPaintProperty', b.styleLayerIds[0], 'raster-opacity', 0.25])
      const c = api.layers.value.find((l) => l.id === 'layer-vector-c')!
      for (const id of c.styleLayerIds) expect(fake.calls).toContainEqual(['setLayoutProperty', id, 'visibility', 'none'])
      expect(fake.layers.some((id) => id.includes('raster-a'))).toBe(false)
    })

    it('adds the overlays again after two quick style changes', () => {
      const { fake, ready } = threeLayers()
      const before = [...fake.layers]
      for (let i = 0; i < 2; i++) {
        ready.value = false
        replaceStyle(fake)
        ready.value = true
      }
      expect(fake.layers).toEqual(before)
    })
  })

  describe('raster style (CR-07)', () => {
    const BASE = 'http://localhost:5173/api/rasters/a/map-tiles/{z}/{x}/{y}.png?v=v'
    const gray: RasterStyle = { mode: 'gray', bands: [1], ramp: 'viridis', preset: 'custom', ranges: [{ min: 10, max: 200 }] }
    const grayUrl = `${BASE}&mode=gray&bands=1&min=10&max=200`

    function withTimers() {
      vi.useFakeTimers()
      const ctx = setup(true)
      ctx.api.addRaster(rasterMeta('a'))
      return ctx
    }
    afterEach(() => vi.useRealTimers())

    it('starts with the default style and the plain tile URL', () => {
      const { fake, api } = withTimers()
      expect(api.layers.value[0].style).toMatchObject({ mode: 'rgb', bands: [1, 2, 3], preset: 'default' })
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([BASE])
    })

    it('keeps only the last of quick changes and loads it 300 ms after (TC-FE21-07)', () => {
      const { fake, api } = withTimers()
      for (let i = 0; i < 5; i++) {
        api.setStyle('layer-raster-a', { ...gray, ranges: [{ min: i, max: 200 }] })
        if (i < 4) vi.advanceTimersByTime(40)
      }
      // The state follows at once, the map does not.
      expect(api.layers.value[0].style).toMatchObject({ ranges: [{ min: 4, max: 200 }] })
      expect(fake.setTilesCalls).toEqual([])
      vi.advanceTimersByTime(STYLE_DEBOUNCE_MS - 1)
      expect(fake.setTilesCalls).toEqual([])
      vi.advanceTimersByTime(1)
      expect(fake.setTilesCalls).toEqual([['src-raster-a', [`${BASE}&mode=gray&bands=1&min=4&max=200`]]])
    })

    it('commitStyle loads at once; an unchanged URL does not reload (TC-FE21-07)', () => {
      const { fake, api } = withTimers()
      api.setStyle('layer-raster-a', gray)
      api.commitStyle('layer-raster-a')
      expect(fake.setTilesCalls).toEqual([['src-raster-a', [grayUrl]]])
      vi.advanceTimersByTime(STYLE_DEBOUNCE_MS * 2)
      expect(fake.setTilesCalls).toHaveLength(1) // the timer was cancelled by the commit

      api.setStyle('layer-raster-a', { ...gray })
      vi.advanceTimersByTime(STYLE_DEBOUNCE_MS)
      expect(fake.setTilesCalls).toHaveLength(1)
      api.commitStyle('layer-raster-a') // nothing pending
      expect(fake.setTilesCalls).toHaveLength(1)
    })

    it('going back to the default style uses the plain URL again', () => {
      const { fake, api } = withTimers()
      api.setStyle('layer-raster-a', gray)
      api.commitStyle('layer-raster-a')
      api.setStyle('layer-raster-a', { mode: 'rgb', bands: [1, 2, 3], ramp: 'viridis', preset: 'default', ranges: null })
      api.commitStyle('layer-raster-a')
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([BASE])
    })

    it('uses the statistics when Palette is chosen on a file without colormap', () => {
      const { fake, api } = withTimers()
      const palette: RasterStyle = { mode: 'palette', bands: [1], ramp: 'viridis', preset: 'default', ranges: null }
      const stats = { hasColormap: false, presets: { p2_98: { min: 5, max: 50 } } } as unknown as RasterStats
      api.setStyle('layer-raster-a', palette, stats)
      api.commitStyle('layer-raster-a')
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([`${BASE}&mode=gray&bands=1&min=5&max=50`])
    })

    it('marks the layer as updating until the map is idle (CR-07 spec §8.3)', () => {
      const { fake, api } = withTimers()
      expect(api.updating.value.has('layer-raster-a')).toBe(false)
      api.setStyle('layer-raster-a', gray)
      api.commitStyle('layer-raster-a')
      expect(api.updating.value.has('layer-raster-a')).toBe(true)
      fake.fire('idle', {})
      expect(api.updating.value.size).toBe(0)
    })

    it('an unchanged URL is not an update, a failing source ends it, removing the layer clears it', () => {
      const { fake, api } = withTimers()
      api.setStyle('layer-raster-a', { ...gray, mode: 'rgb', bands: [1, 2, 3], preset: 'default', ranges: null })
      api.commitStyle('layer-raster-a')
      expect(api.updating.value.size).toBe(0)
      api.setStyle('layer-raster-a', gray)
      api.commitStyle('layer-raster-a')
      fake.fire('error', { sourceId: 'src-raster-a' })
      expect(api.updating.value.size).toBe(0)
      api.setStyle('layer-raster-a', { ...gray, ranges: [{ min: 12, max: 200 }] })
      api.commitStyle('layer-raster-a')
      expect(api.updating.value.size).toBe(1)
      api.remove('layer-raster-a')
      expect(api.updating.value.size).toBe(0)
    })

    it('keeps the three ranges of an RGB style when the basemap changes (TC-FE40-07)', () => {
      const { fake, api, ready } = withTimers()
      const style: RasterStyle = {
        mode: 'rgb',
        bands: [1, 2, 3],
        ramp: 'viridis',
        preset: 'custom',
        ranges: [
          { min: 1, max: 10 },
          { min: 2, max: 20 },
          { min: 3, max: 30 },
        ],
      }
      const url = `${BASE}&mode=rgb&bands=1,2,3&min=1,2,3&max=10,20,30`
      api.setStyle('layer-raster-a', style)
      api.commitStyle('layer-raster-a')
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([url])
      ready.value = false
      fake.sources.clear()
      fake.tileSources.clear()
      fake.layers.length = 0
      ready.value = true
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([url])
      expect(api.layers.value[0].style?.ranges).toHaveLength(3)
    })

    it('gives back the metadata of a raster layer', () => {
      const { api } = withTimers()
      expect(api.metaOf('layer-raster-a')?.id).toBe('a')
      expect(api.metaOf('nope')).toBeUndefined()
    })

    it('has the metadata ready when a sync watcher sees the new layer', () => {
      const { api } = withTimers()
      const seen: (string | undefined)[] = []
      watch(api.layers, (list) => seen.push(...list.map((l) => api.metaOf(l.id)?.id)), { flush: 'sync' })
      api.addRaster(rasterMeta('b'))
      expect(seen).toEqual(['b', 'a'])
    })

    it('ignores layers that are not rasters in the list', () => {
      const { fake, api } = withTimers()
      api.addVector(vectorMeta('v'))
      api.setStyle('layer-vector-v', gray)
      api.setStyle('missing', gray)
      vi.advanceTimersByTime(STYLE_DEBOUNCE_MS)
      expect(fake.setTilesCalls).toEqual([])
      expect(api.layers.value.find((l) => l.id === 'layer-vector-v')!.style).toBeUndefined()
    })

    it('removing the layer cancels the pending change', () => {
      const { fake, api } = withTimers()
      api.setStyle('layer-raster-a', gray)
      api.remove('layer-raster-a')
      vi.advanceTimersByTime(STYLE_DEBOUNCE_MS)
      expect(fake.setTilesCalls).toEqual([])
    })

    it('keeps the style across a basemap change (TC-FE21-08)', () => {
      const { fake, ready, api } = withTimers()
      api.setStyle('layer-raster-a', gray)
      api.commitStyle('layer-raster-a')
      ready.value = false
      fake.sources.clear()
      fake.tileSources.clear()
      fake.layers.length = 0
      ready.value = true
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([grayUrl])
      expect(api.layers.value[0].style).toMatchObject({ mode: 'gray', ranges: [{ min: 10, max: 200 }] })
    })

    it('a change made while the map is not ready is applied by the next flush', () => {
      const { fake, ready, api } = withTimers()
      ready.value = false
      api.setStyle('layer-raster-a', gray)
      vi.advanceTimersByTime(STYLE_DEBOUNCE_MS)
      expect(fake.setTilesCalls).toEqual([])
      fake.sources.clear()
      fake.tileSources.clear()
      fake.layers.length = 0
      ready.value = true
      expect(fake.tileSources.get('src-raster-a')!.tiles).toEqual([grayUrl])
    })
  })

  describe('result layer (CR-10, TC-FE36-02)', () => {
    const SQUARE: RegionGeometry = { type: 'Polygon', coordinates: [[[10, 20], [12, 20], [12, 21], [10, 20]]] }
    const MULTI: RegionGeometry = { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]], [[[5, 5], [6, 5], [6, 6], [5, 5]]]] }
    const band = (zone: number) => ({
      type: 'Feature' as const,
      id: zone,
      geometry: { type: 'MultiPolygon' as const, coordinates: [[[[10, 20], [11, 20], [11, 21], [10, 20]]]] },
      properties: { zone, min: 0, max: 0.1, mid: 0.05, pixels: 5 },
    })
    const zones = (...numbers: number[]): AnalysisZones => ({
      min: -1, max: 1, step: 0.1, decimation: 1, estimated: false,
      geojson: { type: 'FeatureCollection', features: numbers.map(band) },
    })
    const RAMPS: Ramp[] = [
      { id: 'rdylgn', name: 'RdYlGn', stops: [[0, '#a50026'], [0.5, '#ffffbf'], [1, '#006837']] },
      { id: 'viridis', name: 'Viridis', stops: [[0, '#440154'], [1, '#fde725']] },
    ]
    const input = (over: Partial<ResultLayerInput> = {}): ResultLayerInput => ({
      layerKey: 'k1', index: 'ndvi', name: 'NDVI · Vùng 1 · a.tif', geometry: SQUARE, zones: zones(8, 15),
      properties: { mean: 0.5, computedAt: 't1' }, ...over,
    })
    const dataOf = (fake: ReturnType<typeof fakeMap>, id = 'src-vector-result-1') => fake.dataSources.get(id)!.data as GeoJSON.FeatureCollection
    const regionOf = (data: GeoJSON.FeatureCollection) => data.features.find((f) => f.id === 1000)!

    it('adds a layer on top of the other overlays: bands and region in memory, no vector style, no server dataset', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addRaster(rasterMeta('r1'))
      expect(api.addResult(input())).toBe('added')
      const layer = api.layers.value[0]
      expect(layer).toMatchObject({
        id: 'layer-vector-result-1', datasetId: 'result-1', kind: 'vector', name: 'NDVI · Vùng 1 · a.tif',
        bounds: [10, 20, 12, 21], geometryTypes: ['Polygon'], visible: true, opacity: 1,
        resultStyle: { rampId: 'rdylgn', fillOpacity: 0.8 },
        result: { layerKey: 'k1', index: 'ndvi', properties: { mean: 0.5, computedAt: 't1' } },
      })
      expect(layer.vectorStyle).toBeUndefined()
      expect(layer.defaultColor).toBeUndefined()
      expect(layer.color).toBe('#ffffbf') // the middle of the ramp, until the row shows the ramp (FE-37)
      expect(layer.styleLayerIds).toEqual(['layer-vector-result-1-hit', 'layer-vector-result-1-fill', 'layer-vector-result-1-casing', 'layer-vector-result-1-outline'])
      expect(api.layers.value[1].id).toBe('layer-raster-r1')
      expect(fake.layers.at(-1)).toBe('layer-vector-result-1-outline')
      const data = dataOf(fake)
      expect(data.features.map((f) => [f.id, f.properties!.kind])).toEqual([[8, 'zone'], [15, 'zone'], [1000, 'region']])
      expect(regionOf(data)).toMatchObject({ geometry: SQUARE, properties: { kind: 'region', mean: 0.5, computedAt: 't1' } })
    })

    it('colours the bands by the ramp at mid, with fill opacity 0.8, and draws the region as a casing and a line', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      const paint = (name: string) => fake.layerSpecs.get(`layer-vector-result-1-${name}`)!.paint!
      expect(paint('fill')['fill-color']).toEqual(['interpolate', ['linear'], ['get', 'mid'], -1, '#a50026', 0, '#ffffbf', 1, '#006837'])
      expect(paint('fill')['fill-opacity']).toBe(0.8)
      expect(paint('fill')['fill-antialias']).toBe(false) // no light seams between touching bands
      expect(fake.layerSpecs.get('layer-vector-result-1-fill')!.filter).toEqual(['==', ['get', 'kind'], 'zone'])
      expect(paint('hit')['fill-opacity']).toBe(0)
      expect(fake.layerSpecs.get('layer-vector-result-1-hit')!.filter).toEqual(['==', ['get', 'kind'], 'region'])
      expect(paint('casing')).toMatchObject({ 'line-color': '#ffffff', 'line-width': 5 })
      expect(paint('outline')).toMatchObject({ 'line-color': '#0f172a', 'line-width': 2 })
      expect([...fake.layerSpecs.keys()].some((id) => id.endsWith('-line') || id.endsWith('-circle'))).toBe(false)
    })

    it('uses the RdYlGn copy of the code while the ramps are not loaded', () => {
      const { fake, api } = setup(true)
      api.addResult(input())
      const color = fake.layerSpecs.get('layer-vector-result-1-fill')!.paint!['fill-color'] as unknown[]
      expect(color.slice(0, 5)).toEqual(['interpolate', ['linear'], ['get', 'mid'], -1, '#a50026'])
      expect(color).toHaveLength(3 + 22)
      expect(api.layers.value[0].color).toBe('#ffffbf')
    })

    it('has only the outline of the region when no band has pixels', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input({ zones: zones() }))
      expect(dataOf(fake).features.map((f) => f.id)).toEqual([1000])
      expect(fake.layers).toHaveLength(4)
    })

    it('keeps a MultiPolygon region', () => {
      const { api } = setup(true, RAMPS)
      api.addResult(input({ geometry: MULTI }))
      const layer = api.layers.value[0]
      expect(layer.geometryTypes).toEqual(['MultiPolygon'])
      expect(layer.bounds).toEqual([0, 0, 6, 6])
    })

    it('numbers ids and names the layers apart', () => {
      const { api } = setup(true, RAMPS)
      api.addResult(input())
      api.addResult(input({ layerKey: 'k2' }))
      api.addResult(input({ layerKey: 'k3' }))
      expect(api.layers.value.map((l) => l.id)).toEqual(['layer-vector-result-3', 'layer-vector-result-2', 'layer-vector-result-1'])
      expect(api.layers.value.map((l) => l.name)).toEqual(['NDVI · Vùng 1 · a.tif (3)', 'NDVI · Vùng 1 · a.tif (2)', 'NDVI · Vùng 1 · a.tif'])
    })

    it('does not reuse an id after a layer was removed', () => {
      const { api } = setup(true, RAMPS)
      api.addResult(input())
      api.remove('layer-vector-result-1')
      api.addResult(input({ layerKey: 'k2' }))
      expect(api.layers.value.map((l) => l.id)).toEqual(['layer-vector-result-2'])
    })

    it('updates the layer with the same inputs: new bands and result, the place, visibility, opacity and style stay', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      api.addResult(input({ layerKey: 'k2', name: 'other' }))
      api.setVisible('layer-vector-result-1', false)
      api.setOpacity('layer-vector-result-1', 0.4)
      const before = api.layers.value.map((l) => l.id)
      const style = { rampId: 'viridis', fillOpacity: 0.5 }
      api.layers.value = api.layers.value.map((l) => (l.id === 'layer-vector-result-1' ? { ...l, resultStyle: style } : l))
      expect(api.addResult(input({ zones: zones(3), properties: { mean: 0.7, computedAt: 't2' } }))).toBe('updated')
      expect(api.layers.value.map((l) => l.id)).toEqual(before)
      expect(api.layers.value).toHaveLength(2)
      const layer = api.layers.value.find((l) => l.id === 'layer-vector-result-1')!
      expect(layer).toMatchObject({ visible: false, opacity: 0.4, name: 'NDVI · Vùng 1 · a.tif', resultStyle: style })
      expect(layer.result?.properties).toEqual({ mean: 0.7, computedAt: 't2' })
      expect(fake.setDataCalls).toHaveLength(1)
      expect(fake.setDataCalls[0][0]).toBe('src-vector-result-1')
      const data = dataOf(fake)
      expect(data.features.map((f) => f.id)).toEqual([3, 1000])
      expect(regionOf(data).properties).toEqual({ kind: 'region', mean: 0.7, computedAt: 't2' })
      expect(fake.layers.filter((id) => id.startsWith('layer-vector-result-1'))).toHaveLength(4) // nothing added or removed
    })

    it('replaces the result of the layer for a region that moved: new bounds and geometry type, the rest stays (CR-13)', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      api.setOpacity('layer-vector-result-1', 0.4)
      const moved: RegionGeometry = { type: 'Polygon', coordinates: [[[30, 40], [32, 40], [32, 41], [30, 40]]] }
      expect(api.addResult(input({ geometry: moved, properties: { mean: 0.7, computedAt: 't2' } }))).toBe('updated')
      expect(api.layers.value).toHaveLength(1)
      expect(api.layers.value[0]).toMatchObject({ id: 'layer-vector-result-1', bounds: [30, 40, 32, 41], geometryTypes: ['Polygon'], opacity: 0.4 })
      expect(regionOf(dataOf(fake)).geometry).toEqual(moved)
      api.addResult(input({ geometry: MULTI }))
      expect(api.layers.value[0]).toMatchObject({ bounds: [0, 0, 6, 6], geometryTypes: ['MultiPolygon'] })
    })

    it('makes a new layer for other inputs, and for the same inputs once the old layer was removed', () => {
      const { api } = setup(true, RAMPS)
      expect(api.addResult(input())).toBe('added')
      expect(api.addResult(input({ layerKey: 'k2' }))).toBe('added')
      api.remove('layer-vector-result-1')
      expect(api.addResult(input())).toBe('added')
      expect(api.layers.value).toHaveLength(2)
    })

    it('adds the layer to the map after the basemap is ready, with the latest data', async () => {
      const { fake, ready, api } = setup(false, RAMPS)
      api.addResult(input())
      api.addResult(input({ zones: zones(3), properties: { mean: 0.9, computedAt: 't2' } }))
      expect(fake.layers).toEqual([])
      ready.value = true
      await nextTick()
      expect(fake.layers).toHaveLength(4)
      const data = dataOf(fake)
      expect(data.features.map((f) => f.id)).toEqual([3, 1000])
      expect(regionOf(data).properties).toMatchObject({ mean: 0.9, computedAt: 't2' })
    })

    it('comes back after a basemap change with the data of the last update, order, visibility and opacity', () => {
      const { fake, ready, api } = setup(true, RAMPS)
      api.addResult(input())
      api.addVector(vectorMeta('v1'))
      api.setVisible('layer-vector-result-1', false)
      api.setOpacity('layer-vector-result-1', 0.5)
      api.addResult(input({ zones: zones(3), properties: { mean: 0.8, computedAt: 't2' } }))
      const order = [...fake.layers]
      ready.value = false
      fake.sources.clear()
      fake.dataSources.clear()
      fake.layerSpecs.clear()
      fake.layers.length = 0
      fake.calls.length = 0
      ready.value = true
      expect(fake.layers).toEqual(order)
      const data = dataOf(fake)
      expect(data.features.map((f) => f.id)).toEqual([3, 1000])
      expect(regionOf(data).properties).toMatchObject({ mean: 0.8, computedAt: 't2' })
      expect(fake.layerSpecs.get('layer-vector-result-1-fill')!.paint!['fill-color']).toEqual(['interpolate', ['linear'], ['get', 'mid'], -1, '#a50026', 0, '#ffffbf', 1, '#006837'])
      expect(fake.calls).toContainEqual(['setLayoutProperty', 'layer-vector-result-1-fill', 'visibility', 'none'])
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-fill', 'fill-opacity', 0.8 * 0.5])
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-outline', 'line-opacity', 0.5])
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-casing', 'line-opacity', 0.92 * 0.5])
    })

    it('does not overwrite the colour of the bands when the opacity changes', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      fake.calls.length = 0
      api.setOpacity('layer-vector-result-1', 0.3)
      const changed = fake.calls.filter((c) => c[0] === 'setPaintProperty').map((c) => c[2])
      expect(changed).not.toContain('fill-color')
      expect(changed).not.toContain('line-color')
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-fill', 'fill-opacity', 0.8 * 0.3])
    })

    const FILL = (id = 'layer-vector-result-1') => ['setPaintProperty', `${id}-fill`, 'fill-color']
    const VIRIDIS_FILL = ['interpolate', ['linear'], ['get', 'mid'], -1, '#440154', 1, '#fde725']

    it('changes the ramp and the fill opacity with paint only: no data call, the row colour follows (TC-FE37-03)', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      fake.calls.length = 0
      api.setResultStyle('layer-vector-result-1', { rampId: 'viridis', fillOpacity: 0.5 })
      expect(fake.calls).toContainEqual([...FILL(), VIRIDIS_FILL])
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-fill', 'fill-opacity', 0.5])
      expect(fake.setDataCalls).toHaveLength(0)
      const layer = api.layers.value[0]
      expect(layer.resultStyle).toEqual({ rampId: 'viridis', fillOpacity: 0.5 })
      expect(layer.color).toBe('#a1743d') // the middle of the two-stop ramp of this test, for the swatch kept in the state
    })

    it('multiplies the fill opacity by the opacity of the layer, and keeps the colours when it changes', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      api.setOpacity('layer-vector-result-1', 0.5)
      fake.calls.length = 0
      api.setResultStyle('layer-vector-result-1', { fillOpacity: 0.6 })
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-fill', 'fill-opacity', 0.3])
    })

    it('rounds the fill opacity to its step and ignores layers that are not result layers', () => {
      const { api } = setup(true, RAMPS)
      api.addResult(input())
      api.addVector(vectorMeta('v1'))
      api.setResultStyle('layer-vector-result-1', { fillOpacity: 0.33 })
      expect(api.layers.value.find((l) => l.id === 'layer-vector-result-1')!.resultStyle?.fillOpacity).toBe(0.35)
      const before = api.layers.value
      api.setResultStyle('layer-vector-v1', { rampId: 'viridis' })
      api.setResultStyle('missing', { rampId: 'viridis' })
      api.resetResultStyle('layer-vector-v1')
      expect(api.layers.value).toBe(before)
    })

    it('goes back to the ramp of the index and 0.8', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      api.setResultStyle('layer-vector-result-1', { rampId: 'viridis', fillOpacity: 0.2 })
      fake.calls.length = 0
      api.resetResultStyle('layer-vector-result-1')
      expect(api.layers.value[0].resultStyle).toEqual({ rampId: 'rdylgn', fillOpacity: 0.8 })
      expect(fake.calls).toContainEqual([...FILL(), ['interpolate', ['linear'], ['get', 'mid'], -1, '#a50026', 0, '#ffffbf', 1, '#006837']])
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-fill', 'fill-opacity', 0.8])
    })

    it('keeps the chosen ramp and opacity when computed again with the same inputs, and after a basemap change (TC-FE37-03)', () => {
      const { fake, ready, api } = setup(true, RAMPS)
      api.addResult(input())
      api.setResultStyle('layer-vector-result-1', { rampId: 'viridis', fillOpacity: 0.5 })
      api.setVisible('layer-vector-result-1', false)
      api.setVisible('layer-vector-result-1', true)
      expect(api.addResult(input({ zones: zones(3), properties: { mean: 0.7, computedAt: 't2' } }))).toBe('updated')
      expect(api.layers.value[0].resultStyle).toEqual({ rampId: 'viridis', fillOpacity: 0.5 })
      ready.value = false
      fake.sources.clear()
      fake.dataSources.clear()
      fake.layerSpecs.clear()
      fake.layers.length = 0
      fake.calls.length = 0
      ready.value = true
      expect(fake.layerSpecs.get('layer-vector-result-1-fill')!.paint!['fill-color']).toEqual(VIRIDIS_FILL)
      expect(fake.calls).toContainEqual(['setPaintProperty', 'layer-vector-result-1-fill', 'fill-opacity', 0.5])
    })

    it('uses the ramps loaded after the layer was added: the first choice of a ramp finds its stops', () => {
      const { api, ramps } = setup(true)
      api.addResult(input())
      expect(api.layers.value[0].color).toBe('#ffffbf')
      ramps.value = RAMPS
      api.setResultStyle('layer-vector-result-1', { rampId: 'viridis' })
      expect(api.layers.value[0].color).toBe('#a1743d')
    })

    it('behaves like a vector layer: zoom to, move, remove', () => {
      const { fake, api } = setup(true, RAMPS)
      api.addResult(input())
      api.addVector(vectorMeta('v1'))
      api.zoomTo('layer-vector-result-1')
      expect(fake.flies[0]).toEqual(['fitBounds', [[10, 20], [12, 21]], { padding: 40, maxZoom: 16, animate: false }])
      api.moveUp('layer-vector-result-1')
      expect(api.layers.value[0].id).toBe('layer-vector-result-1')
      api.remove('layer-vector-result-1')
      expect(fake.sources.has('src-vector-result-1')).toBe(false)
      expect(fake.layers.some((id) => id.startsWith('layer-vector-result-1'))).toBe(false)
    })
  })
})
