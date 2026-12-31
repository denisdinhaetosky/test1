/** Texts of the Settings popover (CR-11, spec §4.3). */
import type { CameraMotion } from './cameraMotion'

export const SETTINGS_BUTTON_LABEL = 'Cài đặt'
export const SETTINGS_DIALOG_LABEL = 'Cài đặt'
export const CAMERA_MOTION_LEGEND = 'Chuyển vị trí'

/** One entry per `CameraMotion`, in the order shown. */
export const CAMERA_MOTION_OPTIONS: readonly { value: CameraMotion; label: string; description: string }[] = [
  { value: 'jump', label: 'Chuyển ngay', description: 'Bản đồ tới vị trí mới ngay, không có hiệu ứng.' },
  { value: 'fly', label: 'Bay', description: 'Thu nhỏ rồi phóng tới vị trí mới. Đi xa có thể mất vài giây.' },
]
