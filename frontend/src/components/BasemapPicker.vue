<script setup lang="ts">
import { computed } from 'vue'
import { groupForPicker, type Basemap } from '../lib/basemaps'
import { BASEMAP_LOADING_MESSAGE } from '../lib/basemapMessages'

const props = defineProps<{
  catalog: Basemap[]
  selectedId: string
  loading: boolean
}>()
const emit = defineEmits<{ select: [id: string] }>()

const groups = computed(() => groupForPicker(props.catalog))

function onChange(event: Event): void {
  emit('select', (event.target as HTMLSelectElement).value)
}
</script>

<template>
  <div class="mt-3">
    <label for="basemap-select" class="block text-xs font-medium text-text">Bản đồ nền</label>
    <select
      id="basemap-select"
      :value="selectedId"
      class="mv-select mt-1 w-full rounded border border-border-strong bg-surface-raised px-2 py-1 text-sm"
      @change="onChange"
    >
      <optgroup label="Vector">
        <option v-for="b in groups.vector" :key="b.id" :value="b.id">{{ b.name }}</option>
      </optgroup>
      <optgroup label="Raster">
        <option v-for="b in groups.raster" :key="b.id" :value="b.id">{{ b.name }}</option>
      </optgroup>
      <option v-for="b in groups.none" :key="b.id" :value="b.id">{{ b.name }}</option>
    </select>
    <!-- Always in the DOM: a live region that is inserted together with its text is often not announced. -->
    <p role="status" class="mt-1 min-h-4 text-xs text-muted">{{ loading ? BASEMAP_LOADING_MESSAGE : '' }}</p>
  </div>
</template>
