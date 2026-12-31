import type { RasterMetadata } from './api'
import { bandOrderNotice } from './renderMessages'

export interface RenderNotice {
  /** Short text shown on the page. */
  label: string
  /** Longer explanation, shown as a tooltip. */
  description: string
}

/**
 * Notice about how a raster is drawn.
 *
 * - `fallback-gray` (CR-03): the file has several bands but none is marked R/G/B, so the backend shows band 1 in gray
 *   and ignores the others.
 * - `source = bandOrder` (CR-12): the colours come from the order of the bands, not from the file.
 *
 * null for everything else, including a raster without `source` (not re-rendered since before CR-12).
 */
export function renderNotice(raster: Pick<RasterMetadata, 'bandCount' | 'render'>): RenderNotice | null {
  if (raster.render.source === 'bandOrder' && raster.render.mode !== 'fallback-gray') return bandOrderNotice(raster.render.bands)
  if (raster.render.mode !== 'fallback-gray') return null
  return {
    label: `Chỉ hiển thị band 1 / ${raster.bandCount} band`,
    description: 'File không có thông tin band R/G/B, nên chỉ band 1 được hiển thị dạng ảnh xám. Các band khác không được hiển thị.',
  }
}
