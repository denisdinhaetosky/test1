import { describe, expect, it } from 'vitest'
import type { RasterMetadata, RasterStats } from './api'
import {
  applyStats,
  availablePresets,
  defaultStyle,
  effectiveRequest,
  formatStretchValue,
  isDefaultStyle,
  isUploadCombination,
  needsStats,
  sliderStep,
  statsBands,
  styledTileUrl,
  tileUrlFor,
  withBands,
  withMax,
  withMin,
  withMode,
  withPreset,
  withRamp,
  type RasterStyle,
} from './rasterStyle'

const ORIGIN = 'http://localhost:5173'

function meta(mode: string, bands: number[], bandCount = bands.length, dtype = 'uint8'): RasterMetadata {
  return {
    id: 'r1',
    bandCount,
    dtypes: Array(bandCount).fill(dtype),
    render: { version: 1, mode, bands, stretch: null },
    map: {
      bounds: [0, 0, 1, 1],
      tileMatrixSet: 'WebMercatorQuad',
      scheme: 'xyz',
      tileSize: 256,
      minZoom: 0,
      maxZoom: 10,
      renderVersion: 'r1-m1',
      tileUrlTemplate: '/api/rasters/r1/map-tiles/{z}/{x}/{y}.png?v=r1-m1',
    },
  } as unknown as RasterMetadata
}

const TEMPLATE = `${ORIGIN}/api/rasters/r1/map-tiles/{z}/{x}/{y}.png?v=r1-m1`

function stats(hasColormap = false): RasterStats {
  return {
    bands: [1],
    dtype: 'uint16',
    hasColormap,
    estimated: true,
    validCount: 10,
    min: 10,
    max: 4000,
    mean: 1000,
    std: 400,
    presets: {
      minmax: { min: 10, max: 4000 },
      p2_98: { min: 300, max: 2900 },
      mean_std2: { min: 200, max: 1800 },
    },
    histogram: { min: 10, max: 4000, counts: [] },
  }
}

const rgb = meta('rgb', [1, 2, 3])
const gray = meta('gray', [1], 4, 'uint16')

describe('defaultStyle (TC-FE21-01)', () => {
  it.each([
    ['rgb', [1, 2, 3], 'rgb'],
    ['rgba', [1, 2, 3], 'rgb'],
    ['gray', [1], 'gray'],
    ['fallback-gray', [1], 'gray'],
    ['palette', [1], 'palette'],
  ])('upload mode %s gives style mode %s', (uploadMode, bands, expected) => {
    const m = meta(uploadMode, bands)
    const style = defaultStyle(m)
    expect(style).toMatchObject({ mode: expected, bands, preset: 'default', min: null, max: null, ramp: 'viridis' })
    expect(isDefaultStyle(m, style)).toBe(true)
    expect(styledTileUrl(m, style, ORIGIN)).toBe(TEMPLATE)
  })

  it('does not share the band array with the metadata', () => {
    const style = defaultStyle(rgb)
    style.bands.push(9)
    expect(rgb.render.bands).toEqual([1, 2, 3])
  })

  it('refuses a raster that cannot be shown on the map', () => {
    expect(() => styledTileUrl({ ...rgb, map: null }, defaultStyle(rgb), ORIGIN)).toThrow()
  })
})

describe('styledTileUrl', () => {
  it('adds the parameters in the fixed order mode, bands, min, max, ramp', () => {
    const style: RasterStyle = { mode: 'ramp', bands: [2], ramp: 'inferno', preset: 'custom', min: 5, max: 90.5 }
    expect(styledTileUrl(gray, style, ORIGIN)).toBe(`${TEMPLATE}&mode=ramp&bands=2&min=5&max=90.5&ramp=inferno`)
  })

  it('omits min and max while the range is unknown, and everything but the mode for palette', () => {
    const style = { ...defaultStyle(gray), mode: 'gray-inverted' as const }
    expect(styledTileUrl(gray, style, ORIGIN)).toBe(`${TEMPLATE}&mode=gray-inverted&bands=1`)
    const palette: RasterStyle = { mode: 'palette', bands: [1], ramp: 'viridis', preset: 'default', min: null, max: null }
    expect(styledTileUrl(gray, palette, ORIGIN)).toBe(`${TEMPLATE}&mode=palette`)
  })

  it('uses ? when the template has no query', () => {
    const plain = { ...gray, map: { ...gray.map!, tileUrlTemplate: '/t/{z}/{x}/{y}.png' } } as RasterMetadata
    expect(styledTileUrl(plain, { ...defaultStyle(plain), preset: 'none', min: 0, max: 255 }, ORIGIN)).toBe(
      `${ORIGIN}/t/{z}/{x}/{y}.png?mode=gray&bands=1&min=0&max=255`,
    )
  })
})

describe('mode changes (TC-FE21-02)', () => {
  it('goes to P2–98 off the upload mode and back to "Mặc định" on return', () => {
    const away = withMode(rgb, defaultStyle(rgb), 'gray')
    expect(away).toMatchObject({ mode: 'gray', bands: [1], preset: 'p2_98', min: null, max: null })
    expect(isUploadCombination(rgb, away)).toBe(false)
    const back = withMode(rgb, away, 'rgb')
    expect(back).toMatchObject({ mode: 'rgb', bands: [1, 2, 3], preset: 'default' })
    expect(isDefaultStyle(rgb, back)).toBe(true)
  })

  it('picks bands for RGB on a multi-band gray upload, and 1,1,1 on a single band', () => {
    expect(withMode(gray, defaultStyle(gray), 'rgb').bands).toEqual([1, 2, 3])
    const single = meta('gray', [1])
    expect(withMode(single, defaultStyle(single), 'rgb').bands).toEqual([1, 1, 1])
  })

  it('palette always uses band 1 and has no stretch', () => {
    const style = withMode(rgb, defaultStyle(rgb), 'palette')
    expect(style).toMatchObject({ mode: 'palette', bands: [1], min: null, max: null })
    expect(availablePresets(rgb, style)).toEqual([])
    expect(withPreset(rgb, style, 'none', null)).toBe(style)
  })

  it('returns the same object for the same mode', () => {
    const style = defaultStyle(gray)
    expect(withMode(gray, style, 'gray')).toBe(style)
  })
})

describe('bands changes (TC-FE21-03)', () => {
  it('a custom range goes back to P2–98 of the new band', () => {
    const custom = withMin(withPreset(gray, defaultStyle(gray), 'minmax', stats()), 50, 1)
    expect(custom.preset).toBe('custom')
    const next = withBands(gray, custom, [2])
    expect(next).toMatchObject({ bands: [2], preset: 'p2_98', min: null, max: null })
  })

  it('ignores bands outside the file, the wrong count and the same bands', () => {
    const style = defaultStyle(gray)
    expect(withBands(gray, style, [5])).toBe(style)
    expect(withBands(gray, style, [1, 2])).toBe(style)
    expect(withBands(gray, style, [1])).toBe(style)
    expect(withBands(gray, style, [1.5])).toBe(style)
  })

  it('RGB takes three bands, repeats allowed', () => {
    const m = meta('rgb', [1, 2, 3], 4)
    expect(withBands(m, defaultStyle(m), [4, 4, 4]).bands).toEqual([4, 4, 4])
    expect(withBands(m, defaultStyle(m), [1, 2, 4])).toMatchObject({ preset: 'p2_98' })
  })
})

describe('ramp and stretch (TC-FE21-04)', () => {
  it('Gray → Color ramp on the same band keeps the range; a new ramp keeps it too', () => {
    const ranged = withPreset(gray, withMode(gray, defaultStyle(gray), 'gray-inverted'), 'minmax', stats())
    const asRamp = withMode(gray, ranged, 'ramp')
    expect(asRamp).toMatchObject({ mode: 'ramp', bands: [1], preset: 'minmax', min: 10, max: 4000 })
    const other = withRamp(asRamp, 'terrain')
    expect(other).toMatchObject({ ramp: 'terrain', preset: 'minmax', min: 10, max: 4000 })
    expect(withRamp(other, 'terrain')).toBe(other)
  })

  it('"Mặc định" does not survive a move off the upload combination', () => {
    // Upload is gray band 1: Gray → Gray inverted keeps band but not the upload's mode.
    const next = withMode(gray, defaultStyle(gray), 'gray-inverted')
    expect(next).toMatchObject({ preset: 'p2_98', min: null, max: null })
  })

  it('presets come from the statistics; "none" is 0–255; "default" only on the upload combination', () => {
    const style = defaultStyle(gray)
    expect(withPreset(gray, style, 'p2_98', stats())).toMatchObject({ preset: 'p2_98', min: 300, max: 2900 })
    expect(withPreset(gray, style, 'mean_std2', stats())).toMatchObject({ min: 200, max: 1800 })
    expect(withPreset(gray, style, 'none', null)).toMatchObject({ preset: 'none', min: 0, max: 255 })
    expect(withPreset(gray, style, 'minmax', null)).toMatchObject({ preset: 'minmax', min: null, max: null })
    const ramp = withMode(gray, style, 'ramp')
    expect(withPreset(gray, ramp, 'default', null)).toBe(ramp)
    expect(availablePresets(gray, style)[0]).toBe('default')
    expect(availablePresets(gray, ramp)).not.toContain('default')
  })

  it('a preset chosen before the statistics arrive is filled in later', () => {
    const waiting = withPreset(gray, defaultStyle(gray), 'minmax', null)
    expect(needsStats(waiting)).toBe(true)
    const filled = applyStats(waiting, stats())
    expect(filled).toMatchObject({ min: 10, max: 4000 })
    expect(needsStats(filled)).toBe(false)
    expect(applyStats(filled, stats())).toBe(filled)
  })

  it('"default" never needs statistics', () => {
    expect(needsStats(defaultStyle(gray))).toBe(false)
  })

  it('statsBands sorts and drops repeats; palette asks for band 1', () => {
    expect(statsBands({ ...defaultStyle(rgb), bands: [3, 1, 3] })).toEqual([1, 3])
    expect(statsBands(withMode(rgb, defaultStyle(rgb), 'palette'))).toEqual([1])
  })
})

describe('min and max (TC-FE21-05)', () => {
  const ranged = withPreset(gray, defaultStyle(gray), 'minmax', stats()) // 10–4000

  it('a hand edit makes the preset Custom', () => {
    expect(withMin(ranged, 100, 1)).toMatchObject({ preset: 'custom', min: 100, max: 4000 })
    expect(withMax(ranged, 3000, 1)).toMatchObject({ preset: 'custom', min: 10, max: 3000 })
  })

  it('min above max stops at max − step; max below min stops at min + step', () => {
    expect(withMin(ranged, 9000, 1).min).toBe(3999)
    expect(withMax(ranged, -5, 1).max).toBe(11)
    expect(withMin(ranged, 4000, 0.5).min).toBe(3999.5)
  })

  it('ignores values that are not finite numbers, and edits while the range is unknown', () => {
    expect(withMin(ranged, Number.NaN, 1)).toBe(ranged)
    expect(withMax(ranged, Infinity, 1)).toBe(ranged)
    const unknown = defaultStyle(gray)
    expect(withMin(unknown, 5, 1)).toBe(unknown)
    expect(withMax(unknown, 5, 1)).toBe(unknown)
  })

  it('clamps to the limit the server accepts', () => {
    expect(withMax(ranged, 1e300, 1).max).toBe(1e38)
    expect(withMin(ranged, -1e300, 1).min).toBe(-1e38)
  })
})

describe('Palette without a colormap (TC-FE21-06)', () => {
  const palette = withMode(gray, defaultStyle(gray), 'palette')

  it('is drawn as Gray band 1 with P2–98 and flagged', () => {
    const result = effectiveRequest(gray, palette, stats(false))
    expect(result.noColormap).toBe(true)
    expect(result.pending).toBe(false)
    expect(result.style).toMatchObject({ mode: 'gray', bands: [1], preset: 'p2_98', min: 300, max: 2900 })
    expect(tileUrlFor(gray, palette, stats(false), ORIGIN)).toBe(`${TEMPLATE}&mode=gray&bands=1&min=300&max=2900`)
  })

  it('stays Palette when the file has a colormap', () => {
    const result = effectiveRequest(gray, palette, stats(true))
    expect(result).toEqual({ style: palette, noColormap: false, pending: false })
  })

  it('is pending, asking Gray without a range, until the statistics are known', () => {
    const result = effectiveRequest(gray, palette, null)
    expect(result.pending).toBe(true)
    expect(result.noColormap).toBe(false)
    expect(result.style).toMatchObject({ mode: 'gray', min: null, max: null })
  })

  it('a palette upload always has its colormap', () => {
    const m = meta('palette', [1])
    const style = defaultStyle(m)
    expect(effectiveRequest(m, style, null)).toEqual({ style, noColormap: false, pending: false })
  })

  it('other modes pass through unchanged', () => {
    const style = defaultStyle(gray)
    expect(effectiveRequest(gray, style, null).style).toBe(style)
  })
})

describe('number formats (spec §8.2)', () => {
  it('integers for integer data, 4 significant digits for floats', () => {
    expect(formatStretchValue('uint16', 301.4)).toBe('301')
    expect(formatStretchValue('int8', -12.6)).toBe('-13')
    expect(formatStretchValue('float32', 0.123456)).toBe('0.1235')
    expect(formatStretchValue('float64', 12345.678)).toBe('12350')
    expect(formatStretchValue('float32', Number.NaN)).toBe('')
  })

  it('slider step is 1 for integers and 1/256 of the range for floats', () => {
    expect(sliderStep('uint8', 0, 255)).toBe(1)
    expect(sliderStep('float32', 0, 512)).toBe(2)
    expect(sliderStep('float32', 1, 1)).toBe(1)
  })
})
