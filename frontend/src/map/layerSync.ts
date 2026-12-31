/**
 * Applies the layer state to a MapLibre map (CR-04). Only overlay layers are touched, never the basemap.
 * `MapLike` is the small part of the map used here, so tests can pass a fake that records calls.
 */
import type { LayerSpecification, SourceSpecification } from 'maplibre-gl'
import { fitOptions, type CameraMotion } from '../lib/cameraMotion'
import { renderOrder, type LogicalLayer } from '../lib/layerStack'
import { DEFAULT_VECTOR_ZOOM, opacityPaint, SINGLE_POINT_ZOOM, type LayerDefinition } from '../lib/layerStyles'
import { vectorStylePaint } from '../lib/vectorStyle'

export interface MapLike {
  getSource(id: string): unknown
  addSource(id: string, source: SourceSpecification): unknown
  addLayer(layer: LayerSpecification): unknown
  moveLayer(id: string): unknown
  removeLayer(id: string): unknown
  removeSource(id: string): unknown
  getLayer(id: string): unknown
  setLayoutProperty(id: string, name: string, value: unknown): unknown
  setPaintProperty(id: string, name: string, value: unknown): unknown
  fitBounds(bounds: [[number, number], [number, number]], options: { padding: number; maxZoom: number; animate?: boolean }): unknown
  flyTo(options: { center: [number, number]; zoom: number }): unknown
  jumpTo(options: { center: [number, number]; zoom: number }): unknown
}

/** What the overlay raster sources offer: the tile URL list and a way to replace it (MapLibre `RasterTileSource`). */
export interface TileSourceLike {
  tiles?: string[]
  setTiles?(tiles: string[]): unknown
}

/** Adds the source and style-layers on top of everything (no `beforeId`). A source already on the map is kept. */
export function addToMap(map: MapLike, definition: LayerDefinition): void {
  if (map.getSource(definition.layer.sourceId)) return
  map.addSource(definition.layer.sourceId, definition.source)
  for (const styleLayer of definition.styleLayers) map.addLayer(styleLayer)
}

/** Puts the overlay style-layers in panel order, all above the basemap: each one is moved to the top, bottom first. */
export function applyOrder(map: MapLike, layers: LogicalLayer[]): void {
  for (const id of renderOrder(layers)) if (map.getLayer(id)) map.moveLayer(id)
}

export function applyVisibility(map: MapLike, layer: LogicalLayer): void {
  const value = layer.visible ? 'visible' : 'none'
  for (const id of layer.styleLayerIds) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', value)
}

export function applyOpacity(map: MapLike, layer: LogicalLayer): void {
  for (const change of opacityPaint(layer)) {
    if (map.getLayer(change.styleLayerId)) map.setPaintProperty(change.styleLayerId, change.property, change.value)
  }
}

/** Colours, widths and the point radius of a vector layer (CR-08). Only paint changes: nothing is added or removed. */
export function applyVectorStyle(map: MapLike, layer: LogicalLayer): void {
  for (const change of vectorStylePaint(layer)) {
    if (map.getLayer(change.styleLayerId)) map.setPaintProperty(change.styleLayerId, change.property, change.value)
  }
}

/** Colour of the bands of a result layer: the `fill-color` expression of its ramp (CR-10). Only paint changes. */
export function applyResultColor(map: MapLike, layer: LogicalLayer, fillColor: unknown): void {
  const id = `${layer.id}-fill`
  if (map.getLayer(id)) map.setPaintProperty(id, 'fill-color', fillColor)
}

/** Replaces the data of a GeoJSON source held in memory (a result layer computed again, CR-10). */
export function applySourceData(map: MapLike, layer: LogicalLayer, data: GeoJSON.FeatureCollection): void {
  const source = map.getSource(layer.sourceId) as { setData?(data: unknown): unknown } | undefined
  if (source && typeof source.setData === 'function') source.setData(data)
}

/** Removes every style-layer first, then the source (a source in use cannot be removed). */
export function removeFromMap(map: MapLike, layer: LogicalLayer): void {
  for (const id of layer.styleLayerIds) if (map.getLayer(id)) map.removeLayer(id)
  if (map.getSource(layer.sourceId)) map.removeSource(layer.sourceId)
}

/**
 * Points a raster source at a new tile URL template. Does nothing when the URL is the one in use, so a repeated style
 * does not reload tiles. MapLibre drops the loaded tiles and requests the new ones.
 */
export function applyStyle(map: MapLike, layer: LogicalLayer, url: string): boolean {
  const source = map.getSource(layer.sourceId) as TileSourceLike | undefined
  if (!source || typeof source.setTiles !== 'function' || source.tiles?.[0] === url) return false
  source.setTiles([url])
  return true
}

/** Moves the map to a layer: the frame is the same for every `motion`, only the way of getting there changes (CR-11). */
export function zoomToLayer(map: MapLike, layer: LogicalLayer, motion: CameraMotion): void {
  const [west, south, east, north] = layer.bounds
  if (west === east && south === north) {
    const target = { center: [west, south] as [number, number], zoom: SINGLE_POINT_ZOOM }
    if (motion === 'jump') map.jumpTo(target)
    else map.flyTo(target)
    return
  }
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    fitOptions(motion, { padding: 40, maxZoom: layer.maxZoom ?? DEFAULT_VECTOR_ZOOM }),
  )
}
