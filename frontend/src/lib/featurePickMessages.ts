/** User-facing text of picking a polygon from a vector layer (CR-09 spec §7.3). */

export const PICK_BUTTON_LABEL = 'Chọn trên bản đồ'
export const PICK_HINT = 'Bấm một polygon trên bản đồ. Esc để thoát.'
export const PICK_LAYER_NOTE = 'Chỉ layer đang hiện và có Polygon hoặc MultiPolygon.'
export const PICK_NO_LAYER = 'Chưa có vector layer nào đang hiện polygon. Thêm hoặc bật một layer có Polygon hoặc MultiPolygon.'
export const FEATURES_LOADING = 'Đang tải danh sách feature…'
export const FEATURES_ERROR = 'Không tải được danh sách feature.'
export const FEATURES_EMPTY = 'Layer này không có polygon nào.'
export const FEATURE_PLACEHOLDER = '— Chọn feature —'

export const tooManyFeaturesMessage = (count: number): string =>
  `Layer có ${count.toLocaleString('vi-VN')} feature, quá nhiều để liệt kê. Nhập fid.`

export function fidErrorMessage(error: 'empty' | 'not-integer' | 'missing', fid = ''): string {
  switch (error) {
    case 'empty':
      return 'Nhập fid của feature.'
    case 'not-integer':
      return 'fid là một số nguyên không âm.'
    case 'missing':
      return `Không có feature fid ${fid} trong layer.`
  }
}

export const selectedFeatureMessage = (label: string, geometryType: string): string => `Đã chọn: ${label} · ${geometryType}`

/** Name of a feature in the UI: its label, or its fid when it has none. */
export const featureDisplayName = (item: { label: string | null; fid: number }): string => item.label ?? `Feature ${item.fid}`
export const zoomToFeatureLabel = (name: string): string => `Phóng tới ${name}`
