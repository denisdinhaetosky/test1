/** User-facing text of the Analysis tab (CR-09 spec §7.4). */

export const ANALYSIS_TAB_LABEL = 'Phân tích'
export const NO_RASTER_TITLE = 'Chưa có raster phù hợp'
export const NO_RASTER_TEXT = 'Thêm raster có từ 2 band lên map để tính NDVI.'
export const OPEN_DATASET_TAB = 'Mở tab Dataset'
export const INDEX_LABEL = 'NDVI'
export const INDEX_FORMULA = '(NIR − Red) / (NIR + Red)'
export const BAND_PLACEHOLDER = '— Chọn —'
export const NO_SUGGESTION_HINT = 'Chưa có gợi ý cho raster này: file không đủ thông tin để nhận ra band Red và NIR.'
export const SAME_BAND_TEXT = 'Red và NIR phải là hai band khác nhau.'

/** Says which band is still to be chosen; `null` when both are chosen (FE-32). */
export function missingBandsText(red: boolean, nir: boolean): string | null {
  if (red && nir) return 'Chưa chọn band Red và NIR.'
  if (red) return 'Chưa chọn band Red.'
  if (nir) return 'Chưa chọn band NIR.'
  return null
}

export const SUGGESTION_SOURCE_LABEL = {
  colorInterp: 'kiểu màu của band',
  description: 'tên band',
  wavelength: 'bước sóng',
} as const

/** `parts`: for example "Red từ tên band". */
export const suggestionHint = (parts: string[]): string => `Gợi ý: ${parts.join(', ')}.`

export const SCALE_TITLE = 'Scale/offset'
export const SCALE_OVERRIDE_ACTIVE = 'Đang ghi đè'
export const SCALE_OVERRIDE_BUTTON = 'Ghi đè'
export const SCALE_RESET_BUTTON = 'Dùng giá trị của file'
export const SCALE_FORMULA_NOTE = 'Giá trị thật = raw × scale + offset.'
export const SCALE_OVERRIDE_NOTE = 'Giá trị thật = raw × scale + offset. Số bạn nhập thay cho giá trị trong file.'

export const REGION_SOURCE_LABEL = 'Nguồn vùng'
export const REGION_SOURCE_DRAWN = 'Vùng đã vẽ'
export const REGION_SOURCE_FEATURE = 'Feature của vector'
export const NO_REGION_TITLE = 'Chưa có vùng'
export const NO_REGION_TEXT = 'Vẽ vùng bằng toolbar bên phải bản đồ, hoặc chọn feature của vector layer.'
export const regionCountNote = (count: number): string => `${count} vùng · chọn một vùng để tính`

export const COMPUTE_LABEL = 'Tính NDVI'
export const RECOMPUTE_LABEL = 'Tính lại NDVI'
export const COMPUTING_LABEL = 'Đang tính…'
export const CANCEL_LABEL = 'Hủy'
export const COMPUTING_STATUS = 'Đang tính NDVI…'

export const RESULT_TITLE = 'Kết quả NDVI'
export const ESTIMATED_BADGE = 'Ước lượng'
export const STALE_BADGE = 'Đã cũ'
export const STALE_NOTE = 'Đã cũ — bấm Tính lại'

export const NO_COVERING_RASTER_TITLE = 'Không có raster nào phủ vùng này'
export const NO_COVERING_RASTER_TEXT = 'Chọn vùng khác, hoặc thêm lên map một raster có từ 2 band nằm ở vùng này.'
export const zoomToRasterLabel = (name: string): string => `Phóng tới raster ${name}`
export const hiddenRastersNote = (count: number): string => `${count} raster khác trên map không phủ vùng này.`
export const rasterSwitchedNotice = (name: string): string => `Đã chuyển sang raster ${name} vì raster trước không phủ vùng này.`
export const coverageSuffix = (percent: number): string => ` (phủ ≈ ${percent} %)`

export const BLOCKED_REASON = {
  noRaster: 'Cần một raster có từ 2 band.',
  noCoveringRaster: 'Không có raster nào trên map phủ vùng này.',
  noBands: 'Chọn band Red và NIR.',
  sameBand: 'Red và NIR phải là hai band khác nhau.',
  badScale: 'Scale phải là số khác 0 và offset là số hữu hạn.',
  fileScaleZero: 'Scale trong file bằng 0 hoặc không hợp lệ. Ghi đè scale/offset để tính.',
  noRegion: 'Chọn hoặc vẽ một vùng trước.',
  badRegion: 'Vùng vắt qua kinh tuyến 180 hoặc ngoài khoảng kinh độ −180 đến 180. Vẽ lại vùng nhỏ hơn.',
} as const

export type BlockedReason = keyof typeof BLOCKED_REASON

export const coverageNotice = (percent: number): { title: string; text: string } => ({
  title: 'Vùng nằm ngoài raster một phần.',
  text: `Chỉ ≈ ${percent} % diện tích vùng nằm trong raster, kết quả chỉ tính trên phần đó.`,
})

export const outOfRangeNotice = (count: string, percent: string): { title: string; text: string } => ({
  title: `${count} pixel (${percent} %) có NDVI ngoài khoảng −1 đến 1.`,
  text: 'Kiểm tra scale/offset của band Red và NIR.',
})

export const estimatedNote = (decimation: number): string =>
  `Tính trên ảnh đã giảm độ phân giải ${decimation} lần để trả kết quả nhanh. Số liệu là ước lượng.`

export const NDVI_CLASS_INFO = {
  water: { short: 'Nước', name: 'Nước, không có thực vật', range: '< 0', color: '#4575b4' },
  bare: { short: 'Đất trống', name: 'Đất trống, rất thưa', range: '0 – 0,2', color: '#a6761d' },
  sparse: { short: 'Thưa', name: 'Thực vật thưa đến trung bình', range: '0,2 – 0,5', color: '#a6d96a' },
  dense: { short: 'Dày', name: 'Thực vật dày', range: '≥ 0,5', color: '#1a9850' },
} as const

export const CLASSES_LABEL = 'Tỷ lệ theo ngưỡng NDVI tham khảo'
export const CLASSES_NOTE = 'Ngưỡng chỉ để tham khảo, thay đổi theo cảm biến và mùa vụ.'

export interface ErrorText {
  title: string
  text: string
}

const GENERIC: ErrorText = { title: 'Không tính được NDVI', text: 'Đã có lỗi khi tính. Thử lại sau.' }

/** One sentence per error code of the analysis endpoint (docs/api-contract.md), so the user knows what to change. */
export const ERROR_TEXT: Record<string, ErrorText> = {
  RASTER_NOT_FOUND: { title: 'Không tìm thấy raster', text: 'Raster này không còn trên máy chủ. Tải lại danh sách Dataset.' },
  VECTOR_NOT_FOUND: { title: 'Không tìm thấy vector', text: 'Vector chứa feature đã chọn không còn trên máy chủ.' },
  FEATURE_NOT_FOUND: { title: 'Không tìm thấy feature', text: 'Feature đã chọn không còn trong vector. Chọn lại feature.' },
  INVALID_ANALYSIS_PARAMS: { title: 'Thông số tính chưa hợp lệ', text: 'Kiểm tra band Red, band NIR và scale/offset.' },
  INVALID_REGION: { title: 'Vùng không hợp lệ', text: 'Vùng phải là polygon khép kín, nằm trong kinh độ −180 đến 180 và không vắt qua kinh tuyến 180.' },
  FEATURE_NOT_POLYGON: { title: 'Feature không phải polygon', text: 'Chọn một feature là Polygon hoặc MultiPolygon.' },
  RASTER_NOT_GEOREFERENCED: { title: 'Raster chưa có toạ độ', text: 'Raster không có CRS hoặc bị xoay hoặc lật, nên không xác định được pixel nào nằm trong vùng.' },
  REGION_OUTSIDE_RASTER: { title: 'Vùng nằm ngoài raster', text: 'Vùng không giao với raster. Vẽ hoặc chọn vùng nằm trên ảnh.' },
  NO_VALID_PIXELS: { title: 'Không có pixel hợp lệ', text: 'Vùng chỉ chứa NoData, hoặc nhỏ hơn một pixel. Chọn vùng lớn hơn hoặc nằm trên dữ liệu.' },
  FILE_TOO_LARGE: { title: 'Vùng quá phức tạp', text: 'Dữ liệu vùng quá lớn để gửi. Vẽ vùng đơn giản hơn.' },
  NETWORK_ERROR: { title: 'Không kết nối được máy chủ', text: 'Kiểm tra kết nối rồi bấm Tính lại.' },
  INTERNAL_ERROR: { title: 'Máy chủ gặp lỗi', text: 'Không đọc được file gốc của raster hoặc máy chủ gặp lỗi. Thử lại sau.' },
}

export function analysisErrorText(code: string | undefined): ErrorText {
  return (code && ERROR_TEXT[code]) || GENERIC
}

/** "Diện tích tính: 1.336,1 ha (133.608 pixel)": the area of the valid pixels (spec CR-11 §5.1). */
export const areaLine = (area: string, pixels: string) => `Diện tích tính: ${area} (${pixels} pixel)`

/** "Bỏ qua 24 pixel: 20 không có dữ liệu (NoData), 4 có mẫu số bằng 0"; one reason alone is said without the list. */
export function skippedLine(total: string, nodata: { count: number; text: string }, zeroDenominator: { count: number; text: string }): string {
  if (nodata.count > 0 && zeroDenominator.count > 0) {
    return `Bỏ qua ${total} pixel: ${nodata.text} không có dữ liệu (NoData), ${zeroDenominator.text} có mẫu số bằng 0`
  }
  return nodata.count > 0
    ? `Bỏ qua ${nodata.text} pixel không có dữ liệu (NoData)`
    : `Bỏ qua ${zeroDenominator.text} pixel có mẫu số bằng 0`
}
