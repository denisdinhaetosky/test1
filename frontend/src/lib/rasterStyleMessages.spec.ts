import { describe, expect, it } from 'vitest'
import { MODE_LABELS, MODE_OPTIONS, PRESET_LABELS, bandLabel, styleAriaLabels } from './rasterStyleMessages'

describe('raster style messages', () => {
  it('names every mode and preset', () => {
    expect(MODE_OPTIONS.map((m) => MODE_LABELS[m])).toEqual(['RGB', 'Gray', 'Gray đảo ngược', 'Palette', 'Color ramp'])
    expect(Object.values(PRESET_LABELS).every((label) => label.length > 0)).toBe(true)
    expect(Object.keys(PRESET_LABELS).sort()).toEqual(['custom', 'default', 'mean_std2', 'minmax', 'none', 'p2_98'])
  })

  it('puts the layer name in every accessible name (spec §8.4)', () => {
    const labels = styleAriaLabels('dem_3857.tif')
    expect(labels.mode).toBe('Mode của dem_3857.tif')
    expect(labels.min).toBe('Min stretch của dem_3857.tif')
    expect(labels.red).toBe('Band đỏ của dem_3857.tif')
    for (const label of Object.values(labels)) expect(label).toContain('dem_3857.tif')
  })

  it('each control has its own name', () => {
    const labels = Object.values(styleAriaLabels('a'))
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('labels a band by its number', () => {
    expect(bandLabel(3)).toBe('Band 3')
  })
})
