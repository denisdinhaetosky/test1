/** UI constants. The tile size is NOT here: it always comes from the raster metadata. */
export const HOVER_DELAY_MS = 250
export const CLOSE_DELAY_MS = 200
export const PREVIEW_SIZE = 128
export const DETAIL_SIZE = 512
/** Minimum side of the highlight rectangle on the thumbnail, in displayed pixels. */
export const MIN_HIGHLIGHT_PX = 2
/** Detail viewer: extra rings of tiles loaded around the visible area. */
export const PRELOAD_RING = 1
/** Detail viewer: a tile that enters the loading area waits this long before its request starts. */
export const TILE_LOAD_DELAY_MS = 100
/**
 * Upload size limits shown to the user and checked before sending (CR-02, CR-04). Keep them equal to the
 * defaults MAX_UPLOAD_BYTES and MAX_VECTOR_BYTES of the backend (backend/app/config.py). If an env var is changed,
 * change this too; otherwise the backend still refuses a bigger file, but only after the upload.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 ** 3
/** GeoJSON upload limit (CR-04). */
export const MAX_VECTOR_UPLOAD_BYTES = 50 * 1024 ** 2

/**
 * Basemap style of the map viewer (CR-04). Build-time variable: changing it needs a new build.
 * Default: OpenFreeMap Positron, loaded directly by the browser (checked 2026-12-28 on openfreemap.org/quick_start).
 */
export const BASEMAP_STYLE_URL: string =
  import.meta.env.VITE_BASEMAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/positron'
/** How long the basemap may take to load before the error banner appears. */
export const BASEMAP_LOAD_TIMEOUT_MS = 15000
