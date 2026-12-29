import { describe, expect, it } from 'vitest'
import {
  BASEMAP_STORAGE_KEY,
  buildCatalog,
  defaultBasemapId,
  groupForPicker,
  loadBasemapId,
  saveBasemapId,
  toStyle,
  validateCatalog,
  type Basemap,
  type RasterBasemap,
} from './basemaps'
import { isOverlaySourceId } from './layerStack'

const osmEntry = (): RasterBasemap => buildCatalog('').find((b) => b.id === 'osm') as RasterBasemap

function raster(overrides: Partial<RasterBasemap> = {}): RasterBasemap {
  return { ...osmEntry(), id: 'r', ...overrides }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
  }
}

describe('catalog', () => {
  it('has the six built-in entries in order, default positron (TC-FE12-01)', () => {
    for (const blank of ['', '  ']) {
      const catalog = buildCatalog(blank)
      expect(catalog.map((b) => b.id)).toEqual(['positron', 'liberty', 'bright', 'dark', 'osm', 'none'])
      expect(defaultBasemapId(catalog)).toBe('positron')
    }
  })

  it('puts the configured basemap first and makes it the default (TC-FE12-02)', () => {
    const catalog = buildCatalog(' https://x/style.json ')
    expect(catalog).toHaveLength(7)
    expect(catalog[0]).toEqual({ id: 'configured', name: 'Nền cấu hình', kind: 'vector', styleUrl: 'https://x/style.json' })
    expect(defaultBasemapId(catalog)).toBe('configured')
  })

  it('is valid and uses https for every built-in URL (TC-FE12-03)', () => {
    const catalog = buildCatalog('')
    expect(validateCatalog(catalog)).toEqual([])
    for (const b of catalog) {
      if (b.kind === 'vector') expect(b.styleUrl.startsWith('https://')).toBe(true)
      if (b.kind === 'raster') for (const url of b.tiles) expect(url.startsWith('https://')).toBe(true)
    }
  })

  it('allows a plain http configured style (self-hosted)', () => {
    expect(validateCatalog(buildCatalog('http://tiles.internal/style.json'))).toEqual([])
  })

  it('does not share entries between calls', () => {
    buildCatalog('')[0].name = 'changed'
    expect(buildCatalog('')[0].name).toBe('Positron (sáng)')
  })
})

describe('validateCatalog', () => {
  const errorsOf = (...entries: Basemap[]) => validateCatalog(entries)

  it('reports each rule of spec 17.2 (TC-FE12-04)', () => {
    expect(errorsOf(raster({ id: 'a' }), raster({ id: 'a' }))).toEqual(['"a": duplicate id'])
    expect(errorsOf({ id: 'v', name: 'V', kind: 'vector', styleUrl: 'ftp://x/style' })).toEqual([
      '"v": styleUrl must be an http or https URL',
    ])
    expect(errorsOf({ id: 'v', name: 'V', kind: 'vector', styleUrl: 'not a url' })).toHaveLength(1)
    expect(errorsOf(raster({ tiles: [] }))).toEqual(['"r": tiles is empty'])
    expect(errorsOf(raster({ tiles: ['https://t/{z}/{x}.png'] }))).toEqual(['"r": tile URL needs {z}, {x} and {y}, or {quadkey}'])
    expect(errorsOf(raster({ tiles: ['ftp://t/{z}/{x}/{y}.png'] }))).toEqual(['"r": tile URL must be an http or https URL'])
    expect(errorsOf(raster({ tileSize: 300 as 256 }))).toEqual(['"r": tileSize must be 256 or 512'])
    expect(errorsOf(raster({ scheme: 'wms' as 'xyz' }))).toEqual(['"r": scheme must be xyz or tms'])
    expect(errorsOf(raster({ minzoom: 10, maxzoom: 5 }))).toEqual(['"r": minzoom is greater than maxzoom'])
    expect(errorsOf(raster({ maxzoom: 23 }))).toHaveLength(1)
    expect(errorsOf(raster({ minzoom: 1.5 }))).toHaveLength(1)
    expect(errorsOf(raster({ attribution: '  ' }))).toEqual(['"r": attribution is required'])
    expect(errorsOf(raster({ bounds: [0, 10, 5, 2] }))).toHaveLength(1)
    expect(errorsOf(raster({ bounds: [0, 0, 5, 100] }))).toHaveLength(1)
    expect(errorsOf(raster({ bounds: [0, 0, NaN, 5] }))).toHaveLength(1)
  })

  it('accepts {quadkey}, tms and valid bounds', () => {
    expect(
      errorsOf(raster({ tiles: ['https://t/{quadkey}.png'], scheme: 'tms', tileSize: 512, bounds: [-10, -5, 10, 5] })),
    ).toEqual([])
  })
})

describe('toStyle', () => {
  it('returns the URL for a vector basemap and builds inline styles for the others (TC-FE12-05)', () => {
    const catalog = buildCatalog('')
    expect(toStyle(catalog[0])).toBe('https://tiles.openfreemap.org/styles/positron')

    const osm = toStyle(osmEntry()) as Record<string, any>
    expect(osm.version).toBe(8)
    expect(osm.sources['basemap-raster']).toMatchObject({
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      scheme: 'xyz',
      minzoom: 0,
      maxzoom: 19,
    })
    expect(osm.sources['basemap-raster'].attribution).toContain('OpenStreetMap contributors')
    expect(osm.sources['basemap-raster'].bounds).toBeUndefined()
    expect(osm.layers).toEqual([{ id: 'basemap-raster', type: 'raster', source: 'basemap-raster' }])
    expect(osm.glyphs).toBeUndefined()
    expect(osm.sprite).toBeUndefined()

    const none = toStyle(catalog.find((b) => b.id === 'none')!) as Record<string, any>
    expect(none.sources).toEqual({})
    expect(none.layers).toEqual([{ id: 'basemap-background', type: 'background', paint: { 'background-color': '#f3f4f6' } }])
    expect(none.glyphs).toBeUndefined()
    expect(none.sprite).toBeUndefined()

    const custom = toStyle(
      raster({ tileSize: 512, scheme: 'tms', bounds: [1, 2, 3, 4], minzoom: 2, maxzoom: 8, tiles: ['https://t/{z}/{x}/{y}.png'] }),
    ) as Record<string, any>
    expect(custom.sources['basemap-raster']).toMatchObject({ tileSize: 512, scheme: 'tms', bounds: [1, 2, 3, 4], minzoom: 2, maxzoom: 8 })
  })

  it('never uses an overlay id for its sources and layers (TC-FE12-06)', () => {
    for (const b of buildCatalog('')) {
      const style = toStyle(b)
      if (typeof style === 'string') continue
      for (const id of Object.keys(style.sources)) expect(isOverlaySourceId(id)).toBe(false)
      for (const layer of style.layers) {
        expect(layer.id.startsWith('src-')).toBe(false)
      }
    }
  })
})

describe('remembered choice', () => {
  const catalog = buildCatalog('')

  it('restores a stored id and falls back to the default otherwise (TC-FE12-07)', () => {
    const storage = memoryStorage()
    saveBasemapId(storage, 'osm')
    expect(storage.data[BASEMAP_STORAGE_KEY]).toBe('osm')
    expect(loadBasemapId(storage, catalog)).toBe('osm')
    expect(loadBasemapId(memoryStorage({ [BASEMAP_STORAGE_KEY]: 'xyz' }), catalog)).toBe('positron')
    expect(loadBasemapId(memoryStorage({ [BASEMAP_STORAGE_KEY]: '' }), catalog)).toBe('positron')
    expect(loadBasemapId(memoryStorage(), catalog)).toBe('positron')
  })

  it('falls back to the configured default and ignores "configured" when it is not in the catalog', () => {
    const withConfigured = buildCatalog('https://x/s.json')
    expect(loadBasemapId(memoryStorage(), withConfigured)).toBe('configured')
    expect(loadBasemapId(memoryStorage({ [BASEMAP_STORAGE_KEY]: 'configured' }), catalog)).toBe('positron')
  })

  it('does not throw when storage is missing or blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(loadBasemapId(null, catalog)).toBe('positron')
    expect(loadBasemapId(blocked, catalog)).toBe('positron')
    expect(() => saveBasemapId(blocked, 'osm')).not.toThrow()
    expect(() => saveBasemapId(null, 'osm')).not.toThrow()
  })
})

describe('groupForPicker', () => {
  it('splits Vector and Raster, keeps "Không nền" apart and last (TC-FE14-01)', () => {
    const groups = groupForPicker(buildCatalog(''))
    expect(groups.vector.map((b) => b.id)).toEqual(['positron', 'liberty', 'bright', 'dark'])
    expect(groups.raster.map((b) => b.id)).toEqual(['osm'])
    expect(groups.none.map((b) => b.id)).toEqual(['none'])
  })

  it('lists "Nền cấu hình" first among the vector entries when configured', () => {
    const groups = groupForPicker(buildCatalog('https://x/s.json'))
    expect(groups.vector.map((b) => b.id)).toEqual(['configured', 'positron', 'liberty', 'bright', 'dark'])
  })
})
