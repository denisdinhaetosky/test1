/** Banner text for a basemap failure (CR-05, spec §17.4; CR-06 §8 says "basemap"). Empty when there is no failure. */
export function basemapErrorMessage(error: { name: string; fellBack: boolean } | null): string {
  if (!error) return ''
  return error.fellBack
    ? `Không tải được basemap "${error.name}". Đang hiển thị không nền.`
    : `Không tải được basemap "${error.name}". Kiểm tra kết nối mạng.`
}

export const BASEMAP_LOADING_MESSAGE = 'Đang tải basemap…'
/** Label of the button on the map and the base of the names of the picker. */
export const BASEMAP_BUTTON_LABEL = 'Basemap'
export const BASEMAP_DIALOG_LABEL = 'Chọn basemap'
export const BASEMAP_CLOSE_LABEL = 'Đóng chọn basemap'
export const BASEMAP_GROUP_LABELS = { vector: 'Vector', raster: 'Raster' } as const
