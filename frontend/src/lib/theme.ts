/** Theme of the Map Viewer (CR-06, spec §7.2). Pure: the storage is passed in, like in `basemaps.ts`. */

export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'mapViewer.theme'
export const DEFAULT_THEME: Theme = 'dark'

type ReadableStorage = Pick<Storage, 'getItem'>
type WritableStorage = Pick<Storage, 'setItem'>

function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light'
}

/** The remembered theme, or the default when nothing valid is stored or storage is unusable. */
export function readTheme(storage: ReadableStorage | null): Theme {
  try {
    const stored = storage?.getItem(THEME_STORAGE_KEY)
    return isTheme(stored) ? stored : DEFAULT_THEME
  } catch {
    // Storage blocked: use the default.
    return DEFAULT_THEME
  }
}

/** Remembers the choice. Never throws: blocked or full storage just means no memory. */
export function writeTheme(storage: WritableStorage | null, theme: Theme): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // No memory of the choice; the theme still changes for this session.
  }
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark'
}
