import { ApiError, type RasterMetadata, type VectorMetadata } from './api'

/** `uploading`: bytes are being sent. `processing`: all bytes sent, the server is working (no percentage). */
export interface UploadProgress {
  phase: 'uploading' | 'processing'
  loaded: number
  total: number
}

/** The part of XMLHttpRequest used here, so tests can pass a fake (Node has no XHR). */
export interface XhrLike {
  upload: {
    onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null
    onload: (() => void) | null
  }
  status: number
  responseText: string
  onload: (() => void) | null
  onerror: (() => void) | null
  ontimeout: (() => void) | null
  onabort: (() => void) | null
  open(method: string, url: string): void
  send(body: FormData): void
  abort(): void
}

export interface UploadOptions {
  onProgress?: (progress: UploadProgress) => void
  signal?: AbortSignal
  createXhr?: () => XhrLike
}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

/** Same rules as `send` in api.ts: code and detail come from the JSON body, else defaults. */
function errorFromResponse(status: number, text: string): ApiError {
  let code = 'INTERNAL_ERROR'
  let detail = `Request failed with status ${status}.`
  try {
    const body = JSON.parse(text)
    if (typeof body?.code === 'string') code = body.code
    if (typeof body?.detail === 'string') detail = body.detail
  } catch {
    // Not JSON (e.g. a proxy error page): keep the defaults.
  }
  return new ApiError(status, code, detail)
}

/**
 * POST `file` as multipart field `file` with upload progress (fetch cannot report it).
 * Rejects with ApiError (code NETWORK_ERROR for status 0) or a DOMException named AbortError.
 */
export function uploadWithProgress<T>(url: string, file: File, options: UploadOptions = {}): Promise<T> {
  const { onProgress, signal, createXhr = () => new XMLHttpRequest() as unknown as XhrLike } = options
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const xhr = createXhr()
    const onAbort = () => xhr.abort()
    const settle = (finish: () => void) => {
      signal?.removeEventListener('abort', onAbort)
      finish()
    }

    xhr.upload.onprogress = (event) => {
      onProgress?.({ phase: 'uploading', loaded: event.loaded, total: event.lengthComputable ? event.total : 0 })
    }
    xhr.upload.onload = () => onProgress?.({ phase: 'processing', loaded: file.size, total: file.size })
    xhr.onload = () =>
      settle(() => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as T)
          } catch {
            reject(new ApiError(xhr.status, 'INTERNAL_ERROR', 'The response is not valid JSON.'))
          }
        } else {
          reject(errorFromResponse(xhr.status, xhr.responseText))
        }
      })
    const network = () => settle(() => reject(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.')))
    xhr.onerror = network
    xhr.ontimeout = network
    xhr.onabort = () => settle(() => reject(abortError()))

    signal?.addEventListener('abort', onAbort, { once: true })
    const form = new FormData()
    form.append('file', file)
    xhr.open('POST', url)
    xhr.send(form)
  })
}

export function uploadRasterWithProgress(file: File, options?: UploadOptions): Promise<RasterMetadata> {
  return uploadWithProgress<RasterMetadata>('/api/rasters', file, options)
}

export function uploadVectorWithProgress(file: File, options?: UploadOptions): Promise<VectorMetadata> {
  return uploadWithProgress<VectorMetadata>('/api/vectors', file, options)
}
