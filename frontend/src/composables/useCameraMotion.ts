import { ref } from 'vue'
import { readCameraMotion, writeCameraMotion, type CameraMotion } from '../lib/cameraMotion'
import { browserStorage } from './useTheme'

/**
 * The "Chuyển vị trí" choice of the Settings (CR-11, spec §4). `MapView` creates it once; `useLayers`, `useDraw` and
 * `usePickFeature` read `motion` each time they move the camera, so a change applies to the next move at once.
 */
export function useCameraMotion() {
  const motion = ref<CameraMotion>(readCameraMotion(browserStorage()))

  function setMotion(next: CameraMotion): void {
    motion.value = next
    writeCameraMotion(browserStorage(), next)
  }

  return { motion, setMotion }
}

export type CameraMotionApi = ReturnType<typeof useCameraMotion>
