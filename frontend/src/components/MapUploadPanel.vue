<script setup lang="ts">
import { ref } from 'vue'
import { UPLOAD_BUTTON_ID } from '../composables/useUpload'
import { MAP_UPLOAD_NOTE, UPLOAD_BUTTON_LABEL, UPLOAD_DROP_HINT, UPLOAD_INPUT_LABEL } from '../lib/uploadMessages'
import UiButton from './ui/UiButton.vue'

defineProps<{ busy: boolean }>()
// The panel only picks the file; MapView starts the upload (the same flow serves drag and drop).
const emit = defineEmits<{ pick: [file: File] }>()

const fileInput = ref<HTMLInputElement | null>(null)

function onChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // the same file can be picked again
  if (file) emit('pick', file)
}

/** Opens the file dialog; also used by the empty dataset list. */
function openPicker(): void {
  fileInput.value?.click()
}
defineExpose({ openPicker })
</script>

<template>
  <div class="mb-3 flex flex-col items-start gap-2 rounded-row border border-dashed border-border-strong p-3">
    <!-- The input is out of sight and out of the tab order, but keeps its label and id: scripts and screen readers find it. -->
    <label for="map-upload-file" class="sr-only">{{ UPLOAD_INPUT_LABEL }}</label>
    <input
      id="map-upload-file"
      ref="fileInput"
      type="file"
      accept=".tif,.tiff,.geojson,.json"
      :disabled="busy"
      tabindex="-1"
      aria-describedby="map-upload-note"
      class="sr-only"
      @change="onChange"
    />
    <UiButton :id="UPLOAD_BUTTON_ID" variant="primary" :disabled="busy" @click="openPicker">{{ UPLOAD_BUTTON_LABEL }}</UiButton>
    <p id="map-upload-note" class="text-xs text-muted">{{ MAP_UPLOAD_NOTE }}</p>
    <p class="text-xs text-text">{{ UPLOAD_DROP_HINT }}</p>
  </div>
</template>
