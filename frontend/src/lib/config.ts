/** UI constants. The tile size is NOT here: it always comes from the raster metadata. */
export const HOVER_DELAY_MS = 250
export const CLOSE_DELAY_MS = 200
/**
 * While the popover is open and the pointer keeps moving towards it, switching to the tile being
 * crossed waits until the pointer has paused this long, so it can reach the popover.
 */
export const POPOVER_INTENT_MS = 150
/**
 * Tile image sizes requested from the backend: PREVIEW_SIZE for the hover popover, DETAIL_SIZE for the detail
 * viewer. Keep them equal to the defaults of TILE_OUTPUT_SIZES in the backend (backend/app/config.py, 128 and 512).
 * They are not read from `metadata.outputSizes` on purpose: if the env var is changed and this is not, the
 * backend answers 422 `UNSUPPORTED_SIZE`, so the mismatch is visible, not silent.
 */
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
 * Style URL of the "Nền cấu hình" basemap (CR-04, CR-05); empty when not set. Build-time variable: changing it
 * needs a new build. The catalog and the default basemap (OpenFreeMap Positron) are in `lib/basemaps.ts`.
 */
export const CONFIGURED_BASEMAP_STYLE_URL: string = import.meta.env.VITE_BASEMAP_STYLE_URL || ''
/** How long the basemap may take to load before the error banner appears. */
export const BASEMAP_LOAD_TIMEOUT_MS = 15000
