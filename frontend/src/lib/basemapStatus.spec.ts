import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBasemapStatus } from './basemapStatus'
import { RECOVERY_QUIET_MS } from './sourceHealth'

function setup() {
  const states: boolean[] = []
  const status = createBasemapStatus((on) => states.push(on))
  return { status, states, shown: () => states.at(-1) ?? false }
}

describe('createBasemapStatus', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('shows the banner when tiles fail before load, and load does not hide it', () => {
    const { status, shown } = setup()
    status.onError('openmaptiles')
    status.onError('openmaptiles')
    status.onLoad() // MapLibre counts failed tiles as done
    expect(shown()).toBe(true)
  })

  it('load hides a banner raised before when nothing failed since (late style)', () => {
    const { status, states } = setup()
    status.onLoad()
    expect(states).toEqual([false])
  })

  it('ignores overlay errors and overlay tiles', () => {
    const { status, states } = setup()
    status.onError('src-raster-1')
    status.onTileLoaded('src-vector-2')
    expect(states).toEqual([])
  })

  it('counts errors without a source (style, sprite, glyphs) against the basemap', () => {
    const { status, shown } = setup()
    status.onError(undefined)
    expect(shown()).toBe(true)
  })

  it('hides the banner after a tile loaded and failures stayed quiet, by itself', () => {
    const { status, shown } = setup()
    status.onError('openmaptiles')
    status.onTileLoaded('openmaptiles')
    expect(shown()).toBe(true)
    vi.advanceTimersByTime(RECOVERY_QUIET_MS + 10)
    expect(shown()).toBe(false)
  })

  it('does not flicker while some tiles keep failing', () => {
    const { status, states } = setup()
    for (let i = 0; i < 6; i++) {
      status.onError('openmaptiles')
      status.onTileLoaded('openmaptiles')
      vi.advanceTimersByTime(RECOVERY_QUIET_MS / 2)
    }
    expect(states.every((on) => on)).toBe(true)
  })

  it('sets no timer while no tile has loaded since the failure', () => {
    const { status } = setup()
    status.onError('openmaptiles')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does nothing after dispose, and leaves no timer', () => {
    const { status, states } = setup()
    status.onError('openmaptiles')
    status.onTileLoaded('openmaptiles')
    status.dispose()
    expect(vi.getTimerCount()).toBe(0)
    status.onError('openmaptiles')
    vi.advanceTimersByTime(RECOVERY_QUIET_MS * 2)
    expect(states).toEqual([true])
  })
})
