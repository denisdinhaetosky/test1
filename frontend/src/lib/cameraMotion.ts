/**
 * How the map moves to a layer, a drawn region or a picked feature (CR-11, spec §4). Pure: the storage is passed in,
 * like in `theme.ts`. Every place that moves the camera asks this module; none decides on its own.
 */

/** `jump`: the map is there at once. `fly`: the MapLibre animation. More choices are added to the list below. */
export type CameraMotion = 'jump' | 'fly'

export const CAMERA_MOTION_STORAGE_KEY = 'mapViewer.cameraMotion'
export const DEFAULT_CAMERA_MOTION: CameraMotion = 'jump'
export const CAMERA_MOTIONS: readonly CameraMotion[] = ['jump', 'fly']

type ReadableStorage = Pick<Storage, 'getItem'>
type WritableStorage = Pick<Storage, 'setItem'>

export function isCameraMotion(value: unknown): value is CameraMotion {
  return CAMERA_MOTIONS.includes(value as CameraMotion)
}

/** The remembered choice, or the default when nothing valid is stored or storage is unusable. */
export function readCameraMotion(storage: ReadableStorage | null): CameraMotion {
  try {
    const stored = storage?.getItem(CAMERA_MOTION_STORAGE_KEY)
    return isCameraMotion(stored) ? stored : DEFAULT_CAMERA_MOTION
  } catch {
    // Storage blocked: use the default.
    return DEFAULT_CAMERA_MOTION
  }
}

/** Remembers the choice. Never throws: blocked or full storage just means no memory. */
export function writeCameraMotion(storage: WritableStorage | null, motion: CameraMotion): void {
  try {
    storage?.setItem(CAMERA_MOTION_STORAGE_KEY, motion)
  } catch {
    // No memory of the choice; it still applies for this session.
  }
}

/** The options of `fitBounds` for a frame (padding, `maxZoom`): the same frame, with or without the animation. */
export function fitOptions<T extends object>(motion: CameraMotion, frame: T): T & { animate?: false } {
  return motion === 'jump' ? { ...frame, animate: false } : { ...frame }
}
