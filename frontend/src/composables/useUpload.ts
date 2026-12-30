import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref } from 'vue'
import { ApiError, type RasterMetadata, type VectorMetadata } from '../lib/api'
import type { ToastInput } from '../lib/toasts'
import {
  CANCEL_LABEL,
  checkFileBeforeUpload,
  classifyFile,
  UPLOAD_BUSY_MESSAGE,
  UPLOAD_CANCELED_MESSAGE,
  UPLOAD_CANCELED_PROCESSING_MESSAGE,
  UPLOAD_FAILED_MESSAGE,
  uploadErrorMessage,
} from '../lib/uploadMessages'
import { progressKey, progressToastPatch } from '../lib/uploadToasts'
import { uploadRasterWithProgress, uploadVectorWithProgress, type UploadOptions, type UploadProgress } from '../lib/uploadRequest'
import type { ToastsApi } from './useToasts'

export type UploadedDataset =
  | { kind: 'raster'; metadata: RasterMetadata }
  | { kind: 'vector'; metadata: VectorMetadata }

export type UploadState = 'idle' | 'uploading' | 'processing' | 'success' | 'error' | 'canceled'

/** Where the upload came from: a drop must not take the keyboard focus, the button hands it to Cancel. */
export type UploadSource = 'button' | 'drop'

/** What the finished upload turned into on the map; it becomes the text of the toast. */
export interface UploadOutcome {
  kind: 'success' | 'warning'
  title: string
}

export interface UploadOptionsFor {
  toasts: Pick<ToastsApi, 'show' | 'update'>
  /** Puts the dataset on the map and says how it went. */
  onUploaded: (dataset: UploadedDataset) => UploadOutcome
  /** The user canceled while the server was working: it may still keep the dataset, so refresh the list. */
  onCanceledWhileProcessing?: () => void
  /** Replaceable in tests. */
  uploadRaster?: (file: File, options?: UploadOptions) => Promise<RasterMetadata>
  uploadVector?: (file: File, options?: UploadOptions) => Promise<VectorMetadata>
}

/** The button that opens the file dialog; focus goes back to it when an upload ends. */
export const UPLOAD_BUTTON_ID = 'map-upload-button'

/** Attribute of a toast's action button, so focus can be sent to Cancel. */
export const TOAST_ACTION_ATTRIBUTE = 'data-toast-action'

function focusCancelButton(toastId: string): void {
  if (typeof document === 'undefined') return
  void nextTick(() => document.querySelector<HTMLElement>(`[${TOAST_ACTION_ATTRIBUTE}="${toastId}"]`)?.focus())
}

/** Cancel is about to go: give focus back to the Upload button unless the user moved it elsewhere while waiting. */
function restoreFocus(): void {
  if (typeof document === 'undefined') return
  const active = document.activeElement
  if (!active || active === document.body || active.hasAttribute(TOAST_ACTION_ATTRIBUTE)) {
    void nextTick(() => document.getElementById(UPLOAD_BUTTON_ID)?.focus())
  }
}

const CLEARED: Pick<ToastInput, 'text' | 'progress' | 'action'> = { text: undefined, progress: undefined, action: undefined }

/**
 * The upload flow of the Map Viewer (CR-04 two phases, CR-06 toasts), shared by the Upload button and by drag and
 * drop. One upload at a time. The progress toast becomes the result toast in the same place.
 */
export function useUpload(options: UploadOptionsFor) {
  const { toasts } = options
  const uploadRaster = options.uploadRaster ?? uploadRasterWithProgress
  const uploadVector = options.uploadVector ?? uploadVectorWithProgress

  const state = ref<UploadState>('idle')
  const filename = ref('')
  let controller: AbortController | null = null

  const busy = computed(() => state.value === 'uploading' || state.value === 'processing')

  function cancel(): void {
    controller?.abort()
  }

  /** Returns false when the file was refused before any data was sent. */
  async function start(file: File, { source }: { source: UploadSource }): Promise<boolean> {
    if (busy.value) {
      toasts.show({ kind: 'error', title: UPLOAD_BUSY_MESSAGE })
      return false
    }
    const problem = checkFileBeforeUpload(file)
    if (problem) {
      toasts.show({ kind: 'error', title: problem })
      return false
    }

    const kind = classifyFile(file.name)!
    controller = new AbortController()
    filename.value = file.name
    let progress: UploadProgress = { phase: 'uploading', loaded: 0, total: file.size }
    state.value = 'uploading'
    const id = toasts.show({
      kind: 'progress',
      title: file.name,
      ...progressToastPatch(progress),
      action: { label: CANCEL_LABEL, run: cancel },
    })
    if (source === 'button') focusCancelButton(id)

    let lastKey = progressKey(progress)
    const uploadOptions: UploadOptions = {
      signal: controller.signal,
      onProgress: (p) => {
        progress = p
        state.value = p.phase
        const key = progressKey(p)
        if (key === lastKey) return
        lastKey = key
        toasts.update(id, progressToastPatch(p))
      },
    }
    try {
      const dataset: UploadedDataset =
        kind === 'raster'
          ? { kind, metadata: await uploadRaster(file, uploadOptions) }
          : { kind, metadata: await uploadVector(file, uploadOptions) }
      state.value = 'success'
      const outcome = options.onUploaded(dataset)
      toasts.update(id, { kind: outcome.kind, title: outcome.title, ...CLEARED })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        state.value = 'canceled'
        const processing = progress.phase === 'processing'
        toasts.update(id, {
          kind: 'info',
          title: processing ? UPLOAD_CANCELED_PROCESSING_MESSAGE : UPLOAD_CANCELED_MESSAGE,
          ...CLEARED,
        })
        if (processing) options.onCanceledWhileProcessing?.()
      } else {
        state.value = 'error'
        toasts.update(id, {
          kind: 'error',
          title: e instanceof ApiError ? uploadErrorMessage(e.code) : UPLOAD_FAILED_MESSAGE,
          ...CLEARED,
        })
      }
    } finally {
      controller = null
      restoreFocus()
    }
    return true
  }

  if (getCurrentInstance()) onBeforeUnmount(() => controller?.abort())

  return { state, filename, busy, start, cancel }
}

export type UploadApi = ReturnType<typeof useUpload>
