import { describe, expect, it } from 'vitest'
import { bandsToAbort, bandsToLoad, bandsToRetry, summarize } from './statsLoad'

describe('statsLoad', () => {
  it('summarizes the wanted bands only', () => {
    expect(summarize([], {})).toBe('idle')
    expect(summarize([1, 2], { 1: 'ready', 2: 'ready' })).toBe('ready')
    expect(summarize([1, 2], { 1: 'ready' })).toBe('loading')
    expect(summarize([1, 2], { 1: 'ready', 2: 'loading' })).toBe('loading')
    expect(summarize([1, 2], { 1: 'loading', 2: 'error' })).toBe('error')
    // A failed band the style no longer uses does not matter.
    expect(summarize([1], { 1: 'ready', 3: 'error' })).toBe('ready')
  })

  it('loads new and failed bands, not ready or loading ones', () => {
    const states = { 1: 'ready', 2: 'loading', 3: 'error' } as const
    expect(bandsToLoad([1, 2, 3, 4], states)).toEqual([3, 4])
    expect(bandsToLoad([1, 2], states)).toEqual([])
  })

  it('retries only the failed bands that are still wanted', () => {
    const states = { 1: 'ready', 2: 'error', 3: 'error' } as const
    expect(bandsToRetry([1, 2], states)).toEqual([2])
    expect(bandsToRetry([1], states)).toEqual([])
  })

  it('aborts running requests of bands that are no longer used', () => {
    const states = { 1: 'loading', 2: 'loading', 3: 'ready', 4: 'error' } as const
    expect(bandsToAbort([2], states)).toEqual([1])
    expect(bandsToAbort([1, 2], states)).toEqual([])
  })
})
