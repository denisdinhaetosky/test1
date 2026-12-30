/** User-facing text of drawn regions (CR-09). */

/** An unfinished polygon is lost when the basemap changes (terra-draw cannot keep it), spec §3 #14. */
export const DRAFT_DISCARDED_MESSAGE = 'Vùng đang vẽ dở đã bị huỷ khi đổi basemap.'

export const DRAW_TOOLBAR_LABEL = 'Công cụ vẽ vùng'

export const DRAW_BUTTON_LABELS = {
  rectangle: 'Vẽ hình chữ nhật',
  polygon: 'Vẽ polygon',
  edit: 'Chỉnh sửa vùng',
  remove: 'Xoá vùng đang chọn',
} as const

export interface DrawHint {
  title: string
  text: string
}

/**
 * Short instruction shown in the toolbar while a tool is on (spec §7.2). The keys are the ones terra-draw
 * supports (SH-04): there is no key to take back the last vertex. Esc leaves the tool (FE-26).
 */
export function drawHint(mode: string): DrawHint | null {
  switch (mode) {
    case 'rectangle':
      return { title: 'Hình chữ nhật', text: 'Bấm hai góc đối diện trên bản đồ. Esc để thoát.' }
    case 'polygon':
      return { title: 'Polygon', text: 'Bấm để đặt đỉnh. Enter, bấm đúp hoặc bấm đỉnh đầu để kết thúc. Esc để huỷ.' }
    case 'edit':
      return { title: 'Chỉnh sửa', text: 'Bấm vùng để chọn. Kéo đỉnh để sửa, bấm điểm giữa cạnh để thêm đỉnh, bấm phải vào đỉnh để xoá đỉnh. Esc để thoát.' }
    default:
      return null
  }
}
