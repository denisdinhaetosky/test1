import { describe, expect, it } from 'vitest'
import { MODE_LABELS, MODE_OPTIONS, PRESET_LABELS, bandLabel, presetDescription, styleAriaLabels } from './rasterStyleMessages'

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
