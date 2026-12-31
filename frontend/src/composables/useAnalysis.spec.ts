import { describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import type { AnalysisRequest, AnalysisResponse, RasterMetadata, RegionGeometry } from '../lib/api'
import type { DrawRegion } from '../lib/drawRegions'
import type { LogicalLayer } from '../lib/layerStack'
import { ApiError } from '../lib/api'
import type { DrawApi } from './useDraw'
import type { LayersApi } from './useLayers'
import type { PickApi } from './usePickFeature'
import { useAnalysis } from './useAnalysis'

const info = (band: number, description: string | null, scale = 1, offset = 0) => ({ band, description, colorInterp: 'undefined', wavelengthUm: null, scale, offset })

function meta(id: string, over: Partial<RasterMetadata> = {}): RasterMetadata {
  return {
    id,
    bandCount: 4,
    mapDisplayable: true,
    scales: [1, 1, 1, 1],
    offsets: [0, 0, 0, 0],
    bandInfo: [info(1, 'blue'), info(2, 'green'), info(3, 'red'), info(4, 'nir')],
    indexBandSuggestion: { red: 3, nir: 4, source: { red: 'description', nir: 'description' } },
    ...over,
  } as unknown as RasterMetadata
}

const WORLD: [number, number, number, number] = [-10, -10, 10, 10]
const rasterLayer = (id: string, bounds = WORLD) => ({ id: `layer-raster-${id}`, datasetId: id, kind: 'raster', name: `${id}.tif`, visible: true, bounds }) as LogicalLayer
const vectorLayer = (id: string) => ({ id: `layer-vector-${id}`, datasetId: id, kind: 'vector', name: `${id}.geojson`, visible: true }) as LogicalLayer

const region = (id: string, name: string, x = 0): DrawRegion => ({
  id,
  name,
  kind: 'polygon',
  geometry: { type: 'Polygon', coordinates: [[[x, 0], [x + 1, 0], [x + 1, 1], [x, 0]]] },
})

const SQUARE: RegionGeometry = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }

const response = (over: Partial<AnalysisResponse> = {}): AnalysisResponse =>
  ({
    index: 'ndvi', rasterId: 'a', bands: { red: 3, nir: 4 },
    scaling: { red: { scale: 1, offset: 0, source: 'file' }, nir: { scale: 0.0001, offset: -0.1, source: 'override' } },
    region: { type: 'geometry', geometry: SQUARE, regionAreaM2: 1000, validAreaM2: 900, coverage: 1 },
    resolution: { pixelSizeX: 10, pixelSizeY: 10, unit: 'metre', decimation: 1, estimated: false },
    outOfRange: 0,
    classes: [{ id: 'water', min: null, max: 0, count: 1, percent: 10 }, { id: 'dense', min: 0.5, max: null, count: 9, percent: 90 }],
    stats: { min: -0.1, max: 0.9, mean: 0.5, median: 0.55, std: 0.1, p10: 0.3, p90: 0.7 },
    pixels: { inRegion: 10, valid: 9, nodata: 1, zeroDenominator: 0 },
    zones: { min: -1, max: 1, step: 0.1, decimation: 1, estimated: false, geojson: { type: 'FeatureCollection', features: [] } },
    ...over,
  }) as AnalysisResponse

function setup(analyse = vi.fn().mockResolvedValue(response()), extra: LogicalLayer[] = []) {
  const metas: Record<string, RasterMetadata> = {
    'layer-raster-a': meta('a'),
    'layer-raster-b': meta('b', { indexBandSuggestion: { red: null, nir: null, source: { red: null, nir: null } } }),
    'layer-raster-c': meta('c', { indexBandSuggestion: { red: 1, nir: 2, source: { red: 'description', nir: 'description' } } }),
  }
  const layers = ref<LogicalLayer[]>([rasterLayer('a'), rasterLayer('b'), vectorLayer('v1'), ...extra])
  const addResult = vi.fn().mockReturnValue('added')
  const layersApi = { layers, metaOf: (id: string) => metas[id], addResult } as unknown as LayersApi
  const regions = ref<DrawRegion[]>([region('r1', 'Vùng 1'), region('r2', 'Vùng 2', 5)])
  const selectedId = ref<string | null>('r2')
  const draw = { regions, selectedId, selected: computed(() => regions.value.find((r) => r.id === selectedId.value) ?? null) } as unknown as DrawApi
  const selection = ref<{ layerId: string; fid: number } | null>(null)
  const selectedItem = ref<{ label: string | null; bbox?: [number, number, number, number] } | null>(null)
  const pick = { selection, selectedItem } as unknown as PickApi
  const toasts = { show: vi.fn() }
  const scope = effectScope()
  const a = scope.run(() => useAnalysis(layersApi, draw, pick, toasts, { analyse, now: () => new Date('2026-12-31T03:00:00Z') }))!
  return { a, analyse, addResult, layers, regions, selectedId, selection, selectedItem, toasts, scope }
}

describe('useAnalysis', () => {
  it('starts with the first raster and the bands the file suggests', () => {
    const t = setup()
    expect(t.a.rasterLayerId.value).toBe('layer-raster-a')
    expect(t.a.bands.value).toEqual({ red: 3, nir: 4 })
    expect(t.a.reason.value).toBeNull()
    expect(t.a.stale.value).toBe(false)
    expect(t.a.result.value).toBeNull()
  })

  it('does not compute until asked, and not when something is missing (AC4)', async () => {
    const t = setup()
    await nextTick()
    expect(t.analyse).not.toHaveBeenCalled()
    t.selectedId.value = null
    expect(t.a.reason.value).toBe('noRegion')
    await t.a.compute()
    expect(t.analyse).not.toHaveBeenCalled()
  })

  it('leaves the bands empty when the raster has no suggestion (never guesses, TC-FE28-03)', () => {
    const t = setup()
    t.a.setRaster('layer-raster-b')
    return nextTick().then(() => {
      expect(t.a.bands.value).toEqual({ red: null, nir: null })
      expect(t.a.reason.value).toBe('noBands')
      expect(t.a.hint.value).toContain('Chưa có gợi ý')
    })
  })

  it('sends the selected drawn region as a geometry and keeps the result (TC-FE28-02)', async () => {
    const t = setup()
    await t.a.compute()
    const [rasterId, body] = t.analyse.mock.calls[0] as [string, AnalysisRequest]
    expect(rasterId).toBe('a')
    expect(body.region).toEqual({ type: 'geometry', geometry: { type: 'Polygon', coordinates: t.regions.value[1].geometry.coordinates } })
    expect(body).not.toHaveProperty('scaling')
    expect(t.a.result.value?.regionLabel).toBe('Vùng 2')
    expect(t.a.stale.value).toBe(false)
    expect(t.a.announcement.value).toContain('Trung bình 0,50')
    expect(t.a.computing.value).toBe(false)
  })

  it('sends a picked feature as vector id and fid, with its label in the result', async () => {
    const t = setup()
    t.a.setSource('feature')
    t.selection.value = { layerId: 'layer-vector-v1', fid: 3 }
    t.selectedItem.value = { label: 'Khối G có lỗ' }
    await t.a.compute()
    const body = t.analyse.mock.calls[0][1] as AnalysisRequest
    expect(body.region).toEqual({ type: 'vectorFeature', vectorId: 'v1', fid: 3 })
    expect(t.a.result.value?.regionLabel).toBe('Khối G có lỗ')
  })

  it('labels a feature without a name by its fid', async () => {
    const t = setup()
    t.a.setSource('feature')
    t.selection.value = { layerId: 'layer-vector-v1', fid: 5 }
    await t.a.compute()
    expect(t.a.result.value?.regionLabel).toBe('Feature 5')
  })

  it('sends the override of both bands only while it is on', async () => {
    const t = setup()
    t.a.startOverride()
    t.a.setOverrideField('nir', 'scale', '0,0001')
    t.a.setOverrideField('nir', 'offset', '-0,1')
    await t.a.compute()
    expect((t.analyse.mock.calls[0][1] as AnalysisRequest).scaling).toEqual({ red: { scale: 1, offset: 0 }, nir: { scale: 0.0001, offset: -0.1 } })
    t.a.stopOverride()
    await t.a.compute()
    expect(t.analyse.mock.calls[1][1]).not.toHaveProperty('scaling')
  })

  it('blocks an override with a scale of 0 and says why', () => {
    const t = setup()
    t.a.startOverride()
    t.a.setOverrideField('red', 'scale', '0')
    expect(t.a.reason.value).toBe('badScale')
    expect(t.a.reasonText.value).toContain('Scale phải là số khác 0')
  })

  it('blocks Red = NIR (AC2)', () => {
    const t = setup()
    t.a.setBand('nir', 3)
    expect(t.a.reason.value).toBe('sameBand')
  })

  describe('stale result (TC-FE28-04)', () => {
    async function withResult() {
      const t = setup()
      await t.a.compute()
      return t
    }
    it('turns stale when a band changes, and does not compute again by itself', async () => {
      const t = await withResult()
      t.a.setBand('red', 2)
      expect(t.a.stale.value).toBe(true)
      await nextTick()
      expect(t.analyse).toHaveBeenCalledTimes(1)
      t.a.setBand('red', 3)
      expect(t.a.stale.value).toBe(false)
    })
    it('turns stale when the raster, the scaling, the selected region or its shape changes, or it is removed', async () => {
      let t = await withResult()
      t.a.setRaster('layer-raster-b')
      await nextTick()
      expect(t.a.stale.value).toBe(true)
      t = await withResult()
      t.a.startOverride()
      expect(t.a.stale.value).toBe(true)
      t = await withResult()
      t.selectedId.value = 'r1'
      expect(t.a.stale.value).toBe(true)
      t = await withResult()
      t.regions.value = [t.regions.value[0], region('r2', 'Vùng 2', 6)]
      expect(t.a.stale.value).toBe(true)
      t = await withResult()
      t.regions.value = [t.regions.value[0]]
      expect(t.a.stale.value).toBe(true)
    })
    it('turns stale when the raster layer is removed from the map', async () => {
      const t = await withResult()
      t.layers.value = t.layers.value.filter((l) => l.id !== 'layer-raster-a')
      await nextTick()
      expect(t.a.rasterLayerId.value).toBe('layer-raster-b')
      expect(t.a.stale.value).toBe(true)
    })
    it('is current again after computing again', async () => {
      const t = await withResult()
      t.a.setBand('red', 2)
      await t.a.compute()
      expect(t.a.stale.value).toBe(false)
    })
  })

  describe('result layer (CR-10, TC-FE36-03)', () => {
    it('adds the layer of the result with the region, name, bands and properties', async () => {
      const t = setup()
      await t.a.compute()
      expect(t.addResult).toHaveBeenCalledTimes(1)
      const input = t.addResult.mock.calls[0][0]
      expect(input.layerKey).toBe(JSON.stringify(['a', ['drawn', 'r2']]))
      expect(input.index).toBe('ndvi')
      expect(input.name).toBe('NDVI · Vùng 2 · a.tif')
      expect(input.geometry).toEqual(SQUARE)
      expect(input.zones).toEqual(t.a.result.value?.response.zones)
      expect(input).not.toHaveProperty('color')
      expect(input.properties).toMatchObject({ mean: 0.5, regionLabel: 'Vùng 2', regionSource: 'drawn', rasterName: 'a.tif', computedAt: '2026-12-31T03:00:00.000Z' })
    })

    it('takes the feature label and fid for a picked feature', async () => {
      const analyse = vi.fn().mockResolvedValue(response({ region: { type: 'vectorFeature', vectorId: 'v1', fid: 3, geometry: SQUARE, regionAreaM2: 1, validAreaM2: 1, coverage: 1 } }))
      const t = setup(analyse)
      t.a.setSource('feature')
      t.selection.value = { layerId: 'layer-vector-v1', fid: 3 }
      t.selectedItem.value = { label: 'Khối G' }
      await t.a.compute()
      expect(t.addResult.mock.calls[0][0].name).toBe('NDVI · Khối G · a.tif')
      expect(t.addResult.mock.calls[0][0].properties).toMatchObject({ regionSource: 'feature', vectorId: 'v1', fid: 3 })
    })

    it('adds the band summary of the response to the properties', async () => {
      const zones = { min: -1, max: 1, step: 0.1, decimation: 4, estimated: true, geojson: { type: 'FeatureCollection' as const, features: [] } }
      const t = setup(vi.fn().mockResolvedValue(response({ zones })))
      await t.a.compute()
      expect(t.addResult.mock.calls[0][0].properties).toMatchObject({ zonesEstimated: true, zonesDecimation: 4 })
    })

    it('gives the layer the key of its raster and region: the same after the region moved or the bands changed, not for another region or raster (CR-13)', async () => {
      const t = setup()
      await t.a.compute()
      t.a.setBand('red', 2)
      await t.a.compute()
      t.regions.value = t.regions.value.map((r) => (r.id === 'r2' ? region('r2', 'Vùng 2', 9) : r))
      await t.a.compute()
      expect(t.addResult).toHaveBeenCalledTimes(3)
      const keys = t.addResult.mock.calls.map((c) => c[0].layerKey)
      expect(new Set(keys).size).toBe(1)
      t.selectedId.value = 'r1'
      await t.a.compute()
      t.a.setRaster('layer-raster-b')
      await nextTick()
      t.a.setBand('red', 3)
      t.a.setBand('nir', 4)
      await t.a.compute()
      const all = t.addResult.mock.calls.map((c) => c[0].layerKey)
      expect(all).toHaveLength(5)
      expect(new Set(all).size).toBe(3)
    })

    it('adds nothing when the computation fails', async () => {
      const t = setup(vi.fn().mockRejectedValue(new ApiError(422, 'NO_VALID_PIXELS', 'x')))
      await t.a.compute()
      expect(t.addResult).not.toHaveBeenCalled()
    })

    it('adds nothing for a cancelled computation, and only the new one after a replacement', async () => {
      const resolvers: ((r: AnalysisResponse) => void)[] = []
      const analyse = vi.fn(() => new Promise<AnalysisResponse>((r) => resolvers.push(r)))
      const t = setup(analyse)
      const first = t.a.compute()
      t.a.cancel()
      expect(t.addResult).not.toHaveBeenCalled()
      const second = t.a.compute()
      resolvers[0](response())
      await first
      expect(t.addResult).not.toHaveBeenCalled()
      resolvers[1](response())
      await second
      expect(t.addResult).toHaveBeenCalledTimes(1)
    })
  })

  describe('errors and cancel', () => {
    it('shows the sentence of the error code in a toast and keeps the old result, marked stale (TC-FE28-05)', async () => {
      const analyse = vi.fn().mockResolvedValueOnce(response()).mockRejectedValueOnce(new ApiError(422, 'REGION_OUTSIDE_RASTER', 'x'))
      const t = setup(analyse)
      await t.a.compute()
      await t.a.compute()
      expect(t.toasts.show).toHaveBeenCalledWith({ kind: 'error', title: 'Vùng nằm ngoài raster', text: expect.stringContaining('không giao') })
      expect(t.a.result.value).not.toBeNull()
      expect(t.a.stale.value).toBe(true)
      expect(t.a.computing.value).toBe(false)
    })
    it('is no result and no stale label when the first computation fails', async () => {
      const t = setup(vi.fn().mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'x')))
      await t.a.compute()
      expect(t.a.result.value).toBeNull()
      expect(t.a.stale.value).toBe(false)
      expect(t.toasts.show).toHaveBeenCalledTimes(1)
    })
    it('uses the general sentence for an error that is not an ApiError', async () => {
      const t = setup(vi.fn().mockRejectedValue(new Error('boom')))
      await t.a.compute()
      expect(t.toasts.show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không tính được NDVI' }))
    })
    it('cancels a running computation without a toast and ignores its late answer', async () => {
      let resolve: (r: AnalysisResponse) => void = () => {}
      let signal: AbortSignal | undefined
      const analyse = vi.fn((_id: string, _body: AnalysisRequest, s?: AbortSignal) => {
        signal = s
        return new Promise<AnalysisResponse>((r) => (resolve = r))
      })
      const t = setup(analyse)
      const running = t.a.compute()
      expect(t.a.computing.value).toBe(true)
      t.a.cancel()
      expect(signal?.aborted).toBe(true)
      expect(t.a.computing.value).toBe(false)
      resolve(response())
      await running
      expect(t.a.result.value).toBeNull()
      expect(t.toasts.show).not.toHaveBeenCalled()
    })
    it('does not start a second computation while one is running', async () => {
      const analyse = vi.fn(() => new Promise<AnalysisResponse>(() => {}))
      const t = setup(analyse)
      void t.a.compute()
      await t.a.compute()
      expect(analyse).toHaveBeenCalledTimes(1)
    })
    it('aborts a running computation when the scope ends', () => {
      let signal: AbortSignal | undefined
      const t = setup(vi.fn((_id: string, _body: AnalysisRequest, s?: AbortSignal) => ((signal = s), new Promise<AnalysisResponse>(() => {}))))
      void t.a.compute()
      t.scope.stop()
      expect(signal?.aborted).toBe(true)
    })
  })

  it('says a drawn region that cannot be sent is the problem, not a missing region', () => {
    const t = setup()
    t.regions.value = [{ ...region('r2', 'Vùng 2'), geometry: { type: 'Polygon', coordinates: [[[-179, 0], [179, 0], [179, 1], [-179, 0]]] } }]
    expect(t.a.reason.value).toBe('badRegion')
    expect(t.a.reasonText.value).toContain('kinh tuyến 180')
  })

  describe('rasters that cover the region (FE-30)', () => {
    const far = rasterLayer('c', [20, 0, 22, 2])

    it('lists only the rasters that cover the selected drawn region and counts the others', () => {
      const t = setup(undefined, [far])
      expect(t.a.candidates.value.map((c) => c.raster.layer.id)).toEqual(['layer-raster-a', 'layer-raster-b'])
      expect(t.a.hiddenRasters.value).toBe(1)
      t.selectedId.value = null
      expect(t.a.candidates.value).toHaveLength(3)
      expect(t.a.hiddenRasters.value).toBe(0)
    })

    it('switches to the raster that covers a region drawn elsewhere, says so, and fills its bands', async () => {
      const t = setup(undefined, [far])
      await t.a.compute()
      t.regions.value = [...t.regions.value, region('r3', 'Vùng 3', 20.5)]
      t.selectedId.value = 'r3'
      expect(t.a.rasterLayerId.value).toBe('layer-raster-c')
      expect(t.a.rasterNotice.value).toBe('Đã chuyển sang raster c.tif vì raster trước không phủ vùng này.')
      await nextTick()
      expect(t.a.bands.value).toEqual({ red: 1, nir: 2 })
      expect(t.a.stale.value).toBe(true)
      expect(t.analyse).toHaveBeenCalledTimes(1)
    })

    it('keeps the chosen raster when it still covers the new region, and forgets an old notice', () => {
      const t = setup(undefined, [far])
      t.a.setRaster('layer-raster-b')
      t.regions.value = [...t.regions.value, region('r3', 'Vùng 3', 20.5)]
      t.selectedId.value = 'r3'
      expect(t.a.rasterNotice.value).not.toBe('')
      t.selectedId.value = 'r3'
      t.regions.value = [...t.regions.value, region('r4', 'Vùng 4', 21)]
      t.selectedId.value = 'r4'
      expect(t.a.rasterLayerId.value).toBe('layer-raster-c')
      expect(t.a.rasterNotice.value).toBe('')
    })

    it('keeps the notice when the layers change for another reason (statistics loaded, opacity)', () => {
      const t = setup(undefined, [far])
      t.regions.value = [...t.regions.value, region('r3', 'Vùng 3', 20.5)]
      t.selectedId.value = 'r3'
      expect(t.a.rasterNotice.value).not.toBe('')
      t.layers.value = t.layers.value.map((l) => ({ ...l }))
      expect(t.a.rasterNotice.value).not.toBe('')
    })

    it('blocks with its own reason when no raster on the map covers the region', () => {
      const t = setup()
      t.regions.value = [region('r9', 'Vùng 9', 50)]
      t.selectedId.value = 'r9'
      expect(t.a.candidates.value).toEqual([])
      expect(t.a.rasterLayerId.value).toBeNull()
      expect(t.a.reason.value).toBe('noCoveringRaster')
      expect(t.a.hiddenRasters.value).toBe(2)
    })

    it('does not accept a raster that does not cover the region', () => {
      const t = setup(undefined, [far])
      t.a.setRaster('layer-raster-c')
      expect(t.a.rasterLayerId.value).toBe('layer-raster-a')
    })

    it('uses the bbox of the picked feature, and every raster while that bbox is not known yet', () => {
      const t = setup(undefined, [far])
      t.a.setSource('feature')
      t.selection.value = { layerId: 'layer-vector-v1', fid: 3 }
      expect(t.a.candidates.value).toHaveLength(3)
      t.selectedItem.value = { label: 'Ruộng', bbox: [20.2, 0.2, 20.4, 0.4] }
      expect(t.a.candidates.value.map((c) => c.raster.layer.id)).toEqual(['layer-raster-c'])
      expect(t.a.rasterLayerId.value).toBe('layer-raster-c')
    })
  })
})
