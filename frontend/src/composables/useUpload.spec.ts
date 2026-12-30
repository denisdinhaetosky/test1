import { describe, expect, it, vi } from 'vitest'
import { ApiError, type RasterMetadata, type VectorMetadata } from '../lib/api'
import {
  PROCESSING_TEXT,
  UPLOAD_BUSY_MESSAGE,
  UPLOAD_CANCELED_MESSAGE,
  UPLOAD_CANCELED_PROCESSING_MESSAGE,
  UPLOAD_FAILED_MESSAGE,
  UNSUPPORTED_FILE_MESSAGE,
} from '../lib/uploadMessages'
import type { UploadOptions } from '../lib/uploadRequest'
import { createToasts } from './useToasts'
import { useUpload, type UploadOutcome } from './useUpload'

const raster = { id: 'r1', filename: 'a.tif' } as unknown as RasterMetadata
const vector = { id: 'v1', filename: 'a.geojson' } as unknown as VectorMetadata
const OK: UploadOutcome = { kind: 'success', title: 'Đã upload và thêm vào bản đồ.' }

/** An upload the test finishes by hand; it rejects with AbortError when the signal aborts, like the real one. */
function controlledUpload<T>() {
  let options!: UploadOptions
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const fn = vi.fn((_file: File, o?: UploadOptions) => {
    options = o!
    return new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
      o!.signal!.addEventListener('abort', () => rej(new DOMException('Aborted', 'AbortError')))
    })
  })
  return { fn, progress: (p: Parameters<NonNullable<UploadOptions['onProgress']>>[0]) => options.onProgress!(p), resolve: (v: T) => resolve(v), reject: (e: unknown) => reject(e) }
}

function setup(overrides: { onUploaded?: () => UploadOutcome } = {}) {
  const toasts = createToasts()
  const upRaster = controlledUpload<RasterMetadata>()
  const upVector = controlledUpload<VectorMetadata>()
  const onUploaded = vi.fn(overrides.onUploaded ?? (() => OK))
  const onCanceledWhileProcessing = vi.fn()
  const api = useUpload({
    toasts,
    onUploaded,
    onCanceledWhileProcessing,
    uploadRaster: upRaster.fn,
    uploadVector: upVector.fn,
  })
  const last = () => toasts.toasts.value.at(-1)!
  return { toasts, api, upRaster, upVector, onUploaded, onCanceledWhileProcessing, last }
}

const tif = () => new File(['x'], 'a.tif')

describe('useUpload', () => {
  it('shows a progress toast with a Cancel action and turns it into the success toast in place', async () => {
    const { api, upRaster, toasts, last, onUploaded } = setup()
    const done = api.start(tif(), { source: 'button' })
    expect(api.state.value).toBe('uploading')
    expect(toasts.toasts.value).toHaveLength(1)
    const progressToast = last()
    expect(progressToast).toMatchObject({ kind: 'progress', title: 'a.tif', action: { label: 'Hủy' } })
    expect(progressToast.progress?.label).toBe('Tiến độ upload')

    upRaster.resolve(raster)
    await done
    expect(onUploaded).toHaveBeenCalledWith({ kind: 'raster', metadata: raster })
    expect(toasts.toasts.value).toHaveLength(1)
    expect(last()).toMatchObject({ id: progressToast.id, kind: 'success', title: OK.title, progress: undefined, action: undefined })
    expect(api.state.value).toBe('success')
    expect(api.busy.value).toBe(false)
  })

  it('sends a GeoJSON file through the vector upload', async () => {
    const { api, upVector, upRaster, onUploaded } = setup()
    const done = api.start(new File(['{}'], 'a.geojson'), { source: 'drop' })
    upVector.resolve(vector)
    await done
    expect(upRaster.fn).not.toHaveBeenCalled()
    expect(onUploaded).toHaveBeenCalledWith({ kind: 'vector', metadata: vector })
  })

  it('uses the outcome of onUploaded for the final toast (a raster that cannot be shown is a warning)', async () => {
    const warning: UploadOutcome = { kind: 'warning', title: 'Đã lưu nhưng không thể hiển thị trên bản đồ: x' }
    const { api, upRaster, last } = setup({ onUploaded: () => warning })
    const done = api.start(tif(), { source: 'button' })
    upRaster.resolve(raster)
    await done
    expect(last()).toMatchObject({ kind: 'warning', title: warning.title })
  })

  it('updates the percentage, but only when it changes, and switches to the processing text', async () => {
    const { api, upRaster, toasts, last } = setup()
    const done = api.start(tif(), { source: 'button' })
    const id = last().id
    const revision = () => toasts.toasts.value.find((t) => t.id === id)!.revision

    upRaster.progress({ phase: 'uploading', loaded: 250, total: 1000 })
    expect(last().progress?.percent).toBe(25)
    expect(last().progress?.detail).toContain('25%')
    const r25 = revision()
    upRaster.progress({ phase: 'uploading', loaded: 251, total: 1000 }) // still 25 %: no new state
    expect(revision()).toBe(r25)

    upRaster.progress({ phase: 'processing', loaded: 1000, total: 1000 })
    expect(api.state.value).toBe('processing')
    expect(last().text).toBe(PROCESSING_TEXT)
    expect(last().progress).toMatchObject({ percent: null, valueText: 'Đang xử lý trên máy chủ' })

    upRaster.resolve(raster)
    await done
  })

  it('does not put the byte count in the announced text', async () => {
    const { api, upRaster, last } = setup()
    const done = api.start(tif(), { source: 'button' })
    const before = last().text
    upRaster.progress({ phase: 'uploading', loaded: 500, total: 1000 })
    expect(last().text).toBe(before)
    upRaster.resolve(raster)
    await done
  })

  it('shows the message of the backend error code, or the general one', async () => {
    const a = setup()
    const doneA = a.api.start(tif(), { source: 'button' })
    a.upRaster.reject(new ApiError(422, 'INVALID_RASTER', 'x'))
    await doneA
    expect(a.last()).toMatchObject({ kind: 'error', title: 'File không phải TIFF/GeoTIFF hợp lệ.' })
    expect(a.api.state.value).toBe('error')

    const b = setup()
    const doneB = b.api.start(tif(), { source: 'button' })
    b.upRaster.reject(new Error('boom'))
    await doneB
    expect(b.last()).toMatchObject({ kind: 'error', title: UPLOAD_FAILED_MESSAGE })
  })

  it('refuses a file of the wrong type before anything is sent', async () => {
    const { api, upRaster, upVector, toasts, last } = setup()
    expect(await api.start(new File(['x'], 'a.png'), { source: 'drop' })).toBe(false)
    expect(last()).toMatchObject({ kind: 'error', title: UNSUPPORTED_FILE_MESSAGE })
    expect(toasts.toasts.value).toHaveLength(1)
    expect(upRaster.fn).not.toHaveBeenCalled()
    expect(upVector.fn).not.toHaveBeenCalled()
    expect(api.state.value).toBe('idle')
  })

  it('refuses a second upload while one runs and keeps the first going', async () => {
    const { api, upRaster, toasts } = setup()
    const first = api.start(tif(), { source: 'button' })
    expect(await api.start(new File(['x'], 'b.tif'), { source: 'drop' })).toBe(false)
    expect(toasts.toasts.value.map((t) => t.kind)).toEqual(['progress', 'error'])
    expect(toasts.toasts.value[1]!.title).toBe(UPLOAD_BUSY_MESSAGE)
    expect(upRaster.fn).toHaveBeenCalledTimes(1)
    upRaster.resolve(raster)
    await first
    expect(api.busy.value).toBe(false)
  })

  it('cancel while sending: info toast, list not refreshed', async () => {
    const { api, last, onCanceledWhileProcessing, onUploaded } = setup()
    const done = api.start(tif(), { source: 'button' })
    api.cancel()
    await done
    expect(last()).toMatchObject({ kind: 'info', title: UPLOAD_CANCELED_MESSAGE, action: undefined })
    expect(api.state.value).toBe('canceled')
    expect(onCanceledWhileProcessing).not.toHaveBeenCalled()
    expect(onUploaded).not.toHaveBeenCalled()
  })

  it('cancel while the server works: info toast with the warning and the list is refreshed', async () => {
    const { api, upRaster, last, onCanceledWhileProcessing } = setup()
    const done = api.start(tif(), { source: 'button' })
    upRaster.progress({ phase: 'processing', loaded: 1000, total: 1000 })
    last().action!.run() // the Cancel button of the toast
    await done
    expect(last()).toMatchObject({ kind: 'info', title: UPLOAD_CANCELED_PROCESSING_MESSAGE })
    expect(onCanceledWhileProcessing).toHaveBeenCalledTimes(1)
  })

  it('can upload again after a result', async () => {
    const { api, upRaster } = setup()
    const first = api.start(tif(), { source: 'button' })
    upRaster.resolve(raster)
    await first
    const second = api.start(tif(), { source: 'button' })
    expect(api.state.value).toBe('uploading')
    upRaster.resolve(raster)
    expect(await second).toBe(true)
  })
})
