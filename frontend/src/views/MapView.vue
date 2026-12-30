<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css'
import '../styles/inter.css'
import { provide, ref } from 'vue'
import BasemapPicker from '../components/BasemapPicker.vue'
import DatasetList from '../components/DatasetList.vue'
import LayerPanel from '../components/LayerPanel.vue'
import MapUploadPanel, { type UploadedDataset } from '../components/MapUploadPanel.vue'
import { layersKey } from '../composables/layersKey'
import { useLayers } from '../composables/useLayers'
import { useMapLibre } from '../composables/useMapLibre'
import { useTheme } from '../composables/useTheme'
import { basemapErrorMessage } from '../lib/basemapMessages'
import { layerIdOf } from '../lib/layerStack'
import { UPLOADED_AND_ADDED_MESSAGE, uploadedNotDisplayableMessage } from '../lib/mapReasonMessages'

const mapContainer = ref<HTMLElement | null>(null)
const { map, ready, catalog, basemapId, basemapLoading, basemapError, setBasemap } = useMapLibre(mapContainer)
const layersApi = useLayers(map, ready)
const { theme } = useTheme()
provide(layersKey, layersApi)

const datasets = ref<InstanceType<typeof DatasetList> | null>(null)
const uploadNotice = ref('')

/** A new dataset goes onto the map and the view moves to it; a raster the map cannot show is only reported. */
function onUploaded(dataset: UploadedDataset): void {
  void datasets.value?.refresh()
  if (dataset.kind === 'vector') {
    layersApi.addVector(dataset.metadata)
    layersApi.zoomTo(layerIdOf('vector', dataset.metadata.id))
    uploadNotice.value = UPLOADED_AND_ADDED_MESSAGE
    return
  }
  const meta = dataset.metadata
  if (layersApi.addRaster(meta) === 'not-displayable') {
    uploadNotice.value = uploadedNotDisplayableMessage(meta.mapReason?.code)
    return
  }
  layersApi.zoomTo(layerIdOf('raster', meta.id))
  uploadNotice.value = UPLOADED_AND_ADDED_MESSAGE
}

function onUploadCanceled(): void {
  uploadNotice.value = ''
  void datasets.value?.refresh()
}
</script>

<template>
  <div class="mv-root flex h-screen overflow-hidden" :data-theme="theme">
    <aside class="w-80 shrink-0 overflow-y-auto border-r border-gray-200 bg-white p-4" aria-label="Bảng điều khiển">
      <h1 class="text-xl font-semibold">Map Viewer</h1>
      <RouterLink :to="{ name: 'gallery' }" class="text-sm text-blue-600 underline">Raster Viewer (cũ)</RouterLink>

      <section class="mt-4" aria-labelledby="panel-upload">
        <h2 id="panel-upload" class="text-sm font-semibold text-gray-700">Upload</h2>
        <MapUploadPanel @started="uploadNotice = ''" @uploaded="onUploaded" @canceled="onUploadCanceled" />
        <p v-if="uploadNotice" role="status" class="mt-2 text-sm text-gray-700">{{ uploadNotice }}</p>
      </section>
      <LayerPanel>
        <BasemapPicker :catalog="catalog" :selected-id="basemapId" :loading="basemapLoading" @select="setBasemap" />
      </LayerPanel>
      <DatasetList ref="datasets" />
    </aside>

    <main class="relative flex-1">
      <!-- maplibre-gl.css sets position: relative on the map element, so the sizing wrapper is separate. -->
      <div class="absolute inset-0">
        <div ref="mapContainer" class="h-full w-full" aria-label="Bản đồ" />
      </div>
      <p
        v-if="basemapError"
        role="alert"
        class="absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded bg-red-50 px-3 py-2 text-sm text-red-700 shadow"
      >
        {{ basemapErrorMessage(basemapError) }}
      </p>
    </main>
  </div>
</template>
