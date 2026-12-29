/** User-facing messages for the reasons a raster cannot be shown on the map (`mapReason.code`, BE-06). */

const REASONS: Record<string, string> = {
  GCPS_NOT_SUPPORTED: 'Raster được định vị bằng điểm khống chế (GCP), chưa được hỗ trợ trên bản đồ.',
  NO_CRS: 'Không có thông tin định vị (CRS), nên không hiển thị được trên bản đồ.',
  NO_GEOTRANSFORM: 'Không có phép biến đổi tọa độ (geotransform), nên không hiển thị được trên bản đồ.',
  REPROJECTION_FAILED: 'Không chuyển được raster sang hệ tọa độ của bản đồ.',
  CROSSES_ANTIMERIDIAN: 'Raster nằm vắt qua kinh tuyến 180°, chưa được hỗ trợ trên bản đồ.',
  OUTSIDE_WEB_MERCATOR: 'Raster nằm ngoài vùng vĩ độ mà bản đồ hiển thị được (±85,05°).',
}

export const UNKNOWN_REASON_MESSAGE = 'Raster này không hiển thị được trên bản đồ.'

/** Message for a `mapReason.code`; an unknown code or none gets a general sentence. */
export function mapReasonMessage(code: string | null | undefined): string {
  return (code && REASONS[code]) || UNKNOWN_REASON_MESSAGE
}

/** Shown under the upload panel after a dataset went onto the map. */
export const UPLOADED_AND_ADDED_MESSAGE = 'Đã tải lên và thêm vào bản đồ.'

/** Shown after a raster was saved but cannot be put on the map. */
export function uploadedNotDisplayableMessage(code: string | null | undefined): string {
  return `Đã lưu nhưng không thể hiển thị trên bản đồ: ${mapReasonMessage(code)}`
}
