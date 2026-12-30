<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { layersKey } from '../composables/layersKey'
import { listRasters, listVectors } from '../lib/api'
import { datasetInfo, datasetLayerId, mergeDatasets, type DatasetItem } from '../lib/datasets'
import { mapReasonMessage } from '../lib/mapReasonMessages'

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('DatasetList needs the layer state provided by MapView.')

type Status = 'loading' | 'ready' | 'error'

const status = ref<Status>('loading')
const items = ref<DatasetItem[]>([])
let controller: AbortController | null = null

const addedIds = computed(() => new Set(layersApi.layers.value.map((l) => l.id)))

/** (Re)loads rasters and vectors together. The list on screen stays while a refresh runs; a newer call wins. */
async function refresh(): Promise<void> {
  controller?.abort()
  const mine = new AbortController()
  controller = mine
  if (items.value.length === 0) status.value = 'loading'
  try {
    const [rasters, vectors] = await Promise.all([listRasters(mine.signal), listVectors(mine.signal)])
    if (controller !== mine) return
    items.value = mergeDatasets(rasters, vectors)
    status.value = 'ready'
  } catch (e) {
    if (controller !== mine || (e instanceof DOMException && e.name === 'AbortError')) return
    status.value = 'error'
  }
}

function isAdded(item: DatasetItem): boolean {
  return addedIds.value.has(datasetLayerId(item))
}

function add(item: DatasetItem): void {
  if (isAdded(item) || (item.kind === 'raster' && !item.meta.mapDisplayable)) return
  const result = item.kind === 'raster' ? layersApi!.addRaster(item.meta) : layersApi!.addVector(item.meta)
  if (result === 'added') layersApi!.zoomTo(datasetLayerId(item))
}

onMounted(refresh)
onBeforeUnmount(() => controller?.abort())
defineExpose({ refresh })
</script>

<template>
  <section class="mt-4" aria-labelledby="panel-datasets">
    <h2 id="panel-datasets" class="text-sm font-semibold text-text">Dataset đã lưu</h2>

    <p v-if="status === 'loading'" class="mt-1 text-sm text-muted" role="status">Đang tải…</p>

    <div v-else-if="status === 'error'" class="mt-1">
      <p role="alert" class="text-sm text-danger">Không tải được danh sách.</p>
      <button
        type="button"
        class="mt-1 rounded border border-border-strong px-3 py-1 text-sm hover:bg-surface-raised"
        @click="refresh"
      >
        Thử lại
      </button>
    </div>

    <p v-else-if="items.length === 0" class="mt-1 text-sm text-muted">
      Chưa có dataset. Hãy tải lên một GeoTIFF hoặc GeoJSON.
    </p>

    <ul v-else class="mt-1 divide-y divide-border rounded border border-border">
      <li v-for="item in items" :key="`${item.kind}-${item.meta.id}`" class="p-2">
        <div class="flex items-start gap-2">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium" :title="item.meta.filename">{{ item.meta.filename }}</p>
            <p class="truncate text-xs text-muted" :title="datasetInfo(item)">
              <span class="mr-1 rounded bg-surface-raised-strong px-1 font-medium text-text">{{
                item.kind === 'raster' ? 'Raster' : 'Vector'
              }}</span
              >{{ datasetInfo(item) }}
            </p>
          </div>
          <!-- A raster that cannot go on the map gets a real disabled button (it is never the focus target).
               "Đã thêm" uses aria-disabled instead: the button the keyboard user just pressed keeps focus. -->
          <button
            v-if="item.kind === 'raster' && !item.meta.mapDisplayable"
            type="button"
            disabled
            class="shrink-0 cursor-not-allowed rounded border border-border-strong px-2 py-1 text-xs text-muted"
          >
            Không thêm được
          </button>
          <button
            v-else
            type="button"
            :aria-disabled="isAdded(item)"
            :aria-label="isAdded(item) ? `${item.meta.filename}: đã thêm vào bản đồ` : `Thêm ${item.meta.filename} vào bản đồ`"
            class="shrink-0 rounded border px-2 py-1 text-xs"
            :class="
              isAdded(item)
                ? 'cursor-default border-border-strong text-muted'
                : 'border-accent text-accent hover:bg-surface-raised'
            "
            @click="add(item)"
          >
            {{ isAdded(item) ? 'Đã thêm' : 'Thêm vào bản đồ' }}
          </button>
        </div>
        <p v-if="item.kind === 'raster' && !item.meta.mapDisplayable" class="mt-1 text-xs text-muted">
          {{ mapReasonMessage(item.meta.mapReason?.code) }}
        </p>
      </li>
    </ul>
  </section>
</template>
