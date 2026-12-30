import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES } from './config'
import {
  checkFileBeforeUpload,
  classifyFile,
  FILE_OVER_LIMIT_MESSAGE,
  hasTiffExtension,
  MAP_UPLOAD_NOTE,
  MULTIPLE_FILES_MESSAGE,
  UPLOAD_BUSY_MESSAGE,
  UPLOAD_BUTTON_LABEL,
  UPLOAD_CANCELED_MESSAGE,
  UPLOAD_CANCELED_PROCESSING_MESSAGE,
  UPLOAD_INPUT_LABEL,
  UPLOAD_PROGRESS_LABEL,
  UNSUPPORTED_FILE_MESSAGE,
  isWithinUploadLimit,
  UPLOAD_FAILED_MESSAGE,
  UPLOAD_NOTE,
  uploadErrorMessage,
} from './uploadMessages'

describe('uploadErrorMessage', () => {
  it('maps every documented upload code', () => {
    expect(uploadErrorMessage('INVALID_FILE_TYPE')).toBe('Chỉ hỗ trợ file .tif hoặc .tiff.')
    expect(uploadErrorMessage('INVALID_RASTER')).toBe('File không phải TIFF/GeoTIFF hợp lệ.')
    expect(uploadErrorMessage('FILE_TOO_LARGE')).toBe('File vượt quá giới hạn dung lượng.')
    expect(uploadErrorMessage('RASTER_TOO_LARGE')).toBe('Kích thước ảnh vượt quá giới hạn cho phép.')
    expect(uploadErrorMessage('UNSUPPORTED_RASTER')).toBe('Định dạng dữ liệu raster chưa được hỗ trợ.')
  })

  it('falls back to the generic message for any other code', () => {
    for (const code of ['INTERNAL_ERROR', 'INVALID_REQUEST', 'SOMETHING_NEW']) {
      expect(uploadErrorMessage(code)).toBe(UPLOAD_FAILED_MESSAGE)
    }
  })
})

describe('hasTiffExtension', () => {
  it('accepts .tif and .tiff in any case', () => {
    for (const name of ['a.tif', 'a.TIF', 'scene.Tiff', 'my.file.tiff']) expect(hasTiffExtension(name)).toBe(true)
  })

  it('rejects other names', () => {
    for (const name of ['a.png', 'a.tif.txt', 'tif', 'a.tiffx', '']) expect(hasTiffExtension(name)).toBe(false)
  })
})

// TC-FE06-02
describe('isWithinUploadLimit', () => {
  it('accepts a file up to the limit and refuses one byte more', () => {
    expect(isWithinUploadLimit(0)).toBe(true)
    expect(isWithinUploadLimit(MAX_UPLOAD_BYTES)).toBe(true)
    expect(isWithinUploadLimit(MAX_UPLOAD_BYTES + 1)).toBe(false)
  })

  it('uses 5 GB, the same as the backend default (5368709120 bytes)', () => {
    expect(MAX_UPLOAD_BYTES).toBe(5_368_709_120)
  })
})

describe('UPLOAD_NOTE', () => {
  it('tells the format and the limit', () => {
    expect(UPLOAD_NOTE).toContain('.tif/.tiff')
    expect(UPLOAD_NOTE).toContain('5 GB')
  })
})

describe('FILE_OVER_LIMIT_MESSAGE', () => {
  it('names the limit, for the check in the browser', () => {
    expect(FILE_OVER_LIMIT_MESSAGE).toBe('File vượt quá giới hạn 5 GB.')
  })
})

// TC-FE09-02, TC-FE09-03 (CR-04)
describe('classifyFile and checkFileBeforeUpload', () => {
  it('classifies by extension in any case', () => {
    expect(classifyFile('a.TIF')).toBe('raster')
    expect(classifyFile('scene.tiff')).toBe('raster')
    expect(classifyFile('b.geojson')).toBe('vector')
    expect(classifyFile('c.JSON')).toBe('vector')
    expect(classifyFile('d.png')).toBeNull()
    expect(classifyFile('geojson')).toBeNull()
  })

  it('applies the limit of each type: exactly the limit is accepted, one byte more is not', () => {
    expect(checkFileBeforeUpload({ name: 'a.tif', size: 5 * 1024 ** 3 })).toBeNull()
    expect(checkFileBeforeUpload({ name: 'a.tif', size: 5 * 1024 ** 3 + 1 })).toBe('File vượt quá giới hạn 5 GB.')
    expect(checkFileBeforeUpload({ name: 'a.geojson', size: 50 * 1024 ** 2 })).toBeNull()
    expect(checkFileBeforeUpload({ name: 'a.geojson', size: 50 * 1024 ** 2 + 1 })).toBe(
      'File vượt quá giới hạn 50 MB.',
    )
  })

  it('refuses an unsupported type before looking at the size', () => {
    expect(checkFileBeforeUpload({ name: 'a.png', size: 1 })).toBe(UNSUPPORTED_FILE_MESSAGE)
  })

  it('a 60 MB .geojson is over the vector limit although a raster of that size is fine', () => {
    expect(checkFileBeforeUpload({ name: 'a.geojson', size: 60 * 1024 ** 2 })).not.toBeNull()
    expect(checkFileBeforeUpload({ name: 'a.tif', size: 60 * 1024 ** 2 })).toBeNull()
  })
})

describe('vector and network error messages', () => {
  it('has a specific Vietnamese message for each new code', () => {
    for (const code of ['INVALID_GEOJSON', 'UNSUPPORTED_GEOJSON', 'EMPTY_GEOJSON', 'GEOJSON_TOO_COMPLEX', 'NETWORK_ERROR']) {
      expect(uploadErrorMessage(code)).not.toBe(UPLOAD_FAILED_MESSAGE)
    }
    expect(uploadErrorMessage('EMPTY_GEOJSON')).toBe('GeoJSON không có hình học nào để hiển thị.')
  })

  it('the map upload note names both limits', () => {
    expect(MAP_UPLOAD_NOTE).toContain('5 GB')
    expect(MAP_UPLOAD_NOTE).toContain('50 MB')
  })
})

describe('Map Viewer upload sentences (CR-06 spec §7.4, §8)', () => {
  it('uses the sentences of the spec', () => {
    expect(UPLOAD_BUTTON_LABEL).toBe('Upload GeoTIFF / GeoJSON')
    expect(UPLOAD_INPUT_LABEL).toBe('Tải GeoTIFF hoặc GeoJSON')
    expect(MULTIPLE_FILES_MESSAGE).toBe('Chỉ upload được 1 file mỗi lần.')
    expect(UPLOAD_BUSY_MESSAGE).toBe('Đang có upload khác. Hãy chờ xong hoặc hủy trước.')
    expect(UPLOAD_PROGRESS_LABEL).toBe('Tiến độ upload')
    expect(UPLOAD_CANCELED_MESSAGE).toBe('Đã hủy tải lên.')
    expect(UPLOAD_CANCELED_PROCESSING_MESSAGE).toMatch(/^Đã hủy\. Nếu máy chủ đã nhận đủ file/)
  })
})
