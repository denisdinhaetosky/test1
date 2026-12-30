import { describe, expect, it } from 'vitest'
import { thumbnailFor } from './basemapThumbnails'

describe('thumbnailFor', () => {
  it('has an image for the five built-in basemaps that are maps', () => {
    for (const id of ['positron', 'liberty', 'bright', 'dark', 'osm']) {
      expect(thumbnailFor(id), id).toMatch(/\.webp/)
    }
  })

  it('has none for "Không nền", the configured basemap and unknown ids', () => {
    for (const id of ['none', 'configured', 'something-else', '']) expect(thumbnailFor(id), id).toBeNull()
  })
})

describe('thumbnail files', () => {
  // Read as data URLs to get their size without the Node types (the tests run without a DOM and without @types/node).
  const inlined = import.meta.glob<string>('../assets/basemaps/*.webp', { eager: true, query: '?inline', import: 'default' })
  const sizes = Object.entries(inlined).map(([path, url]) => [path, Math.floor(((url.length - url.indexOf(',') - 1) * 3) / 4)] as const)

  it('are at most 20 KB each and 100 KB together (CR-06 FE-20)', () => {
    expect(sizes.length).toBeGreaterThanOrEqual(5)
    for (const [path, size] of sizes) expect(size, path).toBeLessThanOrEqual(20 * 1024)
    expect(sizes.reduce((sum, [, size]) => sum + size, 0)).toBeLessThanOrEqual(100 * 1024)
  })
})
