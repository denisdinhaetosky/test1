import { describe, expect, it } from 'vitest'
import type { Ramp } from './api'
import { FALLBACK_RDYLGN } from './resultLayer'
import { pixelLines } from './analysis'
import { legendLabel, legendNote, resultAriaLabels, resultSubtitle } from './resultMessages'
import {
  formatFill,
  gradientOf,
  isDefaultResultStyle,
  LEGEND_CELLS,
  legendCells,
  legendStep,
  rampName,
  rampOptions,
  rangeOf,
  resultClassRows,
  resultSummary,
  subtitleOf,
  zonesEstimated,
} from './resultView'

const RDYLGN: Ramp = { id: 'rdylgn', name: 'RdYlGn', stops: [[0, '#a50026'], [0.5, '#ffffbf'], [1, '#006837']] }
const VIRIDIS: Ramp = { id: 'viridis', name: 'Viridis', stops: [[0, '#440154'], [1, '#fde725']] }

const PROPS = {
  index: 'ndvi', indexName: 'NDVI', rasterName: 'a.tif', bandRed: 3, bandNir: 4,
  mean: 0.54, median: 0.58, min: -0.12, max: 0.86, pixelsValid: 1499, pixelsInRegion: 1523, pixelsNodata: 20, pixelsZeroDenominator: 4, validAreaM2: 149900, coverage: 1,
  outOfRange: 0, estimated: false, class_water: 0.8, class_bare: 6.2, class_sparse: 31, class_dense: 62,
}

describe('legend (TC-FE37-01)', () => {
  it('has 20 cells, one for each band of 0.1, in the colour the map draws for its middle value', () => {
    const cells = legendCells(RDYLGN.stops, -1, 1)
    expect(LEGEND_CELLS).toBe(20)
    expect(cells).toHaveLength(20)
    // band 0 has mid −0.95 = 0.025 of the ramp: close to the first stop, band 19 close to the last
    expect(cells[0]).toBe('#aa0d2e')
    expect(cells[19]).toBe('#0d703e')
    expect(cells[10]).not.toBe(cells[9])
    expect(new Set(cells).size).toBe(20)
  })
  it('follows the ramp: another ramp gives other colours', () => {
    expect(legendCells(VIRIDIS.stops, -1, 1)[0]).not.toBe(legendCells(RDYLGN.stops, -1, 1)[0])
    expect(legendCells(FALLBACK_RDYLGN, -1, 1)).toHaveLength(20)
  })
  it('names the step of a cell and the range of the index', () => {
    expect(legendStep(-1, 1)).toBe('0,1')
    expect(rangeOf('ndvi')).toEqual({ min: -1, max: 1 })
  })
  it('has the sentences for screen readers and under the scale', () => {
    expect(legendLabel('NDVI', 'RdYlGn')).toBe('Thang màu NDVI từ −1 đến 1, dải màu RdYlGn')
    expect(legendNote('RdYlGn', '0,1')).toBe('RdYlGn · mỗi ô là một dải 0,1')
  })
})

describe('gradientOf', () => {
  it('is a CSS gradient of the stops, positions in percent', () => {
    expect(gradientOf(VIRIDIS.stops)).toBe('linear-gradient(to right, #440154 0%, #fde725 100%)')
    expect(gradientOf([[0, '#111111'], [0.3333, '#222222'], [1, '#333333']])).toBe('linear-gradient(to right, #111111 0%, #222222 33.3%, #333333 100%)')
  })
  it('is none without stops', () => {
    expect(gradientOf([])).toBe('none')
  })
})

describe('subtitle of the row', () => {
  it('is the index and the mean', () => {
    expect(subtitleOf(PROPS)).toBe('Kết quả NDVI · mean 0,54')
    expect(subtitleOf({ ...PROPS, mean: -0.12 })).toBe('Kết quả NDVI · mean −0,12')
  })
  it('says "ước lượng" when the numbers come from a reduced read', () => {
    expect(subtitleOf({ ...PROPS, estimated: true })).toBe('Kết quả NDVI · mean 0,54 · ước lượng')
    expect(resultSubtitle('NDVI', '0,12', true)).toBe('Kết quả NDVI · mean 0,12 · ước lượng')
  })
  it('does not fail when a property is missing', () => {
    expect(subtitleOf({ index: 'ndvi' })).toBe('Kết quả NDVI · mean –')
  })
})

describe('ramp select', () => {
  it('lists the ramps of the server', () => {
    expect(rampOptions([RDYLGN, VIRIDIS], 'rdylgn')).toEqual([{ value: 'rdylgn', label: 'RdYlGn' }, { value: 'viridis', label: 'Viridis' }])
  })
  it('shows only the ramp in use while the list is not loaded', () => {
    expect(rampOptions([], 'rdylgn')).toEqual([{ value: 'rdylgn', label: 'RdYlGn' }])
    expect(rampOptions([], 'other')).toEqual([{ value: 'other', label: 'other' }])
  })
  it('keeps a ramp in use that the server no longer lists', () => {
    expect(rampOptions([VIRIDIS], 'rdylgn')).toEqual([{ value: 'rdylgn', label: 'RdYlGn' }, { value: 'viridis', label: 'Viridis' }])
  })
  it('names a ramp from the list, from the code, or by its id', () => {
    expect(rampName('viridis', [VIRIDIS])).toBe('Viridis')
    expect(rampName('rdylgn', [])).toBe('RdYlGn')
    expect(rampName('x', [])).toBe('x')
  })
})

describe('style defaults', () => {
  it('is the default for the ramp of the index and 0.8', () => {
    expect(isDefaultResultStyle({ rampId: 'rdylgn', fillOpacity: 0.8 }, 'ndvi')).toBe(true)
    expect(isDefaultResultStyle({ rampId: 'viridis', fillOpacity: 0.8 }, 'ndvi')).toBe(false)
    expect(isDefaultResultStyle({ rampId: 'rdylgn', fillOpacity: 0.65 }, 'ndvi')).toBe(false)
  })
  it('shows the fill opacity in percent', () => {
    expect(formatFill(0.8)).toBe('80%')
    expect(formatFill(0.05)).toBe('5%')
  })
  it('names the layer in every accessible name', () => {
    expect(resultAriaLabels('NDVI · Vùng 1 · a.tif')).toEqual({
      block: 'Kết quả của NDVI · Vùng 1 · a.tif',
      style: 'Style của NDVI · Vùng 1 · a.tif',
      ramp: 'Dải màu của NDVI · Vùng 1 · a.tif',
      fill: 'Độ đục vùng tô của NDVI · Vùng 1 · a.tif',
      restore: 'Khôi phục mặc định cho NDVI · Vùng 1 · a.tif',
    })
  })
})

describe('resultClassRows', () => {
  it('has the four classes in order with their share', () => {
    expect(resultClassRows(PROPS).map((c) => [c.id, c.short, c.percent])).toEqual([['water', 'Nước', 0.8], ['bare', 'Đất trống', 6.2], ['sparse', 'Thưa', 31], ['dense', 'Dày', 62]])
  })
  it('leaves out a class without a number', () => {
    expect(resultClassRows({ class_water: 3, class_dense: 'x' }).map((c) => c.id)).toEqual(['water'])
  })
})

describe('resultSummary', () => {
  it('formats the numbers of the result (vi-VN, real minus sign)', () => {
    const v = resultSummary(PROPS)
    expect(v.context).toBe('NDVI · a.tif')
    expect(v.bands).toBe('Band Red 3 · NIR 4')
    expect(v.stats).toEqual([{ label: 'Mean', value: '0,54' }, { label: 'Median', value: '0,58' }, { label: 'Min', value: '−0,12' }, { label: 'Max', value: '0,86' }])
    expect(v.pixels).toEqual({
      area: 'Diện tích tính: 14,99 ha (1.499 pixel)',
      skipped: 'Bỏ qua 24 pixel: 20 không có dữ liệu (NoData), 4 có mẫu số bằng 0',
    })
    expect(v.classes).toHaveLength(4)
    expect([v.coverage, v.outOfRange, v.estimated]).toEqual([null, null, false])
  })
  it('warns when the region is partly outside the raster, only below 95 %', () => {
    expect(resultSummary({ ...PROPS, coverage: 0.97 }).coverage).toBeNull()
    expect(resultSummary({ ...PROPS, coverage: 0.62 }).coverage?.text).toContain('62 %')
  })
  it('warns about values outside −1…1, with their share of the valid pixels', () => {
    const notice = resultSummary({ ...PROPS, outOfRange: 150 }).outOfRange
    expect(notice?.title).toBe('150 pixel (10 %) có NDVI ngoài khoảng −1 đến 1.')
    expect(notice?.text).toContain('scale/offset')
  })
  it('marks an estimate', () => {
    expect(resultSummary({ ...PROPS, estimated: true }).estimated).toBe(true)
  })
  it('does not fail when properties are missing', () => {
    const v = resultSummary({})
    expect(v.stats.every((s) => s.value === '–')).toBe(true)
    expect(v.classes).toEqual([])
  })
})

describe('zonesEstimated', () => {
  it('is null when the band polygons come from the pixels of the file', () => {
    expect(zonesEstimated({ zonesEstimated: false, zonesDecimation: 1 })).toBeNull()
    expect(zonesEstimated({})).toBeNull()
  })

  it('has a badge and a sentence with the reduction when the grid is coarser than the file', () => {
    expect(zonesEstimated({ zonesEstimated: true, zonesDecimation: 24 })).toEqual({
      badge: 'Ước lượng',
      note: 'Màu trên bản đồ vẽ từ ảnh đã giảm độ phân giải 24 lần. Giá trị pixel trong popup đọc từ file gốc.',
    })
  })

  it('does not depend on the statistics being estimated', () => {
    expect(subtitleOf({ indexName: 'NDVI', mean: 0.5, estimated: false, zonesEstimated: true, zonesDecimation: 4 })).not.toContain('ước lượng')
    expect(zonesEstimated({ estimated: false, zonesEstimated: true, zonesDecimation: 4 })).not.toBeNull()
  })
})

describe('pixel lines in the Kết quả block and the popup (TC-FE39-02)', () => {
  it('gives the same two lines as the Phân tích tab for the same numbers', () => {
    const response = { valid: 1499, nodata: 20, zeroDenominator: 4 }
    expect(resultSummary(PROPS).pixels).toEqual(pixelLines(response, 149900))
  })

  it('has no second line when nothing was left out, and none for a layer without the counts', () => {
    const clean = { ...PROPS, pixelsNodata: 0, pixelsZeroDenominator: 0 }
    expect(resultSummary(clean).pixels.skipped).toBeNull()
    const { pixelsNodata: _a, pixelsZeroDenominator: _b, ...old } = PROPS
    expect(resultSummary(old).pixels.skipped).toBeNull()
  })
})
