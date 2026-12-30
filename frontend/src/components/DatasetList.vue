<script setup lang="ts">
import { CircleAlert, Check, Database, LoaderCircle, Plus, TriangleAlert } from '@lucide/vue'
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { layersKey } from '../composables/layersKey'
import { listRasters, listVectors } from '../lib/api'
import { datasetInfo, datasetLayerId, mergeDatasets, type DatasetItem } from '../lib/datasets'
import { mapReasonMessage } from '../lib/mapReasonMessages'
import { UPLOAD_BUTTON_LABEL } from '../lib/uploadMessages'
import UiBadge from './ui/UiBadge.vue'
import UiButton from './ui/UiButton.vue'
import UiIconButton from './ui/UiIconButton.vue'

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('DatasetList needs the layer state provided by MapView.')

// The empty list offers the same Upload button as the top of the tab.
const emit = defineEmits<{ upload: [] }>()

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

function addLabel(item: DatasetItem): string {
  return isAdded(item) ? `${item.meta.filename}: đã thêm vào bản đồ` : `Thêm ${item.meta.filename} vào bản đồ`
}

function add(item: DatasetItem): void {
  if (isAdded(item) || (item.kind === 'raster' && !item.meta.mapDisplayable)) return
  const result = item.kind === 'raster' ? layersApi!.addRaster(item.meta) : layersApi!.addVector(item.meta)
  if (result === 'added') layersApi!.zoomTo(datasetLayerId(item))
}

function cannotShow(item: DatasetItem): boolean {
  return item.kind === 'raster' && !item.meta.mapDisplayable
}

onMounted(refresh)
onBeforeUnmount(() => controller?.abort())
defineExpose({ refresh })
</script>

<template>
  <section aria-labelledby="panel-datasets">
    <h2 id="panel-datasets" class="sr-only">Dataset đã lưu</h2>

    <!-- Always in the DOM so the text is announced when it appears. -->
    <p role="status" :class="status === 'loading' ? 'flex items-center gap-1.5 px-2 py-1.5 text-[13px] text-muted' : 'sr-only'">
      <template v-if="status === 'loading'">
        <LoaderCircle :size="14" aria-hidden="true" class="motion-safe:animate-spin" />Đang tải…
      </template>
    </p>

    <div v-if="status === 'loading'" aria-hidden="true" class="flex flex-col gap-1">
      <div v-for="n in 3" :key="n" class="h-[52px] animate-pulse rounded-row bg-surface-raised-strong motion-reduce:animate-none" />
    </div>

    <div v-else-if="status === 'error'" class="flex flex-col items-start gap-2 px-2 py-3">
      <p role="alert" class="flex items-start gap-1.5 text-sm text-danger">
        <CircleAlert :size="16" aria-hidden="true" class="mt-0.5 shrink-0" />Không tải được danh sách.
      </p>
      <UiButton @click="refresh">Thử lại</UiButton>
    </div>

    <div v-else-if="items.length === 0" class="flex flex-col items-center gap-2.5 px-4 pt-4 pb-3 text-center text-muted">
      <span class="grid size-11 place-items-center rounded-xl bg-surface-raised">
        <Database :size="22" aria-hidden="true" />
      </span>
      <p>Chưa có dataset.</p>
      <UiButton variant="primary" @click="emit('upload')">{{ UPLOAD_BUTTON_LABEL }}</UiButton>
    </div>

    <ul v-else class="flex flex-col gap-0.5">
      <li
        v-for="item in items"
        :key="`${item.kind}-${item.meta.id}`"
        class="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-0.5 rounded-row py-2 pr-1 pl-2 hover:bg-surface-raised"
      >
        <div class="flex min-w-0 items-center gap-2">
          <UiBadge :variant="item.kind === 'raster' ? 'neutral' : 'accent'">{{ item.kind === 'raster' ? 'Raster' : 'Vector' }}</UiBadge>
          <span class="truncate font-medium" :title="item.meta.filename">{{ item.meta.filename }}</span>
        </div>
        <!-- A raster that cannot go on the map gets a real disabled button (it is never the focus target).
             The add button turns into "đã thêm" in place and uses aria-disabled: the button the keyboard user
             just pressed keeps focus. -->
        <span class="col-start-2 row-span-2 row-start-1">
          <UiButton v-if="cannotShow(item)" size="sm" disabled>Không thêm được</UiButton>
          <UiIconButton
            v-else
            :label="addLabel(item)"
            :icon="isAdded(item) ? Check : Plus"
            :aria-disabled="isAdded(item)"
            :class="isAdded(item) ? 'text-success' : ''"
            @click="add(item)"
          />
        </span>
        <span class="truncate text-xs text-muted" :title="datasetInfo(item)">{{ datasetInfo(item) }}</span>
        <p v-if="item.kind === 'raster' && !item.meta.mapDisplayable" class="col-span-2 mt-0.5 flex gap-1.5 text-xs text-warning">
          <TriangleAlert :size="14" aria-hidden="true" class="mt-px shrink-0" />
          <span>{{ mapReasonMessage(item.meta.mapReason?.code) }}</span>
        </p>
      </li>
    </ul>
  </section>
</template>
