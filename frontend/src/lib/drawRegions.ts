/**
 * Regions drawn on the map (CR-09 spec §7.1): the list, the selection and the interaction mode.
 * Pure state and rules; `useDraw` connects it to terra-draw. A region keeps the id terra-draw gave it, which is
 * also the id used to restore it after a basemap change.
 */

export type DrawMode = 'idle' | 'rectangle' | 'polygon' | 'edit' | 'pickFeature'
export type RegionKind = 'rectangle' | 'polygon'

export interface PolygonGeometry {
  type: 'Polygon'
  coordinates: number[][][]
}

export interface DrawRegion {
  id: string
  /** Default name "Vùng 1", "Vùng 2"…; a number is never used twice in a session. */
  name: string
  kind: RegionKind
  /** As terra-draw holds it: longitude can be beyond ±180 on another copy of the world, see `toWgs84Polygon`. */
  geometry: PolygonGeometry
}

export interface DrawState {
  regions: DrawRegion[]
  selectedId: string | null
  mode: DrawMode
  /** How many regions were ever created; the next name is `regionName(created + 1)`. */
  created: number
}

/** A feature of `TerraDraw.getSnapshot()`, as far as this module reads it. */
export interface SnapshotFeature {
  id?: string | number
  geometry?: { type?: string; coordinates?: unknown } | null
  properties?: Record<string, unknown> | null
}

export const initialDrawState = (): DrawState => ({ regions: [], selectedId: null, mode: 'idle', created: 0 })

export const regionName = (n: number): string => `Vùng ${n}`

function isPosition(value: unknown): value is number[] {
  return Array.isArray(value) && value.length >= 2 && Number.isFinite(value[0]) && Number.isFinite(value[1])
}

/** A Polygon whose rings are closed, have at least 4 positions, and hold finite lon/lat (latitude within ±90). */
export function isValidPolygon(geometry: unknown): geometry is PolygonGeometry {
  const g = geometry as { type?: unknown; coordinates?: unknown } | null
  if (!g || g.type !== 'Polygon' || !Array.isArray(g.coordinates) || g.coordinates.length === 0) return false
  return g.coordinates.every((ring: unknown) => {
    if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isPosition)) return false
    const first = ring[0] as number[]
    const last = ring[ring.length - 1] as number[]
    return first[0] === last[0] && first[1] === last[1] && ring.every((p: number[]) => Math.abs(p[1]) <= 90)
  })
}

/**
 * The polygon with longitudes in -180..180 for the API: terra-draw keeps the longitude of the world copy the user
 * drew on (190° for a region east of the antimeridian). Returns null for a polygon that spans more than 180° of
 * longitude (it crosses the antimeridian, which the backend does not support) or is not valid.
 */
export function toWgs84Polygon(geometry: PolygonGeometry): PolygonGeometry | null {
  if (!isValidPolygon(geometry)) return null
  const lons = geometry.coordinates.flat().map((p) => p[0])
  const min = Math.min(...lons)
  const max = Math.max(...lons)
  if (max - min > 180) return null
  const shift = Math.round(((min + max) / 2) / 360) * 360
  const coordinates = geometry.coordinates.map((ring) => ring.map(([lon, lat]) => [lon - shift, lat]))
  const inRange = coordinates.every((ring) => ring.every(([lon]) => lon >= -180 && lon <= 180))
  return inRange ? { type: 'Polygon', coordinates } : null
}

/** A finished region of the snapshot: a Polygon made by the polygon or rectangle mode, not a helper point or a draft. */
export function isRegionFeature(feature: SnapshotFeature): boolean {
  const props = feature.properties ?? {}
  return (
    (props.mode === 'polygon' || props.mode === 'rectangle') &&
    props.currentlyDrawing !== true &&
    isValidPolygon(feature.geometry)
  )
}

/** True when the snapshot holds a polygon or rectangle that is still being drawn. */
export function hasDraft(snapshot: SnapshotFeature[]): boolean {
  return snapshot.some((f) => f.properties?.currentlyDrawing === true && f.geometry?.type === 'Polygon')
}

/**
 * Brings the regions in line with terra-draw's snapshot: geometry changes (vertex drag, new vertex), regions that
 * are gone (Delete key) and regions that are new. Order of known regions is kept, new ones go to the end.
 * Selection and mode are not read from the snapshot except that a selection that no longer exists is cleared.
 */
export function reconcile(state: DrawState, snapshot: SnapshotFeature[]): DrawState {
  const incoming = snapshot.filter(isRegionFeature)
  const byId = new Map(incoming.map((f) => [String(f.id), f]))
  const known = state.regions.filter((r) => byId.has(r.id)).map((r) => ({ ...r, geometry: byId.get(r.id)!.geometry as PolygonGeometry }))
  const knownIds = new Set(known.map((r) => r.id))
  let created = state.created
  const added: DrawRegion[] = []
  for (const feature of incoming) {
    const id = String(feature.id)
    if (knownIds.has(id)) continue
    created += 1
    added.push({ id, name: regionName(created), kind: feature.properties!.mode as RegionKind, geometry: feature.geometry as PolygonGeometry })
  }
  const regions = [...known, ...added]
  const selectedId = state.selectedId !== null && regions.some((r) => r.id === state.selectedId) ? state.selectedId : null
  return { ...state, regions, selectedId, created }
}

export function selectRegion(state: DrawState, id: string | null): DrawState {
  if (id !== null && !state.regions.some((r) => r.id === id)) return state
  return state.selectedId === id ? state : { ...state, selectedId: id }
}

export function removeRegion(state: DrawState, id: string): DrawState {
  if (!state.regions.some((r) => r.id === id)) return state
  return { ...state, regions: state.regions.filter((r) => r.id !== id), selectedId: state.selectedId === id ? null : state.selectedId }
}

/** One interaction mode at a time: the new mode replaces the old one. */
export function withMode(state: DrawState, mode: DrawMode): DrawState {
  return state.mode === mode ? state : { ...state, mode }
}

/** What a result remembers about the region it was computed for (spec §7.4 "đã cũ"). */
export interface RegionRef {
  regionId: string
  key: string
}

export const regionKey = (region: DrawRegion): string => JSON.stringify(region.geometry.coordinates)

export const refOf = (region: DrawRegion): RegionRef => ({ regionId: region.id, key: regionKey(region) })

/** A result is stale when its region was deleted or its shape changed. A result with no region reference is never stale. */
export function isRegionRefStale(ref: RegionRef | null, state: DrawState): boolean {
  if (!ref) return false
  const region = state.regions.find((r) => r.id === ref.regionId)
  return !region || regionKey(region) !== ref.key
}
