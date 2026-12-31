import type { Map as MapLibreMap } from 'maplibre-gl'
import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef, type Ref } from 'vue'
import type { VectorFeatureItem } from '../lib/api'
import type { CameraMotion } from '../lib/cameraMotion'
import type { LogicalLayer } from '../lib/layerStack'
import { DRAW_LAYER_IDS, PICK_LAYER_IDS, REGION_FIT } from '../lib/drawStyle'
import type { DrawApi } from './useDraw'
import { usePickFeature } from './usePickFeature'

const layer = (n: number, over: Partial<LogicalLayer> = {}): LogicalLayer =>
  ({ id: `layer-vector-${n}`, datasetId: String(n), kind: 'vector', name: `v${n}.geojson`, sourceId: `src-vector-${n}`, styleLayerIds: [`layer-vector-${n}-fill`], visible: true, opacity: 1, bounds: [0, 0, 1, 1], geometryTypes: ['Polygon'], ...over }) as LogicalLayer

type Handler = (e: { point: { x: number; y: number } }) => void

/** A stand-in for the map: style layers in order, sources, listeners and what a click would hit. */
function fakeMap(sources: string[]) {
  // The overlays (here only the polygon fill of each vector layer) sit below the drawn regions.
  const order: string[] = [...sources.map((s) => `${s.replace('src-', 'layer-')}-fill`), ...DRAW_LAYER_IDS]
  const specs = new Map<string, { source: string; filter: unknown; type: string }>()
  const handlers: Record<string, Handler[]> = {}
  const canvas = { style: { cursor: '' } }
  let hit: { id?: string | number }[] = []
  const queries: unknown[][] = []
  const fits: unknown[][] = []
  const map = {
    fitBounds: (...args: unknown[]) => fits.push(args),
    getLayer: (id: string) => (order.includes(id) ? {} : undefined),
    getSource: (id: string) => (sources.includes(id) ? {} : undefined),
    addLayer: (spec: { id: string; source: string; filter: unknown; type: string }) => {
      order.push(spec.id)
      specs.set(spec.id, spec)
    },
    removeLayer: (id: string) => {
      order.splice(order.indexOf(id), 1)
      specs.delete(id)
    },
    moveLayer: (id: string) => {
      order.splice(order.indexOf(id), 1)
      order.push(id)
    },
    setFilter: (id: string, filter: unknown) => {
      specs.get(id)!.filter = filter
    },
    getCanvas: () => canvas,
    on: (event: string, h: Handler) => (handlers[event] ??= []).push(h),
    off: (event: string, h: Handler) => {
      handlers[event] = (handlers[event] ?? []).filter((x) => x !== h)
    },
    queryRenderedFeatures: (...args: unknown[]) => {
      queries.push(args)
      return hit
    },
  }
  return {
    map: map as unknown as MapLibreMap,
    order,
    specs,
    canvas,
    queries,
    fits,
    handlers,
    setHit: (features: { id?: string | number }[]) => (hit = features),
    fire: (event: string) => (handlers[event] ?? []).forEach((h) => h({ point: { x: 1, y: 2 } })),
  }
}

function setup(
  layerList: LogicalLayer[] = [layer(1), layer(2)],
  fetchFeatures?: (id: string, signal?: AbortSignal) => Promise<VectorFeatureItem[]>,
  motion?: Ref<CameraMotion>,
) {
  const m = fakeMap(layerList.map((l) => l.sourceId))
  const mapRef = shallowRef<MapLibreMap | null>(m.map)
  const ready = ref(true)
  const layers = ref(layerList)
  const mode = ref('idle')
  const draw = { mode, setMode: vi.fn((next: string) => (mode.value = next)) } as unknown as DrawApi
  const scope = effectScope()
  const pick = scope.run(() => usePickFeature(mapRef, ready, { layers } as never, draw, { fetchFeatures, motion }))!
  return { ...m, pick, ready, layers, mode, draw, scope }
}

const idOf = (t: ReturnType<typeof setup>, id: string) => t.specs.get(id)
const top = (t: ReturnType<typeof setup>) => t.order.slice(-DRAW_LAYER_IDS.length)

describe('usePickFeature', () => {
  it('shows the selection with two layers on the source of the layer, filtered by fid (TC-FE27-02)', () => {
    const t = setup()
    t.pick.select('layer-vector-1', 3)
    expect(t.pick.selection.value).toEqual({ layerId: 'layer-vector-1', fid: 3 })
    expect(idOf(t, PICK_LAYER_IDS.fill)).toMatchObject({ source: 'src-vector-1', type: 'fill', filter: ['==', ['id'], 3] })
    expect(idOf(t, PICK_LAYER_IDS.outline)).toMatchObject({ source: 'src-vector-1', type: 'line', filter: ['==', ['id'], 3] })
    t.pick.select('layer-vector-2', 0)
    expect(idOf(t, PICK_LAYER_IDS.fill)).toMatchObject({ source: 'src-vector-2', filter: ['==', ['id'], 0] })
    expect(t.order.filter((id) => id === PICK_LAYER_IDS.fill)).toHaveLength(1)
  })

  it('keeps the selection layers below the drawn regions', () => {
    const t = setup()
    t.pick.select('layer-vector-1', 1)
    expect(top(t)).toEqual([...DRAW_LAYER_IDS])
    expect(t.order.indexOf(PICK_LAYER_IDS.outline)).toBeLessThan(t.order.indexOf(DRAW_LAYER_IDS[0]))
  })

  it('ignores a layer that cannot be picked from, and clears the selection on request', () => {
    const t = setup([layer(1), layer(2, { geometryTypes: ['Point'] })])
    t.pick.select('layer-vector-2', 1)
    t.pick.select('missing', 1)
    expect(t.pick.selection.value).toBeNull()
    t.pick.select('layer-vector-1', 1)
    t.pick.clear()
    expect(t.pick.selection.value).toBeNull()
    expect(t.order).not.toContain(PICK_LAYER_IDS.fill)
    expect(t.order).not.toContain(PICK_LAYER_IDS.outline)
  })

  it('puts the selection back after a basemap change, with the same fid and on top of the overlays', () => {
    const t = setup()
    t.pick.select('layer-vector-1', 2)
    t.ready.value = false
    // setStyle drops every style layer that is not part of the new style, ours included.
    t.order.splice(0, t.order.length, ...DRAW_LAYER_IDS)
    t.specs.clear()
    t.ready.value = true
    expect(idOf(t, PICK_LAYER_IDS.fill)).toMatchObject({ source: 'src-vector-1', filter: ['==', ['id'], 2] })
    expect(top(t)).toEqual([...DRAW_LAYER_IDS])
  })

  describe('picking on the map (TC-FE27-01)', () => {
    it('turns the draw mode to pickFeature for the layer and off again with a second press', () => {
      const t = setup()
      t.pick.togglePicking('layer-vector-1')
      expect(t.draw.setMode).toHaveBeenLastCalledWith('pickFeature')
      expect(t.pick.picking.value).toBe(true)
      expect(t.pick.pickTarget.value).toBe('layer-vector-1')
      t.pick.togglePicking('layer-vector-1')
      expect(t.mode.value).toBe('idle')
      t.pick.togglePicking('missing')
      expect(t.mode.value).toBe('idle')
    })

    it('selects the polygon under the click by its feature id, then leaves the mode', () => {
      const t = setup()
      t.pick.togglePicking('layer-vector-2')
      t.setHit([{ id: 'x' }, { id: 4 }])
      t.fire('click')
      expect(t.queries[0][1]).toEqual({ layers: ['layer-vector-2-fill'] })
      expect(t.pick.selection.value).toEqual({ layerId: 'layer-vector-2', fid: 4 })
      expect(t.mode.value).toBe('idle')
    })

    it('stays in the mode when the click hits nothing or a feature without a numeric id', () => {
      const t = setup()
      t.pick.togglePicking('layer-vector-1')
      t.setHit([])
      t.fire('click')
      t.setHit([{ id: 'abc' }, {}])
      t.fire('click')
      expect(t.pick.selection.value).toBeNull()
      expect(t.mode.value).toBe('pickFeature')
    })

    it('does nothing on a click when the picking mode is off', () => {
      const t = setup()
      t.setHit([{ id: 1 }])
      t.fire('click')
      expect(t.pick.selection.value).toBeNull()
      expect(t.queries).toHaveLength(0)
    })

    it('shows a pointer over a polygon and a crosshair elsewhere, and outlines the polygon under the cursor', async () => {
      const t = setup()
      t.pick.togglePicking('layer-vector-1')
      await nextTick()
      expect(t.canvas.style.cursor).toBe('crosshair')
      t.setHit([{ id: 6 }])
      t.fire('mousemove')
      expect(t.canvas.style.cursor).toBe('pointer')
      expect(idOf(t, PICK_LAYER_IDS.hover)).toMatchObject({ source: 'src-vector-1', type: 'line', filter: ['==', ['id'], 6] })
      t.setHit([])
      t.fire('mousemove')
      expect(t.canvas.style.cursor).toBe('crosshair')
      expect(idOf(t, PICK_LAYER_IDS.hover)?.filter).toEqual(['==', ['id'], -1])
    })

    it('restores the cursor and removes the hover outline when the mode ends (Esc, other tool, other tab)', async () => {
      const t = setup()
      t.pick.togglePicking('layer-vector-1')
      await nextTick()
      t.setHit([{ id: 6 }])
      t.fire('mousemove')
      t.mode.value = 'idle'
      await nextTick()
      expect(t.canvas.style.cursor).toBe('')
      expect(t.order).not.toContain(PICK_LAYER_IDS.hover)
    })

    it('stops picking when the layer being picked from is hidden or removed', () => {
      const t = setup()
      t.pick.togglePicking('layer-vector-1')
      t.layers.value = [layer(1, { visible: false }), layer(2)]
      expect(t.pick.pickTarget.value).toBeNull()
      expect(t.mode.value).toBe('idle')
    })
  })

  describe('layer removed or hidden (TC-FE27-05)', () => {
    it('drops the selection and its map layers in the same tick, before the source is removed', () => {
      const t = setup()
      t.pick.select('layer-vector-1', 1)
      t.layers.value = [layer(2)]
      expect(t.pick.selection.value).toBeNull()
      expect(t.order).not.toContain(PICK_LAYER_IDS.fill)
      expect(t.order).not.toContain(PICK_LAYER_IDS.outline)
    })

    it('drops it when the layer is hidden, and keeps it when another layer changes', () => {
      const t = setup()
      t.pick.select('layer-vector-1', 1)
      t.layers.value = [layer(1), layer(2, { visible: false })]
      expect(t.pick.selection.value).toEqual({ layerId: 'layer-vector-1', fid: 1 })
      t.layers.value = [layer(1, { visible: false }), layer(2)]
      expect(t.pick.selection.value).toBeNull()
    })
  })

  describe('feature list (TC-FE27-03)', () => {
    const items: VectorFeatureItem[] = [{ fid: 0, label: 'A', geometryType: 'Polygon', bbox: [0, 0, 1, 1] }]

    it('loads the polygons of the layer through its dataset id', async () => {
      const fetchFeatures = vi.fn().mockResolvedValue(items)
      const t = setup([layer(1)], fetchFeatures)
      const done = t.pick.loadFeatures('layer-vector-1')
      expect(t.pick.featureList.value).toEqual({ layerId: 'layer-vector-1', status: 'loading', items: [] })
      await done
      expect(fetchFeatures).toHaveBeenCalledWith('1', expect.any(AbortSignal))
      expect(t.pick.featureList.value).toEqual({ layerId: 'layer-vector-1', status: 'ready', items })
    })

    it('reports an error and lets the caller retry', async () => {
      const fetchFeatures = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(items)
      const t = setup([layer(1)], fetchFeatures)
      await t.pick.loadFeatures('layer-vector-1')
      expect(t.pick.featureList.value).toMatchObject({ status: 'error', items: [] })
      await t.pick.loadFeatures('layer-vector-1')
      expect(t.pick.featureList.value.status).toBe('ready')
    })

    it('cancels the request for a layer when another one is asked for, and ignores its late answer', async () => {
      const signals: AbortSignal[] = []
      let resolveFirst: (v: VectorFeatureItem[]) => void = () => {}
      const fetchFeatures = vi.fn((id: string, signal?: AbortSignal) => {
        signals.push(signal!)
        return id === '1' ? new Promise<VectorFeatureItem[]>((r) => (resolveFirst = r)) : Promise.resolve(items)
      })
      const t = setup([layer(1), layer(2)], fetchFeatures)
      const first = t.pick.loadFeatures('layer-vector-1')
      await t.pick.loadFeatures('layer-vector-2')
      expect(signals[0].aborted).toBe(true)
      resolveFirst([{ fid: 9, label: 'late', geometryType: 'Polygon', bbox: [0, 0, 1, 1] }])
      await first
      expect(t.pick.featureList.value).toEqual({ layerId: 'layer-vector-2', status: 'ready', items })
    })

    it('treats an aborted request as no result, not as an error', async () => {
      const fetchFeatures = vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError'))
      const t = setup([layer(1)], fetchFeatures)
      await t.pick.loadFeatures('layer-vector-1')
      expect(t.pick.featureList.value.status).toBe('loading')
    })

    it('forgets the list of a layer that was removed', async () => {
      const t = setup([layer(1), layer(2)], vi.fn().mockResolvedValue(items))
      await t.pick.loadFeatures('layer-vector-1')
      t.layers.value = [layer(2)]
      expect(t.pick.featureList.value).toEqual({ layerId: null, status: 'idle', items: [] })
    })

    it('finds the selected item in the loaded list', async () => {
      const t = setup([layer(1)], vi.fn().mockResolvedValue(items))
      await t.pick.loadFeatures('layer-vector-1')
      t.pick.select('layer-vector-1', 0)
      expect(t.pick.selectedItem.value?.label).toBe('A')
      t.pick.select('layer-vector-1', 5)
      expect(t.pick.selectedItem.value).toBeNull()
    })

    it('zooms to the bbox of the selected feature, and does nothing without one (FE-31)', async () => {
      const t = setup([layer(1)], vi.fn().mockResolvedValue(items))
      await t.pick.loadFeatures('layer-vector-1')
      t.pick.zoomToSelected()
      expect(t.fits).toHaveLength(0)
      t.pick.select('layer-vector-1', 0)
      t.pick.zoomToSelected()
      expect(t.fits).toEqual([[[[0, 0], [1, 1]], { ...REGION_FIT, animate: false }]])
    })

    it('flies with the same frame when the choice is Bay, and follows a change at once (TC-FE38-02)', async () => {
      const motion = ref<CameraMotion>('fly')
      const t = setup([layer(1)], vi.fn().mockResolvedValue(items), motion)
      await t.pick.loadFeatures('layer-vector-1')
      t.pick.select('layer-vector-1', 0)
      t.pick.zoomToSelected()
      motion.value = 'jump'
      t.pick.zoomToSelected()
      expect(t.fits).toEqual([
        [[[0, 0], [1, 1]], { padding: 60, maxZoom: 18 }],
        [[[0, 0], [1, 1]], { padding: 60, maxZoom: 18, animate: false }],
      ])
    })
  })

  it('removes its map listeners and cancels a request when the scope ends', async () => {
    const t = setup([layer(1)], vi.fn(() => new Promise<VectorFeatureItem[]>(() => {})))
    void t.pick.loadFeatures('layer-vector-1')
    expect(t.handlers.click).toHaveLength(1)
    t.scope.stop()
    expect(t.handlers.click).toHaveLength(0)
    expect(t.handlers.mousemove).toHaveLength(0)
  })
})
