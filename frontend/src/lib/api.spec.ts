import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyseIndex, ApiError, getRaster, getVectorFeatures, listRasters, tileUrl, uploadRaster } from './api'

function mockFetch(body: BodyInit | null, status: number) {
  const fn = vi.fn().mockResolvedValue(new Response(body, { status }))
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api client', () => {
  // TC-FE01-07
  it('throws ApiError with the backend code on an error response', async () => {
    mockFetch(JSON.stringify({ detail: 'Raster not found.', code: 'RASTER_NOT_FOUND' }), 404)
    const error = await getRaster('x').catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'RASTER_NOT_FOUND', detail: 'Raster not found.' })
  })

  it('maps a non-JSON error body to INTERNAL_ERROR', async () => {
    mockFetch('<html>Bad gateway</html>', 502)
    await expect(listRasters()).rejects.toMatchObject({ status: 502, code: 'INTERNAL_ERROR' })
  })

  it('maps a network failure to NETWORK_ERROR', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(listRasters()).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })

  it('does not wrap an aborted request', async () => {
    const abort = new DOMException('Aborted', 'AbortError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort))
    await expect(listRasters()).rejects.toBe(abort)
  })

  it('listRasters returns the items array', async () => {
    mockFetch(JSON.stringify({ items: [{ id: 'a' }] }), 200)
    expect(await listRasters()).toEqual([{ id: 'a' }])
  })

  it('uploadRaster posts multipart form data with field "file"', async () => {
    const fn = mockFetch(JSON.stringify({ id: 'a' }), 201)
    await uploadRaster(new File(['x'], 'a.tif'))
    const [url, init] = fn.mock.calls[0]
    expect(url).toBe('/api/rasters')
    expect(init.method).toBe('POST')
    expect((init.body as FormData).get('file')).toBeInstanceOf(File)
  })

  it('builds the tile URL', () => {
    expect(tileUrl('abc', 4, 2, 128)).toBe('/api/rasters/abc/tiles/4/2.png?size=128')
  })

  it('getVectorFeatures asks for polygons only and returns the items', async () => {
    const fn = mockFetch(JSON.stringify({ items: [{ fid: 0, label: 'A', geometryType: 'Polygon' }] }), 200)
    await expect(getVectorFeatures('v 1')).resolves.toEqual([{ fid: 0, label: 'A', geometryType: 'Polygon' }])
    expect(fn.mock.calls[0][0]).toBe('/api/vectors/v%201/features?geometry=polygon')
  })

  it('getVectorFeatures maps VECTOR_NOT_FOUND to an ApiError', async () => {
    mockFetch(JSON.stringify({ detail: 'Vector not found.', code: 'VECTOR_NOT_FOUND' }), 404)
    await expect(getVectorFeatures('x')).rejects.toMatchObject({ status: 404, code: 'VECTOR_NOT_FOUND' })
  })

  it('analyseIndex posts the JSON body to the raster analysis endpoint and passes the signal', async () => {
    const fn = mockFetch(JSON.stringify({ index: 'ndvi' }), 200)
    const body = { index: 'ndvi' as const, bands: { red: 3, nir: 4 }, region: { type: 'vectorFeature' as const, vectorId: 'v1', fid: 5 } }
    const controller = new AbortController()
    await analyseIndex('r 1', body, controller.signal)
    const [url, init] = fn.mock.calls[0]
    expect(url).toBe('/api/rasters/r%201/analysis/index')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body as string)).toEqual(body)
    expect(init.signal).toBe(controller.signal)
  })

  it('analyseIndex keeps the code of a 422 error', async () => {
    mockFetch(JSON.stringify({ detail: 'Region is outside the raster.', code: 'REGION_OUTSIDE_RASTER' }), 422)
    const body = { index: 'ndvi' as const, bands: { red: 3, nir: 4 }, region: { type: 'vectorFeature' as const, vectorId: 'v1', fid: 5 } }
    await expect(analyseIndex('r', body)).rejects.toMatchObject({ status: 422, code: 'REGION_OUTSIDE_RASTER' })
  })

  it('analyseIndex does not turn an aborted request into a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError')))
    const body = { index: 'ndvi' as const, bands: { red: 3, nir: 4 }, region: { type: 'vectorFeature' as const, vectorId: 'v1', fid: 5 } }
    await expect(analyseIndex('r', body)).rejects.toMatchObject({ name: 'AbortError' })
  })
})
