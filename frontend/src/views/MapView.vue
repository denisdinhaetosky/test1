<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css'
import '../styles/inter.css'
import { CircleAlert, Moon, PanelLeftClose, PanelLeftOpen, Sun } from '@lucide/vue'
import { computed, nextTick, provide, ref } from 'vue'
import BasemapPicker from '../components/BasemapPicker.vue'
import DatasetList from '../components/DatasetList.vue'
import LayerPanel from '../components/LayerPanel.vue'
import MapUploadPanel, { type UploadedDataset } from '../components/MapUploadPanel.vue'
import UiIconButton from '../components/ui/UiIconButton.vue'
import UiPanel from '../components/ui/UiPanel.vue'
import UiTabs from '../components/ui/UiTabs.vue'
import UiToastRegion from '../components/ui/UiToastRegion.vue'
import { layersKey } from '../composables/layersKey'
import { toastsKey } from '../composables/toastsKey'
import { useLayers } from '../composables/useLayers'
import { useMapLibre } from '../composables/useMapLibre'
import { useTheme } from '../composables/useTheme'
import { createToasts } from '../composables/useToasts'
import { basemapErrorMessage } from '../lib/basemapMessages'
import { layerIdOf } from '../lib/layerStack'
import { UPLOADED_AND_ADDED_MESSAGE, uploadedNotDisplayableMessage } from '../lib/mapReasonMessages'

const mapContainer = ref<HTMLElement | null>(null)
const { map, ready, catalog, basemapId, basemapLoading, basemapError, setBasemap } = useMapLibre(mapContainer)
const layersApi = useLayers(map, ready)
const { theme, toggleTheme } = useTheme()
const toasts = createToasts()
provide(layersKey, layersApi)
provide(toastsKey, toasts)

const datasets = ref<InstanceType<typeof DatasetList> | null>(null)
// The panel is only hidden when collapsed, so the upload in progress and the lists keep their state.
const panelOpen = ref(true)
const activeTab = ref('layer')
const tabs = computed(() => [
  { id: 'layer', label: 'Layer', badge: layersApi.layers.value.length },
  { id: 'dataset', label: 'Dataset' },
])
const tabsRef = ref<InstanceType<typeof UiTabs> | null>(null)
const basemapName = computed(() => catalog.find((b) => b.id === basemapId.value)?.name ?? '')
const themeLabel = computed(() => (theme.value === 'dark' ? 'Chuyển sang theme sáng' : 'Chuyển sang theme tối'))

/** Collapsing moves focus to the button that opens the panel again, and the other way round. */
function setPanelOpen(open: boolean): void {
  panelOpen.value = open
  void nextTick(() => document.getElementById(open ? 'mv-collapse-panel' : 'mv-open-panel')?.focus())
}

/** A new dataset goes onto the map and the view moves to it; a raster the map cannot show is only reported. */
function onUploaded(dataset: UploadedDataset): void {
  void datasets.value?.refresh()
  if (dataset.kind === 'vector') {
    layersApi.addVector(dataset.metadata)
    layersApi.zoomTo(layerIdOf('vector', dataset.metadata.id))
    toasts.show({ kind: 'success', title: UPLOADED_AND_ADDED_MESSAGE })
    return
  }
  const meta = dataset.metadata
  if (layersApi.addRaster(meta) === 'not-displayable') {
    toasts.show({ kind: 'warning', title: uploadedNotDisplayableMessage(meta.mapReason?.code) })
    return
  }
  layersApi.zoomTo(layerIdOf('raster', meta.id))
  toasts.show({ kind: 'success', title: UPLOADED_AND_ADDED_MESSAGE })
}

function onUploadCanceled(): void {
  void datasets.value?.refresh()
}
</script>

<template>
  <div
    class="mv-root relative h-screen overflow-hidden text-text"
    :data-theme="theme"
    :data-panel="panelOpen ? 'open' : 'closed'"
  >
    <!-- maplibre-gl.css sets position: relative on the map element, so the sizing wrapper is separate. -->
    <div class="absolute inset-0">
      <div ref="mapContainer" class="h-full w-full" aria-label="Bản đồ" />
    </div>

    <UiPanel
      v-show="panelOpen"
      label="Bảng điều khiển"
      class="absolute top-3 left-3 z-20 max-h-[calc(100%-24px)] w-[var(--panel-w)]"
    >
      <div class="flex items-center gap-1 py-2.5 pr-2 pl-3.5">
        <h1 class="flex-1 text-base font-semibold tracking-tight">Map Viewer</h1>
        <UiIconButton :label="themeLabel" :icon="theme === 'dark' ? Sun : Moon" @click="toggleTheme" />
        <UiIconButton id="mv-collapse-panel" label="Thu gọn panel" :icon="PanelLeftClose" @click="setPanelOpen(false)" />
      </div>
      <UiTabs ref="tabsRef" v-model="activeTab" :tabs="tabs" label="Khu vực của panel" id-prefix="mv">
        <template #layer>
          <div class="px-3 pt-1 pb-3">
            <LayerPanel :basemap-name="basemapName" @open-dataset-tab="tabsRef?.select('dataset', true)">
              <BasemapPicker :catalog="catalog" :selected-id="basemapId" :loading="basemapLoading" @select="setBasemap" />
            </LayerPanel>
          </div>
        </template>
        <template #dataset>
          <div class="px-3 pt-2 pb-3">
            <section aria-labelledby="panel-upload">
              <h2 id="panel-upload" class="text-sm font-semibold text-text">Upload</h2>
              <MapUploadPanel @uploaded="onUploaded" @canceled="onUploadCanceled" />
            </section>
            <DatasetList ref="datasets" />
          </div>
        </template>
      </UiTabs>
      <footer class="border-t border-border px-3.5 py-2 text-xs">
        <RouterLink :to="{ name: 'gallery' }" class="text-muted hover:text-text hover:underline">
          Raster Viewer (legacy)
        </RouterLink>
      </footer>
    </UiPanel>

    <div v-show="!panelOpen" class="mv-float absolute top-3 left-3 z-20 rounded-[12px] p-1">
      <UiIconButton id="mv-open-panel" label="Mở panel" :icon="PanelLeftOpen" tooltip-align="start" @click="setPanelOpen(true)" />
    </div>

    <!-- Centred in the map area to the right of the panel (the whole window when the panel is collapsed). -->
    <p
      v-if="basemapError"
      role="alert"
      class="mv-float absolute top-3 left-[calc(var(--mapl)+(100%-var(--mapl)-190px)/2)] z-[18] flex max-w-[460px] -translate-x-1/2 items-start gap-2.5 rounded-[12px] border-danger px-3.5 py-2.5 text-sm max-[1023px]:max-w-[340px]"
    >
      <CircleAlert :size="18" aria-hidden="true" class="mt-0.5 shrink-0 text-danger" />
      <span>{{ basemapErrorMessage(basemapError) }}</span>
    </p>

    <UiToastRegion
      :api="toasts"
      class="absolute bottom-[52px] left-[calc(var(--mapl)+(100%-var(--mapl))/2)] z-40 w-[420px] max-w-[calc(100%-24px)] -translate-x-1/2"
    />
  </div>
</template>
