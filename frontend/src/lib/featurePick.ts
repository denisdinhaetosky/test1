import type { VectorFeatureItem } from './api'
import type { LogicalLayer } from './layerStack'

/** A list of at most this many features is offered as a choice list; more than that needs the `fid` to be typed (spec §7.3). */
export const FEATURE_LIST_LIMIT = 1000

export interface FeatureSelection {
  /** Id of the logical layer (`layer-vector-…`) the feature belongs to. */
  layerId: string
  fid: number
}

/** Layers that can give a region: visible vector layers that hold a Polygon or MultiPolygon. Result layers (CR-10) have no dataset on the server, so they are left out. */
export function pickableLayers(layers: LogicalLayer[]): LogicalLayer[] {
  return layers.filter((l) => l.kind === 'vector' && !l.result && l.visible && (l.geometryTypes ?? []).some((t) => t === 'Polygon' || t === 'MultiPolygon'))
}

/** The selection is dropped when its layer was removed or hidden (spec §7.3). */
export function selectionIsGone(selection: FeatureSelection | null, layers: LogicalLayer[]): boolean {
  if (!selection) return false
  return !pickableLayers(layers).some((l) => l.id === selection.layerId)
}

export const listMode = (count: number): 'select' | 'input' => (count <= FEATURE_LIST_LIMIT ? 'select' : 'input')

/** Text of a choice: the label with its `fid`, or "Feature n" when the dataset gives no name. */
export function featureOptionLabel(item: Pick<VectorFeatureItem, 'fid' | 'label'>): string {
  return item.label ? `${item.label} (fid ${item.fid})` : `Feature ${item.fid} (không có tên)`
}

export type FidParse = { ok: true; fid: number } | { ok: false; error: 'empty' | 'not-integer' | 'missing' }

/** Reads a typed `fid` and checks that the layer has it. */
export function parseFid(text: string, items: Pick<VectorFeatureItem, 'fid'>[]): FidParse {
  const trimmed = text.trim()
  if (trimmed === '') return { ok: false, error: 'empty' }
  if (!/^\d+$/.test(trimmed)) return { ok: false, error: 'not-integer' }
  const fid = Number(trimmed)
  if (!Number.isSafeInteger(fid)) return { ok: false, error: 'not-integer' }
  return items.some((i) => i.fid === fid) ? { ok: true, fid } : { ok: false, error: 'missing' }
}

/** The `fid` of the first rendered feature that has a valid one (MapLibre gives `feature.id`; no `generateId`). */
export function fidOfRendered(features: { id?: string | number }[]): number | null {
  for (const f of features) if (typeof f.id === 'number' && Number.isSafeInteger(f.id) && f.id >= 0) return f.id
  return null
}

/** Style-layer id of the polygon fill of a vector layer: where a click is looked up. */
export const fillLayerOf = (layerId: string): string => `${layerId}-fill`
