import type { Map as MapLibreMap } from 'maplibre-gl'
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
} from 'terra-draw'
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter'
import { computed, getCurrentScope, onScopeDispose, ref, watch, type Ref, type ShallowRef } from 'vue'
import {
  hasDraft,
  initialDrawState,
  reconcile,
  removeRegion,
  selectRegion,
  withMode,
  type DrawMode,
  type DrawRegion,
  type DrawState,
  type SnapshotFeature,
} from '../lib/drawRegions'
import { DEFAULT_CAMERA_MOTION, fitOptions, type CameraMotion } from '../lib/cameraMotion'
import { DRAW_SELECT_STYLES, DRAW_SHAPE_STYLES, OUTLINE_DASH_EXPRESSION, REGION_FIT, TOP_LAYER_IDS } from '../lib/drawStyle'

/** Names of the terra-draw modes. `view` selects a region by click but does not change it; `edit` moves vertices. */
export const DRAW_MODES = { polygon: 'polygon', rectangle: 'rectangle', view: 'view', edit: 'edit', off: 'static' } as const

/** The part of a TerraDraw instance this module uses (so tests can give a small fake). */
export interface DrawEngine {
  start(): void
  stop(): void
  on(event: 'select' | 'deselect', handler: (id: string | number) => void): void
  on(event: 'finish', handler: (id: string | number, context: { action?: string }) => void): void
  on(event: 'change', handler: (ids: (string | number)[], type: string) => void): void
  setMode(mode: string): void
  getSnapshot(): SnapshotFeature[]
  addFeatures(features: { id: string; type: 'Feature'; geometry: unknown; properties: Record<string, unknown> }[]): unknown
  removeFeatures(ids: string[]): void
  selectFeature(id: string, mode?: string): void
  deselectFeature(id: string): void
}

export type DrawEngineFactory = (map: MapLibreMap) => DrawEngine

export const MODE_OF: Record<DrawMode, string> = {
  idle: DRAW_MODES.view,
  rectangle: DRAW_MODES.rectangle,
  polygon: DRAW_MODES.polygon,
  edit: DRAW_MODES.edit,
  // A later task (FE-27) listens to map clicks itself; terra-draw must not react to them.
  pickFeature: DRAW_MODES.off,
}

const EDITABLE = { draggable: true, coordinates: { midpoints: true, draggable: true, deletable: true } }

/** The real engine: polygon (no self-intersection), rectangle, and two select modes, with the CR-09 styles. */
export function createTerraDraw(map: MapLibreMap): DrawEngine {
  const validation = (feature: unknown) => ValidateNotSelfIntersecting(feature as never)
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map }),
    modes: [
      new TerraDrawPolygonMode({ styles: DRAW_SHAPE_STYLES, validation }),
      new TerraDrawRectangleMode({ styles: DRAW_SHAPE_STYLES }),
      new TerraDrawSelectMode({
        modeName: DRAW_MODES.view,
        styles: DRAW_SELECT_STYLES,
        flags: { polygon: { feature: {} }, rectangle: { feature: {} } },
      }),
      new TerraDrawSelectMode({
        modeName: DRAW_MODES.edit,
        styles: DRAW_SELECT_STYLES,
        flags: {
          polygon: { feature: { ...EDITABLE, validation } },
          rectangle: { feature: { draggable: true, coordinates: { resizable: 'opposite' } } },
        },
      }),
    ],
  })
  return draw as unknown as DrawEngine
}

/**
 * Puts the layers that stay on top above every overlay again: the picked feature (FE-27), then the drawing layers
 * (SH-04: `moveLayer` without `beforeId` keeps their order).
 */
export function raiseDrawLayers(map: MapLibreMap): void {
  for (const id of TOP_LAYER_IDS) if (map.getLayer(id)) map.moveLayer(id)
}

/** Makes the outline dashed for regions that are not selected. The paint property lives as long as the layer. */
function styleOutline(map: MapLibreMap): void {
  if (map.getLayer('td-polygon-outline')) map.setPaintProperty('td-polygon-outline', 'line-dasharray', OUTLINE_DASH_EXPRESSION as never)
}

export interface UseDrawOptions {
  /** Changes whenever overlays are added, removed or reordered: the drawing layers are raised after it. */
  stack?: Ref<unknown>
  /** An unfinished polygon was dropped because the basemap changed (spec §3 #14). */
  onDraftDiscarded?: () => void
  factory?: DrawEngineFactory
  /** How the camera moves to a region (the Settings choice); read at each move. */
  motion?: Ref<CameraMotion>
}

/**
 * Regions drawn on the map. The list of regions here is the source of truth; terra-draw only draws and edits them.
 * While `ready` is false (a basemap change removes every source and layer, terra-draw's included) the regions are
 * kept here, terra-draw is stopped, and when `ready` turns true a new instance is started and the regions are
 * added back with their ids, then the mode and the selection are restored. An unfinished polygon is lost.
 */
export function useDraw(map: ShallowRef<MapLibreMap | null>, ready: Ref<boolean>, options: UseDrawOptions = {}) {
  const state = ref<DrawState>(initialDrawState())
  const factory = options.factory ?? createTerraDraw
  let engine: DrawEngine | null = null
  // True while this module changes terra-draw itself: its events then must not change the state again.
  let applying = false

  const regions = computed(() => state.value.regions)
  const selectedId = computed(() => state.value.selectedId)
  const selected = computed<DrawRegion | null>(() => state.value.regions.find((r) => r.id === state.value.selectedId) ?? null)
  const mode = computed(() => state.value.mode)

  function guarded(action: () => void): void {
    const before = applying
    applying = true
    try {
      action()
    } finally {
      applying = before
    }
  }

  function raise(): void {
    const instance = map.value
    if (engine && instance && ready.value) {
      raiseDrawLayers(instance)
      styleOutline(instance)
    }
  }

  /** Reads terra-draw's regions into the state (vertex moved, region deleted with the Delete key, region drawn). */
  function readSnapshot(): void {
    if (!engine) return
    state.value = reconcile(state.value, engine.getSnapshot())
  }

  function applyMode(): void {
    if (!engine) return
    guarded(() => engine!.setMode(MODE_OF[state.value.mode]))
  }

  function applySelection(): void {
    const id = state.value.selectedId
    if (!engine || id === null || (state.value.mode !== 'idle' && state.value.mode !== 'edit')) return
    guarded(() => engine!.selectFeature(id, MODE_OF[state.value.mode]))
  }

  function bind(instance: DrawEngine): void {
    instance.on('select', (id) => {
      if (applying) return
      state.value = selectRegion(state.value, String(id))
    })
    instance.on('deselect', () => {
      if (applying) return
      // A deselect also follows the Delete key; the snapshot tells whether the region is gone.
      state.value = { ...state.value, selectedId: null }
      readSnapshot()
    })
    instance.on('finish', (id, context) => {
      if (applying) return
      readSnapshot()
      // After a drawing the new region is selected and the tool is off: a double-click finish leaves a stray
      // polygon in the drawing mode (SH-04), and the user can pick the tool again for the next region.
      if (context?.action === 'draw') {
        const created = state.value.regions.find((r) => r.id === String(id))
        state.value = withMode(created ? selectRegion(state.value, created.id) : state.value, 'idle')
        applyMode()
        applySelection()
      }
    })
    instance.on('change', (_ids, type) => {
      if (applying) return
      if (type === 'delete') readSnapshot()
    })
  }

  function start(): void {
    const instance = map.value
    if (!instance || !ready.value || engine) return
    const created = factory(instance)
    bind(created)
    created.start()
    engine = created
    guarded(() => {
      created.addFeatures(
        state.value.regions.map((r) => ({ id: r.id, type: 'Feature' as const, geometry: r.geometry, properties: { mode: r.kind } })),
      )
    })
    applyMode()
    applySelection()
    raise()
  }

  function stop(): void {
    if (!engine) return
    const leaving = engine
    engine = null
    let draft = false
    try {
      draft = hasDraft(leaving.getSnapshot())
      state.value = reconcile(state.value, leaving.getSnapshot())
    } catch {
      // The instance is already unusable (the map was removed): the regions in the state are the truth.
    }
    try {
      guarded(() => leaving.stop())
    } catch {
      // Stopping a removed map can throw; there is nothing left to clean up.
    }
    if (draft) options.onDraftDiscarded?.()
  }

  // Synchronous like useLayers' watcher: `stop` must run before `setStyle`, and `start` after the overlays are back.
  watch(
    ready,
    (isReady) => {
      if (isReady) start()
      else stop()
    },
    { flush: 'sync' },
  )
  if (options.stack) watch(options.stack, raise, { flush: 'post' })
  if (getCurrentScope()) onScopeDispose(stop)

  function setMode(next: DrawMode): void {
    if (state.value.mode === next) return
    state.value = withMode(state.value, next)
    applyMode()
    applySelection()
  }

  /** Selects a region (null: none). A drawing tool in use is left, as the region list can be used at any time. */
  function select(id: string | null): void {
    if (id !== null && !state.value.regions.some((r) => r.id === id)) return
    if (id !== null && (state.value.mode === 'rectangle' || state.value.mode === 'polygon' || state.value.mode === 'pickFeature')) {
      state.value = withMode(state.value, 'idle')
      applyMode()
    }
    const previous = state.value.selectedId
    state.value = selectRegion(state.value, id)
    if (!engine) return
    if (id === null && previous !== null) guarded(() => engine!.deselectFeature(previous))
    else applySelection()
  }

  /** Removes the selected region. Returns its id, or null when nothing is selected. */
  function removeSelected(): string | null {
    const id = state.value.selectedId
    if (id === null) return null
    if (engine) guarded(() => engine!.removeFeatures([id]))
    state.value = removeRegion(state.value, id)
    return id
  }

  /** Moves the map to a drawn region. */
  function zoomTo(id: string): void {
    const region = state.value.regions.find((r) => r.id === id)
    const instance = map.value
    if (!region || !instance) return
    const points = region.geometry.coordinates.flat()
    const lons = points.map((p) => p[0])
    const lats = points.map((p) => p[1])
    instance.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      fitOptions(options.motion?.value ?? DEFAULT_CAMERA_MOTION, REGION_FIT),
    )
  }

  return { state, regions, selectedId, selected, mode, setMode, select, removeSelected, zoomTo }
}

export type DrawApi = ReturnType<typeof useDraw>
