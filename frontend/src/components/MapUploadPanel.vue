<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { ApiError, type RasterMetadata, type VectorMetadata } from '../lib/api'
import {
  checkFileBeforeUpload,
  classifyFile,
  MAP_UPLOAD_NOTE,
  UPLOAD_FAILED_MESSAGE,
  uploadErrorMessage,
} from '../lib/uploadMessages'
import { progressPercent, uploadingLabel } from '../lib/uploadProgress'
import { uploadRasterWithProgress, uploadVectorWithProgress, type UploadProgress } from '../lib/uploadRequest'

export type UploadedDataset =
  | { kind: 'raster'; metadata: RasterMetadata }
  | { kind: 'vector'; metadata: VectorMetadata }

// `started`: a file was picked, so the result of the previous upload is out of date. `canceled`: the user canceled while
// the server was working, so the dataset may still appear.
const emit = defineEmits<{ uploaded: [dataset: UploadedDataset]; canceled: []; started: [] }>()

type State = 'idle' | 'uploading' | 'processing' | 'success' | 'error' | 'canceled'

const state = ref<State>('idle')
const filename = ref('')
const progress = ref<UploadProgress>({ phase: 'uploading', loaded: 0, total: 0 })
const message = ref('')
// Changes on every error so the alert is a new element and is read again, also for the same text twice.
const errorKey = ref(0)
const fileInput = ref<HTMLInputElement | null>(null)
const cancelButton = ref<HTMLButtonElement | null>(null)
let controller: AbortController | null = null

const busy = computed(() => state.value === 'uploading' || state.value === 'processing')
const percent = computed(() => progressPercent(progress.value.loaded, progress.value.total))
const statusText = computed(() => {
  if (state.value === 'uploading') return uploadingLabel(progress.value.loaded, progress.value.total)
  if (state.value === 'processing') return 'Đang xử lý trên máy chủ…'
  if (state.value === 'success') return `Đã tải lên ${filename.value}.`
  if (state.value === 'canceled') return message.value
  return ''
})
// What a screen reader is told. The byte count changes with every progress event, so it is not announced.
const announcement = computed(() => {
  if (state.value === 'uploading') return 'Đang tải lên.'
  return state.value === 'error' ? '' : statusText.value
})

function fail(text: string) {
  state.value = 'error'
  message.value = text
  errorKey.value++
}

async function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // the same file can be picked again
  if (!file || busy.value) return

  filename.value = file.name
  emit('started')
  const problem = checkFileBeforeUpload(file)
  if (problem) {
    // Refused here, before any data is sent.
    fail(problem)
    return
  }

  const kind = classifyFile(file.name)!
  controller = new AbortController()
  progress.value = { phase: 'uploading', loaded: 0, total: file.size }
  state.value = 'uploading'
  // The input is disabled now and loses focus; the keyboard user's next action is Cancel.
  void nextTick(() => cancelButton.value?.focus())
  const options = {
    signal: controller.signal,
    onProgress: (p: UploadProgress) => {
      progress.value = p
      state.value = p.phase
    },
  }
  try {
    if (kind === 'raster') emit('uploaded', { kind, metadata: await uploadRasterWithProgress(file, options) })
    else emit('uploaded', { kind, metadata: await uploadVectorWithProgress(file, options) })
    state.value = 'success'
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      // Canceled while the server was working: it may still finish and keep the dataset.
      state.value = 'canceled'
      const processing = progress.value.phase === 'processing'
      message.value = processing
        ? 'Đã hủy. Nếu máy chủ đã nhận đủ file, dataset vẫn có thể xuất hiện trong danh sách.'
        : 'Đã hủy tải lên.'
      if (processing) emit('canceled')
    } else {
      fail(e instanceof ApiError ? uploadErrorMessage(e.code) : UPLOAD_FAILED_MESSAGE)
    }
  } finally {
    controller = null
    // The Cancel button is about to go and the input to be enabled again: give focus back to the input, unless
    // the user moved it elsewhere (the map, a link) while waiting. The DOM has not been updated yet here, so
    // focus is still on the button, or on body where the disabled input dropped it.
    const active = document.activeElement
    if (!active || active === document.body || active === cancelButton.value) {
      void nextTick(() => fileInput.value?.focus())
    }
  }
}

function cancel() {
  controller?.abort()
}

onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div>
    <label for="map-upload-file" class="mb-1 block text-sm font-medium">Tải GeoTIFF hoặc GeoJSON</label>
    <input
      id="map-upload-file"
      ref="fileInput"
      type="file"
      accept=".tif,.tiff,.geojson,.json"
      :disabled="busy"
      aria-describedby="map-upload-note"
      class="block w-full text-sm file:mr-3 file:rounded file:border-0 file:bg-accent-solid file:px-3 file:py-1.5 file:text-on-accent disabled:cursor-not-allowed disabled:opacity-50"
      @change="onChange"
    />
    <p id="map-upload-note" class="mt-1 text-xs text-muted">{{ MAP_UPLOAD_NOTE }}</p>

    <div v-if="busy" class="mt-3">
      <p class="mb-1 truncate text-sm font-medium" :title="filename">{{ filename }}</p>
      <div
        role="progressbar"
        aria-label="Tiến độ tải lên"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="state === 'uploading' && percent !== null ? percent : undefined"
        :aria-valuetext="state === 'processing' ? 'Đang xử lý trên máy chủ' : statusText"
        class="h-2 w-full overflow-hidden rounded bg-border-strong"
      >
        <div
          v-if="state === 'uploading'"
          class="h-full bg-accent transition-[width]"
          :style="{ width: `${percent ?? 0}%` }"
        />
        <div v-else class="h-full w-1/3 animate-pulse rounded bg-accent" />
      </div>
      <button
        ref="cancelButton"
        type="button"
        class="mt-2 rounded border border-border-strong px-3 py-1 text-sm hover:bg-surface-raised"
        @click="cancel"
      >
        Hủy
      </button>
    </div>

    <p v-if="state !== 'error'" class="mt-2 text-sm text-text" aria-hidden="true">{{ statusText }}</p>
    <p class="sr-only" aria-live="polite">{{ announcement }}</p>
    <p v-if="state === 'error'" :key="errorKey" role="alert" class="mt-2 text-sm text-danger">{{ message }}</p>
  </div>
</template>
