import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import { routes } from './routes'

const router = createRouter({ history: createMemoryHistory(), routes })

describe('routes (CR-04)', () => {
  it('serves the map at / and the legacy viewer under /raster-viewer', () => {
    expect(router.resolve({ name: 'map' }).path).toBe('/')
    expect(router.resolve({ name: 'gallery' }).path).toBe('/raster-viewer')
    expect(router.resolve({ name: 'tile-detail', params: { id: 'abc', x: '1', y: '2' } }).path).toBe(
      '/raster-viewer/rasters/abc/tiles/1/2',
    )
  })

  it('redirects the old detail URL to the new one with the same parameters', async () => {
    await router.push('/rasters/3f2b/tiles/4/5')
    expect(router.currentRoute.value.fullPath).toBe('/raster-viewer/rasters/3f2b/tiles/4/5')
    expect(router.currentRoute.value.name).toBe('tile-detail')
    expect(router.currentRoute.value.params).toEqual({ id: '3f2b', x: '4', y: '5' })
  })

  it('has no other route that reaches the detail page', () => {
    expect(router.resolve('/raster-viewer/rasters/abc/tiles/1/2').name).toBe('tile-detail')
    expect(router.resolve('/rasters').matched).toHaveLength(0)
  })
})
