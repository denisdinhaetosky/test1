/** Pure helpers for the upload progress bar (CR-04). */

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** 5 * 1024**3 -> "5 GB", 1536 -> "1,5 KB" (Vietnamese decimal comma). */
export function formatBytes(bytes: number): string {
  let value = Math.max(0, bytes)
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  return `${number.format(value)} ${UNITS[unit]}`
}

/** Whole percent sent (rounded down, 0-100), or null when the total is unknown. */
export function progressPercent(loaded: number, total: number): number | null {
  if (!(total > 0)) return null
  return Math.min(100, Math.max(0, Math.floor((loaded / total) * 100)))
}

/** "Đang tải lên 1,2 GB / 5 GB (24%)"; without a known total only the bytes sent are shown. */
export function uploadingLabel(loaded: number, total: number): string {
  const percent = progressPercent(loaded, total)
  if (percent === null) return `Đang tải lên ${formatBytes(loaded)}`
  return `Đang tải lên ${formatBytes(loaded)} / ${formatBytes(total)} (${percent}%)`
}
