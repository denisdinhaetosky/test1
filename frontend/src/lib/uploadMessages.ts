import { MAX_UPLOAD_BYTES } from './config'

const LIMIT_MB = MAX_UPLOAD_BYTES / (1024 * 1024)

/** Note shown under the file input, so the limit is known before a file is picked. */
export const UPLOAD_NOTE = `Hỗ trợ file .tif/.tiff, tối đa ${LIMIT_MB} MB. File lớn có thể mất khoảng 30 giây để xử lý.`

/** Shown when the browser refuses a file bigger than MAX_UPLOAD_BYTES, before sending. */
export const FILE_OVER_LIMIT_MESSAGE = `File vượt quá giới hạn ${LIMIT_MB} MB.`

/** User-facing upload error messages, keyed by backend error code. */
const MESSAGES: Record<string, string> = {
  INVALID_FILE_TYPE: 'Chỉ hỗ trợ file .tif hoặc .tiff.',
  INVALID_RASTER: 'File không phải TIFF/GeoTIFF hợp lệ.',
  // The backend limit can be changed by env, so its 413 does not name a number.
  FILE_TOO_LARGE: 'File vượt quá giới hạn dung lượng.',
  RASTER_TOO_LARGE: 'Kích thước ảnh vượt quá giới hạn cho phép.',
  UNSUPPORTED_RASTER: 'Định dạng dữ liệu raster chưa được hỗ trợ.',
}

export const UPLOAD_FAILED_MESSAGE = 'Upload thất bại. Vui lòng thử lại.'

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
