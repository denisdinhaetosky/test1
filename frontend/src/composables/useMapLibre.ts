import { Map as MapLibreMap, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl'
// maplibre-gl 6 ships its worker as a separate ES module; ?worker&url lets Vite bundle it with its imports.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, type Ref } from 'vue'
import { BASEMAP_LOAD_TIMEOUT_MS, CONFIGURED_BASEMAP_STYLE_URL } from '../lib/config'
import { buildCatalog, loadBasemapId, saveBasemapId, toStyle } from '../lib/basemaps'
import { createBasemapStatus } from '../lib/basemapStatus'
import { createBasemapSwitcher, type BasemapSwitcher, type SwitcherState } from '../lib/basemapSwitcher'

setWorkerUrl(workerUrl)

const catalog = buildCatalog(CONFIGURED_BASEMAP_STYLE_URL)

/** `localStorage` can throw on access (blocked storage); the basemap helpers treat null as "no memory". */
function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export interface BasemapError {
  name: string
  /** True when the app switched to "Không nền" because the style failed; false for tile errors only. */
  fellBack: boolean
}

/**
 * Creates the map in `container` once it is mounted and removes it on unmount.
 * `ready` is true while the current style is loaded: it turns false when a basemap change starts and true on
 * the `style.load` of the new style, and layers are added to the map only while it is true.
 * `basemapError` is set when the basemap style or its tiles fail, or do not load in time.
 */
export function useMapLibre(container: Ref<HTMLElement | null>) {
  const map = shallowRef<MapLibreMap | null>(null)
  const ready = ref(false)
  const initialId = loadBasemapId(browserStorage(), catalog)
  const basemapId = ref(initialId)
  const basemapLoading = ref(false)
  const switcherError = ref<BasemapError | null>(null)
  const tileError = ref(false)
  let switcher: BasemapSwitcher | null = null
  const status = createBasemapStatus((on) => (tileError.value = on))

  const basemapError = computed<BasemapError | null>(() => {
    if (switcherError.value) return switcherError.value
    if (!tileError.value) return null
    return { name: catalog.find((b) => b.id === basemapId.value)?.name ?? basemapId.value, fellBack: false }
  })

  function onSwitcherChange(state: SwitcherState): void {
    basemapId.value = state.selectedId
    basemapLoading.value = state.loading
    switcherError.value = state.error
  }

  onMounted(() => {
    if (!container.value) return
    const initial = catalog.find((b) => b.id === initialId)!
    const instance = new MapLibreMap({
      container: container.value,
      style: toStyle(initial),
      center: [0, 20],
      zoom: 1.5,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      // Always expanded: the attribution must stay readable for every basemap (OSM tile policy).
      attributionControl: { compact: false },
    })
    instance.touchZoomRotate.disableRotation()
    instance.keyboard.disableRotation()
    instance.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    instance.addControl(new ScaleControl(), 'bottom-right')

    switcher = createBasemapSwitcher(
      {
        catalog,
        apply(basemap) {
          ready.value = false
          status.reset()
          instance.setStyle(toStyle(basemap), { diff: false })
        },
        save: (id) => saveBasemapId(browserStorage(), id),
        onChange: onSwitcherChange,
        timeoutMs: BASEMAP_LOAD_TIMEOUT_MS,
      },
      initialId,
    )

    // 'style.load' (not 'load') marks the style as usable again after every basemap change.
    instance.on('style.load', () => {
      ready.value = true
      switcher?.styleLoaded()
      status.onLoad()
    })
    instance.on('error', (event) => {
      const sourceId = (event as unknown as { sourceId?: string }).sourceId
      // An error without a source before the style has loaded means the style itself (JSON, fetch) failed.
      if (!sourceId && !ready.value) switcher?.styleError()
      else status.onError(sourceId)
    })
    instance.on('sourcedata', (event) => {
      if (event.tile?.state === 'loaded') status.onTileLoaded(event.sourceId)
    })
    // If the style never loads, neither 'style.load' nor an error may come: the switcher's timer covers that.
    switcher.started()
    map.value = instance
  })

  onBeforeUnmount(() => {
    switcher?.dispose()
    switcher = null
    map.value?.remove()
    // After remove(): an event fired while removing must not start a new timer.
    status.dispose()
    map.value = null
    ready.value = false
  })

  function setBasemap(id: string): void {
    switcher?.select(id)
  }

  return { map, ready, catalog, basemapId, basemapLoading, basemapError, setBasemap }
}
