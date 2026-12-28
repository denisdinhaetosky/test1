<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, uploadRaster, type RasterMetadata } from '../lib/api'
import {
  FILE_OVER_LIMIT_MESSAGE,
  hasTiffExtension,
  isWithinUploadLimit,
  UPLOAD_FAILED_MESSAGE,
  UPLOAD_NOTE,
  uploadErrorMessage,
} from '../lib/uploadMessages'

const emit = defineEmits<{ uploaded: [raster: RasterMetadata] }>()

const uploading = ref(false)
const error = ref<string | null>(null)

async function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  error.value = null
  if (!hasTiffExtension(file.name)) {
    error.value = uploadErrorMessage('INVALID_FILE_TYPE')
    input.value = ''
    return
  }
  if (!isWithinUploadLimit(file.size)) {
    // Refused here, before any data is sent: a too-big file would otherwise upload for minutes first.
    error.value = FILE_OVER_LIMIT_MESSAGE
    input.value = ''
    return
  }

  uploading.value = true
  try {
    emit('uploaded', await uploadRaster(file))
  } catch (e) {
    error.value = e instanceof ApiError ? uploadErrorMessage(e.code) : UPLOAD_FAILED_MESSAGE
  } finally {
    uploading.value = false
    input.value = '' // allow selecting the same file again
  }
}
</script>

<template>
  <section class="mb-6">
    <label for="raster-file" class="mb-1 block text-sm font-medium">Upload TIFF / GeoTIFF</label>
    <input
      id="raster-file"
      type="file"
      accept=".tif,.tiff"
      :disabled="uploading"
      aria-describedby="raster-file-note"
      class="block w-full max-w-md text-sm file:mr-3 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-white disabled:cursor-not-allowed disabled:opacity-50"
      @change="onChange"
    />
    <p id="raster-file-note" class="mt-1 text-xs text-gray-600">{{ UPLOAD_NOTE }}</p>
    <p v-if="uploading" role="status" class="mt-2 text-sm text-gray-600">Đang upload và xử lý…</p>
    <p v-if="error" role="alert" class="mt-2 text-sm text-red-600">{{ error }}</p>
  </section>
</template>
