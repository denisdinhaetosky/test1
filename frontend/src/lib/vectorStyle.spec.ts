import { describe, expect, it } from 'vitest'
import {
  defaultVectorStyle,
  isDefaultVectorStyle,
  isHexColor,
  styleControlsFor,
  VECTOR_PALETTE,
  vectorStylePaint,
  withVectorStyle,
} from './vectorStyle'

/** WCAG relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('vectorStyle', () => {
  it('has 8 distinct palette colours with a name each', () => {
    expect(VECTOR_PALETTE).toHaveLength(8)
    expect(new Set(VECTOR_PALETTE.map((p) => p.color)).size).toBe(8)
    for (const p of VECTOR_PALETTE) {
      expect(isHexColor(p.color)).toBe(true)
      expect(p.name.length).toBeGreaterThan(0)
    }
  })

  it('keeps every palette colour at 3:1 or more on the lightest and darkest basemaps (TC-FE23-09)', () => {
    const backgrounds = ['#f2f3f0', '#f8f4f0', '#f2efe9', '#f3f4f6', '#0c0c0c']
    for (const { color } of VECTOR_PALETTE) {
      for (const bg of backgrounds) expect(contrast(color, bg), `${color} on ${bg}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('default style is the one used before CR-08', () => {
    expect(defaultVectorStyle('#D62728')).toEqual({ color: '#d62728', lineWidth: 2, pointRadius: 5, fillOpacity: 0.25 })
    expect(isDefaultVectorStyle(defaultVectorStyle('#d62728'), '#d62728')).toBe(true)
    expect(isDefaultVectorStyle(withVectorStyle(defaultVectorStyle('#d62728'), { lineWidth: 3 }), '#d62728')).toBe(false)
  })

  it('rounds values to their step and keeps them in range (TC-FE23-04)', () => {
    const base = defaultVectorStyle('#d62728')
    expect(withVectorStyle(base, { lineWidth: 100 }).lineWidth).toBe(8)
    expect(withVectorStyle(base, { lineWidth: 0 }).lineWidth).toBe(0.5)
    expect(withVectorStyle(base, { lineWidth: 2.2 }).lineWidth).toBe(2)
    expect(withVectorStyle(base, { pointRadius: 99 }).pointRadius).toBe(12)
    expect(withVectorStyle(base, { pointRadius: 5.6 }).pointRadius).toBe(6)
    expect(withVectorStyle(base, { fillOpacity: 2 }).fillOpacity).toBe(1)
    expect(withVectorStyle(base, { fillOpacity: -1 }).fillOpacity).toBe(0)
    expect(withVectorStyle(base, { fillOpacity: 0.33 }).fillOpacity).toBe(0.35)
    expect(withVectorStyle(base, { lineWidth: Number.NaN }).lineWidth).toBe(2)
  })

  it('ignores a colour that is not #rrggbb and lower-cases a good one', () => {
    const base = defaultVectorStyle('#d62728')
    expect(withVectorStyle(base, { color: 'red' }).color).toBe('#d62728')
    expect(withVectorStyle(base, { color: '#fff' }).color).toBe('#d62728')
    expect(withVectorStyle(base, { color: '#1F77B4' }).color).toBe('#1f77b4')
  })

  it('shows controls by geometry type (spec §5)', () => {
    expect(styleControlsFor(['Point'])).toEqual({ point: true, line: false, area: false })
    expect(styleControlsFor(['MultiLineString'])).toEqual({ point: false, line: true, area: false })
    expect(styleControlsFor(['Polygon'])).toEqual({ point: false, line: true, area: true })
    expect(styleControlsFor(['Point', 'MultiPolygon'])).toEqual({ point: true, line: true, area: true })
    expect(styleControlsFor([])).toEqual({ point: false, line: false, area: false })
  })

  it('maps the style to paint of the four style-layers; outline is 0.75 of the line width', () => {
    const style = withVectorStyle(defaultVectorStyle('#1f77b4'), { lineWidth: 4, pointRadius: 8 })
    const paint = vectorStylePaint({ id: 'layer-vector-v1', vectorStyle: style })
    expect(paint).toContainEqual({ styleLayerId: 'layer-vector-v1-fill', property: 'fill-color', value: '#1f77b4' })
    expect(paint).toContainEqual({ styleLayerId: 'layer-vector-v1-outline', property: 'line-color', value: '#1f77b4' })
    expect(paint).toContainEqual({ styleLayerId: 'layer-vector-v1-outline', property: 'line-width', value: 3 })
    expect(paint).toContainEqual({ styleLayerId: 'layer-vector-v1-line', property: 'line-width', value: 4 })
    expect(paint).toContainEqual({ styleLayerId: 'layer-vector-v1-circle', property: 'circle-radius', value: 8 })
    expect(paint).toContainEqual({ styleLayerId: 'layer-vector-v1-circle', property: 'circle-color', value: '#1f77b4' })
    expect(vectorStylePaint({ id: 'layer-raster-r1' })).toEqual([])
  })
})
