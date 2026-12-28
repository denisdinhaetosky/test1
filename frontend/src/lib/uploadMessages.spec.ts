import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES } from './config'
import {
  FILE_OVER_LIMIT_MESSAGE,
  hasTiffExtension,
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
    for (const code of ['NETWORK_ERROR', 'INTERNAL_ERROR', 'INVALID_REQUEST', 'SOMETHING_NEW']) {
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

  it('uses 750 MB, the same as the backend default (786432000 bytes)', () => {
    expect(MAX_UPLOAD_BYTES).toBe(786_432_000)
  })
})

describe('UPLOAD_NOTE', () => {
  it('tells the format and the limit', () => {
    expect(UPLOAD_NOTE).toContain('.tif/.tiff')
    expect(UPLOAD_NOTE).toContain('750 MB')
  })
})

describe('FILE_OVER_LIMIT_MESSAGE', () => {
  it('names the limit, for the check in the browser', () => {
    expect(FILE_OVER_LIMIT_MESSAGE).toBe('File vượt quá giới hạn 750 MB.')
  })
})
