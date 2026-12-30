import { computed, getCurrentScope, onScopeDispose, ref, watch } from 'vue'
import { analyseIndex, ApiError, type AnalysisResponse } from '../lib/api'
import {
  analysableRasters,
  analysisKey,
  bandHint,
  blockedReason,
  blockedText,
  buildRequest,
  isStale,
  noOverride,
  overrideFromFile,
  resultAnnouncement,
  suggestedBands,
  type AnalysisInputs,
  type AnalysisRegionChoice,
  type BandChoice,
  type ScaleFields,
} from '../lib/analysis'
import { analysisErrorText } from '../lib/analysisMessages'
import { toWgs84Polygon } from '../lib/drawRegions'
import type { ToastsApi } from './useToasts'
import type { DrawApi } from './useDraw'
import type { LayersApi } from './useLayers'
import type { PickApi } from './usePickFeature'

export type RegionSource = 'drawn' | 'feature'
export type Role = 'red' | 'nir'

export interface AnalysisResult {
  response: AnalysisResponse
  /** Inputs it was computed from, see `analysisKey`. */
  key: string
  /** "Vùng 2" or the label of the picked feature. */
  regionLabel: string
}

export interface UseAnalysisOptions {
  analyse?: typeof analyseIndex
}

/**
 * State of the Analysis tab (CR-09 spec §7.4): which raster, bands, scale/offset and region are chosen, the last
 * result and whether it is still current. Nothing is computed unless `compute()` is called.
 */
export function useAnalysis(layersApi: LayersApi, draw: DrawApi, pick: PickApi, toasts: Pick<ToastsApi, 'show'>, options: UseAnalysisOptions = {}) {
  const analyse = options.analyse ?? analyseIndex
  const rasters = computed(() => analysableRasters(layersApi.layers.value, layersApi.metaOf))
  const rasterLayerId = ref<string | null>(null)
  const bands = ref<BandChoice>({ red: null, nir: null })
  const override = ref(noOverride())
  const source = ref<RegionSource>('drawn')
  const result = ref<AnalysisResult | null>(null)
  const computing = ref(false)
  /** An error after a result was shown: that result can no longer be trusted as "current" (spec §7.4). */
  const failedAfterResult = ref(false)
  const announcement = ref('')
  let controller: AbortController | null = null

  const raster = computed(() => rasters.value.find((r) => r.layer.id === rasterLayerId.value) ?? null)

  // Keep the chosen raster one that is still on the map; the first one is the default.
  watch(
    rasters,
    (list) => {
      if (list.some((r) => r.layer.id === rasterLayerId.value)) return
      rasterLayerId.value = list[0]?.layer.id ?? null
    },
    { immediate: true },
  )

  // A new raster: the bands the file suggests (never a guess), the file's scale and offset.
  watch(
    () => raster.value?.meta.id ?? null,
    () => {
      const meta = raster.value?.meta
      bands.value = meta ? suggestedBands(meta) : { red: null, nir: null }
      override.value = noOverride()
    },
    { immediate: true },
  )

  const region = computed<AnalysisRegionChoice | null>(() => {
    if (source.value === 'drawn') {
      const drawn = draw.selected.value
      const geometry = drawn ? toWgs84Polygon(drawn.geometry) : null
      return drawn && geometry ? { kind: 'drawn', id: drawn.id, geometry } : null
    }
    const selection = pick.selection.value
    const layer = selection ? layersApi.layers.value.find((l) => l.id === selection.layerId) : undefined
    return selection && layer ? { kind: 'feature', vectorId: layer.datasetId, fid: selection.fid } : null
  })

  const regionLabel = computed(() => {
    if (source.value === 'drawn') return draw.selected.value?.name ?? ''
    const selection = pick.selection.value
    return pick.selectedItem.value?.label ?? (selection ? `Feature ${selection.fid}` : '')
  })

  const inputs = computed<AnalysisInputs>(() => ({
    raster: raster.value ? { id: raster.value.meta.id, meta: raster.value.meta } : null,
    bands: bands.value,
    override: override.value,
    region: region.value,
  }))

  const reason = computed(() => {
    // A selected drawn region that cannot be sent is a different problem from having no region.
    if (source.value === 'drawn' && draw.selected.value && !region.value && raster.value && bands.value.red !== null && bands.value.nir !== null) return 'badRegion' as const
    return blockedReason(inputs.value)
  })
  const reasonText = computed(() => blockedText(reason.value))
  const currentKey = computed(() => analysisKey(inputs.value))
  const stale = computed(() => !!result.value && (failedAfterResult.value || isStale(result.value.key, currentKey.value)))
  const hint = computed(() => (raster.value ? bandHint(raster.value.meta, bands.value) : null))

  function setRaster(layerId: string): void {
    if (rasters.value.some((r) => r.layer.id === layerId)) rasterLayerId.value = layerId
  }
  function setBand(role: Role, band: number | null): void {
    bands.value = { ...bands.value, [role]: band }
    // The boxes were filled from the file for the previous bands: give them the new bands' values.
    if (override.value.enabled && raster.value) override.value = overrideFromFile(raster.value.meta, bands.value)
  }
  function startOverride(): void {
    if (raster.value) override.value = overrideFromFile(raster.value.meta, bands.value)
  }
  function stopOverride(): void {
    override.value = noOverride()
  }
  function setOverrideField(role: Role, field: keyof ScaleFields, text: string): void {
    override.value = { ...override.value, [role]: { ...override.value[role], [field]: text } }
  }
  function setSource(next: RegionSource): void {
    source.value = next
  }

  async function compute(): Promise<void> {
    const request = buildRequest(inputs.value)
    const key = currentKey.value
    const rasterId = raster.value?.meta.id
    if (!request || !key || !rasterId || computing.value) return
    const label = regionLabel.value
    const mine = new AbortController()
    controller = mine
    computing.value = true
    announcement.value = ''
    try {
      const response = await analyse(rasterId, request, mine.signal)
      if (controller !== mine) return
      result.value = { response, key, regionLabel: label }
      failedAfterResult.value = false
      announcement.value = resultAnnouncement(response)
    } catch (error) {
      if (controller !== mine || (error instanceof DOMException && error.name === 'AbortError')) return
      const text = analysisErrorText(error instanceof ApiError ? error.code : undefined)
      toasts.show({ kind: 'error', title: text.title, text: text.text })
      if (result.value) failedAfterResult.value = true
    } finally {
      if (controller === mine) {
        computing.value = false
        controller = null
      }
    }
  }

  function cancel(): void {
    if (!computing.value) return
    controller?.abort()
    controller = null
    computing.value = false
  }

  if (getCurrentScope()) onScopeDispose(() => controller?.abort())

  return {
    rasters,
    rasterLayerId,
    raster,
    bands,
    override,
    source,
    region,
    regionLabel,
    result,
    computing,
    stale,
    reason,
    reasonText,
    hint,
    announcement,
    setRaster,
    setBand,
    startOverride,
    stopOverride,
    setOverrideField,
    setSource,
    compute,
    cancel,
  }
}

export type AnalysisApi = ReturnType<typeof useAnalysis>
