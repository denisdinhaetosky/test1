/** Texts of the result layer: the Kết quả block, the legend and the Style block (CR-10 spec §8, mockup SH-06). */
import { ESTIMATED_BADGE } from './analysisMessages'

export const RESULT_BLOCK_TITLE = 'Kết quả'
export const RESULT_STYLE_TITLE = 'Style'
export const RESULT_FIELD_LABELS = { ramp: 'Dải màu', fill: 'Tô vùng' }
export const RESULT_STYLE_NOTE = 'Đổi dải màu hoặc độ đục chỉ đổi cách hiển thị, không tính lại.'
export const RESULT_RESTORE_LABEL = 'Khôi phục mặc định'
export const RESULT_ESTIMATED_BADGE = ESTIMATED_BADGE
/** The band polygons were made on a grid coarser than the file (spec §4.3): the map colours are an estimate, the numbers may not be. */
export const zonesEstimatedNote = (decimation: number): string =>
  `Màu trên bản đồ vẽ từ ảnh đã giảm độ phân giải ${decimation} lần. Giá trị pixel trong popup đọc từ file gốc.`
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

/** The popup that opens on a click on a result layer (FE-35, spec §8.3). */
export const POPUP_TITLE = 'Kết quả phân tích'
export const popupTitle = (count: number): string => (count > 1 ? `${POPUP_TITLE} · ${count} layer` : POPUP_TITLE)
export const POPUP_CLOSE_LABEL = 'Đóng popup kết quả'
export const POPUP_LIST_LABEL = 'Danh sách kết quả'
export const PIXEL_GROUP_LABEL = 'Giá trị pixel'
export const pixelCaption = (indexName: string): string => `${indexName} tại điểm này`
export const PIXEL_LOADING = 'Đang đọc giá trị…'
export const PIXEL_RETRY_LABEL = 'Thử lại'
export const PIXEL_ESTIMATED_NOTE = 'Màu dải vẽ từ bản đọc thu nhỏ; giá trị pixel đọc từ file gốc.'
export const PIXEL_OUT_OF_RANGE = 'Giá trị ngoài khoảng −1 đến 1. Kiểm tra scale/offset.'

/** "dải 0,5 đến 0,6"; `min` and `max` are already formatted. */
export const zoneText = (min: string, max: string): string => `dải ${min} đến ${max}`

export const PIXEL_STATUS_TEXT = {
  nodata: { text: 'Pixel này không có dữ liệu', note: 'Một trong hai band là NoData tại pixel này.' },
  zeroDenominator: { text: 'NIR + Red = 0, không tính được', note: 'Chỉ số không xác định khi tổng hai band bằng 0.' },
  outsideRaster: { text: 'Điểm nằm ngoài raster', note: 'Phần vùng ra ngoài raster không có giá trị.' },
} as const

export const PIXEL_ERROR_TITLE = 'Không đọc được giá trị pixel'

/** One sentence under the title, by error code of the pixel endpoint (docs/api-contract.md). */
export const PIXEL_ERROR_TEXT: Record<string, string> = {
  RASTER_NOT_FOUND: 'Raster này không còn trên máy chủ.',
  INVALID_ANALYSIS_PARAMS: 'Thông số band hoặc scale/offset không hợp lệ.',
  RASTER_NOT_GEOREFERENCED: 'Raster không có CRS hoặc bị xoay hoặc lật.',
  FILE_TOO_LARGE: 'File raster quá lớn để đọc.',
  NETWORK_ERROR: 'Không kết nối được máy chủ.',
  INTERNAL_ERROR: 'Máy chủ gặp lỗi khi đọc file gốc.',
}
