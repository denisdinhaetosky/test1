import { describe, expect, it } from 'vitest'
import type { RasterMetadata, RasterStats } from './api'
import {
  applyStats,
  availablePresets,
  channelCount,
  defaultStyle,
  displayPreset,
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
  type BandStats,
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

/** Statistics of band `band`, with the P2–98 shifted by `shift` so the bands can be told apart. */
function bandStats(band: number, shift: number): RasterStats {
  const base = stats()
  return {
    ...base,
    bands: [band],
    presets: {
      minmax: { min: base.presets.minmax.min + shift, max: base.presets.minmax.max + shift },
      p2_98: { min: base.presets.p2_98.min + shift, max: base.presets.p2_98.max + shift },
      mean_std2: { min: base.presets.mean_std2.min + shift, max: base.presets.mean_std2.max + shift },
    },
  }
}
const THREE: BandStats = { 1: bandStats(1, 0), 2: bandStats(2, 100), 3: bandStats(3, 200) }
const ONE: BandStats = { 1: stats() }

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
    expect(style).toMatchObject({ mode: expected, bands, preset: 'default', ranges: null, ramp: 'viridis' })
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
    const style: RasterStyle = { mode: 'ramp', bands: [2], ramp: 'inferno', preset: 'custom', ranges: [{ min: 5, max: 90.5 }] }
    expect(styledTileUrl(gray, style, ORIGIN)).toBe(`${TEMPLATE}&mode=ramp&bands=2&min=5&max=90.5&ramp=inferno`)
  })

  it('omits min and max while the range is unknown, and everything but the mode for palette', () => {
    const style = { ...defaultStyle(gray), mode: 'gray-inverted' as const }
    expect(styledTileUrl(gray, style, ORIGIN)).toBe(`${TEMPLATE}&mode=gray-inverted&bands=1`)
    const palette: RasterStyle = { mode: 'palette', bands: [1], ramp: 'viridis', preset: 'default', ranges: null }
    expect(styledTileUrl(gray, palette, ORIGIN)).toBe(`${TEMPLATE}&mode=palette`)
  })

  it('uses ? when the template has no query', () => {
    const plain = { ...gray, map: { ...gray.map!, tileUrlTemplate: '/t/{z}/{x}/{y}.png' } } as RasterMetadata
    expect(styledTileUrl(plain, { ...defaultStyle(plain), preset: 'none', ranges: [{ min: 0, max: 255 }] }, ORIGIN)).toBe(
      `${ORIGIN}/t/{z}/{x}/{y}.png?mode=gray&bands=1&min=0&max=255`,
    )
  })
})

describe('mode changes (TC-FE21-02)', () => {
  it('goes to P2–98 off the upload mode and back to "Mặc định" on return', () => {
    const away = withMode(rgb, defaultStyle(rgb), 'gray')
    expect(away).toMatchObject({ mode: 'gray', bands: [1], preset: 'p2_98', ranges: null })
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
    expect(style).toMatchObject({ mode: 'palette', bands: [1], ranges: null })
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
    const custom = withMin(withPreset(gray, defaultStyle(gray), 'minmax', ONE), 0, 50, 1)
    expect(custom.preset).toBe('custom')
    const next = withBands(gray, custom, [2])
    expect(next).toMatchObject({ bands: [2], preset: 'p2_98', ranges: null })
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
    const ranged = withPreset(gray, withMode(gray, defaultStyle(gray), 'gray-inverted'), 'minmax', ONE)
    const asRamp = withMode(gray, ranged, 'ramp')
    expect(asRamp).toMatchObject({ mode: 'ramp', bands: [1], preset: 'minmax', ranges: [{ min: 10, max: 4000 }] })
    const other = withRamp(asRamp, 'terrain')
    expect(other).toMatchObject({ ramp: 'terrain', preset: 'minmax', ranges: [{ min: 10, max: 4000 }] })
    expect(withRamp(other, 'terrain')).toBe(other)
  })

  it('"Mặc định" does not survive a move off the upload combination', () => {
    // Upload is gray band 1: Gray → Gray inverted keeps band but not the upload's mode.
    const next = withMode(gray, defaultStyle(gray), 'gray-inverted')
    expect(next).toMatchObject({ preset: 'p2_98', ranges: null })
  })

  it('presets come from the statistics; "none" is 0–255; "default" only on the upload combination', () => {
    const style = defaultStyle(gray)
    expect(withPreset(gray, style, 'p2_98', ONE)).toMatchObject({ preset: 'p2_98', ranges: [{ min: 300, max: 2900 }] })
    expect(withPreset(gray, style, 'mean_std2', ONE)).toMatchObject({ ranges: [{ min: 200, max: 1800 }] })
    expect(withPreset(gray, style, 'none', null)).toMatchObject({ preset: 'none', ranges: [{ min: 0, max: 255 }] })
    expect(withPreset(gray, style, 'minmax', null)).toMatchObject({ preset: 'minmax', ranges: null })
    const ramp = withMode(gray, style, 'ramp')
    expect(withPreset(gray, ramp, 'default', null)).toBe(ramp)
    expect(availablePresets(gray, style)[0]).toBe('default')
    expect(availablePresets(gray, ramp)).not.toContain('default')
  })

  it('a preset chosen before the statistics arrive is filled in later', () => {
    const waiting = withPreset(gray, defaultStyle(gray), 'minmax', null)
    expect(needsStats(waiting)).toBe(true)
    const filled = applyStats(waiting, ONE)
    expect(filled).toMatchObject({ ranges: [{ min: 10, max: 4000 }] })
    expect(needsStats(filled)).toBe(false)
    expect(applyStats(filled, ONE)).toBe(filled)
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
  const ranged = withPreset(gray, defaultStyle(gray), 'minmax', ONE) // 10–4000

  it('a hand edit makes the preset Custom', () => {
    expect(withMin(ranged, 0, 100, 1)).toMatchObject({ preset: 'custom', ranges: [{ min: 100, max: 4000 }] })
    expect(withMax(ranged, 0, 3000, 1)).toMatchObject({ preset: 'custom', ranges: [{ min: 10, max: 3000 }] })
  })

  it('min above max stops at max − step; max below min stops at min + step', () => {
    expect(withMin(ranged, 0, 9000, 1).ranges?.[0].min).toBe(3999)
    expect(withMax(ranged, 0, -5, 1).ranges?.[0].max).toBe(11)
    expect(withMin(ranged, 0, 4000, 0.5).ranges?.[0].min).toBe(3999.5)
  })

  it('ignores values that are not finite numbers, and edits while the range is unknown', () => {
    expect(withMin(ranged, 0, Number.NaN, 1)).toBe(ranged)
    expect(withMax(ranged, 0, Infinity, 1)).toBe(ranged)
    expect(withMin(ranged, 1, 5, 1)).toBe(ranged) // a channel that does not exist
    const unknown = defaultStyle(gray)
    expect(withMin(unknown, 0, 5, 1)).toBe(unknown)
    expect(withMax(unknown, 0, 5, 1)).toBe(unknown)
  })

  it('clamps to the limit the server accepts', () => {
    expect(withMax(ranged, 0, 1e300, 1).ranges?.[0].max).toBe(1e38)
    expect(withMin(ranged, 0, -1e300, 1).ranges?.[0].min).toBe(-1e38)
  })
})

describe('Palette without a colormap (TC-FE21-06)', () => {
  const palette = withMode(gray, defaultStyle(gray), 'palette')

  it('is drawn as Gray band 1 with P2–98 and flagged', () => {
    const result = effectiveRequest(gray, palette, stats(false))
    expect(result.noColormap).toBe(true)
    expect(result.pending).toBe(false)
    expect(result.style).toMatchObject({ mode: 'gray', bands: [1], preset: 'p2_98', ranges: [{ min: 300, max: 2900 }] })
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
    expect(result.style).toMatchObject({ mode: 'gray', ranges: null })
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

describe('stretch per channel (CR-11, TC-FE40)', () => {
  const rgbOther = meta('rgb', [1, 2, 3], 4) // a 4-band file: RGB over 1,2,3 is the upload combination
  const start = defaultStyle(rgbOther)

  it('RGB has three channels, every other mode one (TC-FE40-01)', () => {
    expect(channelCount('rgb')).toBe(3)
    for (const mode of ['gray', 'gray-inverted', 'ramp', 'palette'] as const) expect(channelCount(mode)).toBe(1)
  })

  it('a preset sets each channel from the statistics of its own band (TC-FE40-01)', () => {
    const style = withPreset(rgbOther, start, 'p2_98', THREE)
    expect(style.ranges).toEqual([
      { min: 300, max: 2900 },
      { min: 400, max: 3000 },
      { min: 500, max: 3100 },
    ])
    expect(withPreset(rgbOther, start, 'minmax', THREE).ranges?.[2]).toEqual({ min: 210, max: 4200 })
  })

  it('two channels on the same band get the same range but stay separate entries', () => {
    const same = withBands(rgbOther, start, [2, 2, 2])
    const style = withPreset(rgbOther, same, 'p2_98', THREE)
    expect(style.ranges).toEqual([
      { min: 400, max: 3000 },
      { min: 400, max: 3000 },
      { min: 400, max: 3000 },
    ])
    expect(style.ranges![0]).not.toBe(style.ranges![1])
  })

  it('waits (ranges null) while one band of the style has no statistics yet (TC-FE40-02)', () => {
    const partial: BandStats = { 1: THREE[1], 3: THREE[3] }
    const waiting = withPreset(rgbOther, start, 'p2_98', partial)
    expect(waiting).toMatchObject({ preset: 'p2_98', ranges: null })
    expect(needsStats(waiting)).toBe(true)
    expect(applyStats(waiting, partial)).toBe(waiting)
    const filled = applyStats(waiting, THREE)
    expect(filled.ranges).toHaveLength(3)
    expect(needsStats(filled)).toBe(false)
  })

  it('"Không stretch" is 0–255 for every channel', () => {
    expect(withPreset(rgbOther, start, 'none', null).ranges).toEqual([
      { min: 0, max: 255 },
      { min: 0, max: 255 },
      { min: 0, max: 255 },
    ])
  })

  it('a hand edit changes one channel only and makes the preset Custom (TC-FE40-03)', () => {
    const style = withPreset(rgbOther, start, 'p2_98', THREE)
    const edited = withMin(style, 1, 600, 1)
    expect(edited.preset).toBe('custom')
    expect(edited.ranges).toEqual([
      { min: 300, max: 2900 },
      { min: 600, max: 3000 },
      { min: 500, max: 3100 },
    ])
    expect(withMax(edited, 2, 900, 1).ranges?.[2]).toEqual({ min: 500, max: 900 })
    // Each channel keeps min < max on its own.
    expect(withMin(style, 2, 9000, 1).ranges?.[2]).toEqual({ min: 3099, max: 3100 })
    expect(withMax(style, 0, -9, 1).ranges?.[0]).toEqual({ min: 300, max: 301 })
  })

  it('"Tùy chỉnh" is listed only while the range is hand-edited; "Không stretch" never (TC-FE40-04)', () => {
    const style = withPreset(rgbOther, start, 'p2_98', THREE)
    expect(availablePresets(rgbOther, style)).toEqual(['default', 'minmax', 'p2_98', 'mean_std2'])
    const edited = withMin(style, 0, 400, 1)
    expect(availablePresets(rgbOther, edited)).toEqual(['default', 'minmax', 'p2_98', 'mean_std2', 'custom'])
    // Off the upload combination there is no "Mặc định".
    const moved = withPreset(rgbOther, withBands(rgbOther, start, [2, 3, 4]), 'p2_98', null)
    expect(availablePresets(rgbOther, moved)).toEqual(['minmax', 'p2_98', 'mean_std2'])
    // A style left on "Không stretch" shows as "Tùy chỉnh".
    const none = withPreset(rgbOther, style, 'none', null)
    expect(displayPreset(none)).toBe('custom')
    expect(availablePresets(rgbOther, none)).toContain('custom')
    expect(displayPreset(edited)).toBe('custom')
    expect(displayPreset(style)).toBe('p2_98')
  })

  it('the tile URL has one number per channel, in the order of the bands (TC-FE40-05)', () => {
    const style = withPreset(rgbOther, start, 'p2_98', THREE)
    expect(styledTileUrl(rgbOther, style, ORIGIN)).toBe(
      `${TEMPLATE}&mode=rgb&bands=1,2,3&min=300,400,500&max=2900,3000,3100`,
    )
    const swapped = withBands(rgbOther, withMin(style, 0, 350, 1), [3, 2, 1])
    expect(swapped.ranges).toBeNull() // new bands: back to P2–98 of the new bands (waiting)
    // Single-band modes still give one number.
    const grayStyle = withPreset(gray, withMode(gray, defaultStyle(gray), 'gray-inverted'), 'p2_98', ONE)
    expect(styledTileUrl(gray, grayStyle, ORIGIN)).toBe(`${TEMPLATE}&mode=gray-inverted&bands=1&min=300&max=2900`)
  })

  it('a style without ranges still gives the URL of the server default (TC-FE40-06)', () => {
    expect(styledTileUrl(rgbOther, start, ORIGIN)).toBe(TEMPLATE)
    const waiting = withPreset(rgbOther, start, 'p2_98', null)
    expect(styledTileUrl(rgbOther, waiting, ORIGIN)).toBe(`${TEMPLATE}&mode=rgb&bands=1,2,3`)
  })
})
