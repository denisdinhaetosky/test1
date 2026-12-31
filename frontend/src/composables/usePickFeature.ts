import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { computed, getCurrentScope, onScopeDispose, ref, watch, type Ref, type ShallowRef } from 'vue'
import { getVectorFeatures, type VectorFeatureItem } from '../lib/api'
import { DEFAULT_CAMERA_MOTION, fitOptions, type CameraMotion } from '../lib/cameraMotion'
import { REGION_COLOR, REGION_DASH, REGION_FIT, REGION_OUTLINE_WIDTH, REGION_SELECTED_FILL_OPACITY, REGION_SELECTED_OUTLINE_WIDTH, PICK_LAYER_IDS } from '../lib/drawStyle'
import { fidOfRendered, fillLayerOf, pickableLayers, selectionIsGone, type FeatureSelection } from '../lib/featurePick'
import type { DrawApi } from './useDraw'
import { raiseDrawLayers } from './useDraw'
import type { LayersApi } from './useLayers'

export type FeatureListState =
  | { layerId: null; status: 'idle'; items: VectorFeatureItem[] }
  | { layerId: string; status: 'loading' | 'ready' | 'error'; items: VectorFeatureItem[] }

export interface UsePickOptions {
  fetchFeatures?: (datasetId: string, signal?: AbortSignal) => Promise<VectorFeatureItem[]>
  /** How the camera moves to the feature (the Settings choice); read at each move. */
  motion?: Ref<CameraMotion>
}

const noFid = ['==', ['id'], -1]
const idFilter = (fid: number) => ['==', ['id'], fid] as never

/**
 * Picking one polygon of a vector layer as the region to analyse (CR-09 spec §7.3). The feature is identified by its
 * `fid` (the MapLibre feature id); the geometry is never read from the map, the server has the original.
 * The selection is shown by two layers on the vector layer's own source, filtered by id, kept above the overlays.
 * Because those layers use the source, they are removed as soon as the layer list changes in a way that drops the
 * selection, which happens before `useLayers` removes the source (the watcher is synchronous).
 */
export function usePickFeature(map: ShallowRef<MapLibreMap | null>, ready: Ref<boolean>, layersApi: LayersApi, draw: DrawApi, options: UsePickOptions = {}) {
  const fetchFeatures = options.fetchFeatures ?? getVectorFeatures
  const selection = ref<FeatureSelection | null>(null)
  const hoverFid = ref<number | null>(null)
  /** Layer whose polygons a click on the map picks from, while the picking mode is on. */
  const target = ref<string | null>(null)
  const featureList = ref<FeatureListState>({ layerId: null, status: 'idle', items: [] })
  let controller: AbortController | null = null
  let listening: MapLibreMap | null = null

  const picking = computed(() => draw.mode.value === 'pickFeature')
  const layers = computed(() => pickableLayers(layersApi.layers.value))
  const selectedItem = computed(() => {
    const s = selection.value
    if (!s || featureList.value.layerId !== s.layerId) return null
    return featureList.value.items.find((i) => i.fid === s.fid) ?? null
  })

  const layerOf = (id: string | null) => (id ? layersApi.layers.value.find((l) => l.id === id) : undefined)

  function removeLayers(instance: MapLibreMap | null): void {
    if (!instance) return
    for (const id of Object.values(PICK_LAYER_IDS)) if (instance.getLayer(id)) instance.removeLayer(id)
  }

  /** Makes the map layers match the selection and the hover. Safe to call at any time; does nothing before the style is ready. */
  function sync(): void {
    const instance = map.value
    if (!instance || !ready.value) return
    removeLayers(instance)
    const selected = layerOf(selection.value?.layerId ?? null)
    if (selection.value && selected && instance.getSource(selected.sourceId)) {
      const filter = idFilter(selection.value.fid)
      instance.addLayer({ id: PICK_LAYER_IDS.fill, type: 'fill', source: selected.sourceId, filter, paint: { 'fill-color': REGION_COLOR, 'fill-opacity': REGION_SELECTED_FILL_OPACITY } })
      instance.addLayer({ id: PICK_LAYER_IDS.outline, type: 'line', source: selected.sourceId, filter, paint: { 'line-color': REGION_COLOR, 'line-width': REGION_SELECTED_OUTLINE_WIDTH } })
    }
    const aim = layerOf(target.value)
    if (picking.value && aim && instance.getSource(aim.sourceId)) {
      instance.addLayer({
        id: PICK_LAYER_IDS.hover,
        type: 'line',
        source: aim.sourceId,
        filter: (hoverFid.value === null ? noFid : idFilter(hoverFid.value)) as never,
        paint: { 'line-color': REGION_COLOR, 'line-width': REGION_OUTLINE_WIDTH + 0.5, 'line-dasharray': REGION_DASH },
      })
    }
    raiseDrawLayers(instance)
  }

  function setHover(fid: number | null): void {
    if (hoverFid.value === fid) return
    hoverFid.value = fid
    const instance = map.value
    if (instance && ready.value && instance.getLayer(PICK_LAYER_IDS.hover)) {
      instance.setFilter(PICK_LAYER_IDS.hover, (fid === null ? noFid : idFilter(fid)) as never)
    }
  }

  function setCursor(value: string): void {
    const instance = map.value
    if (instance && ready.value) instance.getCanvas().style.cursor = value
  }

  function fidAt(event: MapMouseEvent): number | null {
    const aim = layerOf(target.value)
    const instance = map.value
    if (!aim || !instance || !instance.getLayer(fillLayerOf(aim.id))) return null
    return fidOfRendered(instance.queryRenderedFeatures(event.point, { layers: [fillLayerOf(aim.id)] }))
  }

  function onClick(event: MapMouseEvent): void {
    if (!picking.value || !target.value) return
    const fid = fidAt(event)
    if (fid === null) return
    select(target.value, fid)
    draw.setMode('idle')
  }

  function onMove(event: MapMouseEvent): void {
    if (!picking.value) return
    const fid = fidAt(event)
    setHover(fid)
    setCursor(fid === null ? 'crosshair' : 'pointer')
  }

  function listen(instance: MapLibreMap): void {
    if (listening === instance) return
    listening = instance
    instance.on('click', onClick)
    instance.on('mousemove', onMove)
  }

  /** Selects a feature of a layer (from the list, the `fid` field or a click). */
  function select(layerId: string, fid: number): void {
    if (!layers.value.some((l) => l.id === layerId)) return
    selection.value = { layerId, fid }
    sync()
  }

  function clear(): void {
    if (!selection.value) return
    selection.value = null
    sync()
  }

  /** Turns the picking mode on for a layer, or off when it is already on for it. */
  function togglePicking(layerId: string): void {
    if (picking.value && target.value === layerId) {
      draw.setMode('idle')
      return
    }
    if (!layers.value.some((l) => l.id === layerId)) return
    target.value = layerId
    draw.setMode('pickFeature')
  }

  /** Loads the polygons of a layer for the choice list; a request still running for another layer is cancelled. */
  async function loadFeatures(layerId: string): Promise<void> {
    const layer = layerOf(layerId)
    controller?.abort()
    if (!layer) {
      featureList.value = { layerId: null, status: 'idle', items: [] }
      return
    }
    const mine = new AbortController()
    controller = mine
    featureList.value = { layerId, status: 'loading', items: [] }
    try {
      const items = await fetchFeatures(layer.datasetId, mine.signal)
      if (controller === mine) featureList.value = { layerId, status: 'ready', items }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      if (controller === mine) featureList.value = { layerId, status: 'error', items: [] }
    }
  }

  // The layer list changes before the map is changed: drop a selection whose layer is gone or hidden, and with it the
  // map layers that use the source, then stop picking from a layer that cannot be picked from any more.
  watch(
    layersApi.layers,
    () => {
      if (selectionIsGone(selection.value, layersApi.layers.value)) {
        selection.value = null
        removeLayers(map.value)
      }
      if (target.value && !layers.value.some((l) => l.id === target.value)) {
        target.value = null
        if (draw.mode.value === 'pickFeature') draw.setMode('idle')
      }
      if (featureList.value.layerId && !layerOf(featureList.value.layerId)) {
        controller?.abort()
        featureList.value = { layerId: null, status: 'idle', items: [] }
      }
    },
    { flush: 'sync' },
  )

  // After useLayers has put the overlays back: add the selection layers again.
  watch(
    ready,
    (isReady) => {
      if (!isReady) return
      const instance = map.value
      if (instance) listen(instance)
      sync()
    },
    { flush: 'sync', immediate: true },
  )

  // Leaving the picking mode (button, Esc, other tool, other tab) clears the hover and the cursor.
  watch(picking, (on) => {
    if (!on) {
      hoverFid.value = null
      setCursor('')
    } else setCursor('crosshair')
    sync()
  })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      controller?.abort()
      listening?.off('click', onClick)
      listening?.off('mousemove', onMove)
    })
  }

  /** Moves the map to the selected feature, framed by its bbox from the feature list (BE-14). */
  function zoomToSelected(): void {
    const bbox = selectedItem.value?.bbox
    const instance = map.value
    if (!bbox || !instance) return
    instance.fitBounds(
      [
        [bbox[0], bbox[1]],
        [bbox[2], bbox[3]],
      ],
      fitOptions(options.motion?.value ?? DEFAULT_CAMERA_MOTION, REGION_FIT),
    )
  }

  return { selection, selectedItem, picking, pickTarget: target, pickable: layers, featureList, select, clear, togglePicking, loadFeatures, zoomToSelected }
}

export type PickApi = ReturnType<typeof usePickFeature>
