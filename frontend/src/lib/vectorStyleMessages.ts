/** Texts of the vector Style block (CR-08, spec §6.2 and §6.4). The layer name goes into every accessible name. */
import { VECTOR_PALETTE } from './vectorStyle'

export const VECTOR_STYLE_TITLE = 'Style'

export const VECTOR_FIELD_LABELS = {
  color: 'Màu',
  lineWidth: 'Nét',
  pointRadius: 'Điểm',
  fillOpacity: 'Vùng tô',
}

export const VECTOR_RESTORE_LABEL = 'Khôi phục mặc định'
export const CUSTOM_COLOR_TEXT = 'Tùy ý'

/** Name of a palette colour (the swatches have no text); a custom colour is described by its code. */
export function colorName(color: string): string {
  return VECTOR_PALETTE.find((p) => p.color === color.toLowerCase())?.name ?? color
}

export function formatLineWidth(value: number): string {
  return `${value} px`
}
export function formatPointRadius(value: number): string {
  return `${value} px`
}
export function formatFillOpacity(value: number): string {
  return `${Math.round(value * 100)}%`
}

export function vectorAriaLabels(layerName: string) {
  return {
    colorGroup: `Màu của ${layerName}`,
    custom: `Màu tùy ý của ${layerName}`,
    lineWidth: `Độ dày nét của ${layerName}`,
    pointRadius: `Cỡ điểm của ${layerName}`,
    fillOpacity: `Độ đục vùng tô của ${layerName}`,
    restore: `Khôi phục mặc định cho ${layerName}`,
  }
}
