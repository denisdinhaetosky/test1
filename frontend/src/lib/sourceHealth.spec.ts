import { describe, expect, it } from 'vitest'
import { createSourceHealth } from './sourceHealth'

function setup(quietMs = 1000) {
  let time = 0
  const health = createSourceHealth(quietMs, () => time)
  return { health, advance: (ms: number) => (time += ms) }
}

describe('createSourceHealth', () => {
  it('tracks nothing until a source fails', () => {
    const { health } = setup()
    health.loaded('a')
    expect(health.waiting()).toBe(false)
    expect(health.recovered()).toEqual([])
  })

  it('does not recover without a tile loaded after the failure', () => {
    const { health, advance } = setup()
    health.fail('a')
    advance(5000)
    expect(health.recovered()).toEqual([])
    expect(health.waiting()).toBe(true)
  })

  it('does not recover while failures are still recent', () => {
    const { health, advance } = setup()
    health.fail('a')
    health.loaded('a')
    advance(999)
    expect(health.recovered()).toEqual([])
    advance(1)
    expect(health.recovered()).toEqual(['a'])
    expect(health.waiting()).toBe(false)
  })

  it('stays failed while some tiles keep failing, however many others load', () => {
    const { health, advance } = setup()
    for (let i = 0; i < 10; i++) {
      health.fail('a')
      health.loaded('a')
      health.loaded('a')
      advance(600)
      expect(health.recovered()).toEqual([])
    }
    // Once the failures stop, the source recovers after the quiet period.
    advance(1000)
    expect(health.recovered()).toEqual(['a'])
  })

  it('a new failure after a load resets the wait', () => {
    const { health, advance } = setup()
    health.fail('a')
    health.loaded('a')
    advance(900)
    health.fail('a')
    advance(900)
    expect(health.recovered()).toEqual([])
    health.loaded('a')
    advance(1000)
    expect(health.recovered()).toEqual(['a'])
  })

  it('judges each source on its own and reports a recovery once', () => {
    const { health, advance } = setup()
    health.fail('a')
    health.fail('b')
    health.loaded('a')
    advance(1000)
    expect(health.recovered()).toEqual(['a'])
    expect(health.recovered()).toEqual([])
    expect(health.waiting()).toBe(true)
    health.loaded('b')
    expect(health.recovered()).toEqual(['b'])
  })

  it('tells when the next recovery can happen, or null when nothing loaded since the failure', () => {
    const { health, advance } = setup()
    health.fail('a')
    expect(health.nextCheckIn()).toBeNull()
    health.loaded('a')
    expect(health.nextCheckIn()).toBe(1000)
    advance(400)
    expect(health.nextCheckIn()).toBe(600)
    advance(2000)
    expect(health.nextCheckIn()).toBe(0)
  })

  it('forgets a source', () => {
    const { health, advance } = setup()
    health.fail('a')
    health.loaded('a')
    health.forget('a')
    advance(5000)
    expect(health.waiting()).toBe(false)
    expect(health.nextCheckIn()).toBeNull()
    expect(health.recovered()).toEqual([])
  })
})
