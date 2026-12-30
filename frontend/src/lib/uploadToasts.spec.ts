import { describe, expect, it } from 'vitest'
import { progressKey, progressToastPatch } from './uploadToasts'

describe('progressToastPatch', () => {
  it('shows the percentage while sending, with the byte count only as visual detail', () => {
    const patch = progressToastPatch({ phase: 'uploading', loaded: 512 * 1024 * 1024, total: 2048 * 1024 * 1024 })
    expect(patch.text).toBe('Đang tải lên…')
    expect(patch.progress).toMatchObject({ percent: 25, label: 'Tiến độ upload' })
    expect(patch.progress?.detail).toBe('512 MB / 2 GB · 25%')
    expect(patch.progress?.valueText).toContain('25%')
  })

  it('has no percentage in the processing phase and says what the server does', () => {
    const patch = progressToastPatch({ phase: 'processing', loaded: 10, total: 10 })
    expect(patch.text).toBe('Đang xử lý trên máy chủ…')
    expect(patch.progress).toEqual({ percent: null, label: 'Tiến độ upload', valueText: 'Đang xử lý trên máy chủ' })
  })

  it('shows only the bytes sent when the total is unknown', () => {
    const patch = progressToastPatch({ phase: 'uploading', loaded: 2 * 1024 * 1024, total: 0 })
    expect(patch.progress?.percent).toBeNull()
    expect(patch.progress?.detail).toBe('2 MB')
  })
})

describe('progressKey', () => {
  it('changes with the whole percent and with the phase, not with every chunk', () => {
    const at = (loaded: number) => progressKey({ phase: 'uploading', loaded, total: 1000 })
    expect(at(250)).toBe(at(259))
    expect(at(250)).not.toBe(at(260))
    expect(progressKey({ phase: 'processing', loaded: 1000, total: 1000 })).not.toBe(at(999))
  })

  it('counts megabytes when the total is unknown', () => {
    const at = (loaded: number) => progressKey({ phase: 'uploading', loaded, total: 0 })
    expect(at(1024 * 1024 + 5)).toBe(at(1024 * 1024 + 900))
    expect(at(1024 * 1024)).not.toBe(at(2 * 1024 * 1024))
  })
})
