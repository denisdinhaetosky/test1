import type { RasterSourceSpecification, StyleSpecification } from 'maplibre-gl'

/**
 * Basemap catalog of the map viewer (CR-05): the fixed list, validation, MapLibre styles and the remembered
 * choice. Pure logic: no Vue and no MapLibre runtime, so it is easy to test. Spec §17.1, §17.2, §17.4.
 */
export type BasemapKind = 'vector' | 'raster' | 'none'

export interface VectorBasemap {
  id: string
  name: string
  kind: 'vector'
  styleUrl: string
}

export interface RasterBasemap {
  id: string
  name: string
  kind: 'raster'
  tiles: string[]
  attribution: string
  tileSize?: 256 | 512
  scheme?: 'xyz' | 'tms'
  minzoom?: number
  maxzoom?: number
  /** [west, south, east, north], WGS84. */
  bounds?: [number, number, number, number]
}

export interface NoBasemap {
  id: 'none'
  name: 'Không nền'
  kind: 'none'
}

export type Basemap = VectorBasemap | RasterBasemap | NoBasemap

export const BASEMAP_STORAGE_KEY = 'mapViewer.basemap'
export const NO_BASEMAP_ID = 'none'
export const CONFIGURED_BASEMAP_ID = 'configured'
export const DEFAULT_BASEMAP_ID = 'positron'

/** Source and layer id of a raster basemap. They must not start with `src-` (that prefix is for overlays). */
export const RASTER_BASEMAP_ID = 'basemap-raster'
const BACKGROUND_LAYER_ID = 'basemap-background'
const BACKGROUND_COLOR = '#f3f4f6'

const RASTER_DEFAULTS = { tileSize: 256, scheme: 'xyz', minzoom: 0, maxzoom: 19 } as const
const MAX_ZOOM = 22

const NONE: NoBasemap = { id: NO_BASEMAP_ID, name: 'Không nền', kind: 'none' }

const BUILT_IN: Basemap[] = [
  { id: 'positron', name: 'Positron (sáng)', kind: 'vector', styleUrl: 'https://tiles.openfreemap.org/styles/positron' },
  { id: 'liberty', name: 'Liberty', kind: 'vector', styleUrl: 'https://tiles.openfreemap.org/styles/liberty' },
  { id: 'bright', name: 'Bright', kind: 'vector', styleUrl: 'https://tiles.openfreemap.org/styles/bright' },
  { id: 'dark', name: 'Dark (tối)', kind: 'vector', styleUrl: 'https://tiles.openfreemap.org/styles/dark' },
  {
    id: 'osm',
    name: 'OpenStreetMap',
    kind: 'raster',
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    tileSize: 256,
    maxzoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  },
  NONE,
]

/**
 * The catalog: built-in entries, preceded by "Nền cấu hình" when `configuredStyleUrl` (the build-time
 * `VITE_BASEMAP_STYLE_URL`) is not blank. A configured URL may be plain `http` (self-hosted, internal network).
 */
export function buildCatalog(configuredStyleUrl: string): Basemap[] {
  const url = configuredStyleUrl.trim()
  const catalog = BUILT_IN.map((b) => ({ ...b }) as Basemap)
  if (!url) return catalog
  return [{ id: CONFIGURED_BASEMAP_ID, name: 'Nền cấu hình', kind: 'vector', styleUrl: url }, ...catalog]
}

/** "Nền cấu hình" when present, otherwise Positron. */
export function defaultBasemapId(catalog: Basemap[]): string {
  return catalog.some((b) => b.id === CONFIGURED_BASEMAP_ID) ? CONFIGURED_BASEMAP_ID : DEFAULT_BASEMAP_ID
}

function isHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

function hasTilePlaceholders(url: string): boolean {
  return url.includes('{quadkey}') || (url.includes('{z}') && url.includes('{x}') && url.includes('{y}'))
}

function isZoom(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_ZOOM
}

function boundsError(bounds: RasterBasemap['bounds']): boolean {
  if (!bounds) return false
  if (bounds.length !== 4 || !bounds.every(Number.isFinite)) return true
  const [west, south, east, north] = bounds
  return west < -180 || east > 180 || south < -90 || north > 90 || west > east || south > north
}

/** Checks the catalog against the rules of spec §17.2. Returns the errors; an empty list means valid. */
export function validateCatalog(catalog: Basemap[]): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const b of catalog) {
    const label = `"${b.id}"`
    if (seen.has(b.id)) errors.push(`${label}: duplicate id`)
    seen.add(b.id)
    if (b.kind === 'vector') {
      if (!isHttpUrl(b.styleUrl)) errors.push(`${label}: styleUrl must be an http or https URL`)
    } else if (b.kind === 'raster') {
      if (b.tiles.length === 0) errors.push(`${label}: tiles is empty`)
      for (const url of b.tiles) {
        if (!isHttpUrl(url)) errors.push(`${label}: tile URL must be an http or https URL`)
        else if (!hasTilePlaceholders(url)) errors.push(`${label}: tile URL needs {z}, {x} and {y}, or {quadkey}`)
      }
      if (b.tileSize !== undefined && b.tileSize !== 256 && b.tileSize !== 512) errors.push(`${label}: tileSize must be 256 or 512`)
      if (b.scheme !== undefined && b.scheme !== 'xyz' && b.scheme !== 'tms') errors.push(`${label}: scheme must be xyz or tms`)
      const minzoom = b.minzoom ?? RASTER_DEFAULTS.minzoom
      const maxzoom = b.maxzoom ?? RASTER_DEFAULTS.maxzoom
      if (!isZoom(minzoom) || !isZoom(maxzoom)) errors.push(`${label}: zoom must be an integer from 0 to ${MAX_ZOOM}`)
      else if (minzoom > maxzoom) errors.push(`${label}: minzoom is greater than maxzoom`)
      if (!b.attribution.trim()) errors.push(`${label}: attribution is required`)
      if (boundsError(b.bounds)) errors.push(`${label}: bounds must be [west, south, east, north] in WGS84`)
    }
  }
  return errors
}

/** The MapLibre style of a basemap: a URL for vector entries, an inline style for raster and none. */
export function toStyle(basemap: Basemap): string | StyleSpecification {
  if (basemap.kind === 'vector') return basemap.styleUrl
  if (basemap.kind === 'none') {
    return {
      version: 8,
      sources: {},
      layers: [{ id: BACKGROUND_LAYER_ID, type: 'background', paint: { 'background-color': BACKGROUND_COLOR } }],
    }
  }
  const source: RasterSourceSpecification = {
    type: 'raster',
    tiles: [...basemap.tiles],
    tileSize: basemap.tileSize ?? RASTER_DEFAULTS.tileSize,
    scheme: basemap.scheme ?? RASTER_DEFAULTS.scheme,
    minzoom: basemap.minzoom ?? RASTER_DEFAULTS.minzoom,
    maxzoom: basemap.maxzoom ?? RASTER_DEFAULTS.maxzoom,
    attribution: basemap.attribution,
  }
  if (basemap.bounds) source.bounds = [...basemap.bounds]
  return {
    version: 8,
    sources: { [RASTER_BASEMAP_ID]: source },
    layers: [{ id: RASTER_BASEMAP_ID, type: 'raster', source: RASTER_BASEMAP_ID }],
  }
}

type ReadableStorage = Pick<Storage, 'getItem'>
type WritableStorage = Pick<Storage, 'setItem'>

/** The remembered basemap id, or the default when nothing valid is stored or storage is unusable. */
export function loadBasemapId(storage: ReadableStorage | null, catalog: Basemap[]): string {
  try {
    const stored = storage?.getItem(BASEMAP_STORAGE_KEY)
    if (stored && catalog.some((b) => b.id === stored)) return stored
  } catch {
    // Storage blocked: use the default.
  }
  return defaultBasemapId(catalog)
}

/** Remembers the user's choice. Never throws: blocked or full storage just means no memory. */
export function saveBasemapId(storage: WritableStorage | null, id: string): void {
  try {
    storage?.setItem(BASEMAP_STORAGE_KEY, id)
  } catch {
    // Ignored on purpose.
  }
}

export interface PickerGroups {
  vector: Basemap[]
  raster: Basemap[]
  /** "Không nền": last, outside the groups. */
  none: Basemap[]
}

/** The catalog split for the picker: Vector and Raster groups, then "Không nền", each in catalog order. */
export function groupForPicker(catalog: Basemap[]): PickerGroups {
  return {
    vector: catalog.filter((b) => b.kind === 'vector'),
    raster: catalog.filter((b) => b.kind === 'raster'),
    none: catalog.filter((b) => b.kind === 'none'),
  }
}
