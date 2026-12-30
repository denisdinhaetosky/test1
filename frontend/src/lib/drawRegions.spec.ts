import { describe, expect, it } from 'vitest'
import {
  hasDraft,
  initialDrawState,
  isRegionFeature,
  isRegionRefStale,
  isValidPolygon,
  reconcile,
  refOf,
  regionName,
  removeRegion,
  selectRegion,
  toWgs84Polygon,
  withMode,
  type PolygonGeometry,
  type SnapshotFeature,
} from './drawRegions'
import { DRAW_LAYER_IDS, REGION_BASEMAP_BACKGROUNDS, REGION_COLOR, REGION_DASH, REGION_OUTLINE_WIDTH, REGION_SELECTED_OUTLINE_WIDTH, TOP_LAYER_IDS } from './drawStyle'

const square = (x = 0, y = 0, size = 1): PolygonGeometry => ({
  type: 'Polygon',
  coordinates: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]],
})
const feature = (id: string, mode: string, geometry: unknown = square(), extra: Record<string, unknown> = {}): SnapshotFeature => ({
  id,
  geometry: geometry as SnapshotFeature['geometry'],
  properties: { mode, ...extra },
})

describe('isValidPolygon', () => {
  it('accepts a closed ring and rejects open rings, short rings and bad numbers (TC-FE25-01)', () => {
    expect(isValidPolygon(square())).toBe(true)
    expect(isValidPolygon({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1]]] })).toBe(false)
    expect(isValidPolygon({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [0, 0]]] })).toBe(false)
    expect(isValidPolygon({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, Number.NaN], [0, 0]]] })).toBe(false)
    expect(isValidPolygon({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 95], [0, 0]]] })).toBe(false)
    expect(isValidPolygon({ type: 'Polygon', coordinates: [] })).toBe(false)
    expect(isValidPolygon({ type: 'Point', coordinates: [0, 0] })).toBe(false)
    expect(isValidPolygon(null)).toBe(false)
  })
})

describe('toWgs84Polygon', () => {
  it('keeps a polygon already in range as it is', () => {
    expect(toWgs84Polygon(square(105, 20))).toEqual(square(105, 20))
  })

  it('moves a polygon drawn on another copy of the world into -180..180', () => {
    const east = toWgs84Polygon(square(465, 20)) // 105 + 360
    expect(east?.coordinates[0][0]).toEqual([105, 20])
    const west = toWgs84Polygon(square(-255, 20)) // 105 - 360
    expect(west?.coordinates[0][0]).toEqual([105, 20])
  })

  it('returns null for a polygon across the antimeridian or an invalid one', () => {
    expect(toWgs84Polygon(square(170, 0, 20))).toBeNull() // 170..190
    expect(toWgs84Polygon({ type: 'Polygon', coordinates: [[[0, 0], [1, 1]]] })).toBeNull()
  })
})

describe('reconcile', () => {
  it('adds new regions with default names in order, never reusing a number (TC-FE25-01)', () => {
    let state = reconcile(initialDrawState(), [feature('a', 'polygon'), feature('b', 'rectangle', square(5, 5))])
    expect(state.regions.map((r) => [r.id, r.name, r.kind])).toEqual([['a', 'Vùng 1', 'polygon'], ['b', 'Vùng 2', 'rectangle']])
    state = reconcile(state, [feature('b', 'rectangle', square(5, 5))]) // "a" deleted
    expect(state.regions.map((r) => r.name)).toEqual(['Vùng 2'])
    state = reconcile(state, [feature('b', 'rectangle', square(5, 5)), feature('c', 'polygon')])
    expect(state.regions.map((r) => r.name)).toEqual(['Vùng 2', 'Vùng 3'])
    expect(regionName(4)).toBe('Vùng 4')
  })

  it('takes a changed geometry and keeps the name and the order', () => {
    const first = reconcile(initialDrawState(), [feature('a', 'polygon'), feature('b', 'polygon', square(5, 5))])
    const moved = square(0, 0, 2)
    const next = reconcile(first, [feature('b', 'polygon', square(5, 5)), feature('a', 'polygon', moved)])
    expect(next.regions.map((r) => r.id)).toEqual(['a', 'b'])
    expect(next.regions[0].geometry).toEqual(moved)
    expect(next.regions[0].name).toBe('Vùng 1')
  })

  it('ignores helper features, drafts and invalid geometry', () => {
    const snapshot: SnapshotFeature[] = [
      feature('a', 'polygon'),
      feature('p', 'polygon', square(), { currentlyDrawing: true }),
      { id: 'point', geometry: { type: 'Point', coordinates: [0, 0] }, properties: { mode: 'polygon', selectionPoint: true } },
      { id: 'mid', geometry: { type: 'Point', coordinates: [0, 0] }, properties: { mode: 'select', midPoint: true } },
      feature('bad', 'polygon', { type: 'Polygon', coordinates: [[[0, 0], [1, 1]]] }),
      feature('other', 'circle'),
    ]
    expect(reconcile(initialDrawState(), snapshot).regions.map((r) => r.id)).toEqual(['a'])
    expect(isRegionFeature(snapshot[1])).toBe(false)
  })

  it('clears a selection whose region is gone and keeps one that still exists', () => {
    const state = selectRegion(reconcile(initialDrawState(), [feature('a', 'polygon'), feature('b', 'polygon')]), 'b')
    expect(reconcile(state, [feature('a', 'polygon'), feature('b', 'polygon')]).selectedId).toBe('b')
    expect(reconcile(state, [feature('a', 'polygon')]).selectedId).toBeNull()
  })

  it('does not change selection or mode otherwise', () => {
    const state = withMode(initialDrawState(), 'edit')
    expect(reconcile(state, [feature('a', 'polygon')]).mode).toBe('edit')
  })
})

describe('hasDraft', () => {
  it('is true only for a polygon that is still being drawn', () => {
    expect(hasDraft([feature('a', 'polygon')])).toBe(false)
    expect(hasDraft([feature('a', 'polygon'), feature('d', 'polygon', square(), { currentlyDrawing: true })])).toBe(true)
  })
})

describe('selection, removal and mode', () => {
  const base = reconcile(initialDrawState(), [feature('a', 'polygon'), feature('b', 'rectangle')])

  it('selects only an existing region and returns the same state when nothing changes', () => {
    expect(selectRegion(base, 'zzz')).toBe(base)
    const selected = selectRegion(base, 'a')
    expect(selected.selectedId).toBe('a')
    expect(selectRegion(selected, 'a')).toBe(selected)
    expect(selectRegion(selected, null).selectedId).toBeNull()
  })

  it('removes a region and clears the selection only if it was the removed one', () => {
    const state = selectRegion(base, 'a')
    expect(removeRegion(state, 'b').selectedId).toBe('a')
    const after = removeRegion(state, 'a')
    expect(after.regions.map((r) => r.id)).toEqual(['b'])
    expect(after.selectedId).toBeNull()
    expect(removeRegion(base, 'zzz')).toBe(base)
  })

  it('holds one mode at a time (TC-FE25-05)', () => {
    let state = initialDrawState()
    for (const mode of ['rectangle', 'polygon', 'edit', 'pickFeature', 'idle'] as const) {
      state = withMode(state, mode)
      expect(state.mode).toBe(mode)
    }
    expect(withMode(state, 'idle')).toBe(state)
  })
})

describe('isRegionRefStale', () => {
  const state = reconcile(initialDrawState(), [feature('a', 'polygon'), feature('b', 'polygon', square(5, 5))])

  it('is false for no reference and for an unchanged region', () => {
    expect(isRegionRefStale(null, state)).toBe(false)
    expect(isRegionRefStale(refOf(state.regions[0]), state)).toBe(false)
  })

  it('is true when the region changed shape or was deleted', () => {
    const ref = refOf(state.regions[0])
    expect(isRegionRefStale(ref, reconcile(state, [feature('a', 'polygon', square(0, 0, 3)), feature('b', 'polygon', square(5, 5))]))).toBe(true)
    expect(isRegionRefStale(ref, removeRegion(state, 'a'))).toBe(true)
  })

  it('is not affected by changes to other regions', () => {
    const ref = refOf(state.regions[0])
    expect(isRegionRefStale(ref, reconcile(state, [feature('a', 'polygon'), feature('b', 'polygon', square(9, 9))]))).toBe(false)
  })
})

/** WCAG relative luminance and contrast ratio, as in vectorStyle.spec.ts. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('drawStyle', () => {
  it('keeps the region colour at 3:1 or more on the lightest and darkest basemaps (TC-FE25-06)', () => {
    for (const bg of REGION_BASEMAP_BACKGROUNDS) expect(contrast(REGION_COLOR, bg), bg).toBeGreaterThanOrEqual(3)
  })

  it('tells a selected region from the others by width and by line style, not by colour alone', () => {
    expect(REGION_SELECTED_OUTLINE_WIDTH).toBeGreaterThan(REGION_OUTLINE_WIDTH)
    expect(REGION_DASH[1]).toBeGreaterThan(0) // the others are dashed, the selected one is solid
  })

  it('lists the layers of terra-draw that are raised above the overlays', () => {
    expect(DRAW_LAYER_IDS).toContain('td-polygon')
    expect(DRAW_LAYER_IDS).toContain('td-polygon-outline')
  })

  it('keeps the picked feature below the drawn regions in the top layers', () => {
    expect(TOP_LAYER_IDS.indexOf('pick-fill')).toBeLessThan(TOP_LAYER_IDS.indexOf('td-polygon'))
    expect(TOP_LAYER_IDS.indexOf('pick-hover')).toBeLessThan(TOP_LAYER_IDS.indexOf('td-polygon'))
  })
})
