import { describe, expect, it } from 'vitest'
import { formatBytes, progressPercent, uploadingLabel } from './uploadProgress'

// TC-FE09-01
describe('progressPercent', () => {
  it('rounds down to a whole percent', () => {
    expect(progressPercent(0, 100)).toBe(0)
    expect(progressPercent(50, 100)).toBe(50)
    expect(progressPercent(100, 100)).toBe(100)
    expect(progressPercent(999, 1000)).toBe(99)
  })

  it('has no percentage when the total is unknown', () => {
    expect(progressPercent(10, 0)).toBeNull()
    expect(progressPercent(10, -1)).toBeNull()
    expect(progressPercent(10, Number.NaN)).toBeNull()
  })

  it('stays within 0-100', () => {
    expect(progressPercent(150, 100)).toBe(100)
    expect(progressPercent(-5, 100)).toBe(0)
  })
})

describe('formatBytes', () => {
  it('uses the fitting unit and a Vietnamese decimal comma', () => {
    expect(formatBytes(5 * 1024 ** 3)).toBe('5 GB')
    expect(formatBytes(50 * 1024 ** 2)).toBe('50 MB')
    expect(formatBytes(1536)).toBe('1,5 KB')
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1023)).toBe('1.023 B')
    expect(formatBytes(1.2 * 1024 ** 3)).toBe('1,2 GB')
  })
})

describe('uploadingLabel', () => {
  it('shows bytes sent, total and percent', () => {
    expect(uploadingLabel(1.2 * 1024 ** 3, 5 * 1024 ** 3)).toBe('Đang tải lên 1,2 GB / 5 GB (24%)')
  })

  it('shows only the bytes sent when the total is unknown', () => {
    expect(uploadingLabel(2048, 0)).toBe('Đang tải lên 2 KB')
  })
})
