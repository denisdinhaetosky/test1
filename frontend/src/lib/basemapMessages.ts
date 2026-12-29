/** Banner text for a basemap failure (CR-05, spec §17.4). Empty when there is no failure. */
export function basemapErrorMessage(error: { name: string; fellBack: boolean } | null): string {
  if (!error) return ''
  return error.fellBack
    ? `Không tải được bản đồ nền "${error.name}". Đang hiển thị không nền.`
    : `Không tải được bản đồ nền "${error.name}". Kiểm tra kết nối mạng.`
}

export const BASEMAP_LOADING_MESSAGE = 'Đang tải bản đồ nền…'
