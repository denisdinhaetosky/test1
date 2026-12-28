/** User-facing upload error messages, keyed by backend error code. */
const MESSAGES: Record<string, string> = {
  INVALID_FILE_TYPE: 'Chỉ hỗ trợ file .tif hoặc .tiff.',
  INVALID_RASTER: 'File không phải TIFF/GeoTIFF hợp lệ.',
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
