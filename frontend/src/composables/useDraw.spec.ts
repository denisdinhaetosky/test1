import type { Map as MapLibreMap } from 'maplibre-gl'
import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef, type Ref } from 'vue'
import type { PolygonGeometry, SnapshotFeature } from '../lib/drawRegions'
import type { CameraMotion } from '../lib/cameraMotion'
import { DRAW_LAYER_IDS, REGION_FIT } from '../lib/drawStyle'
import { MODE_OF, useDraw, type DrawEngine } from './useDraw'

const square = (x = 0, y = 0, size = 1): PolygonGeometry => ({
  type: 'Polygon',
  coordinates: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]],
})

type Handler = (...args: never[]) => void

/** A stand-in for TerraDraw that keeps its features and lets a test fire events. */
class FakeEngine implements DrawEngine {
  features = new Map<string, SnapshotFeature>()
  handlers: Record<string, Handler[]> = {}
  calls: string[] = []
  started = false
  stopped = false
  mode = 'static'
  selected: string | null = null
  draft: SnapshotFeature | null = null
  stopError: Error | null = null

  start() {
    this.started = true
    this.calls.push('start')
  }
  stop() {
    this.calls.push('stop')
    if (this.stopError) throw this.stopError
    this.stopped = true
  }
  on(event: string, handler: Handler) {
    ;(this.handlers[event] ??= []).push(handler)
  }
  emit(event: string, ...args: unknown[]) {
    for (const h of this.handlers[event] ?? []) (h as (...a: unknown[]) => void)(...args)
  }
  setMode(mode: string) {
    this.calls.push(`mode:${mode}`)
    this.mode = mode
  }
  getSnapshot() {
    const all = [...this.features.values()].map((f) => ({ ...f, properties: { ...f.properties, selected: f.id === this.selected } }))
    return this.draft ? [...all, this.draft] : all
  }
  addFeatures(features: { id: string; geometry: unknown; properties: Record<string, unknown> }[]) {
    for (const f of features) this.features.set(f.id, { id: f.id, geometry: f.geometry as SnapshotFeature['geometry'], properties: f.properties })
    this.calls.push(`add:${features.map((f) => f.id).join(',')}`)
  }
  removeFeatures(ids: string[]) {
    for (const id of ids) this.features.delete(id)
    this.calls.push(`remove:${ids.join(',')}`)
  }
  selectFeature(id: string, mode?: string) {
    this.selected = id
    this.calls.push(`select:${id}:${mode}`)
  }
  deselectFeature(id: string) {
    this.selected = null
    this.calls.push(`deselect:${id}`)
  }
  /** The user finishes a drawing: the feature exists, then `finish` fires. */
  userDraws(id: string, kind: 'polygon' | 'rectangle', geometry = square()) {
    this.features.set(id, { id, geometry, properties: { mode: kind } })
    this.emit('finish', id, { mode: kind, action: 'draw' })
  }
}

function fakeMap() {
  const order = [...DRAW_LAYER_IDS, 'src-raster-1', 'src-vector-2'] // overlays were added after terra-draw's layers
  const paints: unknown[][] = []
  const fits: unknown[][] = []
  const map = {
    getLayer: (id: string) => (order.includes(id) ? {} : undefined),
    moveLayer: (id: string) => {
      order.splice(order.indexOf(id), 1)
      order.push(id)
    },
    setPaintProperty: (...args: unknown[]) => paints.push(args),
    fitBounds: (...args: unknown[]) => fits.push(args),
  }
  return { map: map as unknown as MapLibreMap, order, paints, fits }
}

function setup(readyAtStart = true, motion?: Ref<CameraMotion>) {
  const { map, order, paints, fits } = fakeMap()
  const mapRef = shallowRef<MapLibreMap | null>(map)
  const ready = ref(false)
  const stack = ref(0)
  const engines: FakeEngine[] = []
  const onDraftDiscarded = vi.fn()
  const scope = effectScope()
  const draw = scope.run(() => useDraw(mapRef, ready, { stack, onDraftDiscarded, motion, factory: () => engines[engines.push(new FakeEngine()) - 1] }))!
  if (readyAtStart) ready.value = true
  return { draw, ready, stack, engines, onDraftDiscarded, order, paints, fits, scope }
}

describe('useDraw camera (CR-11, TC-FE38-02)', () => {
  it('jumps to a region by default, keeping the frame of REGION_FIT', () => {
    const t = setup()
    t.engines[0].userDraws('r1', 'rectangle', square(2, 3, 4))
    t.draw.zoomTo('r1')
    expect(t.fits).toEqual([[[[2, 3], [6, 7]], { ...REGION_FIT, animate: false }]])
  })

  it('flies with the same frame on "Bay" and follows a change of the choice at once', () => {
    const motion = ref<CameraMotion>('fly')
    const t = setup(true, motion)
    t.engines[0].userDraws('r1', 'rectangle', square(0, 0, 1))
    t.draw.zoomTo('r1')
    motion.value = 'jump'
    t.draw.zoomTo('r1')
    expect(t.fits).toEqual([
      [[[0, 0], [1, 1]], { padding: 60, maxZoom: 18 }],
      [[[0, 0], [1, 1]], { padding: 60, maxZoom: 18, animate: false }],
    ])
  })

  it('does nothing for a region that is not there', () => {
    const t = setup()
    t.draw.zoomTo('missing')
    expect(t.fits).toEqual([])
  })
})

describe('useDraw', () => {
  it('starts terra-draw when the style is ready and stops it when a basemap change begins', () => {
    const t = setup(false)
    expect(t.engines).toHaveLength(0)
    t.ready.value = true
    expect(t.engines).toHaveLength(1)
    expect(t.engines[0].started).toBe(true)
    t.ready.value = false
    expect(t.engines[0].stopped).toBe(true)
  })

  it('adds a drawn region to the list, selects it and leaves the drawing tool (TC-FE25-01)', () => {
    const t = setup()
    const engine = t.engines[0]
    t.draw.setMode('polygon')
    expect(engine.mode).toBe('polygon')
    engine.userDraws('r1', 'polygon')
    expect(t.draw.regions.value.map((r) => [r.id, r.name, r.kind])).toEqual([['r1', 'Vùng 1', 'polygon']])
    expect(t.draw.selectedId.value).toBe('r1')
    expect(t.draw.mode.value).toBe('idle')
    expect(engine.mode).toBe('view')
    expect(engine.selected).toBe('r1')
  })

  it('does not leave the drawing tool for other finish actions such as a vertex drag', () => {
    const t = setup()
    const engine = t.engines[0]
    engine.userDraws('r1', 'rectangle')
    t.draw.setMode('edit')
    engine.features.set('r1', { id: 'r1', geometry: square(0, 0, 2), properties: { mode: 'rectangle' } })
    engine.emit('finish', 'r1', { mode: 'edit', action: 'dragCoordinate' })
    expect(t.draw.mode.value).toBe('edit')
    expect(t.draw.regions.value[0].geometry).toEqual(square(0, 0, 2))
  })

  it('removes a region that terra-draw deleted with the Delete key (TC-FE25-01)', () => {
    const t = setup()
    const engine = t.engines[0]
    engine.userDraws('r1', 'polygon')
    engine.userDraws('r2', 'polygon', square(5, 5))
    engine.features.delete('r2')
    engine.selected = null
    engine.emit('deselect', 'r2')
    expect(t.draw.regions.value.map((r) => r.id)).toEqual(['r1'])
    expect(t.draw.selectedId.value).toBeNull()
  })

  it('follows the selection made by clicking a region on the map', () => {
    const t = setup()
    const engine = t.engines[0]
    engine.userDraws('r1', 'polygon')
    engine.userDraws('r2', 'polygon', square(5, 5))
    engine.emit('select', 'r1')
    expect(t.draw.selectedId.value).toBe('r1')
    engine.emit('deselect', 'r1')
    expect(t.draw.selectedId.value).toBeNull()
    expect(t.draw.regions.value).toHaveLength(2)
  })

  it('selects from the list and leaves a drawing tool in use', () => {
    const t = setup()
    const engine = t.engines[0]
    engine.userDraws('r1', 'polygon')
    engine.userDraws('r2', 'polygon', square(5, 5))
    t.draw.setMode('rectangle')
    t.draw.select('r1')
    expect(t.draw.mode.value).toBe('idle')
    expect(engine.mode).toBe('view')
    expect(engine.selected).toBe('r1')
    t.draw.select('missing')
    expect(t.draw.selectedId.value).toBe('r1')
    t.draw.select(null)
    expect(t.draw.selectedId.value).toBeNull()
    expect(engine.calls).toContain('deselect:r1')
  })

  it('removes the selected region from the list and from terra-draw', () => {
    const t = setup()
    const engine = t.engines[0]
    engine.userDraws('r1', 'polygon')
    engine.userDraws('r2', 'polygon', square(5, 5))
    expect(t.draw.removeSelected()).toBe('r2')
    expect(engine.features.has('r2')).toBe(false)
    expect(t.draw.regions.value.map((r) => r.id)).toEqual(['r1'])
    expect(t.draw.removeSelected()).toBeNull()
  })

  it('uses the select mode that cannot change a region for idle, and the editing one for edit', () => {
    const t = setup()
    t.draw.setMode('edit')
    expect(t.engines[0].mode).toBe(MODE_OF.edit)
    t.draw.setMode('idle')
    expect(t.engines[0].mode).toBe(MODE_OF.idle)
    expect(MODE_OF.idle).not.toBe(MODE_OF.edit)
    t.draw.setMode('pickFeature')
    expect(t.engines[0].mode).toBe('static') // terra-draw leaves clicks to the feature picker
  })

  describe('basemap change (TC-FE25-02)', () => {
    it('puts the regions back with the same ids and restores the mode and the selection', () => {
      const t = setup()
      const first = t.engines[0]
      first.userDraws('r1', 'polygon')
      first.userDraws('r2', 'rectangle', square(5, 5))
      t.draw.select('r1')
      t.draw.setMode('edit')

      t.ready.value = false
      expect(first.stopped).toBe(true)
      expect(t.draw.regions.value).toHaveLength(2) // kept in the state while the style reloads
      t.ready.value = true

      const second = t.engines[1]
      expect(second).not.toBe(first)
      expect([...second.features.keys()]).toEqual(['r1', 'r2'])
      expect(second.features.get('r2')!.properties).toEqual({ mode: 'rectangle' })
      expect(second.mode).toBe('edit')
      expect(second.selected).toBe('r1')
      expect(t.draw.selectedId.value).toBe('r1')
      expect(t.draw.mode.value).toBe('edit')
    })

    it('keeps the regions over two quick changes and ends with one live engine', () => {
      const t = setup()
      t.engines[0].userDraws('r1', 'polygon')
      t.ready.value = false
      t.ready.value = true
      t.ready.value = false
      t.ready.value = true
      expect(t.engines).toHaveLength(3)
      expect(t.engines.filter((e) => !e.stopped)).toEqual([t.engines[2]])
      expect([...t.engines[2].features.keys()]).toEqual(['r1'])
    })

    it('drops a polygon that was still being drawn and says so once', () => {
      const t = setup()
      const engine = t.engines[0]
      engine.userDraws('r1', 'polygon')
      t.draw.setMode('polygon')
      engine.draft = { id: 'draft', geometry: square(3, 3), properties: { mode: 'polygon', currentlyDrawing: true } }
      t.ready.value = false
      expect(t.onDraftDiscarded).toHaveBeenCalledTimes(1)
      t.ready.value = true
      expect(t.draw.regions.value.map((r) => r.id)).toEqual(['r1'])
      expect([...t.engines[1].features.keys()]).toEqual(['r1'])
      expect(t.draw.mode.value).toBe('polygon') // the tool stays on, the user draws again
      expect(t.onDraftDiscarded).toHaveBeenCalledTimes(1)
    })

    it('says nothing when no polygon was being drawn', () => {
      const t = setup()
      t.engines[0].userDraws('r1', 'polygon')
      t.ready.value = false
      expect(t.onDraftDiscarded).not.toHaveBeenCalled()
    })

    it('copes with an engine that cannot stop (the map is already gone)', () => {
      const t = setup()
      t.engines[0].userDraws('r1', 'polygon')
      t.engines[0].stopError = new Error('map removed')
      expect(() => (t.ready.value = false)).not.toThrow()
      t.ready.value = true
      expect(t.engines).toHaveLength(2)
      expect(t.draw.regions.value).toHaveLength(1)
    })

    it('lets the list be used while the style is loading', () => {
      const t = setup()
      t.engines[0].userDraws('r1', 'polygon')
      t.engines[0].userDraws('r2', 'polygon', square(5, 5))
      t.ready.value = false
      t.draw.select('r1')
      t.draw.removeSelected()
      t.ready.value = true
      expect([...t.engines[1].features.keys()]).toEqual(['r2'])
    })
  })

  describe('layer order (TC-FE25-04)', () => {
    it('raises the drawing layers above the overlays after the stack changed', async () => {
      const t = setup()
      expect(t.order.slice(-5)).toEqual(DRAW_LAYER_IDS) // raised when started
      t.order.push('src-vector-3') // a layer added later lands on top
      t.stack.value++
      await nextTick()
      expect(t.order.slice(-5)).toEqual(DRAW_LAYER_IDS)
      t.order.unshift(t.order.splice(t.order.indexOf('src-raster-1'), 1)[0]) // order moved
      t.stack.value++
      await nextTick()
      expect(t.order.slice(-5)).toEqual(DRAW_LAYER_IDS)
    })

    it('makes the outline dashed for regions that are not selected', () => {
      const t = setup()
      const call = t.paints.find((p) => p[1] === 'line-dasharray')
      expect(call?.[0]).toBe('td-polygon-outline')
      expect(JSON.stringify(call?.[2])).toContain('selected')
    })

    it('does not touch the map while it is not ready', async () => {
      const t = setup()
      t.ready.value = false
      const before = [...t.order]
      t.order.push('src-late')
      t.stack.value++
      await nextTick()
      expect(t.order.slice(0, before.length)).toEqual(before)
      expect(t.order.at(-1)).toBe('src-late')
    })
  })

  it('stops terra-draw when its scope ends', () => {
    const t = setup()
    t.scope.stop()
    expect(t.engines[0].stopped).toBe(true)
  })

  it('changes the list without terra-draw before the style has loaded', () => {
    const t = setup(false)
    t.draw.setMode('polygon')
    t.draw.select('nothing')
    expect(t.draw.mode.value).toBe('polygon')
    t.ready.value = true
    expect(t.engines[0].mode).toBe('polygon') // applied when it starts
  })
})
