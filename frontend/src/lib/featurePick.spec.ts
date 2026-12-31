import { describe, expect, it } from 'vitest'
import type { LogicalLayer } from './layerStack'
import { FEATURE_LIST_LIMIT, featureOptionLabel, fidOfRendered, fillLayerOf, listMode, parseFid, pickableLayers, selectionIsGone } from './featurePick'

const layer = (over: Partial<LogicalLayer>): LogicalLayer =>
  ({ id: 'layer-vector-1', datasetId: '1', kind: 'vector', name: 'a.geojson', sourceId: 'src-vector-1', styleLayerIds: [], visible: true, opacity: 1, bounds: [0, 0, 1, 1], geometryTypes: ['Polygon'], ...over }) as LogicalLayer

describe('pickableLayers', () => {
  it('keeps visible vector layers that hold polygons or multipolygons (TC-FE27-04)', () => {
    const layers = [
      layer({ id: 'poly' }),
      layer({ id: 'multi', geometryTypes: ['Point', 'MultiPolygon'] }),
      layer({ id: 'points', geometryTypes: ['Point'] }),
      layer({ id: 'lines', geometryTypes: ['LineString'] }),
      layer({ id: 'hidden', visible: false }),
      layer({ id: 'raster', kind: 'raster', geometryTypes: undefined }),
      layer({ id: 'unknown', geometryTypes: undefined }),
      layer({ id: 'result', datasetId: 'result-1', result: { analysisKey: 'k', index: 'ndvi', properties: {} } }), // CR-10, TC-FE34-04
    ]
    expect(pickableLayers(layers).map((l) => l.id)).toEqual(['poly', 'multi'])
  })
})

describe('selectionIsGone', () => {
  const sel = { layerId: 'layer-vector-1', fid: 3 }
  it('is false without a selection and while the layer can still be picked from', () => {
    expect(selectionIsGone(null, [])).toBe(false)
    expect(selectionIsGone(sel, [layer({})])).toBe(false)
  })
  it('is true when the layer was removed or hidden (TC-FE27-05)', () => {
    expect(selectionIsGone(sel, [])).toBe(true)
    expect(selectionIsGone(sel, [layer({ visible: false })])).toBe(true)
  })
})

describe('listMode', () => {
  it('offers a list up to the limit and a typed fid above it (TC-FE27-03)', () => {
    expect(FEATURE_LIST_LIMIT).toBe(1000)
    expect(listMode(0)).toBe('select')
    expect(listMode(1000)).toBe('select')
    expect(listMode(1001)).toBe('input')
  })
})

describe('featureOptionLabel', () => {
  it('shows the label with its fid, or says that the feature has no name', () => {
    expect(featureOptionLabel({ fid: 2, label: 'Thửa B' })).toBe('Thửa B (fid 2)')
    expect(featureOptionLabel({ fid: 0, label: null })).toBe('Feature 0 (không có tên)')
    expect(featureOptionLabel({ fid: 5, label: '' })).toBe('Feature 5 (không có tên)')
  })
})

describe('parseFid', () => {
  const items = [{ fid: 0 }, { fid: 7 }]
  it('accepts a fid that the layer has, with spaces around it', () => {
    expect(parseFid(' 7 ', items)).toEqual({ ok: true, fid: 7 })
    expect(parseFid('0', items)).toEqual({ ok: true, fid: 0 })
  })
  it('refuses empty text, non-integers and a fid the layer does not have', () => {
    expect(parseFid('', items)).toEqual({ ok: false, error: 'empty' })
    expect(parseFid('   ', items)).toEqual({ ok: false, error: 'empty' })
    for (const text of ['-1', '1.5', '1e3', 'abc', '0x7', '99999999999999999999']) expect(parseFid(text, items)).toEqual({ ok: false, error: 'not-integer' })
    expect(parseFid('3', items)).toEqual({ ok: false, error: 'missing' })
  })
})

describe('fidOfRendered', () => {
  it('takes the first valid numeric id and ignores string, missing or negative ids (TC-FE27-01)', () => {
    expect(fidOfRendered([])).toBeNull()
    expect(fidOfRendered([{}, { id: 'abc' }, { id: -1 }, { id: 1.5 }])).toBeNull()
    expect(fidOfRendered([{ id: 'x' }, { id: 4 }, { id: 5 }])).toBe(4)
    expect(fidOfRendered([{ id: 0 }])).toBe(0)
  })
})

describe('fillLayerOf', () => {
  it('is the polygon fill style layer of a logical layer', () => {
    expect(fillLayerOf('layer-vector-9')).toBe('layer-vector-9-fill')
  })
})
