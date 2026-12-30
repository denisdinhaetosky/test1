import { describe, expect, it } from 'vitest'
import {
  mapReasonMessage,
  UNKNOWN_REASON_MESSAGE,
  UPLOADED_AND_ADDED_MESSAGE,
  uploadedNotDisplayableMessage,
} from './mapReasonMessages'

const CODES = [
  'GCPS_NOT_SUPPORTED',
  'NO_CRS',
  'NO_GEOTRANSFORM',
  'REPROJECTION_FAILED',
  'CROSSES_ANTIMERIDIAN',
  'OUTSIDE_WEB_MERCATOR',
]

describe('mapReasonMessage', () => {
  it('has its own sentence for each of the 6 backend codes', () => {
    const messages = CODES.map(mapReasonMessage)
    expect(new Set(messages).size).toBe(6)
    for (const m of messages) expect(m).not.toBe(UNKNOWN_REASON_MESSAGE)
  })

  it('explains a raster without CRS in Vietnamese and does not point to another page', () => {
    expect(mapReasonMessage('NO_CRS')).toBe('Không có thông tin định vị (CRS), nên không hiển thị được trên bản đồ.')
    for (const code of CODES) expect(mapReasonMessage(code)).not.toMatch(/Raster Viewer/i)
  })

  it('falls back to a general sentence for an unknown code, null and undefined', () => {
    expect(mapReasonMessage('SOMETHING_NEW')).toBe(UNKNOWN_REASON_MESSAGE)
    expect(mapReasonMessage(null)).toBe(UNKNOWN_REASON_MESSAGE)
    expect(mapReasonMessage(undefined)).toBe(UNKNOWN_REASON_MESSAGE)
  })
})

describe('uploadedNotDisplayableMessage', () => {
  it('says the raster was saved and gives the reason', () => {
    expect(uploadedNotDisplayableMessage('NO_CRS')).toBe(
      `Đã lưu nhưng không thể hiển thị trên bản đồ: ${mapReasonMessage('NO_CRS')}`,
    )
  })
})

describe('UPLOADED_AND_ADDED_MESSAGE', () => {
  it('says "upload" like the spec (CR-06 §8)', () => {
    expect(UPLOADED_AND_ADDED_MESSAGE).toBe('Đã upload và thêm vào bản đồ.')
  })
})
