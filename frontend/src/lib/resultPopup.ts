/**
 * Pure logic of the popup that opens on a click on a result layer (FE-35, CR-10 spec §8.3): which layers answer a
 * click, the request for one of them, what each state of an item says. No Vue, no MapLibre.
 */
import { formatIndex, formatPercent } from './analysis'
import type { BandScaling, PixelRequest, PixelResponse } from './api'
import type { DrawMode } from './drawRegions'
import type { LogicalLayer, ResultInfo } from './layerStack'
import {
  PIXEL_ERROR_TEXT,
  PIXEL_ERROR_TITLE,
  PIXEL_ESTIMATED_NOTE,
  PIXEL_OUT_OF_RANGE,
  PIXEL_STATUS_TEXT,
  zoneText,
} from './resultMessages'

export interface LngLat {
  lng: number
  lat: number
}

/** A world copy of the map gives a longitude outside −180…180 that the server does not take. */
export function wrapLng(lng: number): number {
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
  return wrapped === -180 && lng > 0 ? 180 : wrapped
}

/** The popup opens only when no drawing or picking tool is on (one interactive mode at a time). */
export const popupAllowed = (mode: DrawMode): boolean => mode === 'idle'

/** Style layer that takes the clicks of a result layer: the region, also where the pixels have no data. */
export const hitLayerOf = (layerId: string): string => `${layerId}-hit`

/** Result layers that can answer a click: the visible ones. */
export const answeringLayers = (layers: LogicalLayer[]): LogicalLayer[] => layers.filter((l) => l.result && l.visible)

/**
 * The layers to list for a click, top to bottom: `hitIds` are the style layers the map found under the point.
 * The order is the order of the layer list, not the order of the query.
 */
export function layersAtClick(layers: LogicalLayer[], hitIds: Iterable<string>): LogicalLayer[] {
  const hit = new Set(hitIds)
  return answeringLayers(layers).filter((l) => hit.has(hitLayerOf(l.id)))
}

/** Ids of the items that are still shown after the layer list changed: a removed or hidden layer drops out. */
export const stillShown = (ids: string[], layers: LogicalLayer[]): string[] => {
  const live = new Set(answeringLayers(layers).map((l) => l.id))
  return ids.filter((id) => live.has(id))
}

/**
 * Request for the pixel under `point`, from the stored properties of the result: the same bands and, for a band the
 * user overrode, the same scale/offset (spec §6.3). The longitude is wrapped to −180…180.
 */
export function pixelRequest(properties: ResultInfo['properties'], point: LngLat): PixelRequest | null {
  const num = (key: string): number | null => (typeof properties[key] === 'number' ? (properties[key] as number) : null)
  const red = num('bandRed')
  const nir = num('bandNir')
  if (red === null || nir === null) return null
  const scaling: NonNullable<PixelRequest['scaling']> = {}
  for (const [band, suffix] of [['red', 'Red'], ['nir', 'Nir']] as const) {
    const scale = num(`scale${suffix}`)
    const offset = num(`offset${suffix}`)
    if (properties[`scaleSource${suffix}`] === 'override' && scale !== null && offset !== null) {
      scaling[band] = { scale, offset } satisfies BandScaling
    }
  }
  const body: PixelRequest = { index: 'ndvi', bands: { red, nir }, point: { lon: wrapLng(point.lng), lat: point.lat } }
  if (scaling.red || scaling.nir) body.scaling = scaling
  return body
}

/** State of the pixel value of one item. */
export type PixelState =
  | { status: 'loading' }
  | { status: 'ok'; response: PixelResponse }
  | { status: 'nodata' | 'zeroDenominator' | 'outsideRaster' }
  | { status: 'error'; code: string }

export function stateOfResponse(response: PixelResponse): PixelState {
  if (response.status === 'ok' && typeof response.value === 'number' && response.zone) return { status: 'ok', response }
  if (response.status === 'ok') return { status: 'error', code: 'INTERNAL_ERROR' }
  return { status: response.status }
}

/** "dải 0,5 đến 0,6" for the zone of a pixel. */
export const zoneLabel = (zone: { min: number; max: number }): string => zoneText(formatPercent(zone.min), formatPercent(zone.max))

export interface PixelView {
  kind: 'loading' | 'value' | 'text' | 'error'
  /** Value as shown, "0,27" (kind `value`). */
  value?: string
  zone?: string
  /** `zone.mid`, to take the colour from the ramp (kind `value`). */
  mid?: number
  /** Sentence of a `text` or `error` state. */
  text?: string
  note?: string
  /** Notes under a value (estimated zone grid, value outside the range of the index). */
  notes?: string[]
}

/** What the box of the pixel value shows for a state; `estimated` is the zone grid being coarser than the file. */
export function pixelView(state: PixelState, estimated: boolean): PixelView {
  switch (state.status) {
    case 'loading':
      return { kind: 'loading' }
    case 'ok': {
      const { value, zone, outOfRange } = state.response
      const notes: string[] = []
      if (outOfRange) notes.push(PIXEL_OUT_OF_RANGE)
      if (estimated) notes.push(PIXEL_ESTIMATED_NOTE)
      return {
        kind: 'value',
        value: formatIndex(value as number),
        zone: zoneLabel(zone as { min: number; max: number }),
        mid: (zone as { mid: number }).mid,
        notes,
      }
    }
    case 'error':
      return { kind: 'error', text: PIXEL_ERROR_TITLE, note: PIXEL_ERROR_TEXT[state.code] }
    default:
      return { kind: 'text', text: PIXEL_STATUS_TEXT[state.status].text, note: PIXEL_STATUS_TEXT[state.status].note }
  }
}
