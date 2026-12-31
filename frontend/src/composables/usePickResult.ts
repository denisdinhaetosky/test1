import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { computed, getCurrentScope, onScopeDispose, ref, watch, type Ref, type ShallowRef } from 'vue'
import { analysePixel, ApiError, type PixelRequest, type PixelResponse } from '../lib/api'
import type { LogicalLayer } from '../lib/layerStack'
import {
  hitLayerOf,
  layersAtClick,
  pixelRequest,
  popupAllowed,
  stateOfResponse,
  stillShown,
  type LngLat,
  type PixelState,
} from '../lib/resultPopup'
import type { DrawApi } from './useDraw'
import type { LayersApi } from './useLayers'

export interface PopupItem {
  layerId: string
  state: PixelState
  /** The result the layer had when the item was listed: a new computation for the same region replaces it (CR-13). */
  result: LogicalLayer['result']
}

/** An item with its layer, as the popup shows it. */
export interface PopupEntry {
  layer: LogicalLayer
  state: PixelState
}

export interface UsePickResultOptions {
  readPixel?: (rasterId: string, body: PixelRequest, signal?: AbortSignal) => Promise<PixelResponse>
}

/**
 * The popup of a click on a result layer (CR-10 spec §8.3). A click lists every visible result layer under the point,
 * top to bottom, and asks the server for the value of the pixel under the point for each of them (one request per
 * item, cancelled when the popup closes or another click comes). It works only while no drawing or picking tool is on.
 * The popup is anchored to the clicked point: `screen` follows the map.
 */
export function usePickResult(map: ShallowRef<MapLibreMap | null>, ready: Ref<boolean>, layersApi: LayersApi, draw: DrawApi, options: UsePickResultOptions = {}) {
  const readPixel = options.readPixel ?? analysePixel
  const point = ref<LngLat | null>(null)
  const screen = ref<{ x: number; y: number } | null>(null)
  const items = ref<PopupItem[]>([])
  const controllers = new Map<string, AbortController>()
  let listening: MapLibreMap | null = null
  let cursorSet = false
  // The click that ends a drawing or picks a feature turns the tool off while it is handled: only a click that began
  // with no tool on is a click on a result.
  let allowedAtPress = false

  const open = computed(() => point.value !== null && items.value.length > 0)
  /** The items whose layer is still on the map, top to bottom. */
  const entries = computed<PopupEntry[]>(() =>
    items.value.flatMap((item) => {
      const layer = layersApi.layers.value.find((l) => l.id === item.layerId)
      return layer?.result ? [{ layer, state: item.state }] : []
    }),
  )
  const layerOf = (id: string): LogicalLayer | undefined => layersApi.layers.value.find((l) => l.id === id)

  function setItem(layerId: string, state: PixelState): void {
    items.value = items.value.map((item) => (item.layerId === layerId ? { ...item, state } : item))
  }

  function cancel(layerId?: string): void {
    for (const [id, controller] of controllers) {
      if (layerId !== undefined && id !== layerId) continue
      controller.abort()
      controllers.delete(id)
    }
  }

  function close(): void {
    cancel()
    point.value = null
    screen.value = null
    items.value = []
  }

  async function load(layerId: string): Promise<void> {
    const layer = layerOf(layerId)
    const at = point.value
    const body = layer?.result && at ? pixelRequest(layer.result.properties, at) : null
    const rasterId = layer?.result?.properties.rasterId
    if (!body || typeof rasterId !== 'string') {
      setItem(layerId, { status: 'error', code: 'INVALID_ANALYSIS_PARAMS' })
      return
    }
    cancel(layerId)
    const mine = new AbortController()
    controllers.set(layerId, mine)
    setItem(layerId, { status: 'loading' })
    try {
      const response = await readPixel(rasterId, body, mine.signal)
      if (controllers.get(layerId) === mine) setItem(layerId, stateOfResponse(response))
    } catch (error) {
      if (mine.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return
      if (controllers.get(layerId) === mine) setItem(layerId, { status: 'error', code: error instanceof ApiError ? error.code : 'NETWORK_ERROR' })
    } finally {
      if (controllers.get(layerId) === mine) controllers.delete(layerId)
    }
  }

  function resultHits(instance: MapLibreMap, event: MapMouseEvent): LogicalLayer[] {
    const hitLayers = layersApi.layers.value.filter((l) => l.result && l.visible && instance.getLayer(hitLayerOf(l.id))).map((l) => hitLayerOf(l.id))
    if (hitLayers.length === 0) return []
    const features = instance.queryRenderedFeatures(event.point, { layers: hitLayers })
    return layersAtClick(layersApi.layers.value, features.map((f) => f.layer.id))
  }

  function placeAnchor(): void {
    const instance = map.value
    if (!instance || !point.value) return
    const p = instance.project([point.value.lng, point.value.lat])
    screen.value = { x: p.x, y: p.y }
  }

  function onPress(): void {
    allowedAtPress = popupAllowed(draw.mode.value)
  }

  function onClick(event: MapMouseEvent): void {
    const instance = map.value
    if (!instance) return
    if (!allowedAtPress || !popupAllowed(draw.mode.value)) return
    const found = resultHits(instance, event)
    if (found.length === 0) {
      close()
      return
    }
    cancel()
    // The longitude of the click can be outside −180…180 on a world copy; the anchor keeps it, the request wraps it.
    point.value = { lng: event.lngLat.lng, lat: event.lngLat.lat }
    items.value = found.map((l) => ({ layerId: l.id, state: { status: 'loading' }, result: l.result }))
    placeAnchor()
    for (const l of found) void load(l.id)
  }

  function setCursor(value: string): void {
    const instance = map.value
    if (instance && ready.value) instance.getCanvas().style.cursor = value
  }

  function onMove(event: MapMouseEvent): void {
    const instance = map.value
    if (!instance) return
    const over = popupAllowed(draw.mode.value) && resultHits(instance, event).length > 0
    if (over) {
      setCursor('pointer')
      cursorSet = true
    } else if (cursorSet) {
      setCursor('')
      cursorSet = false
    }
  }

  /** Esc closes the popup, unless another dialog, menu or list owns the key (the popup itself is a dialog). */
  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || !open.value) return
    const target = event.target instanceof Element ? event.target : null
    const overlay = target?.closest('[role="dialog"], [role="menu"], [role="listbox"]')
    if (overlay && !overlay.hasAttribute('data-result-popup')) return
    close()
  }

  function listen(instance: MapLibreMap): void {
    if (listening === instance) return
    listening = instance
    instance.on('mousedown', onPress)
    instance.on('touchstart', onPress)
    instance.on('click', onClick)
    instance.on('mousemove', onMove)
    instance.on('move', placeAnchor)
  }

  /** Reads the value of one item again (the Thử lại button). */
  function retry(layerId: string): void {
    if (items.value.some((i) => i.layerId === layerId)) void load(layerId)
  }

  watch(
    ready,
    (isReady) => {
      if (!isReady) {
        close()
        return
      }
      const instance = map.value
      if (instance) listen(instance)
    },
    { flush: 'sync', immediate: true },
  )

  // A tool turned on: the popup closes and the cursor belongs to the tool again.
  watch(draw.mode, (mode) => {
    if (popupAllowed(mode)) return
    close()
    cursorSet = false
  })

  // A removed or hidden layer leaves the popup, and so does a layer whose result was replaced (the value shown would be
  // the old one); with no item left it closes.
  watch(
    layersApi.layers,
    (layers) => {
      if (items.value.length === 0) return
      const shown = stillShown(items.value.map((i) => i.layerId), layers)
      const keep = shown.filter((id) => layers.find((l) => l.id === id)?.result === items.value.find((i) => i.layerId === id)?.result)
      if (keep.length === items.value.length) return
      for (const item of items.value) if (!keep.includes(item.layerId)) cancel(item.layerId)
      items.value = items.value.filter((i) => keep.includes(i.layerId))
      if (items.value.length === 0) close()
    },
    { flush: 'sync' },
  )

  if (typeof window !== 'undefined') window.addEventListener('keydown', onKeydown)
  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeydown)
      cancel()
      listening?.off('mousedown', onPress)
      listening?.off('touchstart', onPress)
      listening?.off('click', onClick)
      listening?.off('mousemove', onMove)
      listening?.off('move', placeAnchor)
    })
  }

  return { open, point, screen, items, entries, close, retry }
}

export type PickResultApi = ReturnType<typeof usePickResult>
