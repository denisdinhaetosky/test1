import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, nextTheme, readTheme, THEME_STORAGE_KEY, writeTheme } from './theme'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

const throwing = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('theme (TC-FE15-01..03)', () => {
  it('defaults to dark', () => {
    expect(DEFAULT_THEME).toBe('dark')
    expect(THEME_STORAGE_KEY).toBe('mapViewer.theme')
  })

  it('reads the default for no value, an unknown value, no storage, or a storage that throws', () => {
    expect(readTheme(memoryStorage())).toBe('dark')
    expect(readTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'blue' }))).toBe('dark')
    expect(readTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'Light' }))).toBe('dark')
    expect(readTheme(null)).toBe('dark')
    expect(readTheme(throwing)).toBe('dark')
  })

  it('reads a stored valid value', () => {
    expect(readTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'light' }))).toBe('light')
    expect(readTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'dark' }))).toBe('dark')
  })

  it('writes and reads back; a storage that throws or is missing is ignored', () => {
    const storage = memoryStorage()
    writeTheme(storage, 'light')
    expect(storage.data[THEME_STORAGE_KEY]).toBe('light')
    expect(readTheme(storage)).toBe('light')
    expect(() => writeTheme(throwing, 'light')).not.toThrow()
    expect(() => writeTheme(null, 'light')).not.toThrow()
  })

  it('switches to the other theme', () => {
    expect(nextTheme('dark')).toBe('light')
    expect(nextTheme('light')).toBe('dark')
  })
})
