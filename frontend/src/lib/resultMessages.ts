/** Texts of the result layer: the Kết quả block, the legend and the Style block (CR-10 spec §8, mockup SH-06). */
import { ESTIMATED_BADGE } from './analysisMessages'

export const RESULT_BLOCK_TITLE = 'Kết quả'
export const RESULT_STYLE_TITLE = 'Style'
export const RESULT_FIELD_LABELS = { ramp: 'Dải màu', fill: 'Tô vùng' }
export const RESULT_STYLE_NOTE = 'Đổi dải màu hoặc độ đục chỉ đổi cách hiển thị, không tính lại.'
export const RESULT_RESTORE_LABEL = 'Khôi phục mặc định'
export const RESULT_ESTIMATED_BADGE = ESTIMATED_BADGE
export const RESULT_ESTIMATED_NOTE = 'Tính trên ảnh đã giảm độ phân giải. Số liệu là ước lượng.'

/** Under the legend: which ramp it shows and what one cell is. `step` is already formatted ("0,1"). */
export const legendNote = (rampName: string, step: string): string => `${rampName} · mỗi ô là một dải ${step}`

/** The cells and ticks are decoration: the group carries the sentence for screen readers. */
export const legendLabel = (indexName: string, rampName: string): string =>
  `Thang màu ${indexName} từ −1 đến 1, dải màu ${rampName}`

/** Second line of a layer row, e.g. "Kết quả NDVI · mean 0,54 · ước lượng". */
export const resultSubtitle = (indexName: string, mean: string, estimated: boolean): string =>
  `Kết quả ${indexName} · mean ${mean}${estimated ? ' · ước lượng' : ''}`

export const BAND_LINE = (red: number, nir: number): string => `Band Red ${red} · NIR ${nir}`

/** The layer name goes into every accessible name (several result layers can be open). */
export function resultAriaLabels(layerName: string) {
  return {
    block: `Kết quả của ${layerName}`,
    style: `Style của ${layerName}`,
    ramp: `Dải màu của ${layerName}`,
    fill: `Độ đục vùng tô của ${layerName}`,
    restore: `Khôi phục mặc định cho ${layerName}`,
  }
}
