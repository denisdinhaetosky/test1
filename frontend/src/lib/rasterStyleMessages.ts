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

/**
 * One sentence under the Stretch box about the chosen preset (spec CR-11 §6.5). `rgb`: the style has three channels
 * ("của từng band" instead of "của band"); `eightBit`: the upload kept the 8-bit values as they are.
 */
export function presetDescription(preset: StretchPreset, rgb: boolean, eightBit: boolean): string {
  const of = rgb ? 'của từng band' : 'của band'
  switch (preset) {
    case 'default':
      return eightBit
        ? 'Giá trị gốc của ảnh 8-bit, không kéo giãn.'
        : `Khoảng tính lúc upload: bỏ 2% pixel tối nhất và 2% sáng nhất ${of}.`
    case 'minmax':
      return `Từ giá trị nhỏ nhất đến lớn nhất ${of}. Vài pixel quá sáng hoặc quá tối có thể làm ảnh nhạt.`
    case 'p2_98':
      return `Bỏ 2% pixel tối nhất và 2% sáng nhất ${of}.`
    case 'mean_std2':
      return `Trung bình ± 2 độ lệch chuẩn ${of}.`
    case 'none':
    case 'custom':
      return rgb ? 'Min/Max do bạn chỉnh tay cho từng kênh.' : 'Min/Max do bạn chỉnh tay.'
  }
}

/** Under the R/G/B row while the colours come from the order of the bands (CR-12 spec §6). */
export const BAND_ORDER_NOTE = 'Màu ghép theo thứ tự band, file không ghi màu của band. Đổi band ở trên nếu màu không đúng.'

/** The "Chỉnh" row of RGB (spec CR-11 §6.6): which channel the histogram, slider and boxes belong to. */
export const CHANNEL_LEGEND = 'Chỉnh'
export const CHANNEL_RANGE_LOADING = '…'
export const channelGroupLabel = (layerName: string) => `Kênh đang chỉnh của ${layerName}`
/** Name of one option of the row, e.g. "R · Band 3". */
export const channelOptionName = (letter: string, band: number) => `${letter} · ${bandLabel(band)}`

/** Accessible names of the Min/Max slider and boxes while a channel of RGB is edited ("Min stretch kênh R (Band 3) của …"). */
export function channelAriaLabels(layerName: string, letter: string, band: number) {
  const who = `kênh ${letter} (${bandLabel(band)})`
  return {
    min: `Min stretch ${who} của ${layerName}`,
    max: `Max stretch ${who} của ${layerName}`,
    minNumber: `Giá trị Min stretch ${who} của ${layerName}`,
    maxNumber: `Giá trị Max stretch ${who} của ${layerName}`,
  }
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
