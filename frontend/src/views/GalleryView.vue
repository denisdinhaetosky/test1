<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RasterCard from '../components/RasterCard.vue'
import UploadForm from '../components/UploadForm.vue'
import { listRasters, type RasterMetadata } from '../lib/api'

const rasters = ref<RasterMetadata[]>([])
const loading = ref(true)
const loadFailed = ref(false)

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    rasters.value = await listRasters()
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

function onUploaded(raster: RasterMetadata) {
  rasters.value.unshift(raster)
}

onMounted(load)
</script>

<template>
  <main class="mx-auto max-w-7xl p-4">
    <RouterLink :to="{ name: 'map' }" class="text-sm text-blue-600 underline">← Map Viewer</RouterLink>
    <h1 class="mb-4 text-2xl font-semibold">Raster Viewer</h1>

    <UploadForm @uploaded="onUploaded" />

    <p v-if="loading" role="status">Đang tải…</p>
    <div v-else-if="loadFailed" role="alert">
      <p class="mb-2 text-red-600">Không tải được danh sách raster.</p>
      <button type="button" class="rounded bg-blue-600 px-3 py-1.5 text-sm text-white" @click="load">
        Thử lại
      </button>
    </div>
    <p v-else-if="rasters.length === 0" class="text-gray-600">
      Chưa có raster nào. Hãy upload file .tif/.tiff.
    </p>
    <ul v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <li v-for="raster in rasters" :key="raster.id">
        <RasterCard :raster="raster" />
      </li>
    </ul>
  </main>
</template>
