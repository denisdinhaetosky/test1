import { describe, expect, it } from 'vitest'
import { ApiError } from './api'
import { uploadWithProgress, type UploadProgress, type XhrLike } from './uploadRequest'

class FakeXhr implements XhrLike {
  upload: XhrLike['upload'] = { onprogress: null, onload: null }
  status = 0
  responseText = ''
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  ontimeout: (() => void) | null = null
  onabort: (() => void) | null = null
  opened: [string, string] | null = null
  sent: FormData | null = null
  aborted = false
  open(method: string, url: string) {
    this.opened = [method, url]
  }
  send(body: FormData) {
    this.sent = body
  }
  abort() {
    this.aborted = true
    this.onabort?.()
  }
  respond(status: number, text: string) {
    this.status = status
    this.responseText = text
    this.onload?.()
  }
}

const file = new File(['hello'], 'a.tif')

function start(options: { signal?: AbortSignal; onProgress?: (p: UploadProgress) => void } = {}) {
  const xhr = new FakeXhr()
  const promise = uploadWithProgress<{ id: string }>('/api/rasters', file, { ...options, createXhr: () => xhr })
  return { xhr, promise }
}

// TC-FE09-04
describe('uploadWithProgress', () => {
  it('posts the file as multipart field "file"', async () => {
    const { xhr, promise } = start()
    expect(xhr.opened).toEqual(['POST', '/api/rasters'])
    expect(xhr.sent?.get('file')).toBeInstanceOf(File)
    xhr.respond(201, '{"id":"x"}')
    await promise
  })

  it('reports bytes sent, then the processing phase, and resolves with the parsed body', async () => {
    const events: UploadProgress[] = []
    const { xhr, promise } = start({ onProgress: (p) => events.push(p) })
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 2, total: 5 })
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 3, total: 0 })
    xhr.upload.onload?.()
    xhr.respond(201, '{"id":"abc"}')
    expect(await promise).toEqual({ id: 'abc' })
    expect(events).toEqual([
      { phase: 'uploading', loaded: 2, total: 5 },
      { phase: 'uploading', loaded: 3, total: 0 },
      { phase: 'processing', loaded: 5, total: 5 },
    ])
  })

  it('rejects with the code and detail of a JSON error body', async () => {
    const { xhr, promise } = start()
    xhr.respond(422, '{"detail":"Bad CRS","code":"UNSUPPORTED_GEOJSON"}')
    await expect(promise).rejects.toMatchObject({ status: 422, code: 'UNSUPPORTED_GEOJSON', detail: 'Bad CRS' })
  })

  it('maps a body that is not JSON to INTERNAL_ERROR', async () => {
    const { xhr, promise } = start()
    xhr.respond(502, '<html>Bad gateway</html>')
    const error = await promise.catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 502, code: 'INTERNAL_ERROR' })
  })

  it('rejects an invalid JSON success body instead of resolving with garbage', async () => {
    const { xhr, promise } = start()
    xhr.respond(200, 'not json')
    await expect(promise).rejects.toMatchObject({ code: 'INTERNAL_ERROR' })
  })

  it('maps a network failure and a timeout to NETWORK_ERROR', async () => {
    const first = start()
    first.xhr.onerror?.()
    await expect(first.promise).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    const second = start()
    second.xhr.ontimeout?.()
    await expect(second.promise).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('aborts the request when the signal fires and rejects with AbortError', async () => {
    const controller = new AbortController()
    const { xhr, promise } = start({ signal: controller.signal })
    controller.abort()
    expect(xhr.aborted).toBe(true)
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('does not send anything when the signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const { xhr, promise } = start({ signal: controller.signal })
    expect(xhr.opened).toBeNull()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })
})
