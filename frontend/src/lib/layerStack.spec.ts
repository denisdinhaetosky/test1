import { describe, expect, it } from 'vitest'
import {
  addLayer,
  isOverlaySourceId,
  moveDown,
  moveUp,
  nextVectorColor,
  removeLayer,
  renderOrder,
  setErrorBySource,
  setOpacity,
  setResultStyle,
  setVectorStyle,
  setVisible,
  VECTOR_COLORS,
  type LogicalLayer,
} from './layerStack'

function make(id: string, kind: 'raster' | 'vector' = 'raster', extra: Partial<LogicalLayer> = {}): LogicalLayer {
  return {
    id: `layer-${kind}-${id}`,
    datasetId: id,
    kind,
    name: `${id}.dat`,
    sourceId: `src-${kind}-${id}`,
    styleLayerIds: kind === 'raster' ? [`layer-${kind}-${id}-raster`] : [`layer-${kind}-${id}-fill`, `layer-${kind}-${id}-line`],
    visible: true,
    opacity: 1,
    bounds: [0, 0, 1, 1],
    ...extra,
  }
}

const ids = (layers: LogicalLayer[]) => layers.map((l) => l.datasetId)

describe('layerStack', () => {
  it('adds a new layer on top and does not add the same dataset twice', () => {
    const first = addLayer([], make('a'))
    expect(first.existed).toBe(false)
    const second = addLayer(first.layers, make('b'))
    expect(ids(second.layers)).toEqual(['b', 'a'])
    const again = addLayer(second.layers, make('a'))
    expect(again.existed).toBe(true)
    expect(again.layers).toBe(second.layers)
  })

  it('treats a raster and a vector with the same dataset id as different layers', () => {
    const { layers } = addLayer(addLayer([], make('a')).layers, make('a', 'vector'))
    expect(layers).toHaveLength(2)
  })

  it('removes by id and ignores an unknown id', () => {
    const layers = [make('a'), make('b')]
    expect(ids(removeLayer(layers, 'layer-raster-a'))).toEqual(['b'])
    expect(ids(removeLayer(layers, 'nope'))).toEqual(['a', 'b'])
  })

  it('moves up and down by one step and stays put at the ends', () => {
    const layers = [make('a'), make('b'), make('c')]
    expect(ids(moveUp(layers, 'layer-raster-b'))).toEqual(['b', 'a', 'c'])
    expect(ids(moveDown(layers, 'layer-raster-b'))).toEqual(['a', 'c', 'b'])
    expect(moveUp(layers, 'layer-raster-a')).toBe(layers)
    expect(moveDown(layers, 'layer-raster-c')).toBe(layers)
    expect(moveUp(layers, 'nope')).toBe(layers)
    expect(moveDown(layers, 'nope')).toBe(layers)
  })

  it('does not change its input', () => {
    const layers = [make('a'), make('b')]
    moveDown(layers, 'layer-raster-a')
    setVisible(layers, 'layer-raster-a', false)
    setOpacity(layers, 'layer-raster-a', 0.5)
    expect(ids(layers)).toEqual(['a', 'b'])
    expect(layers[0].visible).toBe(true)
    expect(layers[0].opacity).toBe(1)
  })

  it('sets visibility of one layer only', () => {
    const layers = setVisible([make('a'), make('b')], 'layer-raster-b', false)
    expect(layers.map((l) => l.visible)).toEqual([true, false])
  })

  it('clamps opacity to 0..1 and treats NaN as fully opaque', () => {
    const base = [make('a')]
    expect(setOpacity(base, 'layer-raster-a', 1.7)[0].opacity).toBe(1)
    expect(setOpacity(base, 'layer-raster-a', -0.2)[0].opacity).toBe(0)
    expect(setOpacity(base, 'layer-raster-a', 0.4)[0].opacity).toBe(0.4)
    expect(setOpacity(base, 'layer-raster-a', Number.NaN)[0].opacity).toBe(1)
  })

  it('lists style layers bottom to top: the panel order reversed, each group in its own order', () => {
    const layers = [make('top', 'vector'), make('mid'), make('bottom')]
    expect(renderOrder(layers)).toEqual([
      'layer-raster-bottom-raster',
      'layer-raster-mid-raster',
      'layer-vector-top-fill',
      'layer-vector-top-line',
    ])
  })

  it('records and clears the error of the layer that owns a source', () => {
    const layers = [make('a'), make('b')]
    const failed = setErrorBySource(layers, 'src-raster-b', 'boom')
    expect(failed.map((l) => l.error)).toEqual([undefined, 'boom'])
    expect(setErrorBySource(failed, 'src-raster-b', undefined)[1].error).toBeUndefined()
    expect(setErrorBySource(layers, 'src-unknown', 'x')).toBe(layers)
  })

  it('picks the first unused vector colour and cycles when all are used', () => {
    expect(nextVectorColor([])).toBe(VECTOR_COLORS[0])
    expect(nextVectorColor([make('a', 'vector', { color: VECTOR_COLORS[0] })])).toBe(VECTOR_COLORS[1])
    expect(nextVectorColor([make('r')])).toBe(VECTOR_COLORS[0])
    const all = VECTOR_COLORS.map((color, i) => make(`v${i}`, 'vector', { color }))
    expect(nextVectorColor(all)).toBe(VECTOR_COLORS[0])
  })

  it('uses the 8 palette colours as automatic colours (CR-08)', () => {
    expect(VECTOR_COLORS).toHaveLength(8)
    expect(VECTOR_COLORS[0]).toBe('#d62728')
  })

  it('skips a colour that is in use by the current colour of a vector (TC-FE23-10)', () => {
    const style = (color: string) => ({ color, lineWidth: 2, pointRadius: 5, fillOpacity: 0.25 })
    const layers = [make('a', 'vector', { color: VECTOR_COLORS[0], vectorStyle: style(VECTOR_COLORS[0]) })]
    expect(nextVectorColor(layers)).toBe(VECTOR_COLORS[1])
    const recoloured = setVectorStyle(layers, 'layer-vector-a', { color: VECTOR_COLORS[3] })
    expect(recoloured[0].color).toBe(VECTOR_COLORS[3])
    expect(nextVectorColor(recoloured)).toBe(VECTOR_COLORS[0])
  })

  it('changes only vector layers that have a style', () => {
    const layers = [make('r'), make('a', 'vector')]
    expect(setVectorStyle(layers, 'layer-raster-r', { color: '#1f77b4' })).toBe(layers)
    expect(setVectorStyle(layers, 'layer-vector-a', { color: '#1f77b4' })).toBe(layers)
    expect(setVectorStyle(layers, 'missing', { color: '#1f77b4' })).toBe(layers)
  })

  it('recognises overlay sources and leaves basemap sources alone', () => {
    expect(isOverlaySourceId('src-raster-abc')).toBe(true)
    expect(isOverlaySourceId('src-vector-abc')).toBe(true)
    expect(isOverlaySourceId('openmaptiles')).toBe(false)
    expect(isOverlaySourceId('anything-else')).toBe(false)
  })

  it('changes the ramp and the fill opacity of a result layer only (TC-FE37-01)', () => {
    const result = make('result-1', 'vector', { resultStyle: { rampId: 'rdylgn', fillOpacity: 0.8 }, opacity: 0.5, color: '#ffffbf' })
    const other = make('b', 'vector')
    const layers = [result, other]
    const next = setResultStyle(layers, result.id, { rampId: 'viridis' })
    expect(next[0].resultStyle).toEqual({ rampId: 'viridis', fillOpacity: 0.8 })
    expect(next[0]).toMatchObject({ opacity: 0.5, color: '#ffffbf', visible: true })
    expect(next[1]).toBe(other)
    expect(setResultStyle(next, result.id, { fillOpacity: 0.33 })[0].resultStyle?.fillOpacity).toBe(0.35)
  })

  it('ignores layers without a result style and unknown ids', () => {
    const layers = [make('r'), make('a', 'vector')]
    expect(setResultStyle(layers, 'layer-raster-r', { rampId: 'viridis' })).toBe(layers)
    expect(setResultStyle(layers, 'layer-vector-a', { rampId: 'viridis' })).toBe(layers)
    expect(setResultStyle(layers, 'missing', { rampId: 'viridis' })).toBe(layers)
  })
})
