/** Pure builders of MapLibre sources and style-layers for rasters and vectors (CR-04). */
import type { ExpressionSpecification, LayerSpecification, SourceSpecification } from 'maplibre-gl'
import type { RasterMetadata, VectorMetadata } from './api'
import { layerIdOf, sourceIdOf, type Bounds, type LogicalLayer, type ResultInfo } from './layerStack'
import type { ResultStyle } from './resultLayer'
import {
  defaultVectorStyle,
  POINT_STROKE_COLOR,
  VECTOR_FILL_OPACITY,
  VECTOR_OUTLINE_RATIO,
  type VectorStyle,
} from './vectorStyle'

export interface LayerDefinition {
  layer: LogicalLayer
  source: SourceSpecification
  styleLayers: LayerSpecification[]
}

export interface PaintChange {
  styleLayerId: string
  property: string
  value: number | string
}

/** Opacity of the area fill of a new layer; the style can change it (CR-08). */
export const VECTOR_FILL_RATIO = VECTOR_FILL_OPACITY.default
export const DEFAULT_VECTOR_ZOOM = 16
export const SINGLE_POINT_ZOOM = 14

/**
 * MapLibre loads tiles in a web worker, where a relative URL may resolve wrongly, so URLs are absolute.
 * Plain concatenation on purpose: `new URL()` would turn {z} into %7Bz%7D and MapLibre could not fill it in.
 */
export function absoluteUrl(path: string, origin: string = window.location.origin): string {
  return path.startsWith('/') ? origin + path : path
}

export function rasterDefinition(meta: RasterMetadata, origin?: string): LayerDefinition {
  const map = meta.map
  if (!meta.mapDisplayable || !map) throw new Error(`Raster ${meta.id} cannot be shown on the map.`)
  const id = layerIdOf('raster', meta.id)
  const sourceId = sourceIdOf('raster', meta.id)
  const styleLayerId = `${id}-raster`
  return {
    layer: {
      id,
      datasetId: meta.id,
      kind: 'raster',
      name: meta.filename,
      sourceId,
      styleLayerIds: [styleLayerId],
      visible: true,
      opacity: 1,
      bounds: map.bounds,
      maxZoom: map.maxZoom,
    },
    source: {
      type: 'raster',
      tiles: [absoluteUrl(map.tileUrlTemplate, origin)],
      scheme: 'xyz',
      tileSize: map.tileSize,
      bounds: map.bounds,
      minzoom: map.minZoom,
      maxzoom: map.maxZoom,
    },
    styleLayers: [
      {
        id: styleLayerId,
        type: 'raster',
        source: sourceId,
        paint: { 'raster-opacity': 1, 'raster-fade-duration': 0 },
      },
    ],
  }
}

const POLYGON_FILTER = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false]
const LINE_FILTER = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false]
const POINT_FILTER = ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false]

/** `colorOrStyle`: the colour of a new layer (all other values are the defaults), or a full style. */
export function vectorDefinition(meta: VectorMetadata, colorOrStyle: string | VectorStyle, origin?: string): LayerDefinition {
  const style = typeof colorOrStyle === 'string' ? defaultVectorStyle(colorOrStyle) : colorOrStyle
  const color = style.color
  const id = layerIdOf('vector', meta.id)
  const sourceId = sourceIdOf('vector', meta.id)
  const ids = { fill: `${id}-fill`, outline: `${id}-outline`, line: `${id}-line`, circle: `${id}-circle` }
  // Bottom to top. All four are always created; a filter that matches nothing draws nothing.
  const styleLayers = [
    {
      id: ids.fill,
      type: 'fill',
      source: sourceId,
      filter: POLYGON_FILTER,
      paint: { 'fill-color': color, 'fill-opacity': style.fillOpacity },
    },
    {
      id: ids.outline,
      type: 'line',
      source: sourceId,
      filter: POLYGON_FILTER,
      paint: { 'line-color': color, 'line-width': style.lineWidth * VECTOR_OUTLINE_RATIO, 'line-opacity': 1 },
    },
    {
      id: ids.line,
      type: 'line',
      source: sourceId,
      filter: LINE_FILTER,
      paint: { 'line-color': color, 'line-width': style.lineWidth, 'line-opacity': 1 },
    },
    {
      id: ids.circle,
      type: 'circle',
      source: sourceId,
      filter: POINT_FILTER,
      paint: {
        'circle-color': color,
        'circle-radius': style.pointRadius,
        'circle-stroke-color': POINT_STROKE_COLOR,
        'circle-stroke-width': 1,
        'circle-opacity': 1,
        'circle-stroke-opacity': 1,
      },
    },
  ] as LayerSpecification[]
  return {
    layer: {
      id,
      datasetId: meta.id,
      kind: 'vector',
      name: meta.filename,
      sourceId,
      styleLayerIds: styleLayers.map((l) => l.id),
      visible: true,
      opacity: 1,
      bounds: meta.bounds,
      color,
      defaultColor: color,
      geometryTypes: meta.geometryTypes,
      vectorStyle: style,
    },
    source: { type: 'geojson', data: absoluteUrl(meta.dataUrl, origin) },
    styleLayers,
  }
}

/** Outline of the region of a result layer (CR-10 spec §6.1): a dark line on a white casing, readable on any basemap. */
export const RESULT_OUTLINE = { color: '#0f172a', width: 2, casingColor: '#ffffff', casingWidth: 5, casingOpacity: 0.92 }

const ZONE_FILTER = ['==', ['get', 'kind'], 'zone']
const REGION_FILTER = ['==', ['get', 'kind'], 'region']

export interface ResultLayerSpec {
  /** `result-{n}`: not a dataset of the server, never sent to the API. */
  id: string
  name: string
  /** Bounding box of the region. */
  bounds: Bounds
  /** `Polygon` or `MultiPolygon`, the type of the region. */
  geometryType: string
  /** Band polygons and the region feature (`resultFeatureCollection`), held in memory as the source. */
  data: GeoJSON.FeatureCollection
  style: ResultStyle
  /** `fill-color` of the bands, from the ramp of `style` (`zoneFillExpression`). */
  fillColor: ExpressionSpecification | string
  /** Colour of the swatch of the row until the row shows the ramp (FE-37): the middle of the ramp. */
  swatchColor: string
  result: ResultInfo
}

/**
 * A result layer (CR-10 spec §6.1), a vector layer whose GeoJSON lives in memory. Style-layers, bottom to top:
 * `-hit` (the region, invisible, takes the clicks also where there are no data), `-fill` (bands), `-casing`, `-outline`.
 * No `vectorStyle`: the colour comes from the ramp.
 */
export function resultDefinition(spec: ResultLayerSpec): LayerDefinition {
  const id = layerIdOf('vector', spec.id)
  const sourceId = sourceIdOf('vector', spec.id)
  const ids = { hit: `${id}-hit`, fill: `${id}-fill`, casing: `${id}-casing`, outline: `${id}-outline` }
  const join = { 'line-join': 'round' }
  const styleLayers = [
    { id: ids.hit, type: 'fill', source: sourceId, filter: REGION_FILTER, paint: { 'fill-color': '#000000', 'fill-opacity': 0 } },
    {
      id: ids.fill,
      type: 'fill',
      source: sourceId,
      filter: ZONE_FILTER,
      // Anti-aliased edges of two touching bands leave a light seam between them; the region has its own outline.
      paint: { 'fill-color': spec.fillColor, 'fill-opacity': spec.style.fillOpacity, 'fill-antialias': false },
    },
    {
      id: ids.casing,
      type: 'line',
      source: sourceId,
      filter: REGION_FILTER,
      layout: join,
      paint: { 'line-color': RESULT_OUTLINE.casingColor, 'line-width': RESULT_OUTLINE.casingWidth, 'line-opacity': RESULT_OUTLINE.casingOpacity },
    },
    {
      id: ids.outline,
      type: 'line',
      source: sourceId,
      filter: REGION_FILTER,
      layout: join,
      paint: { 'line-color': RESULT_OUTLINE.color, 'line-width': RESULT_OUTLINE.width, 'line-opacity': 1 },
    },
  ] as LayerSpecification[]
  return {
    layer: {
      id,
      datasetId: spec.id,
      kind: 'vector',
      name: spec.name,
      sourceId,
      styleLayerIds: styleLayers.map((l) => l.id),
      visible: true,
      opacity: 1,
      bounds: spec.bounds,
      color: spec.swatchColor,
      geometryTypes: [spec.geometryType],
      resultStyle: spec.style,
      result: spec.result,
    },
    source: { type: 'geojson', data: spec.data },
    styleLayers,
  }
}

/** The paint properties that carry the opacity of a layer, with the value for `layer.opacity`. */
export function opacityPaint(
  layer: Pick<LogicalLayer, 'id' | 'kind' | 'opacity'> & { vectorStyle?: VectorStyle; resultStyle?: ResultStyle },
): PaintChange[] {
  const o = layer.opacity
  if (layer.kind === 'raster') return [{ styleLayerId: `${layer.id}-raster`, property: 'raster-opacity', value: o }]
  if (layer.resultStyle) {
    return [
      { styleLayerId: `${layer.id}-fill`, property: 'fill-opacity', value: layer.resultStyle.fillOpacity * o },
      { styleLayerId: `${layer.id}-casing`, property: 'line-opacity', value: RESULT_OUTLINE.casingOpacity * o },
      { styleLayerId: `${layer.id}-outline`, property: 'line-opacity', value: o },
    ]
  }
  return [
    { styleLayerId: `${layer.id}-fill`, property: 'fill-opacity', value: (layer.vectorStyle?.fillOpacity ?? VECTOR_FILL_RATIO) * o },
    { styleLayerId: `${layer.id}-outline`, property: 'line-opacity', value: o },
    { styleLayerId: `${layer.id}-line`, property: 'line-opacity', value: o },
    { styleLayerId: `${layer.id}-circle`, property: 'circle-opacity', value: o },
    { styleLayerId: `${layer.id}-circle`, property: 'circle-stroke-opacity', value: o },
  ]
}
