/**
 * Preview images of the basemap picker (CR-06, spec §7.5). `basemaps.ts` (catalog, validation) does not know them.
 *
 * The images are screenshots of the maps at one fixed view (centre 105.85, 21.03, zoom 11, no overlay), scaled to
 * 192 × 120 px and saved as webp. They show map data © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap
 * (Positron, Liberty, Bright, Dark: OpenFreeMap styles; OpenStreetMap: tile.openstreetmap.org).
 * A basemap without an image ("Không nền", "Nền cấu hình" whose URL changes with the build) has none: the picker
 * shows an icon instead.
 */
const images = import.meta.glob<string>('../assets/basemaps/*.webp', { eager: true, query: '?url', import: 'default' })

const BY_ID = new Map<string, string>()
for (const [path, url] of Object.entries(images)) {
  const id = /\/([^/]+)\.webp$/.exec(path)?.[1]
  if (id) BY_ID.set(id, url)
}

/** URL of the preview image of a basemap, or null when it has none. */
export function thumbnailFor(id: string): string | null {
  return BY_ID.get(id) ?? null
}
