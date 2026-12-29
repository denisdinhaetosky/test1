import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildCatalog } from './basemaps'
import { createBasemapSwitcher, type SwitcherState } from './basemapSwitcher'

const TIMEOUT = 15000

function setup(initialId = 'positron') {
  const applied: string[] = []
  const saved: string[] = []
  const states: SwitcherState[] = []
  const switcher = createBasemapSwitcher(
    {
      catalog: buildCatalog(''),
      apply: (b) => applied.push(b.id),
      save: (id) => saved.push(id),
      onChange: (s) => states.push(s),
      timeoutMs: TIMEOUT,
    },
    initialId,
  )
  return { switcher, applied, saved, states, last: () => states.at(-1)! }
}

describe('createBasemapSwitcher', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('applies and saves only the last of several quick choices (TC-FE13-01)', () => {
    const { switcher, applied, saved, last } = setup()
    switcher.select('liberty')
    switcher.select('osm')
    switcher.select('dark')
    expect(applied.at(-1)).toBe('dark')
    expect(saved.at(-1)).toBe('dark')
    expect(last()).toEqual({ selectedId: 'dark', loading: true, error: null })
  })

  it('stops loading when the style has loaded (TC-FE13-02)', () => {
    const { switcher, last } = setup()
    switcher.select('osm')
    switcher.styleLoaded()
    expect(last()).toEqual({ selectedId: 'osm', loading: false, error: null })
  })

  it('counts the timeout from the last choice only', () => {
    const { switcher, applied, last } = setup()
    switcher.select('liberty')
    vi.advanceTimersByTime(TIMEOUT - 1000)
    switcher.select('osm')
    vi.advanceTimersByTime(TIMEOUT - 1000)
    expect(applied).toEqual(['liberty', 'osm'])
    expect(last().error).toBeNull()
    vi.advanceTimersByTime(1000)
    expect(last().selectedId).toBe('none')
  })

  it('falls back to "Không nền" when the style fails, without saving it (TC-FE13-03)', () => {
    const { switcher, applied, saved, last } = setup()
    switcher.select('liberty')
    switcher.styleError()
    expect(last()).toEqual({ selectedId: 'none', loading: true, error: { name: 'Liberty', fellBack: true } })
    expect(applied).toEqual(['liberty', 'none'])
    expect(saved).toEqual(['liberty'])
  })

  it('falls back after the timeout (TC-FE13-04)', () => {
    const { switcher, applied, saved, last } = setup()
    switcher.select('bright')
    vi.advanceTimersByTime(TIMEOUT)
    expect(last()).toEqual({ selectedId: 'none', loading: true, error: { name: 'Bright', fellBack: true } })
    expect(applied).toEqual(['bright', 'none'])
    expect(saved).toEqual(['bright'])
  })

  it('keeps the fall back banner until the user chooses again (TC-FE13-05)', () => {
    const { switcher, last } = setup()
    switcher.select('liberty')
    switcher.styleError()
    switcher.styleLoaded()
    expect(last()).toEqual({ selectedId: 'none', loading: false, error: { name: 'Liberty', fellBack: true } })
    switcher.select('positron')
    expect(last().error).toBeNull()
  })

  it('lets the user choose "Không nền" again after a fall back to clear the banner', () => {
    const { switcher, saved, last } = setup()
    switcher.select('liberty')
    switcher.styleError()
    switcher.styleLoaded()
    switcher.select('none')
    expect(last()).toMatchObject({ selectedId: 'none', error: null })
    expect(saved.at(-1)).toBe('none')
  })

  it('falls back when the style given at start never loads (TC-FE13-06)', () => {
    const { switcher, applied, saved, last } = setup('positron')
    switcher.started()
    expect(last().loading).toBe(true)
    vi.advanceTimersByTime(TIMEOUT)
    expect(last()).toEqual({ selectedId: 'none', loading: true, error: { name: 'Positron (sáng)', fellBack: true } })
    expect(applied).toEqual(['none'])
    expect(saved).toEqual([])
  })

  it('does not loop when "Không nền" itself reports an error (TC-FE13-07)', () => {
    const { switcher, applied, last } = setup()
    switcher.select('none')
    switcher.styleError()
    expect(applied).toEqual(['none'])
    expect(last()).toEqual({ selectedId: 'none', loading: false, error: null })
    switcher.select('positron')
    switcher.styleError()
    switcher.styleLoaded()
    switcher.select('none')
    switcher.styleError()
    vi.advanceTimersByTime(TIMEOUT)
    expect(applied).toEqual(['none', 'positron', 'none', 'none'])
  })

  it('ignores errors and timers when no style is loading', () => {
    const { switcher, applied, states } = setup()
    switcher.select('osm')
    switcher.styleLoaded()
    const count = states.length
    switcher.styleError()
    vi.advanceTimersByTime(TIMEOUT * 2)
    expect(states).toHaveLength(count)
    expect(applied).toEqual(['osm'])
  })

  it('ignores unknown ids and the current choice', () => {
    const { switcher, applied, saved } = setup()
    switcher.select('esri')
    switcher.select('positron')
    expect(applied).toEqual([])
    expect(saved).toEqual([])
  })

  it('does nothing after dispose (TC-FE13-08)', () => {
    const { switcher, applied, states } = setup()
    switcher.select('liberty')
    const count = states.length
    switcher.dispose()
    vi.advanceTimersByTime(TIMEOUT * 2)
    switcher.select('osm')
    switcher.styleError()
    switcher.styleLoaded()
    expect(applied).toEqual(['liberty'])
    expect(states).toHaveLength(count)
  })
})
