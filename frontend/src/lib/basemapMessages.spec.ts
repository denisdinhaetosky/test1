import { describe, expect, it } from 'vitest'
import { BASEMAP_BUTTON_LABEL, BASEMAP_DIALOG_LABEL, BASEMAP_LOADING_MESSAGE, basemapErrorMessage } from './basemapMessages'

describe('basemapErrorMessage', () => {
  it('has one sentence for a fall back and one for tile errors, both with the name (TC-FE20-02)', () => {
    expect(basemapErrorMessage({ name: 'Liberty', fellBack: true })).toBe(
      'Không tải được basemap "Liberty". Đang hiển thị không nền.',
    )
    expect(basemapErrorMessage({ name: 'OpenStreetMap', fellBack: false })).toBe(
      'Không tải được basemap "OpenStreetMap". Kiểm tra kết nối mạng.',
    )
  })

  it('is empty without an error', () => {
    expect(basemapErrorMessage(null)).toBe('')
  })
})

describe('basemap sentences (CR-06 spec §8)', () => {
  it('uses "basemap" instead of "bản đồ nền"', () => {
    expect(BASEMAP_LOADING_MESSAGE).toBe('Đang tải basemap…')
    expect(BASEMAP_BUTTON_LABEL).toBe('Basemap')
    expect(BASEMAP_DIALOG_LABEL).toBe('Chọn basemap')
  })
})
