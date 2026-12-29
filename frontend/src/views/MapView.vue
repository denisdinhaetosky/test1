<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css'
import { provide, ref } from 'vue'
import MapUploadPanel from '../components/MapUploadPanel.vue'
import { layersKey } from '../composables/layersKey'
import { useLayers } from '../composables/useLayers'
import { useMapLibre } from '../composables/useMapLibre'

const mapContainer = ref<HTMLElement | null>(null)
const { map, ready, basemapError } = useMapLibre(mapContainer)
provide(layersKey, useLayers(map, ready))
</script>

<template>
  <div class="flex h-screen overflow-hidden">
    <aside class="w-80 shrink-0 overflow-y-auto border-r border-gray-200 bg-white p-4" aria-label="Bảng điều khiển">
      <h1 class="text-xl font-semibold">Map Viewer</h1>
      <RouterLink :to="{ name: 'gallery' }" class="text-sm text-blue-600 underline">Raster Viewer (cũ)</RouterLink>

      <section class="mt-4" aria-labelledby="panel-upload">
        <h2 id="panel-upload" class="text-sm font-semibold text-gray-700">Upload</h2>
        <MapUploadPanel />
      </section>
      <section class="mt-4" aria-labelledby="panel-datasets">
        <h2 id="panel-datasets" class="text-sm font-semibold text-gray-700">Dataset đã lưu</h2>
        <p class="text-sm text-gray-500">Sẽ có ở bước tiếp theo.</p>
      </section>
      <section class="mt-4" aria-labelledby="panel-layers">
        <h2 id="panel-layers" class="text-sm font-semibold text-gray-700">Layer</h2>
        <p class="text-sm text-gray-500">Chưa có layer.</p>
      </section>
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
        Không tải được bản đồ nền. Kiểm tra kết nối mạng.
      </p>
    </main>
  </div>
</template>
