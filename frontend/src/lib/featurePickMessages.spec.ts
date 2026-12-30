import { describe, expect, it } from 'vitest'
import { fidErrorMessage, selectedFeatureMessage, tooManyFeaturesMessage } from './featurePickMessages'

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
})
