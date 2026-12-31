import { describe, expect, it } from 'vitest'
import type { AnalysisResponse, RasterMetadata } from './api'
import {
  analysableRasters,
  analysisKey,
  resultLayerKey,
  bboxCoverage,
  candidateLabel,
  chooseRaster,
  polygonBbox,
  rasterCandidates,
  bandHint,
  bandOptions,
  blockedReason,
  buildRequest,
  classRows,
  colorAt,
  COVERAGE_WARNING_BELOW,
  coverageWarningPercent,
  fileScaling,
  fileScalingText,
  formatArea,
  formatCount,
  formatIndex,
  pixelLines,
  formatPercent,
  histogramBars,
  histogramSummary,
  isStale,
  noOverride,
  overrideFromFile,
  parseDecimal,
  resultContext,
  resultScalingText,
  suggestedBands,
  type AnalysisInputs,
  type AnalysisRegionChoice,
} from './analysis'
import type { LogicalLayer } from './layerStack'

const info = (band: number, description: string | null, scale = 1, offset = 0) => ({ band, description, colorInterp: 'undefined', wavelengthUm: null, scale, offset })

function meta(over: Partial<RasterMetadata> = {}): RasterMetadata {
  return {
    id: 'r1',
    bandCount: 4,
    mapDisplayable: true,
    scales: [1, 1, 1, 1],
    offsets: [0, 0, 0, 0],
    bandInfo: [info(1, 'blue'), info(2, 'green'), info(3, 'red'), info(4, 'nir')],
    indexBandSuggestion: { red: 3, nir: 4, source: { red: 'description', nir: 'description' } },
    ...over,
  } as unknown as RasterMetadata
}

const square: AnalysisRegionChoice = { kind: 'drawn', id: 'a', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }
const feature: AnalysisRegionChoice = { kind: 'feature', vectorId: 'v1', fid: 3 }

function inputs(over: Partial<AnalysisInputs> = {}): AnalysisInputs {
  return { raster: { id: 'r1', meta: meta() }, bands: { red: 3, nir: 4 }, override: noOverride(), region: square, ...over }
}

describe('analysableRasters', () => {
  const layer = (id: string, kind: 'raster' | 'vector') => ({ id, kind }) as LogicalLayer
  it('keeps raster layers that the map can show and that have two or more bands', () => {
    const metas: Record<string, RasterMetadata> = {
      ok: meta(),
      single: meta({ bandCount: 1 }),
      hidden: meta({ mapDisplayable: false }),
    }
    const result = analysableRasters([layer('ok', 'raster'), layer('single', 'raster'), layer('hidden', 'raster'), layer('v', 'vector'), layer('nometa', 'raster')], (id) => metas[id])
    expect(result.map((r) => r.layer.id)).toEqual(['ok'])
  })
})

describe('bands', () => {
  it('names a band with its description when the file has one', () => {
    expect(bandOptions(meta()).map((o) => o.label)).toEqual(['1 · blue', '2 · green', '3 · red', '4 · nir'])
    expect(bandOptions(meta({ bandInfo: [info(1, null), info(3, '  ')] } as never)).map((o) => o.label)).toEqual(['1', '2', '3', '4'])
  })

  it('fills the suggestion the file gives, and nothing otherwise (TC-FE28-03)', () => {
    expect(suggestedBands(meta())).toEqual({ red: 3, nir: 4 })
    const none = meta({ indexBandSuggestion: { red: null, nir: null, source: { red: null, nir: null } } })
    expect(suggestedBands(none)).toEqual({ red: null, nir: null })
  })

  it('ignores a suggestion outside the bands of the raster', () => {
    const bad = meta({ indexBandSuggestion: { red: 9, nir: 0, source: { red: 'description', nir: 'description' } } })
    expect(suggestedBands(bad)).toEqual({ red: null, nir: null })
  })

  it('tells where the filled values came from, and says so when there is no suggestion', () => {
    expect(bandHint(meta(), { red: 3, nir: 4 })).toBe('Gợi ý: Red từ tên band, NIR từ tên band.')
    expect(bandHint(meta(), { red: 3, nir: 1 })).toBe('Gợi ý: Red từ tên band.')
    expect(bandHint(meta(), { red: 1, nir: 2 })).toBeNull()
    const none = meta({ indexBandSuggestion: { red: null, nir: null, source: { red: null, nir: null } } })
    expect(bandHint(none, { red: null, nir: null })).toBe('Chưa có gợi ý cho raster này: file không đủ thông tin để nhận ra band Red và NIR.')
  })
})

describe('scale and offset', () => {
  it('reads the values of the file, with GDAL defaults', () => {
    const scaled = meta({ bandInfo: [info(3, 'red', 0.0001, -0.1), info(4, 'nir', 0.0001, -0.1)] } as never)
    expect(fileScaling(scaled, 3)).toEqual({ scale: 0.0001, offset: -0.1 })
    expect(fileScaling(meta({ bandInfo: [] } as never), 2)).toEqual({ scale: 1, offset: 0 })
  })

  it('shows one line when both bands have the same values, one per band when not', () => {
    expect(fileScalingText(meta(), { red: 3, nir: 4 })).toBe('Từ file: 1 / 0')
    const scaled = meta({ bandInfo: [info(3, 'red', 1, 0), info(4, 'nir', 0.0001, -0.1)] } as never)
    expect(fileScalingText(scaled, { red: 3, nir: 4 })).toBe('Từ file: Red 1 / 0 · NIR 0,0001 / −0,1')
  })

  it('shows the scale and offset the server used without rounding them (INT-05)', () => {
    expect(resultScalingText(3, { scale: 0.0001, offset: -0.1, source: 'file' })).toBe('Band 3: scale 0,0001 · offset −0,1 (từ file)')
    expect(resultScalingText(4, { scale: 1, offset: 0, source: 'override' })).toBe('Band 4: scale 1 · offset 0 (ghi đè)')
  })

  it('starts the override boxes with the values of the file', () => {
    const scaled = meta({ bandInfo: [info(3, 'red', 0.0001, -0.1), info(4, 'nir', 0.0001, -0.1)] } as never)
    expect(overrideFromFile(scaled, { red: 3, nir: 4 })).toEqual({
      enabled: true,
      red: { scale: '0,0001', offset: '-0,1' },
      nir: { scale: '0,0001', offset: '-0,1' },
    })
  })

  it('reads a decimal with a comma or a dot and refuses anything else', () => {
    expect(parseDecimal('0,0001')).toBe(0.0001)
    expect(parseDecimal(' -0.1 ')).toBe(-0.1)
    expect(parseDecimal('1e-4')).toBe(0.0001)
    for (const bad of ['', '  ', 'abc', '1,2,3', '1 000', 'Infinity', 'NaN', '--1', '0x10']) expect(parseDecimal(bad), bad).toBeNull()
  })
})

describe('blockedReason', () => {
  it('is null when everything is filled', () => {
    expect(blockedReason(inputs())).toBeNull()
  })
  it('gives the first thing missing, in the order of the form', () => {
    expect(blockedReason(inputs({ raster: null }))).toBe('noRaster')
    expect(blockedReason(inputs({ bands: { red: null, nir: 4 } }))).toBe('noBands')
    expect(blockedReason(inputs({ bands: { red: 3, nir: null } }))).toBe('noBands')
    expect(blockedReason(inputs({ bands: { red: 4, nir: 4 } }))).toBe('sameBand')
    expect(blockedReason(inputs({ region: null }))).toBe('noRegion')
    expect(blockedReason(inputs({ raster: null, region: null }))).toBe('noRaster')
  })
  it('blocks an override that is not a finite scale other than 0 and a finite offset (AC2)', () => {
    const ok = { scale: '0,0001', offset: '-0,1' }
    expect(blockedReason(inputs({ override: { enabled: true, red: ok, nir: ok } }))).toBeNull()
    expect(blockedReason(inputs({ override: { enabled: true, red: { scale: '0', offset: '0' }, nir: ok } }))).toBe('badScale')
    expect(blockedReason(inputs({ override: { enabled: true, red: ok, nir: { scale: '1', offset: '' } } }))).toBe('badScale')
    expect(blockedReason(inputs({ override: { enabled: true, red: ok, nir: { scale: 'x', offset: '0' } } }))).toBe('badScale')
  })
  it('does not look at the boxes while the override is off', () => {
    expect(blockedReason(inputs({ override: { enabled: false, red: { scale: 'x', offset: 'x' }, nir: { scale: '', offset: '' } } }))).toBeNull()
  })
  it('asks for an override when the file declares scale 0', () => {
    const zero = meta({ bandInfo: [info(3, 'red', 0, 0), info(4, 'nir', 1, 0)] } as never)
    expect(blockedReason(inputs({ raster: { id: 'r1', meta: zero } }))).toBe('fileScaleZero')
    const ok = { scale: '1', offset: '0' }
    expect(blockedReason(inputs({ raster: { id: 'r1', meta: zero }, override: { enabled: true, red: ok, nir: ok } }))).toBeNull()
  })
})

describe('buildRequest (spec §6.1, AC1)', () => {
  it('sends the bands and a drawn region as a geometry, without scaling when not overridden', () => {
    expect(buildRequest(inputs())).toEqual({
      index: 'ndvi',
      bands: { red: 3, nir: 4 },
      region: { type: 'geometry', geometry: { type: 'Polygon', coordinates: square.kind === 'drawn' ? square.geometry.coordinates : [] } },
    })
    expect(buildRequest(inputs())).not.toHaveProperty('scaling')
  })

  it('sends a picked feature as its vector id and fid, never its geometry', () => {
    const request = buildRequest(inputs({ region: feature }))
    expect(request?.region).toEqual({ type: 'vectorFeature', vectorId: 'v1', fid: 3 })
  })

  it('sends the scaling of both bands as numbers only when the override is on', () => {
    const override = { enabled: true, red: { scale: '1', offset: '0' }, nir: { scale: '0,0001', offset: '-0,1' } }
    expect(buildRequest(inputs({ override }))?.scaling).toEqual({ red: { scale: 1, offset: 0 }, nir: { scale: 0.0001, offset: -0.1 } })
    expect(buildRequest(inputs({ override: { ...override, enabled: false } }))).not.toHaveProperty('scaling')
  })

  it('is null while the inputs are incomplete or wrong', () => {
    expect(buildRequest(inputs({ region: null }))).toBeNull()
    expect(buildRequest(inputs({ bands: { red: 3, nir: 3 } }))).toBeNull()
  })
})

describe('result layer key (CR-13)', () => {
  const key = (over: Partial<AnalysisInputs> = {}) => resultLayerKey(inputs(over))
  const moved: AnalysisRegionChoice = { kind: 'drawn', id: square.kind === 'drawn' ? square.id : 'a', geometry: { type: 'Polygon', coordinates: [[[0, 0], [2, 0], [2, 1], [0, 0]]] } }

  it('does not change when the region is moved or edited, nor when the bands or the scale change', () => {
    const ok = { scale: '1', offset: '0' }
    expect(key({ region: moved })).toBe(key())
    expect(key({ bands: { red: 2, nir: 4 } })).toBe(key())
    expect(key({ override: { enabled: true, red: ok, nir: ok } })).toBe(key())
  })
  it('changes with the raster, with another drawn region and with another feature', () => {
    const base = key()
    expect(key({ raster: { id: 'r2', meta: meta() } })).not.toBe(base)
    expect(key({ region: { ...moved, id: 'other' } })).not.toBe(base)
    expect(key({ region: feature })).not.toBe(base)
    expect(key({ region: feature })).not.toBe(key({ region: { ...feature, fid: 4 } as AnalysisRegionChoice }))
    expect(key({ region: { ...feature, vectorId: 'v2' } as AnalysisRegionChoice })).not.toBe(key({ region: feature }))
  })
  it('is null while the raster or the region is missing', () => {
    expect(key({ raster: null })).toBeNull()
    expect(key({ region: null })).toBeNull()
  })
})

describe('stale rule (AC4)', () => {
  const key = (over: Partial<AnalysisInputs> = {}) => analysisKey(inputs(over))

  it('is not stale for the inputs it was computed from', () => {
    expect(isStale(key(), key())).toBe(false)
  })
  it('is stale when the raster, a band, the scaling, the region or the feature changes', () => {
    const base = key()
    expect(isStale(base, key({ raster: { id: 'r2', meta: meta() } }))).toBe(true)
    expect(isStale(base, key({ bands: { red: 2, nir: 4 } }))).toBe(true)
    const ok = { scale: '1', offset: '0' }
    expect(isStale(base, key({ override: { enabled: true, red: ok, nir: ok } }))).toBe(true)
    const moved: AnalysisRegionChoice = { kind: 'drawn', id: 'a', geometry: { type: 'Polygon', coordinates: [[[0, 0], [2, 0], [2, 1], [0, 0]]] } }
    expect(isStale(base, key({ region: moved }))).toBe(true)
    expect(isStale(base, key({ region: feature }))).toBe(true)
    expect(isStale(key({ region: feature }), key({ region: { ...feature, fid: 4 } as AnalysisRegionChoice }))).toBe(true)
  })
  it('is stale when the region is removed or an input becomes incomplete, and never stale without a result', () => {
    expect(isStale(key(), key({ region: null }))).toBe(true)
    expect(isStale(null, key())).toBe(false)
    expect(isStale(null, null)).toBe(false)
  })
  it('does not change when the number box is edited to the same number', () => {
    const a = { enabled: true, red: { scale: '1', offset: '0' }, nir: { scale: '2', offset: '0' } }
    const b = { enabled: true, red: { scale: '1,0', offset: '0' }, nir: { scale: '2', offset: '0' } }
    expect(key({ override: a })).toBe(key({ override: b }))
  })
})

describe('number formats (vi-VN)', () => {
  it('writes index values with two decimals, a comma and a real minus sign', () => {
    expect(formatIndex(0.54)).toBe('0,54')
    expect(formatIndex(-0.12)).toBe('−0,12')
    expect(formatIndex(1)).toBe('1,00')
  })
  it('never writes a negative zero', () => {
    expect(formatIndex(-0.001)).toBe('0,00')
    expect(formatPercent(-0.01)).toBe('0')
  })
  it('groups thousands and trims a useless decimal in percentages', () => {
    expect(formatCount(1499)).toBe('1.499')
    expect(formatPercent(6)).toBe('6')
    expect(formatPercent(0.8)).toBe('0,8')
    expect(formatPercent(31.04)).toBe('31')
  })
  it('writes areas in m² below one hectare and in ha above', () => {
    expect(formatArea(850)).toBe('850 m²')
    expect(formatArea(149_900)).toBe('14,99 ha')
    expect(formatArea(382_000)).toBe('38,2 ha')
    expect(formatArea(12_345_678)).toBe('1.234,6 ha')
  })
})

describe('histogram and classes (AC3)', () => {
  const result = {
    index: 'ndvi',
    histogram: { min: -1, max: 1, counts: [0, 5, 10, 5] },
    classes: [
      { id: 'water', min: null, max: 0, count: 12, percent: 0.8 },
      { id: 'bare', min: 0, max: 0.2, count: 90, percent: 6 },
      { id: 'sparse', min: 0.2, max: 0.5, count: 470, percent: 31 },
      { id: 'dense', min: 0.5, max: null, count: 927, percent: 62.2 },
    ],
  } as unknown as AnalysisResponse

  it('scales the bars to the tallest bin and puts each bin centre on the 0..1 axis', () => {
    const bars = histogramBars(result.histogram)
    expect(bars.map((b) => b.height)).toEqual([0, 0.5, 1, 0.5])
    expect(bars.map((b) => b.at)).toEqual([0.125, 0.375, 0.625, 0.875])
  })

  it('does not divide by zero for an empty histogram', () => {
    expect(histogramBars({ min: -1, max: 1, counts: [0, 0] }).map((b) => b.height)).toEqual([0, 0])
    expect(histogramBars({ min: -1, max: 1, counts: [] })).toEqual([])
  })

  it('names each class with its range and colour, in the order of the response', () => {
    expect(classRows(result.classes).map((c) => [c.short, c.range, c.percent])).toEqual([
      ['Nước', '< 0', 0.8], ['Đất trống', '0 – 0,2', 6], ['Thưa', '0,2 – 0,5', 31], ['Dày', '≥ 0,5', 62.2],
    ])
    expect(new Set(classRows(result.classes).map((c) => c.color)).size).toBe(4)
  })

  it('summarises the distribution in words, class by class', () => {
    expect(histogramSummary(result)).toBe('Phân bố NDVI từ −1 đến 1 trong vùng: nước 0,8 %, đất trống 6 %, thưa 31 %, dày 62,2 %.')
  })

  it('does not break on a class id it does not know', () => {
    expect(classRows([{ id: 'x' as never, min: null, max: null, count: 1, percent: 100 }])[0].short).toBe('x')
  })
})

describe('colorAt', () => {
  const stops: [number, string][] = [[0, '#000000'], [1, '#ffffff']]
  it('mixes between the stops and clamps outside 0..1', () => {
    expect(colorAt(stops, 0)).toBe('#000000')
    expect(colorAt(stops, 1)).toBe('#ffffff')
    expect(colorAt(stops, 0.5)).toBe('#808080')
    expect(colorAt(stops, -3)).toBe('#000000')
    expect(colorAt(stops, 9)).toBe('#ffffff')
  })
  it('uses the segment the position falls in', () => {
    const three: [number, string][] = [[0, '#ff0000'], [0.5, '#ffff00'], [1, '#00ff00']]
    expect(colorAt(three, 0.25)).toBe('#ff8000')
    expect(colorAt(three, 0.75)).toBe('#80ff00')
  })
  it('has a safe value without stops', () => {
    expect(colorAt([], 0.5)).toBe('currentColor')
  })
})

describe('resultContext', () => {
  it('says what the result was computed for', () => {
    expect(resultContext('Vùng 2', { red: 3, nir: 4 })).toBe('Vùng 2 · Red 3 · NIR 4')
  })
})

describe('coverageWarningPercent', () => {
  it('does not warn for a region that is inside the raster, even when the server gives 0,97 to 1 (approximate coverage)', () => {
    for (const c of [1, 0.9996, 0.99, 0.97, 0.95]) expect(coverageWarningPercent(c), String(c)).toBeNull()
  })
  it('warns below the limit and gives the percent, rounded', () => {
    expect(COVERAGE_WARNING_BELOW).toBe(0.95)
    expect(coverageWarningPercent(0.62)).toBe(62)
    expect(coverageWarningPercent(0.9449)).toBe(94)
    expect(coverageWarningPercent(0)).toBe(0)
  })
})

describe('rasters that cover the region (FE-30)', () => {
  const raster = (id: string, bounds: [number, number, number, number]) => ({ layer: { id, name: `${id}.tif`, bounds } as LogicalLayer, meta: meta() })
  const west = raster('west', [100, 10, 101, 11])
  const east = raster('east', [110, 10, 111, 11])
  const half = raster('half', [100.5, 10, 101.5, 11])

  it('takes the bounding box of a drawn polygon', () => {
    expect(polygonBbox({ type: 'Polygon', coordinates: [[[1, 2], [3, 2], [3, 5], [1, 2]]] })).toEqual([1, 2, 3, 5])
    expect(polygonBbox({ type: 'Polygon', coordinates: [] })).toBeNull()
  })

  it('measures how much of the region box the raster box covers', () => {
    expect(bboxCoverage([100.2, 10.2, 100.4, 10.4], [100, 10, 101, 11])).toBe(1)
    expect(bboxCoverage([100.8, 10, 101.2, 11], [100, 10, 101, 11])).toBeCloseTo(0.5)
    expect(bboxCoverage([102, 10, 103, 11], [100, 10, 101, 11])).toBe(0)
    expect(bboxCoverage([100.5, 10.5, 100.5, 10.5], [100, 10, 101, 11])).toBe(1)
    expect(bboxCoverage([101, 10, 102, 11], [100, 10, 101, 11])).toBe(0)
  })

  it('offers every raster when there is no region', () => {
    expect(rasterCandidates([west, east], null)).toEqual({ candidates: [{ raster: west, coverage: null }, { raster: east, coverage: null }], hidden: 0 })
  })

  it('offers only the rasters that cover the region, the most covering first, and counts the others', () => {
    const result = rasterCandidates([half, west, east], [100.2, 10.2, 100.8, 10.8])
    expect(result.candidates.map((c) => [c.raster.layer.id, Math.round(c.coverage! * 100)])).toEqual([['west', 100], ['half', 50]])
    expect(result.hidden).toBe(1)
  })

  it('keeps the map order between rasters that cover the region equally', () => {
    const other = raster('other', [100, 10, 101, 11])
    expect(rasterCandidates([west, other], [100.2, 10.2, 100.4, 10.4]).candidates.map((c) => c.raster.layer.id)).toEqual(['west', 'other'])
  })

  it('keeps the chosen raster while it covers the region, otherwise takes the most covering one', () => {
    const list = rasterCandidates([half, west], [100.2, 10.2, 100.8, 10.8]).candidates
    expect(chooseRaster('half', list)).toBe('half')
    expect(chooseRaster('east', list)).toBe('west')
    expect(chooseRaster(null, list)).toBe('west')
    expect(chooseRaster('west', [])).toBeNull()
  })

  it('says how much of the region a raster covers only when it is partial', () => {
    expect(candidateLabel({ raster: west, coverage: null })).toBe('west.tif')
    expect(candidateLabel({ raster: west, coverage: 0.97 })).toBe('west.tif')
    expect(candidateLabel({ raster: half, coverage: 0.5 })).toBe('half.tif (phủ ≈ 50 %)')
    expect(candidateLabel({ raster: half, coverage: 0.001 })).toBe('half.tif (phủ ≈ 1 %)')
  })
})

describe('pixelLines (CR-11 spec §5.1, TC-FE39-01)', () => {
  const area = 1_336_100 // 133,61 ha

  it('says only the area when no pixel was left out', () => {
    expect(pixelLines({ valid: 133608, nodata: 0, zeroDenominator: 0 }, area)).toEqual({
      area: 'Diện tích tính: 133,6 ha (133.608 pixel)',
      skipped: null,
    })
  })

  it('names both reasons with the total', () => {
    expect(pixelLines({ valid: 133608, nodata: 20, zeroDenominator: 4 }, area).skipped).toBe(
      'Bỏ qua 24 pixel: 20 không có dữ liệu (NoData), 4 có mẫu số bằng 0',
    )
  })

  it('names one reason alone without the list', () => {
    expect(pixelLines({ valid: 10, nodata: 20, zeroDenominator: 0 }, area).skipped).toBe('Bỏ qua 20 pixel không có dữ liệu (NoData)')
    expect(pixelLines({ valid: 10, nodata: 0, zeroDenominator: 4 }, area).skipped).toBe('Bỏ qua 4 pixel có mẫu số bằng 0')
  })

  it('uses m² below 1 ha and thousands separators of vi-VN', () => {
    expect(pixelLines({ valid: 1499, nodata: 1_200, zeroDenominator: 0 }, 4800)).toEqual({
      area: 'Diện tích tính: 4.800 m² (1.499 pixel)',
      skipped: 'Bỏ qua 1.200 pixel không có dữ liệu (NoData)',
    })
  })
})
