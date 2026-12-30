import type { ToastInput } from './toasts'
import {
  PROCESSING_TEXT,
  PROCESSING_VALUE_TEXT,
  UPLOAD_PROGRESS_LABEL,
  UPLOADING_TEXT,
} from './uploadMessages'
import { formatBytes, progressPercent, uploadingLabel } from './uploadProgress'
import type { UploadProgress } from './uploadRequest'

/**
 * What the progress toast shows for one progress event. The text only changes with the phase, so a screen reader is
 * not told about every chunk; the byte count (`detail`) is for the eyes and the bar's `aria-valuetext` carries it.
 */
export function progressToastPatch(progress: UploadProgress): Pick<ToastInput, 'text' | 'progress'> {
  if (progress.phase === 'processing') {
    return {
      text: PROCESSING_TEXT,
      progress: { percent: null, label: UPLOAD_PROGRESS_LABEL, valueText: PROCESSING_VALUE_TEXT },
    }
  }
  const percent = progressPercent(progress.loaded, progress.total)
  return {
    text: UPLOADING_TEXT,
    progress: {
      percent,
      label: UPLOAD_PROGRESS_LABEL,
      valueText: uploadingLabel(progress.loaded, progress.total),
      detail:
        percent === null
          ? formatBytes(progress.loaded)
          : `${formatBytes(progress.loaded)} / ${formatBytes(progress.total)} · ${percent}%`,
    },
  }
}

/** Progress events come many times a second; the toast only needs a new state when something visible changes. */
export function progressKey(progress: UploadProgress): string {
  if (progress.phase === 'processing') return 'processing'
  const percent = progressPercent(progress.loaded, progress.total)
  return percent === null ? `bytes:${Math.floor(progress.loaded / (1024 * 1024))}` : `percent:${percent}`
}
