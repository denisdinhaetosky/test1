import type { RasterMetadata } from './api'

export interface RenderNotice {
  /** Short text shown on the page. */
  label: string
  /** Longer explanation, shown as a tooltip. */
  description: string
}

/**
 * Notice for a raster that is shown with fewer bands than it has (CR-03).
 *
 * Only `fallback-gray` needs one: the file has several bands but none is marked R/G/B, so the
 * backend shows band 1 in gray and ignores the others. null for every other render mode.
 */
export function renderNotice(raster: Pick<RasterMetadata, 'bandCount' | 'render'>): RenderNotice | null {
  if (raster.render.mode !== 'fallback-gray') return null
  return {
    label: `Chỉ hiển thị band 1 / ${raster.bandCount} band`,
    description: 'File không có thông tin band R/G/B, nên chỉ band 1 được hiển thị dạng ảnh xám. Các band khác không được hiển thị.',
  }
}
