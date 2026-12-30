/** Texts of the raster Style block (CR-07, spec §8.2–8.4). The layer name goes into every accessible name. */
import type { RasterMode, StretchPreset } from './rasterStyle'

export const STYLE_TITLE = 'Style'

export const MODE_LABELS: Record<RasterMode, string> = {
  rgb: 'RGB',
  gray: 'Gray',
  'gray-inverted': 'Gray đảo ngược',
  palette: 'Palette',
  ramp: 'Color ramp',
}
export const MODE_OPTIONS: RasterMode[] = ['rgb', 'gray', 'gray-inverted', 'palette', 'ramp']

export const PRESET_LABELS: Record<StretchPreset, string> = {
  default: 'Mặc định',
  minmax: 'Min–Max',
  p2_98: 'P2–98',
  mean_std2: 'Mean ± 2σ',
  none: 'Không stretch',
  custom: 'Tùy chỉnh',
}

export const FIELD_LABELS = {
  mode: 'Mode',
  band: 'Band',
  ramp: 'Ramp',
  stretch: 'Stretch',
  min: 'Min',
  max: 'Max',
}

export const STATS_LOADING_MESSAGE = 'Đang tải thống kê…'
export const STATS_ERROR_MESSAGE = 'Không tải được thống kê.'
export const STATS_RETRY_LABEL = 'Thử lại'
export const STATS_ESTIMATE_NOTE = 'Thống kê ước lượng từ ảnh thu nhỏ'
export const NO_VALID_PIXELS_MESSAGE = 'Raster không có pixel hợp lệ để tính thống kê.'
export const STYLE_UPDATING_MESSAGE = 'Đang cập nhật hiển thị…'
export const NO_COLORMAP_MESSAGE = 'File không có bảng màu, đang hiển thị dạng Gray.'
export const RESTORE_DEFAULT_LABEL = 'Khôi phục mặc định'

export function bandLabel(band: number): string {
  return `Band ${band}`
}

/** Accessible names, each with the layer name (spec §8.4). */
export function styleAriaLabels(layerName: string) {
  return {
    mode: `Mode của ${layerName}`,
    band: `Band của ${layerName}`,
    red: `Band đỏ của ${layerName}`,
    green: `Band xanh lá của ${layerName}`,
    blue: `Band xanh dương của ${layerName}`,
    ramp: `Ramp của ${layerName}`,
    stretch: `Stretch của ${layerName}`,
    min: `Min stretch của ${layerName}`,
    max: `Max stretch của ${layerName}`,
    minNumber: `Giá trị Min stretch của ${layerName}`,
    maxNumber: `Giá trị Max stretch của ${layerName}`,
    restore: `Khôi phục mặc định cho ${layerName}`,
  }
}
