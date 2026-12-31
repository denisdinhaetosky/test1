import { describe, expect, it } from 'vitest'
import {
  BAND_ORDER_NOTE,
  CHANNEL_LEGEND,
  CHANNEL_RANGE_LOADING,
  MODE_LABELS,
  MODE_OPTIONS,
  PRESET_LABELS,
  bandLabel,
  channelAriaLabels,
  channelGroupLabel,
  channelOptionName,
  presetDescription,
  styleAriaLabels,
} from './rasterStyleMessages'

describe('raster style messages', () => {
  it('names every mode and preset', () => {
    expect(MODE_OPTIONS.map((m) => MODE_LABELS[m])).toEqual(['RGB', 'Gray', 'Gray đảo ngược', 'Palette', 'Color ramp'])
    expect(Object.values(PRESET_LABELS).every((label) => label.length > 0)).toBe(true)
    expect(Object.keys(PRESET_LABELS).sort()).toEqual(['custom', 'default', 'mean_std2', 'minmax', 'none', 'p2_98'])
  })

  it('puts the layer name in every accessible name (spec §8.4)', () => {
    const labels = styleAriaLabels('dem_3857.tif')
    expect(labels.mode).toBe('Mode của dem_3857.tif')
    expect(labels.min).toBe('Min stretch của dem_3857.tif')
    expect(labels.red).toBe('Band đỏ của dem_3857.tif')
    for (const label of Object.values(labels)) expect(label).toContain('dem_3857.tif')
  })

  it('each control has its own name', () => {
    const labels = Object.values(styleAriaLabels('a'))
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('describes each preset in one sentence, per band for RGB (spec CR-11 §6.5, TC-FE40-04)', () => {
    expect(presetDescription('default', false, true)).toBe('Giá trị gốc của ảnh 8-bit, không kéo giãn.')
    expect(presetDescription('default', true, false)).toBe(
      'Khoảng tính lúc upload: bỏ 2% pixel tối nhất và 2% sáng nhất của từng band.',
    )
    expect(presetDescription('p2_98', false, false)).toBe('Bỏ 2% pixel tối nhất và 2% sáng nhất của band.')
    expect(presetDescription('p2_98', true, false)).toContain('của từng band')
    expect(presetDescription('minmax', false, false)).toContain('Vài pixel quá sáng hoặc quá tối')
    expect(presetDescription('mean_std2', true, false)).toBe('Trung bình ± 2 độ lệch chuẩn của từng band.')
    expect(presetDescription('custom', false, false)).toBe('Min/Max do bạn chỉnh tay.')
    expect(presetDescription('custom', true, false)).toBe('Min/Max do bạn chỉnh tay cho từng kênh.')
    expect(presetDescription('none', false, false)).toBe(presetDescription('custom', false, false))
  })

  it('labels a band by its number', () => {
    expect(bandLabel(3)).toBe('Band 3')
  })
})

describe('channel row (CR-11 spec §6.6)', () => {
  it('names the group, the options and the range while loading', () => {
    expect(CHANNEL_LEGEND).toBe('Chỉnh')
    expect(channelGroupLabel('a.tif')).toBe('Kênh đang chỉnh của a.tif')
    expect(channelOptionName('G', 2)).toBe('G · Band 2')
    expect(CHANNEL_RANGE_LOADING).toBe('…')
  })

  it('puts the channel and its band in the names of the slider and boxes (TC-FE41-04)', () => {
    expect(channelAriaLabels('a.tif', 'R', 3)).toEqual({
      min: 'Min stretch kênh R (Band 3) của a.tif',
      max: 'Max stretch kênh R (Band 3) của a.tif',
      minNumber: 'Giá trị Min stretch kênh R (Band 3) của a.tif',
      maxNumber: 'Giá trị Max stretch kênh R (Band 3) của a.tif',
    })
    const three = ['R', 'G', 'B'].flatMap((l, i) => Object.values(channelAriaLabels('a', l, i + 1)))
    expect(new Set(three).size).toBe(12)
  })
})

describe('band order note (CR-12 spec §6)', () => {
  it('says the colours come from the band order and what to do', () => {
    expect(BAND_ORDER_NOTE).toBe('Màu ghép theo thứ tự band, file không ghi màu của band. Đổi band ở trên nếu màu không đúng.')
  })
})
