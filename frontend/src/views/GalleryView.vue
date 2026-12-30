<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RasterCard from '../components/RasterCard.vue'
import UploadForm from '../components/UploadForm.vue'
import { listRasters, type RasterMetadata } from '../lib/api'

const rasters = ref<RasterMetadata[]>([])
const loading = ref(true)
const loadFailed = ref(false)

// Only the newest list request may update the screen: an older response that arrives late must not
// replace a newer one.
let latestLoad = 0

async function load() {
  const mine = ++latestLoad
  loading.value = true
  loadFailed.value = false
  try {
    const list = await listRasters()
    if (mine !== latestLoad) return
    rasters.value = list
  } catch {
    if (mine !== latestLoad) return
    loadFailed.value = true
  } finally {
    if (mine === latestLoad) loading.value = false
  }
}

function onUploaded(raster: RasterMetadata) {
  // While the list is still loading or failed to load, it does not contain (or will overwrite) the new
  // raster, so ask the server again: the upload is already saved and will be in the answer.
  if (loading.value || loadFailed.value) void load()
  else rasters.value.unshift(raster)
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
