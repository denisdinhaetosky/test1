import { MAX_UPLOAD_BYTES, MAX_VECTOR_UPLOAD_BYTES } from './config'
import { formatBytes } from './uploadProgress'

/** Note shown under the legacy file input, so the limit is known before a file is picked. */
export const UPLOAD_NOTE = `Hỗ trợ file .tif/.tiff, tối đa ${formatBytes(MAX_UPLOAD_BYTES)}. File lớn cần thêm thời gian xử lý.`

/** Note of the map upload panel (raster and GeoJSON). */
export const MAP_UPLOAD_NOTE =
  `GeoTIFF (.tif, .tiff) tối đa ${formatBytes(MAX_UPLOAD_BYTES)}, GeoJSON (.geojson, .json) tối đa ` +
  `${formatBytes(MAX_VECTOR_UPLOAD_BYTES)}. File lớn cần thêm thời gian xử lý.`

/** Shown when the browser refuses a raster bigger than MAX_UPLOAD_BYTES, before sending. */
export const FILE_OVER_LIMIT_MESSAGE = `File vượt quá giới hạn ${formatBytes(MAX_UPLOAD_BYTES)}.`

/** User-facing upload error messages, keyed by backend error code. */
const MESSAGES: Record<string, string> = {
  // Used by the legacy gallery (raster only, FE-02). The map panel refuses other files itself, see UNSUPPORTED_FILE_MESSAGE.
  INVALID_FILE_TYPE: 'Chỉ hỗ trợ file .tif hoặc .tiff.',
  INVALID_RASTER: 'File không phải TIFF/GeoTIFF hợp lệ.',
  // The backend limit can be changed by env, so its 413 does not name a number.
  FILE_TOO_LARGE: 'File vượt quá giới hạn dung lượng.',
  RASTER_TOO_LARGE: 'Kích thước ảnh vượt quá giới hạn cho phép.',
  UNSUPPORTED_RASTER: 'Định dạng dữ liệu raster chưa được hỗ trợ.',
  INVALID_GEOJSON: 'File GeoJSON không hợp lệ (sai JSON hoặc sai cấu trúc).',
  UNSUPPORTED_GEOJSON:
    'GeoJSON có nội dung chưa hỗ trợ: chỉ nhận tọa độ WGS84 (lon/lat), không nhận GeometryCollection.',
  EMPTY_GEOJSON: 'GeoJSON không có hình học nào để hiển thị.',
  GEOJSON_TOO_COMPLEX: 'GeoJSON quá phức tạp (quá nhiều feature hoặc tọa độ).',
  NETWORK_ERROR: 'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
}

export const UPLOAD_FAILED_MESSAGE = 'Upload thất bại. Vui lòng thử lại.'
export const UNSUPPORTED_FILE_MESSAGE = 'Chỉ hỗ trợ file .tif/.tiff (GeoTIFF) hoặc .geojson/.json (GeoJSON).'

export function uploadErrorMessage(code: string): string {
  return MESSAGES[code] ?? UPLOAD_FAILED_MESSAGE
}

export function hasTiffExtension(filename: string): boolean {
  return /\.tiff?$/i.test(filename)
}

/** A file of exactly the limit is accepted, like the backend (it refuses only a bigger file). */
export function isWithinUploadLimit(sizeBytes: number, limitBytes = MAX_UPLOAD_BYTES): boolean {
  return sizeBytes <= limitBytes
}

export type FileKind = 'raster' | 'vector'

/** By extension: .tif/.tiff -> raster, .geojson/.json -> vector, anything else -> null. */
export function classifyFile(filename: string): FileKind | null {
  if (hasTiffExtension(filename)) return 'raster'
  if (/\.(geojson|json)$/i.test(filename)) return 'vector'
  return null
}

export function limitFor(kind: FileKind): number {
  return kind === 'raster' ? MAX_UPLOAD_BYTES : MAX_VECTOR_UPLOAD_BYTES
}

export function overLimitMessage(kind: FileKind): string {
  return `File vượt quá giới hạn ${formatBytes(limitFor(kind))}.`
}

/** Checked before sending: file type first, then the size limit of that type. Null when the file may be sent. */
export function checkFileBeforeUpload(file: { name: string; size: number }): string | null {
  const kind = classifyFile(file.name)
  if (kind === null) return UNSUPPORTED_FILE_MESSAGE
  if (!isWithinUploadLimit(file.size, limitFor(kind))) return overLimitMessage(kind)
  return null
}

/** Map Viewer upload (CR-06, spec §7.4 and §8). */
export const UPLOAD_BUTTON_LABEL = 'Upload GeoTIFF / GeoJSON'
/** Accessible name of the hidden file input; scripts find it by this. */
export const UPLOAD_INPUT_LABEL = 'Tải GeoTIFF hoặc GeoJSON'
export const UPLOAD_DROP_HINT = 'hoặc kéo-thả file vào bản đồ.'
export const DROP_OVERLAY_TITLE = 'Thả file để upload'
export const DROP_OVERLAY_TEXT = 'GeoTIFF hoặc GeoJSON, 1 file mỗi lần.'
export const MULTIPLE_FILES_MESSAGE = 'Chỉ upload được 1 file mỗi lần.'
export const UPLOAD_BUSY_MESSAGE = 'Đang có upload khác. Hãy chờ xong hoặc hủy trước.'
export const UPLOAD_PROGRESS_LABEL = 'Tiến độ upload'
export const UPLOADING_TEXT = 'Đang tải lên…'
export const PROCESSING_TEXT = 'Đang xử lý trên máy chủ…'
/** `aria-valuetext` of the progress bar while the server works (there is no percentage). */
export const PROCESSING_VALUE_TEXT = 'Đang xử lý trên máy chủ'
export const CANCEL_LABEL = 'Hủy'
export const UPLOAD_CANCELED_MESSAGE = 'Đã hủy tải lên.'
/** Canceled while the server worked: it may still finish and keep the dataset. */
export const UPLOAD_CANCELED_PROCESSING_MESSAGE =
  'Đã hủy. Nếu máy chủ đã nhận đủ file, dataset vẫn có thể xuất hiện trong danh sách.'
