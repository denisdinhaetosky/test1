import { describe, expect, it } from 'vitest'
import type { RenderMode } from './api'
import { renderNotice } from './renderNotice'

function raster(mode: RenderMode, bandCount: number) {
  return { bandCount, render: { version: 1, mode, bands: [1], stretch: null } }
}

// TC-FE07-01
describe('renderNotice', () => {
  it('names band 1 and the band count for fallback-gray', () => {
    const notice = renderNotice(raster('fallback-gray', 4))
    expect(notice?.label).toBe('Chỉ hiển thị band 1 / 4 band')
    expect(notice?.description).toContain('band 1')
  })

  it('uses the real band count', () => {
    expect(renderNotice(raster('fallback-gray', 13))?.label).toBe('Chỉ hiển thị band 1 / 13 band')
  })

  // TC-FE07-02
  it('is null for every other render mode', () => {
    for (const mode of ['rgb', 'rgba', 'gray', 'palette'] as const) {
      expect(renderNotice(raster(mode, mode === 'rgb' ? 3 : 1))).toBeNull()
    }
  })
})
