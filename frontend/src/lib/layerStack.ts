/**
 * Pure state of the map layer list (CR-04). No Vue, no MapLibre: every function returns a new array.
 * `layers[0]` is the TOP layer, like the panel.
 */

import type { RasterStyle } from './rasterStyle'

export type LayerKind = 'raster' | 'vector'
export type Bounds = [number, number, number, number]

export interface LogicalLayer {
  id: string
  datasetId: string
  kind: LayerKind
  /** File name shown in the panel. */
  name: string
  sourceId: string
  /** MapLibre style-layer IDs of this dataset, bottom to top. */
  styleLayerIds: string[]
  visible: boolean
  opacity: number
  /** WGS84 [west, south, east, north]. */
  bounds: Bounds
  /** Raster only: highest zoom with real data. */
  maxZoom?: number
  /** Vector only. */
  color?: string
  /** Raster only: display style chosen while viewing (session only, CR-07). */
  style?: RasterStyle
  /** Last load error of this overlay (tiles or data). */
  error?: string
}

/** Vector colours that stand out on the light Positron basemap. */
export const VECTOR_COLORS = ['#d62728', '#1f77b4', '#2ca02c', '#9467bd', '#ff7f0e', '#17becf']

export function layerIdOf(kind: LayerKind, datasetId: string): string {
  return `layer-${kind}-${datasetId}`
}

export function sourceIdOf(kind: LayerKind, datasetId: string): string {
  return `src-${kind}-${datasetId}`
}

/** A new layer goes on top. A dataset that is already a layer is not added again. */
export function addLayer(layers: LogicalLayer[], layer: LogicalLayer): { layers: LogicalLayer[]; existed: boolean } {
  if (layers.some((l) => l.id === layer.id)) return { layers, existed: true }
  return { layers: [layer, ...layers], existed: false }
}

export function removeLayer(layers: LogicalLayer[], id: string): LogicalLayer[] {
  return layers.filter((l) => l.id !== id)
}

function swap(layers: LogicalLayer[], from: number, to: number): LogicalLayer[] {
  if (from < 0 || to < 0 || from >= layers.length || to >= layers.length) return layers
  const next = [...layers]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}

/** One step towards the top of the panel; the top layer stays where it is. */
export function moveUp(layers: LogicalLayer[], id: string): LogicalLayer[] {
  const index = layers.findIndex((l) => l.id === id)
  return index <= 0 ? layers : swap(layers, index, index - 1)
}

/** One step towards the bottom; the bottom layer stays where it is. */
export function moveDown(layers: LogicalLayer[], id: string): LogicalLayer[] {
  const index = layers.findIndex((l) => l.id === id)
  return index < 0 ? layers : swap(layers, index, index + 1)
}

function update(layers: LogicalLayer[], id: string, patch: Partial<LogicalLayer>): LogicalLayer[] {
  return layers.map((l) => (l.id === id ? { ...l, ...patch } : l))
}

export function setVisible(layers: LogicalLayer[], id: string, visible: boolean): LogicalLayer[] {
  return update(layers, id, { visible })
}

export function setOpacity(layers: LogicalLayer[], id: string, opacity: number): LogicalLayer[] {
  const value = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 1
  return update(layers, id, { opacity: value })
}

export function setStyle(layers: LogicalLayer[], id: string, style: RasterStyle): LogicalLayer[] {
  return update(layers, id, { style })
}

/** Records or clears the load error of the layer that owns `sourceId`. */
export function setErrorBySource(layers: LogicalLayer[], sourceId: string, error: string | undefined): LogicalLayer[] {
  const target = layers.find((l) => l.sourceId === sourceId)
  if (!target || target.error === error) return layers
  return update(layers, target.id, { error })
}

/** Style-layer IDs from the bottom to the top of the map: the panel order reversed, each group kept as is. */
export function renderOrder(layers: LogicalLayer[]): string[] {
  return [...layers].reverse().flatMap((l) => l.styleLayerIds)
}

/** First palette colour no vector uses yet; when all are used, cycles by the number of vectors. */
export function nextVectorColor(layers: LogicalLayer[]): string {
  const vectors = layers.filter((l) => l.kind === 'vector')
  const used = new Set(vectors.map((l) => l.color))
  return VECTOR_COLORS.find((c) => !used.has(c)) ?? VECTOR_COLORS[vectors.length % VECTOR_COLORS.length]
}

/** True for sources created by this app; every other source of the map belongs to the basemap style. */
export function isOverlaySourceId(sourceId: string): boolean {
  return sourceId.startsWith('src-raster-') || sourceId.startsWith('src-vector-')
}
