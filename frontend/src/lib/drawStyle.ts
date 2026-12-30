/**
 * How drawn regions look on the map (CR-09 spec §7.1). These are map data colours, not interface tokens: they
 * stay the same in both themes and have at least 3:1 contrast with the lightest basemaps (#f2f3f0 Positron,
 * #f8f4f0 Liberty, #f2efe9 OSM, #f3f4f6 none) and the darkest (#0c0c0c Dark): 4.10:1 and 4.15:1, measured in SH-05.
 * A selected region differs from the others by line width and line style too, not by colour alone.
 */

export const REGION_COLOR = '#c026d3'
export const REGION_FILL_OPACITY = 0.16
export const REGION_SELECTED_FILL_OPACITY = 0.26
export const REGION_OUTLINE_WIDTH = 2
export const REGION_SELECTED_OUTLINE_WIDTH = 3.5
/** Dash and gap of an unselected outline, in line widths (7 px and 4 px at 2 px). A selected outline is solid. */
export const REGION_DASH: [number, number] = [3.5, 2]
/** Vertices of the selected region while editing. */
export const HANDLE_FILL = '#ffffff'
export const HANDLE_OUTLINE_WIDTH = 2
export const HANDLE_WIDTH = 6

/** The basemap backgrounds the region colour is measured against (the same set as the CR-08 palette). */
export const REGION_BASEMAP_BACKGROUNDS = ['#f2f3f0', '#f8f4f0', '#f2efe9', '#f3f4f6', '#0c0c0c']

/** Layers terra-draw's MapLibre adapter adds (prefix `td`); they must stay above every overlay. */
export const DRAW_LAYER_IDS = ['td-polygon', 'td-polygon-outline', 'td-linestring', 'td-point', 'td-point-marker']

/** Layers of the polygon picked from a vector layer (FE-27): fill and outline of the selected feature, outline of the hovered one. */
/** How the map frames a drawn region or a picked feature when the user asks to zoom to it. */
export const REGION_FIT = { padding: 60, maxZoom: 18 } as const

export const PICK_LAYER_IDS = { fill: 'pick-fill', outline: 'pick-outline', hover: 'pick-hover' } as const

/** Everything that stays above the overlays, bottom to top: the picked feature, then the drawn regions. */
export const TOP_LAYER_IDS = [PICK_LAYER_IDS.fill, PICK_LAYER_IDS.outline, PICK_LAYER_IDS.hover, ...DRAW_LAYER_IDS]

const shape = {
  fillColor: REGION_COLOR,
  fillOpacity: REGION_FILL_OPACITY,
  outlineColor: REGION_COLOR,
  outlineWidth: REGION_OUTLINE_WIDTH,
  outlineOpacity: 1,
} as const

/** Styles of the polygon and rectangle modes: how a finished, unselected region (and one being drawn) looks. */
export const DRAW_SHAPE_STYLES = {
  ...shape,
  closingPointColor: HANDLE_FILL,
  closingPointWidth: HANDLE_WIDTH - 1,
  closingPointOutlineColor: REGION_COLOR,
  closingPointOutlineWidth: HANDLE_OUTLINE_WIDTH,
} as const

/** Styles of the select modes: the selected region and its vertices. */
export const DRAW_SELECT_STYLES = {
  selectedPolygonColor: REGION_COLOR,
  selectedPolygonFillOpacity: REGION_SELECTED_FILL_OPACITY,
  selectedPolygonOutlineColor: REGION_COLOR,
  selectedPolygonOutlineOpacity: 1,
  selectedPolygonOutlineWidth: REGION_SELECTED_OUTLINE_WIDTH,
  selectionPointColor: HANDLE_FILL,
  selectionPointWidth: HANDLE_WIDTH,
  selectionPointOutlineColor: REGION_COLOR,
  selectionPointOutlineWidth: HANDLE_OUTLINE_WIDTH,
  midPointColor: REGION_COLOR,
  midPointOpacity: 0.55,
  midPointWidth: HANDLE_WIDTH - 2,
  midPointOutlineColor: HANDLE_FILL,
  midPointOutlineWidth: 1,
} as const

/** `line-dasharray` of the outline layer: dashed, solid for the selected region (terra-draw sets `selected`). */
export const OUTLINE_DASH_EXPRESSION = ['case', ['==', ['get', 'selected'], true], ['literal', [1, 0]], ['literal', REGION_DASH]]
