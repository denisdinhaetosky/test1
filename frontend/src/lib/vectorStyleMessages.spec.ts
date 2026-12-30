import { describe, expect, it } from 'vitest'
import { VECTOR_PALETTE } from './vectorStyle'
import { colorName, formatFillOpacity, formatLineWidth, formatPointRadius, vectorAriaLabels } from './vectorStyleMessages'

describe('vectorStyleMessages', () => {
  it('names the 8 palette colours and falls back to the code for a custom colour', () => {
    expect(VECTOR_PALETTE.map((p) => colorName(p.color))).toEqual(VECTOR_PALETTE.map((p) => p.name))
    expect(colorName('#D62728')).toBe('Đỏ')
    expect(colorName('#123456')).toBe('#123456')
  })

  it('formats values with their unit', () => {
    expect(formatLineWidth(2)).toBe('2 px')
    expect(formatLineWidth(0.5)).toBe('0.5 px')
    expect(formatPointRadius(5)).toBe('5 px')
    expect(formatFillOpacity(0.25)).toBe('25%')
    expect(formatFillOpacity(1)).toBe('100%')
  })

  it('puts the layer name into every accessible name (spec §6.4)', () => {
    const labels = vectorAriaLabels('roads.geojson')
    for (const text of Object.values(labels)) expect(text).toContain('roads.geojson')
    expect(labels.restore).toBe('Khôi phục mặc định cho roads.geojson')
  })
})
