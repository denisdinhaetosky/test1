import { describe, expect, it } from 'vitest'
import { basemapErrorMessage } from './basemapMessages'

describe('basemapErrorMessage', () => {
  it('has one sentence for a fall back and one for tile errors, both with the name (TC-FE14-02)', () => {
    expect(basemapErrorMessage({ name: 'Liberty', fellBack: true })).toBe(
      'Không tải được bản đồ nền "Liberty". Đang hiển thị không nền.',
    )
    expect(basemapErrorMessage({ name: 'OpenStreetMap', fellBack: false })).toBe(
      'Không tải được bản đồ nền "OpenStreetMap". Kiểm tra kết nối mạng.',
    )
  })

  it('is empty without an error', () => {
    expect(basemapErrorMessage(null)).toBe('')
  })
})
