/** Pure rules for dropping a file on the Map Viewer (CR-06, spec §7.4). No DOM: the caller passes what the event has. */

import { MULTIPLE_FILES_MESSAGE, UPLOAD_BUSY_MESSAGE } from './uploadMessages'

/** True when a drag carries files (`dataTransfer.types` includes "Files"), not selected text or an image from the page. */
export function isFileDrag(types: ArrayLike<string> | null | undefined): boolean {
  return !!types && Array.from(types).includes('Files')
}

export type DropError = 'none' | 'multiple' | 'busy'

export type DropResult<F> = { file: F } | { error: DropError }

/** One file may be uploaded at a time, and not while another upload runs. */
export function pickDroppedFile<F>(files: ArrayLike<F> | null | undefined, busy: boolean): DropResult<F> {
  const count = files?.length ?? 0
  if (count === 0) return { error: 'none' }
  if (count > 1) return { error: 'multiple' }
  if (busy) return { error: 'busy' }
  return { file: files![0]! }
}

/** The toast text for a refused drop; `none` (nothing usable was dropped) has no message. */
export function dropErrorMessage(error: DropError): string | null {
  if (error === 'multiple') return MULTIPLE_FILES_MESSAGE
  if (error === 'busy') return UPLOAD_BUSY_MESSAGE
  return null
}
