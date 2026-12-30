import { describe, expect, it } from 'vitest'
import { polygonAreaM2 } from './geoArea'

const box = (w: number, s: number, e: number, n: number) => [[w, s], [e, s], [e, n], [w, n], [w, s]]

describe('polygonAreaM2', () => {
  it('gives about 12 364 km² for one degree square at the equator', () => {
    const area = polygonAreaM2({ type: 'Polygon', coordinates: [box(0, 0, 1, 1)] })
    expect(area / 1e6).toBeGreaterThan(12_300)
    expect(area / 1e6).toBeLessThan(12_430)
  })

  it('does not depend on the ring direction', () => {
    const ring = box(105, 20, 105.01, 20.01)
    expect(polygonAreaM2({ type: 'Polygon', coordinates: [ring.slice().reverse()] })).toBeCloseTo(polygonAreaM2({ type: 'Polygon', coordinates: [ring] }), 3)
  })

  it('is smaller at high latitude for the same degree box', () => {
    const equator = polygonAreaM2({ type: 'Polygon', coordinates: [box(0, 0, 1, 1)] })
    const north = polygonAreaM2({ type: 'Polygon', coordinates: [box(0, 60, 1, 61)] })
    expect(north / equator).toBeGreaterThan(0.48)
    expect(north / equator).toBeLessThan(0.52)
  })

  it('subtracts a hole', () => {
    const full = polygonAreaM2({ type: 'Polygon', coordinates: [box(0, 0, 0.1, 0.1)] })
    const holed = polygonAreaM2({ type: 'Polygon', coordinates: [box(0, 0, 0.1, 0.1), box(0.025, 0.025, 0.075, 0.075)] })
    expect(holed / full).toBeCloseTo(0.75, 2)
  })

  it('is zero without a ring', () => {
    expect(polygonAreaM2({ type: 'Polygon', coordinates: [] })).toBe(0)
  })
})
