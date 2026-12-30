import type { PolygonGeometry } from './drawRegions'

const EARTH_RADIUS_M = 6378137

/** Signed area of a ring on the sphere, in m² (sum over the edges of Δλ·(2 + sin φ1 + sin φ2), as in common GIS libraries). */
function ringArea(ring: number[][]): number {
  const rad = Math.PI / 180
  let sum = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i]
    const [lon2, lat2] = ring[i + 1]
    sum += (lon2 - lon1) * rad * (2 + Math.sin(lat1 * rad) + Math.sin(lat2 * rad))
  }
  return Math.abs((sum * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2)
}

/** Approximate area of a drawn polygon in m² (WGS84 treated as a sphere): for the list of regions, not for the result. */
export function polygonAreaM2(geometry: PolygonGeometry): number {
  const [outer, ...holes] = geometry.coordinates
  if (!outer) return 0
  return Math.max(0, ringArea(outer) - holes.reduce((total, hole) => total + ringArea(hole), 0))
}
