import { describe, expect, it } from 'vitest'
import type { Ramp, RasterMetadata, RasterStats } from './api'
import { defaultStyle, type RasterStyle } from './rasterStyle'
import {
  channelRangeText,
  displayRange,
  displayRanges,
  histogramView,
  isEightBit,
  rampGradient,
  showsBandOrderNote,
  sliderDomain,
  styleDtype,
  withDisplayedRange,
} from './rasterStyleView'

function meta(mode: string, bands: number[], stretch: { min: number; max: number }[] | null, dtype = 'uint16', bandCount = 4) {
  return { id: 'r', bandCount, dtypes: Array(bandCount).fill(dtype), render: { version: 1, mode, bands, stretch } } as unknown as RasterMetadata
}

describe('displayRange', () => {
  it('shows the stored stretch for "Mặc định" (one band)', () => {
    const m = meta('gray', [1], [{ min: 100, max: 900 }])
    expect(displayRange(m, defaultStyle(m), 0)).toEqual({ min: 100, max: 900 })
  })

  it('gives each RGB channel the stored entry of its own band', () => {
    const m = meta('rgb', [1, 2, 3], [{ min: 10, max: 200 }, { min: 5, max: 250 }, { min: 20, max: 180 }])
    expect(displayRanges(m, defaultStyle(m))).toEqual([
      { min: 10, max: 200 },
      { min: 5, max: 250 },
      { min: 20, max: 180 },
    ])
    expect(displayRange(m, defaultStyle(m), 1)).toEqual({ min: 5, max: 250 })
    expect(displayRange(m, defaultStyle(m), 3)).toBeNull()
    const repeated: RasterStyle = { ...defaultStyle(m), bands: [2, 2, 2] }
    expect(displayRanges(m, repeated)).toEqual([
      { min: 5, max: 250 },
      { min: 5, max: 250 },
      { min: 5, max: 250 },
    ])
  })

  it('is 0–255 when nothing is stored (8-bit data)', () => {
    const m = meta('rgb', [1, 2, 3], null, 'uint8')
    expect(displayRanges(m, defaultStyle(m))).toEqual(Array(3).fill({ min: 0, max: 255 }))
  })

  it('uses the style range when it has one, and waits (null) for a preset without one', () => {
    const m = meta('gray', [1], null)
    const custom = { ...defaultStyle(m), preset: 'custom' as const, ranges: [{ min: 5, max: 9 }] }
    expect(displayRange(m, custom, 0)).toEqual({ min: 5, max: 9 })
    expect(displayRange(m, { ...defaultStyle(m), preset: 'p2_98' }, 0)).toBeNull()
  })

  it('never returns an empty range', () => {
    const m = meta('gray', [1], [{ min: 7, max: 7 }])
    expect(displayRange(m, defaultStyle(m), 0)).toEqual({ min: 7, max: 8 })
  })
})

describe('withDisplayedRange', () => {
  it('writes the shown range into a style that had none and keeps the preset', () => {
    const m = meta('gray', [1], [{ min: 100, max: 900 }])
    expect(withDisplayedRange(m, defaultStyle(m))).toMatchObject({ preset: 'default', ranges: [{ min: 100, max: 900 }] })
    const rgb = meta('rgb', [1, 2, 3], [{ min: 1, max: 9 }, { min: 2, max: 8 }, { min: 3, max: 7 }])
    expect(withDisplayedRange(rgb, defaultStyle(rgb)).ranges).toEqual([
      { min: 1, max: 9 },
      { min: 2, max: 8 },
      { min: 3, max: 7 },
    ])
  })

  it('returns the same style when it has a range or the range is not known yet', () => {
    const m = meta('gray', [1], null)
    const ranged = { ...defaultStyle(m), preset: 'custom' as const, ranges: [{ min: 1, max: 2 }] }
    expect(withDisplayedRange(m, ranged)).toBe(ranged)
    const waiting = { ...defaultStyle(m), preset: 'p2_98' as const }
    expect(withDisplayedRange(m, waiting)).toBe(waiting)
  })
})

describe('sliderDomain', () => {
  const stats = { min: 0, max: 1000 } as RasterStats

  it('is the data range', () => {
    expect(sliderDomain(stats, { min: 100, max: 500 })).toEqual({ min: 0, max: 1000 })
  })

  it('grows to hold a range typed outside the data', () => {
    expect(sliderDomain(stats, { min: -50, max: 4000 })).toEqual({ min: -50, max: 4000 })
  })

  it('without statistics it follows the current range, and is never empty', () => {
    expect(sliderDomain(null, { min: 3, max: 9 })).toEqual({ min: 3, max: 9 })
    expect(sliderDomain({ min: 5, max: 5 } as RasterStats, { min: 5, max: 5 })).toEqual({ min: 5, max: 6 })
  })
})

describe('histogramView', () => {
  const histogram = { min: 0, max: 100, counts: [0, 10, 40, 20] }

  it('normalises to the tallest bin and dims bins outside the range', () => {
    const view = histogramView(histogram, { min: 25, max: 75 })
    expect(view.bars.map((b) => b.height)).toEqual([0, 0.25, 1, 0.5])
    expect(view.bars.map((b) => b.inRange)).toEqual([false, true, true, false])
    expect(view.minMark).toBe(0.25)
    expect(view.maxMark).toBe(0.75)
  })

  it('clamps the marks to the ends', () => {
    const view = histogramView(histogram, { min: -50, max: 500 })
    expect([view.minMark, view.maxMark]).toEqual([0, 1])
    expect(view.bars.every((b) => b.inRange)).toBe(true)
  })

  it('copes with empty counts and a flat histogram', () => {
    expect(histogramView({ min: 1, max: 1, counts: [] }, { min: 0, max: 2 }).bars).toEqual([])
    expect(histogramView({ min: 1, max: 1, counts: [0, 0] }, { min: 0, max: 2 }).bars.map((b) => b.height)).toEqual([0, 0])
  })
})

describe('rampGradient', () => {
  const ramp: Ramp = { id: 'x', name: 'X', stops: [[0, '#000000'], [0.1115, '#ff0000'], [1, '#ffffff']] }

  it('builds a left-to-right gradient from the stops', () => {
    expect(rampGradient(ramp)).toBe('linear-gradient(to right, #000000 0%, #ff0000 11.2%, #ffffff 100%)')
  })

  it('is "none" without a ramp or stops', () => {
    expect(rampGradient(undefined)).toBe('none')
    expect(rampGradient({ ...ramp, stops: [] })).toBe('none')
  })
})

describe('styleDtype', () => {
  it('prefers the statistics, then the metadata of the band', () => {
    const m = meta('gray', [1], null, 'int16')
    expect(styleDtype(m, 2, { dtype: 'float32' } as RasterStats)).toBe('float32')
    expect(styleDtype(m, 2, null)).toBe('int16')
  })
})

describe('channelRangeText', () => {
  it('formats the range by data type and shows "…" while it is not known', () => {
    expect(channelRangeText({ min: 301.2, max: 2950.7 }, 'uint16')).toBe('301–2951')
    expect(channelRangeText({ min: 0.12345, max: 0.98765 }, 'float32')).toBe('0.1235–0.9877')
    expect(channelRangeText(null, 'uint16')).toBe('…')
  })
})

describe('isEightBit', () => {
  it('is true only when every band in use is uint8', () => {
    const m = { ...meta('rgb', [1, 2, 3], null, 'uint8'), dtypes: ['uint8', 'uint8', 'uint16', 'uint8'] } as RasterMetadata
    expect(isEightBit(m, { ...defaultStyle(m), bands: [1, 2, 4] })).toBe(true)
    expect(isEightBit(m, { ...defaultStyle(m), bands: [1, 2, 3] })).toBe(false)
  })
})

// TC-FE42-02
describe('showsBandOrderNote', () => {
  const ordered = (source: RasterMetadata['render']['source']) =>
    ({ ...meta('rgb', [1, 2, 3], null, 'uint16', 4), render: { version: 2, mode: 'rgb', bands: [1, 2, 3], source, stretch: null } }) as unknown as RasterMetadata

  it('shows while the style is the upload\'s own and the colours came from the band order', () => {
    const m = ordered('bandOrder')
    expect(showsBandOrderNote(m, defaultStyle(m))).toBe(true)
  })

  it('goes away when the band or the mode changes, and is back after restoring the default', () => {
    const m = ordered('bandOrder')
    const start = defaultStyle(m)
    expect(showsBandOrderNote(m, { ...start, bands: [1, 2, 4], preset: 'p2_98' })).toBe(false)
    expect(showsBandOrderNote(m, { ...start, mode: 'gray', bands: [1], preset: 'p2_98' })).toBe(false)
    expect(showsBandOrderNote(m, defaultStyle(m))).toBe(true)
  })

  it('is never shown for another source or for a raster without a source', () => {
    for (const source of ['colorInterp', 'description', 'wavelength', null, undefined] as const) {
      const m = ordered(source)
      expect(showsBandOrderNote(m, defaultStyle(m))).toBe(false)
    }
  })
})
