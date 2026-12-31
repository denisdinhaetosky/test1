/** Texts about how a raster is drawn (legacy label and tooltip, CR-12 spec §6). */

export interface BandOrderNotice {
  label: string
  description: string
}

/** The colours come from the order of the bands; `bands` are the bands used for R, G, B (ordinal numbers from 1). */
export function bandOrderNotice(bands: number[]): BandOrderNotice {
  return {
    label: `Màu ghép theo thứ tự band ${bands.join(', ')}`,
    description:
      'File không ghi band nào là đỏ, xanh lá, xanh dương, nên 3 band đầu được ghép thành ảnh màu theo thứ tự. Màu có thể không đúng.',
  }
}
