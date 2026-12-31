import { ref } from 'vue'
import { nextTheme, readTheme, writeTheme } from '../lib/theme'

/** `localStorage` can throw on access (blocked storage); the theme helpers treat null as "no memory". */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Theme of the Map Viewer. It is read in the same tick as the component is set up, before the first render,
 * so the page never shows the other theme first. Changing it only changes `data-theme`: the map and layers stay.
 */
export function useTheme() {
  const theme = ref(readTheme(browserStorage()))

  function toggleTheme(): void {
    theme.value = nextTheme(theme.value)
    writeTheme(browserStorage(), theme.value)
  }

  return { theme, toggleTheme }
}
