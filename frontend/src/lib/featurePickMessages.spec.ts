import { describe, expect, it } from 'vitest'
import { featureDisplayName, fidErrorMessage, selectedFeatureMessage, tooManyFeaturesMessage, zoomToFeatureLabel } from './featurePickMessages'

describe('featurePickMessages', () => {
  it('asks for a fid and explains each reason a typed fid is refused', () => {
    expect(fidErrorMessage('empty')).toBe('Nhập fid của feature.')
    expect(fidErrorMessage('not-integer')).toBe('fid là một số nguyên không âm.')
    expect(fidErrorMessage('missing', '42')).toBe('Không có feature fid 42 trong layer.')
  })

  it('says how many features there are when the list is too long', () => {
    expect(tooManyFeaturesMessage(1500)).toContain('Nhập fid')
    expect(tooManyFeaturesMessage(1500)).toMatch(/1[.,  ]?500/)
  })

  it('names the selected feature with its geometry type', () => {
    expect(selectedFeatureMessage('Thửa A', 'MultiPolygon')).toBe('Đã chọn: Thửa A · MultiPolygon')
  })

  it('names a feature by its label, or by its fid, in the zoom button (FE-31)', () => {
    expect(featureDisplayName({ label: 'Thửa A', fid: 3 })).toBe('Thửa A')
    expect(featureDisplayName({ label: null, fid: 5 })).toBe('Feature 5')
    expect(zoomToFeatureLabel('Feature 5')).toBe('Phóng tới Feature 5')
  })
})
