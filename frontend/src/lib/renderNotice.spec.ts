import { describe, expect, it } from 'vitest'
import type { RenderMode, RenderSource } from './api'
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

// TC-FE42-01
describe('renderNotice for the band order (CR-12)', () => {
  const ordered = (bands: number[], source?: RenderSource | null) => ({
    bandCount: 4,
    render: { version: 2, mode: 'rgb' as const, bands, source, stretch: null },
  })

  it('names the bands that are used, and explains the risk', () => {
    const notice = renderNotice(ordered([1, 2, 3], 'bandOrder'))
    expect(notice?.label).toBe('Màu ghép theo thứ tự band 1, 2, 3')
    expect(notice?.description).toBe(
      'File không ghi band nào là đỏ, xanh lá, xanh dương, nên 3 band đầu được ghép thành ảnh màu theo thứ tự. Màu có thể không đúng.',
    )
  })

  it('takes the numbers from render.bands (alpha in band 1 gives 2, 3, 4)', () => {
    expect(renderNotice(ordered([2, 3, 4], 'bandOrder'))?.label).toBe('Màu ghép theo thứ tự band 2, 3, 4')
  })

  it('has no notice for the other sources, for no source and for a raster not re-rendered', () => {
    for (const source of ['colorInterp', 'description', 'wavelength', null, undefined] as const) {
      expect(renderNotice(ordered([3, 2, 1], source))).toBeNull()
    }
  })

  it('keeps the CR-03 notice for fallback-gray', () => {
    const gray = { bandCount: 4, render: { version: 2, mode: 'fallback-gray' as const, bands: [1], source: 'bandOrder' as const, stretch: null } }
    expect(renderNotice(gray)?.label).toBe('Chỉ hiển thị band 1 / 4 band')
  })
})
