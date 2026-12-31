import type { GeoJSONSourceSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { getCurrentScope, onScopeDispose, ref, watch, type Ref, type ShallowRef } from 'vue'
import type { AnalysisZones, Ramp, RasterMetadata, RasterStats, RegionGeometry, VectorMetadata } from '../lib/api'
import { DEFAULT_CAMERA_MOTION, type CameraMotion } from '../lib/cameraMotion'
import {
  addLayer,
  layerIdOf,
  moveDown,
  moveUp,
  nextVectorColor,
  removeLayer,
  setErrorBySource,
  setOpacity,
  setResultStyle,
  setStyle,
  setVectorStyle,
  setVisible,
  type LogicalLayer,
} from '../lib/layerStack'
import { defaultStyle, tileUrlFor, type RasterStyle } from '../lib/rasterStyle'
import { defaultVectorStyle, type VectorStyle } from '../lib/vectorStyle'
import { colorAt } from '../lib/analysis'
import {
  defaultResultStyle,
  displayOf,
  geometryBbox,
  rampStops,
  resultFeatureCollection,
  uniqueResultName,
  zoneFillExpression,
  type ResultProperties,
  type ResultStyle,
} from '../lib/resultLayer'
import { createSourceHealth } from '../lib/sourceHealth'
import { rasterDefinition, resultDefinition, vectorDefinition, type LayerDefinition } from '../lib/layerStyles'
import {
  addToMap,
  applyOpacity,
  applyOrder,
  applyResultColor,
  applyStyle,
  applyVectorStyle,
  applySourceData,
  applyVisibility,
  removeFromMap,
  zoomToLayer,
} from '../map/layerSync'

/** Wait after the last style change before the map loads the new tiles (CR-07 spec §4.4). */
export const STYLE_DEBOUNCE_MS = 300

export const LAYER_ERROR_MESSAGE = 'Không tải được dữ liệu của layer này.'

/** Why a dataset was not added as a layer. */
export type AddResult = 'added' | 'existed' | 'not-displayable'

/** What a finished index computation gives the map (CR-10, spec §5). */
export interface ResultLayerInput {
  /** Raster and region of the computation (`resultLayerKey`): the same key updates the layer already on the map. */
  layerKey: string
  index: string
  /** Name before the ` (n)` that keeps result layer names apart. */
  name: string
  geometry: RegionGeometry
  /** Polygons by value band of the response (BE-16). */
  zones: AnalysisZones
  properties: ResultProperties
}

export interface UseLayersOptions {
  /** Colour ramps of the server, for the colours of result layers; empty while not loaded (RdYlGn copy of the code is used). */
  ramps?: Ref<Ramp[]>
  /** How the camera moves to a layer (the Settings choice); read at each move. Default: `DEFAULT_CAMERA_MOTION`. */
  motion?: Ref<CameraMotion>
}

/**
 * Layer state (panel order, visibility, opacity) and its synchronisation with the map.
 * The state changes at once; map calls wait until the style is loaded (`ready`). Every time `ready` turns true
 * again (a new basemap style replaced the old one together with all overlays) the whole state is added back.
 * Layers are never persisted: a reload starts with an empty list.
 */
export function useLayers(map: ShallowRef<MapLibreMap | null>, ready: Ref<boolean>, options: UseLayersOptions = {}) {
  const ramps = options.ramps ?? ref<Ramp[]>([])
  const layers = ref<LogicalLayer[]>([])
  // Definition of every layer in the list (by layer id), kept to add the overlays again after a basemap change.
  const definitions = new Map<string, LayerDefinition>()
  // Raster metadata and the last statistics of every raster layer: the tile URL of a style needs both.
  const metas = new Map<string, RasterMetadata>()
  const stats = new Map<string, RasterStats>()
  const styleTimers = new Map<string, ReturnType<typeof setTimeout>>()
  // Raster layers whose tiles are loading after a style change (until the map is idle or the source fails).
  const updating = ref(new Set<string>())
  // Numbers the result layers of the session (`result-1`…); never reused, so an id is never mistaken for another.
  let resultCounter = 0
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
  if (getCurrentScope()) {
    onScopeDispose(() => {
      clearTimeout(recheck)
      for (const timer of styleTimers.values()) clearTimeout(timer)
      styleTimers.clear()
    })
  }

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
      applyVectorStyle(instance, layer)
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
      const failed = layers.value.find((l) => l.sourceId === sourceId)
      if (failed) setUpdating(failed.id, false)
      layers.value = setErrorBySource(layers.value, sourceId, LAYER_ERROR_MESSAGE)
      checkRecovery()
    })
    // The map has drawn everything and no tile is loading: the new style is on screen.
    instance.on('idle', () => {
      if (updating.value.size > 0) updating.value = new Set()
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
    const definition = rasterDefinition(meta)
    // Stored before the layer appears in `layers`: a watcher on `layers` may read `metaOf` straight away.
    metas.set(definition.layer.id, meta)
    const result = insert({ ...definition, layer: { ...definition.layer, style: defaultStyle(meta) } })
    if (result !== 'added') metas.delete(definition.layer.id)
    return result
  }

  function addVector(meta: VectorMetadata): AddResult {
    if (layers.value.some((l) => l.id === layerIdOf('vector', meta.id))) return 'existed'
    return insert(vectorDefinition(meta, nextVectorColor(layers.value)))
  }

  /**
   * Adds the layer that shows a computed result, or replaces the result of the layer made for the same raster and
   * region when it is still on the map (CR-13, spec CR-10 §3 #5): the data, the result, the bounds and the geometry
   * type change (the region may have moved), the place, visibility, opacity, style and name stay.
   * The data stays in memory (`definitions`), so a new basemap gets the latest data back.
   */
  function addResult(input: ResultLayerInput): 'added' | 'updated' {
    const data = resultFeatureCollection(input.zones, input.geometry, input.properties)
    const result = { layerKey: input.layerKey, index: input.index, properties: input.properties }
    const existing = layers.value.find((l) => l.result?.layerKey === input.layerKey)
    if (existing) {
      const bounds = geometryBbox(input.geometry) ?? existing.bounds
      layers.value = layers.value.map((l) => (l.id === existing.id ? { ...l, result, bounds, geometryTypes: [input.geometry.type] } : l))
      const definition = definitions.get(existing.id)
      if (definition) definitions.set(existing.id, { ...definition, source: { ...(definition.source as GeoJSONSourceSpecification), data } })
      const instance = liveMap()
      if (instance) applySourceData(instance, existing, data)
      return 'updated'
    }
    resultCounter++
    const takenNames = layers.value.filter((l) => l.result).map((l) => l.name)
    const style = defaultResultStyle(input.index)
    const stops = rampStops(style.rampId, ramps.value)
    const { min, max } = displayOf(input.index)
    insert(
      resultDefinition({
        id: `result-${resultCounter}`,
        name: uniqueResultName(input.name, takenNames),
        bounds: geometryBbox(input.geometry) ?? [0, 0, 0, 0],
        geometryType: input.geometry.type,
        data,
        style,
        fillColor: zoneFillExpression(stops, min, max),
        swatchColor: colorAt(stops, 0.5),
        result,
      }),
    )
    return 'added'
  }

  /**
   * Changes the colour ramp or the fill opacity of a result layer at once (spec §7): paint only, no request. The
   * definition follows, so a new basemap gets the colours back.
   */
  function setLayerResultStyle(id: string, patch: Partial<ResultStyle>): void {
    if (!find(id)?.resultStyle) return
    layers.value = setResultStyle(layers.value, id, patch)
    const layer = find(id)!
    const style = layer.resultStyle!
    const { min, max } = displayOf(layer.result?.index ?? '')
    const stops = rampStops(style.rampId, ramps.value)
    const fillColor = zoneFillExpression(stops, min, max)
    layers.value = layers.value.map((l) => (l.id === id ? { ...l, color: colorAt(stops, 0.5) } : l))
    const definition = definitions.get(id)
    if (definition) {
      definitions.set(id, {
        ...definition,
        styleLayers: definition.styleLayers.map((s) =>
          s.id === `${id}-fill` && s.type === 'fill' ? { ...s, paint: { ...s.paint, 'fill-color': fillColor } } : s,
        ),
      } as LayerDefinition)
    }
    const instance = liveMap()
    if (instance) {
      applyResultColor(instance, layer, fillColor)
      applyOpacity(instance, layer) // the fill opacity of the style is part of it
    }
  }

  /** Back to the ramp of the index and the default fill opacity. */
  function resetLayerResultStyle(id: string): void {
    const index = find(id)?.result?.index
    if (index !== undefined) setLayerResultStyle(id, defaultResultStyle(index))
  }

  function remove(id: string): void {
    const layer = find(id)
    if (!layer) return
    layers.value = removeLayer(layers.value, id)
    definitions.delete(id)
    metas.delete(id)
    setUpdating(id, false)
    stats.delete(id)
    cancelStyleTimer(id)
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

  /** Changes colour, widths or radius of a vector layer at once: only paint properties change, no request. */
  function setLayerVectorStyle(id: string, patch: Partial<VectorStyle>): void {
    layers.value = setVectorStyle(layers.value, id, patch)
    const layer = find(id)
    const instance = liveMap()
    if (layer && instance) {
      applyVectorStyle(instance, layer)
      applyOpacity(instance, layer) // the fill opacity of the style is part of it
    }
  }

  /** Back to the colour the layer got when it was added, and the default widths. */
  function resetLayerVectorStyle(id: string): void {
    const layer = find(id)
    if (layer?.defaultColor) setLayerVectorStyle(id, defaultVectorStyle(layer.defaultColor))
  }

  function setUpdating(id: string, on: boolean): void {
    if (updating.value.has(id) === on) return
    const next = new Set(updating.value)
    if (on) next.add(id)
    else next.delete(id)
    updating.value = next
  }

  function cancelStyleTimer(id: string): void {
    clearTimeout(styleTimers.get(id))
    styleTimers.delete(id)
  }

  /** Makes the map load the tiles of the layer's current style. The definition is updated too, for `flush`. */
  function applyStyleNow(id: string): void {
    cancelStyleTimer(id)
    const layer = find(id)
    const meta = metas.get(id)
    const definition = definitions.get(id)
    if (!layer?.style || !meta || !definition) return
    const url = tileUrlFor(meta, layer.style, stats.get(id) ?? null)
    if (definition.source.type === 'raster') {
      definitions.set(id, { ...definition, source: { ...definition.source, tiles: [url] } })
    }
    const instance = liveMap()
    if (instance && applyStyle(instance, layer, url)) setUpdating(id, true)
  }

  /**
   * Stores the style of a raster layer at once (the panel shows it straight away) and lets the map follow after
   * `STYLE_DEBOUNCE_MS` without another change, so dragging a slider does not request tiles for every step.
   * `layerStats` are the statistics of the style's bands, when known (needed to draw Palette on a file without colormap).
   */
  function setLayerStyle(id: string, style: RasterStyle, layerStats?: RasterStats | null): void {
    if (!metas.has(id) || !find(id)) return
    if (layerStats) stats.set(id, layerStats)
    else if (layerStats === null) stats.delete(id)
    layers.value = setStyle(layers.value, id, style)
    cancelStyleTimer(id)
    styleTimers.set(id, setTimeout(() => applyStyleNow(id), STYLE_DEBOUNCE_MS))
  }

  /** Applies the style now, without waiting (end of a slider drag, a choice from a list). */
  function commitStyle(id: string): void {
    if (styleTimers.has(id)) applyStyleNow(id)
  }

  /** The camera does not depend on the style, so this runs while a basemap is still loading. */
  function zoomTo(id: string): void {
    const layer = find(id)
    const instance = map.value
    if (layer && instance) zoomToLayer(instance, layer, options.motion?.value ?? DEFAULT_CAMERA_MOTION)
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
    addResult,
    remove,
    moveUp: (id: string) => reorder(moveUp(layers.value, id)),
    moveDown: (id: string) => reorder(moveDown(layers.value, id)),
    setVisible: setLayerVisible,
    setOpacity: setLayerOpacity,
    setStyle: setLayerStyle,
    setVectorStyle: setLayerVectorStyle,
    resetVectorStyle: resetLayerVectorStyle,
    setResultStyle: setLayerResultStyle,
    resetResultStyle: resetLayerResultStyle,
    updating,
    metaOf: (id: string) => metas.get(id),
    commitStyle,
    zoomTo,
  }
}

export type LayersApi = ReturnType<typeof useLayers>
