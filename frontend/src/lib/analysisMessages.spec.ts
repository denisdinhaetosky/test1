import { describe, expect, it } from 'vitest'
import { analysisErrorText, ERROR_TEXT, coverageNotice, coverageSuffix, hiddenRastersNote, outOfRangeNotice, rasterSwitchedNotice, suggestionHint, zoomToRasterLabel, missingBandsText } from './analysisMessages'

describe('analysisErrorText', () => {
  const CODES = [
    'RASTER_NOT_FOUND', 'VECTOR_NOT_FOUND', 'FEATURE_NOT_FOUND', 'INVALID_ANALYSIS_PARAMS', 'INVALID_REGION', 'FEATURE_NOT_POLYGON',
    'RASTER_NOT_GEOREFERENCED', 'REGION_OUTSIDE_RASTER', 'NO_VALID_PIXELS', 'FILE_TOO_LARGE', 'NETWORK_ERROR', 'INTERNAL_ERROR',
  ]

  it('has a Vietnamese title and a sentence that says what to do for every code of the endpoint (AC5)', () => {
    for (const code of CODES) {
      const text = analysisErrorText(code)
      expect(text.title.length, code).toBeGreaterThan(5)
      expect(text.text.length, code).toBeGreaterThan(15)
      expect(text.text, code).not.toMatch(/[A-Z]{3,}_[A-Z_]+/)
    }
    expect(Object.keys(ERROR_TEXT).sort()).toEqual([...CODES].sort())
  })

  it('names the region problem for a region outside the raster (TC-FE28-05)', () => {
    expect(analysisErrorText('REGION_OUTSIDE_RASTER').title).toBe('Vùng nằm ngoài raster')
  })

  it('falls back to a general sentence for a code it does not know, or none', () => {
    expect(analysisErrorText('SOMETHING_NEW').title).toBe('Không tính được NDVI')
    expect(analysisErrorText(undefined).title).toBe('Không tính được NDVI')
  })
})

describe('notices', () => {
  it('writes the coverage as the approved wording of the mockup', () => {
    expect(coverageNotice(62).text).toBe('Chỉ ≈ 62 % diện tích vùng nằm trong raster, kết quả chỉ tính trên phần đó.')
  })
  it('asks to check scale and offset when pixels are out of range', () => {
    const notice = outOfRangeNotice('38', '4,1')
    expect(notice.title).toBe('38 pixel (4,1 %) có NDVI ngoài khoảng −1 đến 1.')
    expect(notice.text).toContain('scale/offset')
  })
  it('lists where the suggestion came from', () => {
    expect(suggestionHint(['Red từ tên band', 'NIR từ tên band'])).toBe('Gợi ý: Red từ tên band, NIR từ tên band.')
  })
})

describe('rasters for the region (FE-30)', () => {
  it('names the raster in the zoom button (FE-31)', () => {
    expect(zoomToRasterLabel('a.tif')).toBe('Phóng tới raster a.tif')
  })

  it('explains a raster change and the rasters left out', () => {
    expect(rasterSwitchedNotice('b.tif')).toBe('Đã chuyển sang raster b.tif vì raster trước không phủ vùng này.')
    expect(hiddenRastersNote(2)).toBe('2 raster khác trên map không phủ vùng này.')
    expect(coverageSuffix(62)).toBe(' (phủ ≈ 62 %)')
  })
})

describe('missing bands (FE-32)', () => {
  it('names the band still to be chosen, nothing when both are chosen', () => {
    expect(missingBandsText(true, true)).toBe('Chưa chọn band Red và NIR.')
    expect(missingBandsText(true, false)).toBe('Chưa chọn band Red.')
    expect(missingBandsText(false, true)).toBe('Chưa chọn band NIR.')
    expect(missingBandsText(false, false)).toBeNull()
  })
})
