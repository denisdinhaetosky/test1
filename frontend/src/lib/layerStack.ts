/**
 * Pure state of the map layer list (CR-04). No Vue, no MapLibre: every function returns a new array.
 * `layers[0]` is the TOP layer, like the panel.
 */

import type { RasterStyle } from './rasterStyle'
import { withResultStyle, type ResultStyle } from './resultLayer'
import { VECTOR_PALETTE, withVectorStyle, type VectorStyle } from './vectorStyle'

export type LayerKind = 'raster' | 'vector'
export type Bounds = [number, number, number, number]

/** What a result layer (CR-10) knows about the computation it shows. */
export interface ResultInfo {
  /** Raster and region of the computation (`resultLayerKey`): a new computation with the same key replaces this layer's result. */
  layerKey: string
  index: string
  /** The flat properties of the feature (spec §5.3): the popup and the row read the result from here. */
  properties: Record<string, string | number | boolean>
}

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
  /** Vector only: the current colour (same as `vectorStyle.color`), for the swatch of the row. */
  color?: string
  /** Vector only: geometry types of the dataset; the Style block shows only the controls that fit them (CR-08). */
  geometryTypes?: string[]
  /** Vector only: the colour given when the layer was added; "Khôi phục mặc định" goes back to it (CR-08). */
  defaultColor?: string
  /** Vector only: display style chosen while viewing (session only, CR-08). */
  vectorStyle?: VectorStyle
  /** Raster only: display style chosen while viewing (session only, CR-07). */
  style?: RasterStyle
  /** Vector only: set on the layers made from an index computation (CR-10); they have no dataset on the server. */
  result?: ResultInfo
  /** Result layer only: colour ramp and fill opacity, chosen while viewing; it has no `vectorStyle` (CR-10 spec §6.1). */
  resultStyle?: ResultStyle
  /** Last load error of this overlay (tiles or data). */
  error?: string
}

/** Colours given to new vector layers, in order: the palette of the picker (CR-08 spec §4.1, each ≥ 3:1 on light and dark basemaps). */
export const VECTOR_COLORS = VECTOR_PALETTE.map((p) => p.color)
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

/** Changes the style of a vector layer (values are rounded and kept in range); the colour of the row follows. */
export function setVectorStyle(layers: LogicalLayer[], id: string, patch: Partial<VectorStyle>): LogicalLayer[] {
  const target = layers.find((l) => l.id === id)
  if (!target || target.kind !== 'vector' || !target.vectorStyle) return layers
  const vectorStyle = withVectorStyle(target.vectorStyle, patch)
  return update(layers, id, { vectorStyle, color: vectorStyle.color })
}

/** Changes the colour ramp or the fill opacity of a result layer (CR-10); values are rounded and kept in range. */
export function setResultStyle(layers: LogicalLayer[], id: string, patch: Partial<ResultStyle>): LogicalLayer[] {
  const target = layers.find((l) => l.id === id)
  if (!target?.resultStyle) return layers
  return update(layers, id, { resultStyle: withResultStyle(target.resultStyle, patch) })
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
