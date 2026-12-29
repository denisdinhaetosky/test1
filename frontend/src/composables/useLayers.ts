import type { Map as MapLibreMap } from 'maplibre-gl'
import { getCurrentScope, onScopeDispose, ref, watch, type Ref, type ShallowRef } from 'vue'
import type { RasterMetadata, VectorMetadata } from '../lib/api'
import {
  addLayer,
  layerIdOf,
  moveDown,
  moveUp,
  nextVectorColor,
  removeLayer,
  setErrorBySource,
  setOpacity,
  setVisible,
  type LogicalLayer,
} from '../lib/layerStack'
import { createSourceHealth } from '../lib/sourceHealth'
import { rasterDefinition, vectorDefinition, type LayerDefinition } from '../lib/layerStyles'
import { addToMap, applyOpacity, applyOrder, applyVisibility, removeFromMap, zoomToLayer } from '../map/layerSync'

export const LAYER_ERROR_MESSAGE = 'Không tải được dữ liệu của layer này.'

/** Why a dataset was not added as a layer. */
export type AddResult = 'added' | 'existed' | 'not-displayable'

/**
 * Layer state (panel order, visibility, opacity) and its synchronisation with the map.
 * The state changes at once; map calls wait until the style is loaded (`ready`). Every time `ready` turns true
 * again (a new basemap style replaced the old one together with all overlays) the whole state is added back.
 * Layers are never persisted: a reload starts with an empty list.
 */
export function useLayers(map: ShallowRef<MapLibreMap | null>, ready: Ref<boolean>) {
  const layers = ref<LogicalLayer[]>([])
  // Definition of every layer in the list (by layer id), kept to add the overlays again after a basemap change.
  const definitions = new Map<string, LayerDefinition>()
  let listening: MapLibreMap | null = null
  const health = createSourceHealth()
  let recheck: ReturnType<typeof setTimeout> | undefined

  /** Clears the error of sources that recovered, and looks again when the next one could have. */
  function checkRecovery(): void {
    for (const sourceId of health.recovered()) layers.value = setErrorBySource(layers.value, sourceId, undefined)
    clearTimeout(recheck)
    const wait = health.nextCheckIn()
    if (wait !== null) recheck = setTimeout(checkRecovery, wait + 1)
  }
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(recheck))

  function liveMap(): MapLibreMap | null {
    return ready.value ? map.value : null
  }

  function find(id: string): LogicalLayer | undefined {
    return layers.value.find((l) => l.id === id)
  }

  /** Brings the map in line with the state: adds missing overlays, applies visibility and opacity, then the order. */
  function flush(): void {
    const instance = liveMap()
    if (!instance) return
    listen(instance)
    for (const layer of layers.value) {
      const definition = definitions.get(layer.id)
      if (!definition) continue
      addToMap(instance, definition)
      // The definition has the defaults; visibility and opacity may have changed since.
      applyVisibility(instance, layer)
      applyOpacity(instance, layer)
    }
    applyOrder(instance, layers.value)
  }

  /** Overlay source errors go to the layer, never to the basemap banner. */
  function listen(instance: MapLibreMap): void {
    if (listening === instance) return
    listening = instance
    instance.on('error', (event) => {
      const sourceId = (event as unknown as { sourceId?: string }).sourceId
      if (!sourceId) return
      health.fail(sourceId)
      layers.value = setErrorBySource(layers.value, sourceId, LAYER_ERROR_MESSAGE)
      checkRecovery()
    })
    instance.on('sourcedata', (event) => {
      // A tile that loads is the sign of recovery. Source-level events are no use: a failed source also reports
      // 'content'/'visibility' as loaded, and later tile loads carry no sourceDataType at all.
      if (!event.sourceId || event.tile?.state !== 'loaded') return
      health.loaded(event.sourceId)
      checkRecovery()
    })
  }

  function insert(definition: LayerDefinition): AddResult {
    const result = addLayer(layers.value, definition.layer)
    if (result.existed) return 'existed'
    layers.value = result.layers
    definitions.set(definition.layer.id, definition)
    flush()
    return 'added'
  }

  function addRaster(meta: RasterMetadata): AddResult {
    if (layers.value.some((l) => l.id === layerIdOf('raster', meta.id))) return 'existed'
    if (!meta.mapDisplayable || !meta.map) return 'not-displayable'
    return insert(rasterDefinition(meta))
  }

  function addVector(meta: VectorMetadata): AddResult {
    if (layers.value.some((l) => l.id === layerIdOf('vector', meta.id))) return 'existed'
    return insert(vectorDefinition(meta, nextVectorColor(layers.value)))
  }

  function remove(id: string): void {
    const layer = find(id)
    if (!layer) return
    layers.value = removeLayer(layers.value, id)
    definitions.delete(id)
    health.forget(layer.sourceId)
    checkRecovery()
    const instance = liveMap()
    if (instance) removeFromMap(instance, layer)
  }

  function reorder(next: LogicalLayer[]): void {
    layers.value = next
    const instance = liveMap()
    if (instance) applyOrder(instance, next)
  }

  function setLayerVisible(id: string, visible: boolean): void {
    layers.value = setVisible(layers.value, id, visible)
    const layer = find(id)
    const instance = liveMap()
    if (layer && instance) applyVisibility(instance, layer)
  }

  function setLayerOpacity(id: string, opacity: number): void {
    layers.value = setOpacity(layers.value, id, opacity)
    const layer = find(id)
    const instance = liveMap()
    if (layer && instance) applyOpacity(instance, layer)
  }

  /** The camera does not depend on the style, so this runs while a basemap is still loading. */
  function zoomTo(id: string): void {
    const layer = find(id)
    const instance = map.value
    if (layer && instance) zoomToLayer(instance, layer)
  }

  // Synchronous: the overlays must be back in the same tick as the new style, also when the style changed twice quickly.
  watch(
    ready,
    (isReady) => {
      if (isReady) flush()
    },
    { flush: 'sync' },
  )

  return {
    layers,
    addRaster,
    addVector,
    remove,
    moveUp: (id: string) => reorder(moveUp(layers.value, id)),
    moveDown: (id: string) => reorder(moveDown(layers.value, id)),
    setVisible: setLayerVisible,
    setOpacity: setLayerOpacity,
    zoomTo,
  }
}

export type LayersApi = ReturnType<typeof useLayers>
