/**
 * Display style of a vector layer, chosen while viewing (CR-08, session only). Pure: no Vue, no MapLibre.
 * The values here are the ones `vectorDefinition` used before CR-08, so the default style draws the same as then.
 */
import type { LogicalLayer } from './layerStack'
import type { PaintChange } from './layerStyles'

export interface VectorStyle {
  /** One colour for fill, outline, line and point (`#rrggbb`, lower case). */
  color: string
  /** Width of a line in px; the outline of an area is `VECTOR_OUTLINE_RATIO` of it. */
  lineWidth: number
  /** Radius of a point in px. */
  pointRadius: number
  /** Opacity of the area fill, 0–1 (before the opacity of the whole layer). */
  fillOpacity: number
}

export interface Range {
  min: number
  max: number
  step: number
  default: number
}

export const VECTOR_LINE_WIDTH: Range = { min: 0.5, max: 8, step: 0.5, default: 2 }
export const VECTOR_POINT_RADIUS: Range = { min: 2, max: 12, step: 1, default: 5 }
export const VECTOR_FILL_OPACITY: Range = { min: 0, max: 1, step: 0.05, default: 0.25 }
export const VECTOR_OUTLINE_RATIO = 0.75

/**
 * The colours of the picker, in the order they are given to new layers. Each has at least 3:1 contrast with the lightest
 * basemaps (#f2f3f0 Positron, #f8f4f0 Liberty, #f2efe9 OSM, #f3f4f6 none) and with the darkest (#0c0c0c Dark): spec §4.1.
 * These are map data colours, not interface tokens.
 */
export const VECTOR_PALETTE: { color: string; name: string }[] = [
  { color: '#d62728', name: 'Đỏ' },
  { color: '#1f77b4', name: 'Xanh dương' },
  { color: '#2e8b2e', name: 'Xanh lá' },
  { color: '#9467bd', name: 'Tím' },
  { color: '#e65100', name: 'Cam' },
  { color: '#00897b', name: 'Xanh ngọc' },
  { color: '#d81b60', name: 'Hồng' },
  { color: '#ad7a00', name: 'Vàng đất' },
]

/** The colour of the circle outline: white, as before CR-08. */
export const POINT_STROKE_COLOR = '#ffffff'

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

function clamp(value: number, range: Range): number {
  if (!Number.isFinite(value)) return range.default
  const stepped = Math.round(value / range.step) * range.step
  return Math.min(range.max, Math.max(range.min, Number(stepped.toFixed(4))))
}

export function defaultVectorStyle(color: string): VectorStyle {
  return {
    color: color.toLowerCase(),
    lineWidth: VECTOR_LINE_WIDTH.default,
    pointRadius: VECTOR_POINT_RADIUS.default,
    fillOpacity: VECTOR_FILL_OPACITY.default,
  }
}

/** The style with `patch` applied: numbers are rounded to their step and kept in range, a bad colour is ignored. */
export function withVectorStyle(style: VectorStyle, patch: Partial<VectorStyle>): VectorStyle {
  return {
    color: isHexColor(patch.color) ? patch.color.toLowerCase() : style.color,
    lineWidth: patch.lineWidth === undefined ? style.lineWidth : clamp(patch.lineWidth, VECTOR_LINE_WIDTH),
    pointRadius: patch.pointRadius === undefined ? style.pointRadius : clamp(patch.pointRadius, VECTOR_POINT_RADIUS),
    fillOpacity: patch.fillOpacity === undefined ? style.fillOpacity : clamp(patch.fillOpacity, VECTOR_FILL_OPACITY),
  }
}

export function isDefaultVectorStyle(style: VectorStyle, defaultColor: string): boolean {
  const d = defaultVectorStyle(defaultColor)
  return (
    style.color === d.color &&
    style.lineWidth === d.lineWidth &&
    style.pointRadius === d.pointRadius &&
    style.fillOpacity === d.fillOpacity
  )
}

/** Which controls make sense for the geometry types of a dataset (spec §5 #5). The colour always does. */
export function styleControlsFor(geometryTypes: string[]): { line: boolean; point: boolean; area: boolean } {
  const has = (...names: string[]) => geometryTypes.some((t) => names.includes(t))
  const area = has('Polygon', 'MultiPolygon')
  return { area, line: area || has('LineString', 'MultiLineString'), point: has('Point', 'MultiPoint') }
}

/** The paint that comes from the style: colours, widths and the radius (opacity is in `opacityPaint`). */
export function vectorStylePaint(layer: Pick<LogicalLayer, 'id'> & { vectorStyle?: VectorStyle }): PaintChange[] {
  const s = layer.vectorStyle
  if (!s) return []
  return [
    { styleLayerId: `${layer.id}-fill`, property: 'fill-color', value: s.color },
    { styleLayerId: `${layer.id}-outline`, property: 'line-color', value: s.color },
    { styleLayerId: `${layer.id}-outline`, property: 'line-width', value: s.lineWidth * VECTOR_OUTLINE_RATIO },
    { styleLayerId: `${layer.id}-line`, property: 'line-color', value: s.color },
    { styleLayerId: `${layer.id}-line`, property: 'line-width', value: s.lineWidth },
    { styleLayerId: `${layer.id}-circle`, property: 'circle-color', value: s.color },
    { styleLayerId: `${layer.id}-circle`, property: 'circle-radius', value: s.pointRadius },
  ]
}
