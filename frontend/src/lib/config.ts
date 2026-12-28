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
