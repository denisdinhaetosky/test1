import { describe, expect, it } from 'vitest'
import type { LogicalLayer } from './layerStack'
import {
  answeringLayers,
  hitLayerOf,
  layersAtClick,
  pixelRequest,
  pixelView,
  popupAllowed,
  stateOfResponse,
  stillShown,
  wrapLng,
  zoneLabel,
} from './resultPopup'

const props = {
  bandRed: 3,
  bandNir: 4,
  scaleRed: 1,
  offsetRed: 0,
  scaleSourceRed: 'file',
  scaleNir: 0.0001,
  offsetNir: 0.5,
  scaleSourceNir: 'override',
}

function layer(id: string, extra: Partial<LogicalLayer> = {}): LogicalLayer {
  return {
    id,
    datasetId: `result-${id}`,
    kind: 'vector',
    name: id,
    sourceId: `src-${id}`,
    styleLayerIds: [],
    visible: true,
    opacity: 1,
    bounds: [0, 0, 1, 1],
    result: { analysisKey: id, index: 'ndvi', properties: props },
    ...extra,
  }
}

describe('wrapLng', () => {
  it('leaves −180…180 alone and wraps the world copies', () => {
    expect(wrapLng(105.5)).toBe(105.5)
    expect(wrapLng(-179.9)).toBeCloseTo(-179.9)
    expect(wrapLng(465.5)).toBeCloseTo(105.5)
    expect(wrapLng(-254.5)).toBeCloseTo(105.5)
    expect(wrapLng(180)).toBe(180)
    expect(wrapLng(540)).toBe(180)
    expect(wrapLng(-180)).toBe(-180)
  })
})

describe('popupAllowed', () => {
  it('only when no tool is on', () => {
    expect(popupAllowed('idle')).toBe(true)
    for (const mode of ['rectangle', 'polygon', 'edit', 'pickFeature'] as const) expect(popupAllowed(mode)).toBe(false)
  })
})

describe('layersAtClick', () => {
  const layers = [layer('a'), layer('b', { visible: false }), layer('c'), layer('v', { result: undefined })]

  it('lists the visible result layers under the point, in the order of the layer list', () => {
    expect(layersAtClick(layers, [hitLayerOf('c'), hitLayerOf('a')]).map((l) => l.id)).toEqual(['a', 'c'])
  })

  it('skips hidden layers, plain layers and layers that were not hit', () => {
    expect(layersAtClick(layers, [hitLayerOf('b'), hitLayerOf('v')])).toEqual([])
    expect(layersAtClick(layers, [])).toEqual([])
    expect(layersAtClick(layers, [`${'a'}-fill`])).toEqual([])
  })

  it('answeringLayers keeps the visible result layers', () => {
    expect(answeringLayers(layers).map((l) => l.id)).toEqual(['a', 'c'])
  })
})

describe('stillShown', () => {
  it('drops layers that were removed or hidden', () => {
    const layers = [layer('a'), layer('b', { visible: false })]
    expect(stillShown(['a', 'b', 'gone'], layers)).toEqual(['a'])
  })
})

describe('pixelRequest', () => {
  it('uses the stored bands and wraps the longitude', () => {
    const body = pixelRequest(props, { lng: 465.5, lat: 20.8 })
    expect(body?.bands).toEqual({ red: 3, nir: 4 })
    expect(body?.index).toBe('ndvi')
    expect(body?.point.lon).toBeCloseTo(105.5)
    expect(body?.point.lat).toBe(20.8)
  })

  it('sends the scaling only for a band the user overrode', () => {
    expect(pixelRequest(props, { lng: 1, lat: 1 })?.scaling).toEqual({ nir: { scale: 0.0001, offset: 0.5 } })
    expect(pixelRequest({ ...props, scaleSourceNir: 'file' }, { lng: 1, lat: 1 })).not.toHaveProperty('scaling')
  })

  it('is null when the bands are not stored', () => {
    expect(pixelRequest({ ...props, bandRed: 'x' }, { lng: 1, lat: 1 })).toBeNull()
  })
})

describe('pixel state and view', () => {
  const ok = { index: 'ndvi', status: 'ok', value: 0.274, zone: { zone: 12, min: 0.2, max: 0.3, mid: 0.25 } } as const

  it('maps a response to a state', () => {
    expect(stateOfResponse(ok).status).toBe('ok')
    expect(stateOfResponse({ index: 'ndvi', status: 'nodata' })).toEqual({ status: 'nodata' })
    expect(stateOfResponse({ index: 'ndvi', status: 'outsideRaster' })).toEqual({ status: 'outsideRaster' })
    expect(stateOfResponse({ index: 'ndvi', status: 'ok' })).toEqual({ status: 'error', code: 'INTERNAL_ERROR' })
  })

  it('shows the value, the band and the notes of a value', () => {
    const view = pixelView(stateOfResponse(ok), false)
    expect(view).toMatchObject({ kind: 'value', value: '0,27', zone: 'dải 0,2 đến 0,3', mid: 0.25, notes: [] })
    expect(pixelView(stateOfResponse(ok), true).notes).toEqual(['Màu dải vẽ từ bản đọc thu nhỏ; giá trị pixel đọc từ file gốc.'])
    expect(pixelView(stateOfResponse({ ...ok, outOfRange: true }), false).notes?.[0]).toContain('ngoài khoảng')
  })

  it('writes a minus sign for a negative value and band', () => {
    const neg = { ...ok, value: -0.31, zone: { zone: 6, min: -0.4, max: -0.3, mid: -0.35 } }
    const view = pixelView(stateOfResponse(neg), false)
    expect(view.value).toBe('−0,31')
    expect(view.zone).toBe('dải −0,4 đến −0,3')
  })

  it('has a sentence for each state without a value', () => {
    expect(pixelView({ status: 'loading' }, false).kind).toBe('loading')
    expect(pixelView({ status: 'nodata' }, false)).toMatchObject({ kind: 'text', text: 'Pixel này không có dữ liệu' })
    expect(pixelView({ status: 'zeroDenominator' }, false).text).toBe('NIR + Red = 0, không tính được')
    expect(pixelView({ status: 'outsideRaster' }, false).text).toBe('Điểm nằm ngoài raster')
    expect(pixelView({ status: 'error', code: 'NETWORK_ERROR' }, false)).toMatchObject({
      kind: 'error',
      text: 'Không đọc được giá trị pixel',
      note: 'Không kết nối được máy chủ.',
    })
    expect(pixelView({ status: 'error', code: 'WHATEVER' }, false).note).toBeUndefined()
  })

  it('zoneLabel rounds to one decimal', () => {
    expect(zoneLabel({ min: 0.5, max: 0.6 })).toBe('dải 0,5 đến 0,6')
    expect(zoneLabel({ min: 0.9, max: 1 })).toBe('dải 0,9 đến 1')
  })
})
