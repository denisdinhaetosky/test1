<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css'
import '../styles/inter.css'
import { CircleAlert, Moon, PanelLeftClose, PanelLeftOpen, Sun, Upload } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import AnalysisPanel from '../components/AnalysisPanel.vue'
import BasemapPicker from '../components/BasemapPicker.vue'
import SettingsPopover from '../components/SettingsPopover.vue'
import DatasetList from '../components/DatasetList.vue'
import DrawToolbar from '../components/DrawToolbar.vue'
import LayerPanel from '../components/LayerPanel.vue'
import ResultPopup from '../components/ResultPopup.vue'
import MapUploadPanel from '../components/MapUploadPanel.vue'
import UiIconButton from '../components/ui/UiIconButton.vue'
import UiPanel from '../components/ui/UiPanel.vue'
import UiTabs from '../components/ui/UiTabs.vue'
import UiToastRegion from '../components/ui/UiToastRegion.vue'
import { drawKey } from '../composables/drawKey'
import { pickKey } from '../composables/pickKey'
import { layersKey } from '../composables/layersKey'
import { toastsKey } from '../composables/toastsKey'
import { useDraw } from '../composables/useDraw'
import { usePickFeature } from '../composables/usePickFeature'
import { usePickResult } from '../composables/usePickResult'
import { useLayers } from '../composables/useLayers'
import { useRamps } from '../composables/useRamps'
import { useMapLibre } from '../composables/useMapLibre'
import { useCameraMotion } from '../composables/useCameraMotion'
import { useTheme } from '../composables/useTheme'
import { createToasts } from '../composables/useToasts'
import { useUpload, type UploadedDataset, type UploadOutcome } from '../composables/useUpload'
import { basemapErrorMessage } from '../lib/basemapMessages'
import { DRAFT_DISCARDED_MESSAGE } from '../lib/drawMessages'
import { dropErrorMessage, isFileDrag, pickDroppedFile } from '../lib/fileDrop'
import { layerIdOf } from '../lib/layerStack'
import { UPLOADED_AND_ADDED_MESSAGE, uploadedNotDisplayableMessage } from '../lib/mapReasonMessages'
import { DROP_OVERLAY_TEXT, DROP_OVERLAY_TITLE } from '../lib/uploadMessages'

const mapContainer = ref<HTMLElement | null>(null)
const { map, ready, catalog, basemapId, basemapLoading, basemapError, setBasemap } = useMapLibre(mapContainer)
// Before the composables that move the camera: they read the choice each time they do.
const cameraMotion = useCameraMotion()
const layersApi = useLayers(map, ready, { ramps: useRamps(), motion: cameraMotion.motion })
const { theme, toggleTheme } = useTheme()
const toasts = createToasts()
provide(layersKey, layersApi)
provide(toastsKey, toasts)
// After useLayers: when a basemap style loads the overlays come back first, then the drawn regions on top of them.
const draw = useDraw(map, ready, {
  stack: layersApi.layers,
  motion: cameraMotion.motion,
  onDraftDiscarded: () => toasts.show({ kind: 'info', title: DRAFT_DISCARDED_MESSAGE }),
})
provide(drawKey, draw)
// After useLayers and useDraw: the picked feature is drawn above the overlays and below the drawn regions.
provide(pickKey, usePickFeature(map, ready, layersApi, draw, { motion: cameraMotion.motion }))
// The popup of a click on a result layer (FE-35); it works only while no drawing or picking tool is on.
const pickResult = usePickResult(map, ready, layersApi, draw)

const datasets = ref<InstanceType<typeof DatasetList> | null>(null)
const uploadPanel = ref<InstanceType<typeof MapUploadPanel> | null>(null)
// The panel is only hidden when collapsed, so the upload in progress and the lists keep their state.
const panelOpen = ref(true)
const activeTab = ref('layer')
const basemapOpen = ref(false)
const tabs = computed(() => [
  { id: 'layer', label: 'Layer', badge: layersApi.layers.value.length },
  { id: 'dataset', label: 'Dataset' },
  { id: 'analysis', label: 'Phân tích' },
])
// The drawing tools belong to the Analysis tab: leaving it ends the tool and drops an unfinished polygon (spec §3 #14).
watch(activeTab, (tab, previous) => {
  if (previous === 'analysis' && tab !== 'analysis') draw.setMode('idle')
})
const tabsRef = ref<InstanceType<typeof UiTabs> | null>(null)
const basemapName = computed(() => catalog.find((b) => b.id === basemapId.value)?.name ?? '')
const themeLabel = computed(() => (theme.value === 'dark' ? 'Chuyển sang theme sáng' : 'Chuyển sang theme tối'))

/** Collapsing moves focus to the button that opens the panel again, and the other way round. */
function setPanelOpen(open: boolean): void {
  panelOpen.value = open
  void nextTick(() => document.getElementById(open ? 'mv-collapse-panel' : 'mv-open-panel')?.focus())
}

/** A new dataset goes onto the map and the view moves to it; a raster the map cannot show is only reported. */
function onUploaded(dataset: UploadedDataset): UploadOutcome {
  void datasets.value?.refresh()
  if (dataset.kind === 'vector') {
    layersApi.addVector(dataset.metadata)
    layersApi.zoomTo(layerIdOf('vector', dataset.metadata.id))
    return { kind: 'success', title: UPLOADED_AND_ADDED_MESSAGE }
  }
  const meta = dataset.metadata
  if (layersApi.addRaster(meta) === 'not-displayable') {
    return { kind: 'warning', title: uploadedNotDisplayableMessage(meta.mapReason?.code) }
  }
  layersApi.zoomTo(layerIdOf('raster', meta.id))
  return { kind: 'success', title: UPLOADED_AND_ADDED_MESSAGE }
}

function onUploadCanceled(): void {
  void datasets.value?.refresh()
}

// One upload flow for the Upload button and for dropping a file on the map.
const upload = useUpload({ toasts, onUploaded, onCanceledWhileProcessing: onUploadCanceled })

// Drag and drop. dragenter/dragleave also fire for every child element, so the overlay follows a counter.
const dragging = ref(false)
let dragDepth = 0

function endDrag(): void {
  dragDepth = 0
  dragging.value = false
}

function onDragEnter(event: DragEvent): void {
  if (!isFileDrag(event.dataTransfer?.types)) return
  dragDepth++
  dragging.value = true
}

function onDragOver(event: DragEvent): void {
  if (!isFileDrag(event.dataTransfer?.types)) return
  event.preventDefault() // without this the browser refuses the drop and would open the file in the tab
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
}

function onDragLeave(event: DragEvent): void {
  if (!isFileDrag(event.dataTransfer?.types)) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}

function onDrop(event: DragEvent): void {
  if (!isFileDrag(event.dataTransfer?.types)) return
  event.preventDefault()
  endDrag()
  const picked = pickDroppedFile(event.dataTransfer?.files, upload.busy.value)
  if ('file' in picked) {
    void upload.start(picked.file, { source: 'drop' })
    return
  }
  const message = dropErrorMessage(picked.error)
  if (message) toasts.show({ kind: 'error', title: message })
}

function onWindowKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && dragging.value) endDrag()
}

onMounted(() => window.addEventListener('keydown', onWindowKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onWindowKeydown))
</script>

<template>
  <div
    class="mv-root relative h-screen overflow-hidden text-text"
    :data-theme="theme"
    :data-panel="panelOpen ? 'open' : 'closed'"
    @dragenter="onDragEnter"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <UiPanel
      v-show="panelOpen"
      label="Bảng điều khiển"
      class="absolute top-3 left-3 z-20 max-h-[calc(100%-24px)] w-[var(--panel-w)]"
    >
      <div class="flex items-center gap-1 py-2.5 pr-2 pl-3.5">
        <h1 class="flex-1 text-base font-semibold tracking-tight">Map Viewer</h1>
        <SettingsPopover :motion="cameraMotion.motion.value" :panel-open="panelOpen" @update:motion="cameraMotion.setMotion" />
        <UiIconButton :label="themeLabel" :icon="theme === 'dark' ? Sun : Moon" @click="toggleTheme" />
        <UiIconButton id="mv-collapse-panel" label="Thu gọn panel" :icon="PanelLeftClose" @click="setPanelOpen(false)" />
      </div>
      <UiTabs ref="tabsRef" v-model="activeTab" :tabs="tabs" label="Khu vực của panel" id-prefix="mv">
        <template #layer>
          <div class="px-3 pt-1 pb-3">
            <LayerPanel
              :basemap-name="basemapName"
              @open-dataset-tab="tabsRef?.select('dataset', true)"
              @change-basemap="basemapOpen = true"
            />
          </div>
        </template>
        <template #dataset>
          <div class="px-3 pt-2 pb-3">
            <section aria-labelledby="panel-upload">
              <h2 id="panel-upload" class="sr-only">Upload</h2>
              <MapUploadPanel ref="uploadPanel" :busy="upload.busy.value" @pick="upload.start($event, { source: 'button' })" />
            </section>
            <DatasetList ref="datasets" @upload="uploadPanel?.openPicker()" />
          </div>
        </template>
        <template #analysis>
          <AnalysisPanel @open-dataset-tab="tabsRef?.select('dataset', true)" />
        </template>
      </UiTabs>
      <footer class="border-t border-border px-3.5 py-2 text-xs">
        <RouterLink :to="{ name: 'gallery' }" class="text-muted hover:text-text hover:underline">
          Raster Viewer (legacy)
        </RouterLink>
      </footer>
    </UiPanel>

    <div v-show="!panelOpen" class="mv-float absolute top-3 left-3 z-20 rounded-[12px] p-1">
      <UiIconButton id="mv-open-panel" label="Mở panel" :icon="PanelLeftOpen" tooltip-align="start" @click="setPanelOpen(true)" />
    </div>

    <DrawToolbar v-if="activeTab === 'analysis'" />

    <BasemapPicker v-model:open="basemapOpen" :catalog="catalog" :selected-id="basemapId" :loading="basemapLoading" @select="setBasemap" />

    <!-- After the panel and the Basemap button in the DOM, so Tab reaches the panel first (spec §9); the map and its
         MapLibre controls follow. Painted below them: the panel, button, banner and toasts have a z-index.
         maplibre-gl.css sets position: relative on the map element, so the sizing wrapper is separate. -->
    <div class="absolute inset-0">
      <div ref="mapContainer" class="h-full w-full" aria-label="Bản đồ" />
    </div>

    <ResultPopup :api="pickResult" />

    <!-- Centred in the map area to the right of the panel (the whole window when the panel is collapsed). -->
    <p
      v-if="basemapError"
      role="alert"
      class="mv-float absolute top-3 left-[calc(var(--mapl)+(100%-var(--mapl)-190px)/2)] z-[18] flex max-w-[460px] -translate-x-1/2 items-start gap-2.5 rounded-[12px] border-danger px-3.5 py-2.5 text-sm max-[1023px]:max-w-[340px]"
    >
      <CircleAlert :size="18" aria-hidden="true" class="mt-0.5 shrink-0 text-danger" />
      <span>{{ basemapErrorMessage(basemapError) }}</span>
    </p>

    <!-- Shown while a file is dragged over the window. Purely visual: the drop itself is handled on the root. -->
    <div v-if="dragging" aria-hidden="true" class="pointer-events-none absolute inset-0 z-50 bg-surface/60 p-3">
      <div class="grid h-full place-items-center rounded-[18px] border-2 border-dashed border-accent bg-surface/55">
        <div class="mv-float flex flex-col items-center gap-2 rounded-panel px-7 py-5 text-center">
          <Upload :size="32" class="text-accent" />
          <b class="text-lg">{{ DROP_OVERLAY_TITLE }}</b>
          <p class="text-muted">{{ DROP_OVERLAY_TEXT }}</p>
        </div>
      </div>
    </div>

    <UiToastRegion
      :api="toasts"
      class="absolute bottom-[52px] left-[calc(var(--mapl)+(100%-var(--mapl))/2)] z-40 w-[420px] max-w-[calc(100%-24px)] -translate-x-1/2"
    />
  </div>
</template>
