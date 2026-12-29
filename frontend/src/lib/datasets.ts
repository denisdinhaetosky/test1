/** Saved datasets of the map panel: rasters and vectors merged into one list (CR-04, FE-11). */
import type { RasterMetadata, VectorMetadata } from './api'
import { layerIdOf } from './layerStack'

export type DatasetItem =
  | { kind: 'raster'; meta: RasterMetadata }
  | { kind: 'vector'; meta: VectorMetadata }

export function datasetLayerId(item: DatasetItem): string {
  return layerIdOf(item.kind, item.meta.id)
}

function time(item: DatasetItem): number {
  const value = Date.parse(item.meta.createdAt)
  return Number.isNaN(value) ? 0 : value
}

/** Rasters and vectors in one list, newest first. Equal times keep the order given (rasters before vectors). */
export function mergeDatasets(rasters: RasterMetadata[], vectors: VectorMetadata[]): DatasetItem[] {
  const items: DatasetItem[] = [
    ...rasters.map((meta): DatasetItem => ({ kind: 'raster', meta })),
    ...vectors.map((meta): DatasetItem => ({ kind: 'vector', meta })),
  ]
  return items.sort((a, b) => time(b) - time(a))
}

/** Extra line under the name: pixel size and CRS for a raster, feature count and geometry types for a vector. */
export function datasetInfo(item: DatasetItem): string {
  if (item.kind === 'raster') {
    const { width, height, crs } = item.meta
    return `${width} × ${height} px · ${crs ?? 'Không có CRS'}`
  }
  const { featureCount, geometryTypes } = item.meta
  return `${featureCount} feature · ${geometryTypes.join(', ')}`
}
