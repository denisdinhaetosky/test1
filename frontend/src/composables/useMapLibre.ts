import { Map as MapLibreMap, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl'
// maplibre-gl 6 ships its worker as a separate ES module; ?worker&url lets Vite bundle it with its imports.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { onBeforeUnmount, onMounted, ref, shallowRef, type Ref } from 'vue'
import { BASEMAP_LOAD_TIMEOUT_MS, BASEMAP_STYLE_URL } from '../lib/config'
import { isOverlaySourceId } from '../lib/layerStack'
import { createSourceHealth, RECOVERY_QUIET_MS } from '../lib/sourceHealth'

setWorkerUrl(workerUrl)

function isOverlaySource(sourceId: string | undefined): boolean {
  return sourceId !== undefined && isOverlaySourceId(sourceId)
}

/**
 * Creates the map in `container` once it is mounted and removes it on unmount.
 * `ready` is true after the style has loaded; later tasks add sources and layers only then.
 * `basemapError` turns true when the basemap style or tiles fail, or do not load in time.
 */
export function useMapLibre(container: Ref<HTMLElement | null>) {
  const map = shallowRef<MapLibreMap | null>(null)
  const ready = ref(false)
  const basemapError = ref(false)
  let loadTimer: ReturnType<typeof setTimeout> | undefined
  const health = createSourceHealth()
  const BASEMAP = 'basemap'
  let recheck: ReturnType<typeof setTimeout> | undefined

  function checkRecovery(): void {
    if (health.recovered().includes(BASEMAP)) basemapError.value = false
    clearTimeout(recheck)
    if (health.waiting()) recheck = setTimeout(checkRecovery, RECOVERY_QUIET_MS / 2)
  }

  onMounted(() => {
    if (!container.value) return
    const instance = new MapLibreMap({
      container: container.value,
      style: BASEMAP_STYLE_URL,
      center: [0, 20],
      zoom: 1.5,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
    })
    instance.touchZoomRotate.disableRotation()
    instance.keyboard.disableRotation()
    instance.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    instance.addControl(new ScaleControl(), 'bottom-right')

    instance.on('load', () => {
      clearTimeout(loadTimer)
      ready.value = true
      basemapError.value = false
    })
    instance.on('error', (event) => {
      // Errors of overlay sources (src-*, see layerStack) belong to their layer, not to the basemap banner.
      const sourceId = (event as unknown as { sourceId?: string }).sourceId
      if (isOverlaySource(sourceId)) return
      health.fail(BASEMAP)
      basemapError.value = true
      checkRecovery()
    })
    // The banner goes away once basemap tiles load and no failure came for a while (slow network, transient
    // failure). One loaded tile is not enough: with some tiles failing the banner would flicker.
    instance.on('sourcedata', (event) => {
      if (event.tile?.state !== 'loaded' || isOverlaySource(event.sourceId)) return
      health.loaded(BASEMAP)
      checkRecovery()
    })
    // If the style itself cannot be fetched, 'load' never fires.
    loadTimer = setTimeout(() => {
      if (!ready.value) basemapError.value = true
    }, BASEMAP_LOAD_TIMEOUT_MS)
    map.value = instance
  })

  onBeforeUnmount(() => {
    clearTimeout(loadTimer)
    clearTimeout(recheck)
    map.value?.remove()
    map.value = null
    ready.value = false
  })

  return { map, ready, basemapError }
}
