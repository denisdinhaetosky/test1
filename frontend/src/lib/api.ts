/** Typed client for the backend API (docs/api-contract.md). */

export type RenderMode = 'rgb' | 'rgba' | 'gray' | 'fallback-gray' | 'palette'
/** Which of the four levels of CR-12 chose R/G/B of a raster. */
export type RenderSource = 'colorInterp' | 'description' | 'wavelength' | 'bandOrder'

export interface RasterMetadata {
  id: string
  filename: string
  sizeBytes: number
  createdAt: string
  width: number
  height: number
  bandCount: number
  dtypes: string[]
  crs: string | null
  transform: number[] | null
  nodata: number | 'nan' | 'inf' | '-inf' | null
  colorInterp: string[]
  blockShapes: number[][]
  overviews: number[]
  tileSize: number
  tileColumns: number
  tileRows: number
  outputSizes: number[]
  render: {
    version: number
    mode: RenderMode
    bands: number[]
    /** How R/G/B were chosen (CR-12); missing on a raster that was not re-rendered since before CR-12. */
    source?: RenderSource | null
    stretch: { min: number; max: number }[] | null
  }
  thumbnailUrl: string
  thumbnailWidth: number
  thumbnailHeight: number
  sourceBounds: number[] | null
  geographicBounds: [number, number, number, number] | null
  scales: number[]
  offsets: number[]
  maskFlags: string[][]
  overviewsExternal: boolean
  mapDisplayable: boolean
  mapReason: MapReason | null
  map: MapInfo | null
  /** One entry per band (CR-09, BE-12). */
  bandInfo: BandInfo[]
  indexBandSuggestion: IndexBandSuggestion
}

export interface BandInfo {
  /** 1-based. */
  band: number
  description: string | null
  colorInterp: string
  wavelengthUm: number | null
  scale: number
  offset: number
}

export type SuggestionSource = 'colorInterp' | 'description' | 'wavelength'

/** What the file itself says about Red and NIR; never a guess from band numbers or codes. */
export interface IndexBandSuggestion {
  red: number | null
  nir: number | null
  source: { red: SuggestionSource | null; nir: SuggestionSource | null }
}

export interface MapReason {
  code: string
  detail: string
}

/** Map-related fields added by CR-04 (docs/api-contract.md, "Map Viewer"). */
export interface MapInfo {
  bounds: [number, number, number, number]
  tileMatrixSet: 'WebMercatorQuad'
  scheme: 'xyz'
  tileSize: number
  minZoom: number
  maxZoom: number
  renderVersion: string
  tileUrlTemplate: string
}

export interface VectorMetadata {
  id: string
  filename: string
  sizeBytes: number
  createdAt: string
  geometryTypes: string[]
  featureCount: number
  bounds: [number, number, number, number]
  dataUrl: string
}

export class ApiError extends Error {
  status: number
  code: string
  detail: string

  constructor(status: number, code: string, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
  }
}

/** fetch + error mapping shared by JSON and image requests. */
async function send(url: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    // Aborted requests are intentional (hover cancel); let callers tell them apart.
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.')
  }
  if (!response.ok) {
    let code = 'INTERNAL_ERROR'
    let detail = `Request failed with status ${response.status}.`
    try {
      const body = await response.json()
      if (typeof body?.code === 'string') code = body.code
      if (typeof body?.detail === 'string') detail = body.detail
    } catch {
      // Body is not JSON (e.g. proxy error page): keep the defaults.
    }
    throw new ApiError(response.status, code, detail)
  }
  return response
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  return (await (await send(url, init)).json()) as T
}

export async function listRasters(signal?: AbortSignal): Promise<RasterMetadata[]> {
  const body = await request<{ items: RasterMetadata[] }>('/api/rasters', { signal })
  return body.items
}

export function getRaster(id: string, signal?: AbortSignal): Promise<RasterMetadata> {
  return request<RasterMetadata>(`/api/rasters/${encodeURIComponent(id)}`, { signal })
}

export function uploadRaster(file: File, signal?: AbortSignal): Promise<RasterMetadata> {
  const form = new FormData()
  form.append('file', file)
  return request<RasterMetadata>('/api/rasters', { method: 'POST', body: form, signal })
}

export function tileUrl(id: string, x: number, y: number, size: number): string {
  return `/api/rasters/${encodeURIComponent(id)}/tiles/${x}/${y}.png?size=${size}`
}

/** Fetch a tile PNG as a Blob (used by the hover preview so it can be cancelled). */
export async function getTileBlob(
  id: string,
  x: number,
  y: number,
  size: number,
  signal?: AbortSignal,
): Promise<Blob> {
  return (await send(tileUrl(id, x, y, size), { signal })).blob()
}

/** Band statistics for the style controls (CR-07, docs/api-contract.md `GET /api/rasters/{id}/stats`). */
export interface RasterStats {
  bands: number[]
  dtype: string
  hasColormap: boolean
  estimated: boolean
  validCount: number
  min: number
  max: number
  mean: number
  std: number
  presets: {
    minmax: { min: number; max: number }
    p2_98: { min: number; max: number }
    mean_std2: { min: number; max: number }
  }
  histogram: { min: number; max: number; counts: number[] }
}

export interface Ramp {
  id: string
  name: string
  /** [position 0..1, "#rrggbb"], position ascending. */
  stops: [number, string][]
}

/** `bands`: 1 to 3 band numbers; sorted and without repeats here so equal requests share one cache entry. */
export function getRasterStats(id: string, bands: number[], signal?: AbortSignal): Promise<RasterStats> {
  const list = [...new Set(bands)].sort((a, b) => a - b).join(',')
  return request<RasterStats>(`/api/rasters/${encodeURIComponent(id)}/stats?bands=${list}`, { signal })
}

export async function getRamps(signal?: AbortSignal): Promise<Ramp[]> {
  const body = await request<{ items: Ramp[] }>('/api/render/ramps', { signal })
  return body.items
}

export async function listVectors(signal?: AbortSignal): Promise<VectorMetadata[]> {
  const body = await request<{ items: VectorMetadata[] }>('/api/vectors', { signal })
  return body.items
}

export function getVector(id: string, signal?: AbortSignal): Promise<VectorMetadata> {
  return request<VectorMetadata>(`/api/vectors/${encodeURIComponent(id)}`, { signal })
}

/** A Polygon or MultiPolygon feature of a vector dataset (BE-11), identified by its permanent `fid`. */
export interface VectorFeatureItem {
  fid: number
  label: string | null
  geometryType: 'Polygon' | 'MultiPolygon'
  /** [west, south, east, north], WGS84 (BE-14): to list the rasters that cover the feature. */
  bbox: [number, number, number, number]
}

export async function getVectorFeatures(id: string, signal?: AbortSignal): Promise<VectorFeatureItem[]> {
  const body = await request<{ items: VectorFeatureItem[] }>(`/api/vectors/${encodeURIComponent(id)}/features?geometry=polygon`, { signal })
  return body.items
}

/** Region of an index analysis (docs/api-contract.md `POST /api/rasters/{id}/analysis/index`). */
export type AnalysisRegion =
  | { type: 'geometry'; geometry: { type: 'Polygon'; coordinates: number[][][] } }
  | { type: 'vectorFeature'; vectorId: string; fid: number }

export interface BandScaling {
  scale: number
  offset: number
}

export interface AnalysisRequest {
  index: 'ndvi'
  bands: { red: number; nir: number }
  /** Replaces the file's scale and offset for the band; sent only for the bands the user overrode. */
  scaling?: { red?: BandScaling; nir?: BandScaling }
  region: AnalysisRegion
}

export type NdviClassId = 'water' | 'bare' | 'sparse' | 'dense'

/** The region that was computed, as the server echoes it (BE-15): WGS84, 2D, same type as the request. */
export type RegionGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] }

/** One value band of the result, as the polygon of the pixels in it (BE-16; docs/api-contract.md `zones`). */
export interface ZoneFeature {
  type: 'Feature'
  id: number
  geometry: GeoJSON.MultiPolygon
  properties: { zone: number; min: number; max: number; mid: number; pixels: number }
}

export interface AnalysisZones {
  min: number
  max: number
  step: number
  /** Reduction of the zone grid against the pixels of the file (>= 1). */
  decimation: number
  estimated: boolean
  geojson: { type: 'FeatureCollection'; features: ZoneFeature[] }
}

export interface AnalysisResponse {
  index: 'ndvi'
  rasterId: string
  bands: { red: number; nir: number }
  scaling: { red: BandScaling & { source: 'file' | 'override' }; nir: BandScaling & { source: 'file' | 'override' } }
  region: { type: 'geometry' | 'vectorFeature'; vectorId?: string; fid?: number; geometry: RegionGeometry; regionAreaM2: number; validAreaM2: number; coverage: number }
  pixels: { inRegion: number; valid: number; nodata: number; zeroDenominator: number }
  resolution: { pixelSizeX: number; pixelSizeY: number; unit: string; decimation: number; estimated: boolean }
  zones: AnalysisZones
  stats: { min: number; max: number; mean: number; median: number; std: number; p10: number; p90: number }
  outOfRange: number
  histogram: { min: number; max: number; counts: number[] }
  classes: { id: NdviClassId; min: number | null; max: number | null; count: number; percent: number }[]
}

export function analyseIndex(rasterId: string, body: AnalysisRequest, signal?: AbortSignal): Promise<AnalysisResponse> {
  return request<AnalysisResponse>(`/api/rasters/${encodeURIComponent(rasterId)}/analysis/index`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
}

/** Body of `POST /api/rasters/{id}/analysis/index/pixel` (BE-17): the inputs of the computation and the point. */
export interface PixelRequest {
  index: 'ndvi'
  bands: { red: number; nir: number }
  scaling?: { red?: BandScaling; nir?: BandScaling }
  point: { lon: number; lat: number }
}

export type PixelStatus = 'ok' | 'nodata' | 'zeroDenominator' | 'outsideRaster'

export interface PixelResponse {
  index: 'ndvi'
  status: PixelStatus
  /** Present when `status` is `ok`; the float32 value of the file, full digits. */
  value?: number | null
  zone?: { zone: number; min: number; max: number; mid: number } | null
  pixel?: { col: number; row: number }
  outOfRange?: boolean
}

export function analysePixel(rasterId: string, body: PixelRequest, signal?: AbortSignal): Promise<PixelResponse> {
  return request<PixelResponse>(`/api/rasters/${encodeURIComponent(rasterId)}/analysis/index/pixel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
}
