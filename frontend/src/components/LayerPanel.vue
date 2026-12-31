<script setup lang="ts">
import { ChevronDown, ChevronUp, CircleAlert, Eye, EyeOff, Image as ImageIcon, Layers, Locate, Trash2 } from '@lucide/vue'
import { inject, nextTick, ref, watch } from 'vue'
import { layersKey } from '../composables/layersKey'
import { useRamps } from '../composables/useRamps'
import type { LogicalLayer } from '../lib/layerStack'
import { rampStops } from '../lib/resultLayer'
import { gradientOf, subtitleOf } from '../lib/resultView'
import RasterStylePanel from './RasterStylePanel.vue'
import ResultBlock from './ResultBlock.vue'
import ResultStylePanel from './ResultStylePanel.vue'
import VectorStylePanel from './VectorStylePanel.vue'
import UiButton from './ui/UiButton.vue'
import UiIconButton from './ui/UiIconButton.vue'
import UiMenu from './ui/UiMenu.vue'
import UiSlider from './ui/UiSlider.vue'

defineProps<{
  /** Name of the current basemap, shown on the fixed last row. */
  basemapName: string
}>()
const emit = defineEmits<{ 'open-dataset-tab': []; 'change-basemap': [] }>()

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('LayerPanel needs the layer state provided by MapView.')
const { layers } = layersApi
const ramps = useRamps()

/** Where focus goes when the last layer is removed: the empty-state message that replaces the list. */
const emptyState = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)

// Rows opened to show Opacity (and later the Style block). Kept by layer id, so a move does not close a row.
const expanded = ref(new Set<string>())

function toggleExpanded(id: string): void {
  const next = new Set(expanded.value)
  if (!next.delete(id)) next.add(id)
  expanded.value = next
}

watch(layers, (current) => {
  // Forget rows of layers that were removed.
  const ids = new Set(current.map((l) => l.id))
  if ([...expanded.value].some((id) => !ids.has(id))) {
    expanded.value = new Set([...expanded.value].filter((id) => ids.has(id)))
  }
})

type Control = 'up' | 'down' | 'visible'

function control(layerId: string, name: Control): HTMLElement | null {
  return list.value?.querySelector<HTMLElement>(`[data-layer="${layerId}"][data-control="${name}"]`) ?? null
}

/** Focus the control that was used; if it is now disabled (the layer reached an end), the opposite one. */
function focusAfterMove(layerId: string, used: 'up' | 'down'): void {
  void nextTick(() => {
    const preferred = control(layerId, used) as HTMLButtonElement | null
    const other = control(layerId, used === 'up' ? 'down' : 'up') as HTMLButtonElement | null
    ;(preferred && !preferred.disabled ? preferred : other && !other.disabled ? other : control(layerId, 'visible'))?.focus()
  })
}

function move(layer: LogicalLayer, direction: 'up' | 'down'): void {
  if (direction === 'up') layersApi!.moveUp(layer.id)
  else layersApi!.moveDown(layer.id)
  // Vue moves the list item in the DOM, which makes the browser drop focus: put it back.
  focusAfterMove(layer.id, direction)
}

function removeLayer(layer: LogicalLayer): void {
  const index = layers.value.findIndex((l) => l.id === layer.id)
  layersApi!.remove(layer.id)
  void nextTick(() => {
    // The layer that took its place (the next one down), else the last one, else the empty-state message.
    const next = layers.value[Math.min(index, layers.value.length - 1)]
    ;(next ? control(next.id, 'visible') : emptyState.value)?.focus()
  })
}

function onMenu(layer: LogicalLayer, id: string): void {
  if (id === 'zoom') layersApi!.zoomTo(layer.id)
  else if (id === 'remove') removeLayer(layer)
}

function menuItems(layer: LogicalLayer) {
  return [
    { id: 'zoom', label: `Zoom tới layer ${layer.name}`, icon: Locate },
    { id: 'remove', label: `Gỡ layer ${layer.name} khỏi bản đồ`, icon: Trash2, danger: true },
  ]
}

/** Colour strip of a result layer row: the ramp in use. */
const rampStrip = (layer: LogicalLayer) => gradientOf(rampStops(layer.resultStyle?.rampId ?? '', ramps.value))
const subtitle = (layer: LogicalLayer) =>
  layer.result ? subtitleOf(layer.result.properties) : layer.kind === 'raster' ? 'Raster' : 'Vector'

const percent = (layer: LogicalLayer) => Math.round(layer.opacity * 100)
const bodyId = (layer: LogicalLayer) => `layer-body-${layer.id}`

</script>

<template>
  <section aria-labelledby="panel-layers">
    <!-- The tab already says "Layer"; the heading stays for screen readers. -->
    <h2 id="panel-layers" class="sr-only">Layer</h2>

    <div v-if="layers.length === 0" ref="emptyState" tabindex="-1" class="flex flex-col items-center gap-2.5 px-4 pt-6 pb-5 text-center text-muted">
      <span class="grid size-11 place-items-center rounded-xl bg-surface-raised">
        <Layers :size="22" aria-hidden="true" />
      </span>
      <p class="max-w-60">Chưa có layer. Thêm dataset từ tab Dataset.</p>
      <UiButton variant="secondary" @click="emit('open-dataset-tab')">Mở tab Dataset</UiButton>
    </div>

    <ul v-else ref="list" class="flex flex-col gap-0.5">
      <li
        v-for="(layer, index) in layers"
        :key="layer.id"
        :class="['rounded-row', expanded.has(layer.id) ? 'bg-surface-raised' : '']"
      >
        <div
          :class="[
            'flex min-h-11 items-center gap-1 rounded-row p-1',
            expanded.has(layer.id) ? '' : 'hover:bg-surface-raised',
          ]"
        >
          <UiIconButton
            :label="`Hiện layer ${layer.name}`"
            :icon="layer.visible ? Eye : EyeOff"
            :pressed="layer.visible"
            size="sm"
            tooltip-align="start"
            :data-layer="layer.id"
            data-control="visible"
            @click="layersApi.setVisible(layer.id, !layer.visible)"
          />
          <span :class="['grid w-5 shrink-0 place-items-center', layer.visible ? '' : 'opacity-50']" aria-hidden="true">
            <span
              v-if="layer.result"
              class="inline-block h-2.5 w-5 rounded-[3px] ring-1 ring-text/30 ring-inset"
              :style="{ background: rampStrip(layer) }"
            />
            <span
              v-else-if="layer.kind === 'vector'"
              class="inline-block size-3.5 rounded-sm ring-1 ring-text/30 ring-inset"
              :style="{ backgroundColor: layer.color }"
            />
            <ImageIcon v-else :size="16" />
          </span>
          <button
            type="button"
            class="flex min-w-0 flex-1 flex-col rounded-control px-1 py-0.5 text-left"
            :aria-expanded="expanded.has(layer.id)"
            :aria-controls="bodyId(layer)"
            @click="toggleExpanded(layer.id)"
          >
            <span :class="['truncate', layer.visible ? 'font-medium' : 'text-muted']" :title="layer.name">{{ layer.name }}</span>
            <span class="text-xs text-muted">{{ subtitle(layer) }}</span>
          </button>
          <UiIconButton
            :label="`Đưa layer ${layer.name} lên trên`"
            :icon="ChevronUp"
            size="sm"
            :disabled="index === 0"
            :data-layer="layer.id"
            data-control="up"
            @click="move(layer, 'up')"
          />
          <UiIconButton
            :label="`Đưa layer ${layer.name} xuống dưới`"
            :icon="ChevronDown"
            size="sm"
            :disabled="index === layers.length - 1"
            :data-layer="layer.id"
            data-control="down"
            @click="move(layer, 'down')"
          />
          <UiMenu :label="`Tùy chọn layer ${layer.name}`" :items="menuItems(layer)" @select="onMenu(layer, $event)" />
        </div>

        <p v-if="layer.error" class="flex items-start gap-1.5 pr-3 pb-2 pl-[42px] text-[13px] text-danger">
          <CircleAlert :size="15" aria-hidden="true" class="mt-0.5 shrink-0" />
          {{ layer.error }}
        </p>

        <div v-if="expanded.has(layer.id)" :id="bodyId(layer)" class="flex flex-col gap-2.5 pr-3 pb-3 pl-9">
          <div class="grid grid-cols-[56px_1fr_40px] items-center gap-2">
            <span class="text-[13px] text-muted">Opacity</span>
            <UiSlider
              :model-value="percent(layer)"
              :min="0"
              :max="100"
              :step="5"
              :label="`Opacity của ${layer.name}`"
              @update:model-value="layersApi.setOpacity(layer.id, $event / 100)"
            />
            <output class="text-right text-[13px]">{{ percent(layer) }}%</output>
          </div>
          <ResultBlock v-if="layer.result" :layer="layer" />
          <ResultStylePanel v-if="layer.result && layer.resultStyle" :layer="layer" />
          <VectorStylePanel v-if="layer.kind === 'vector' && layer.vectorStyle" :layer="layer" />
          <RasterStylePanel v-if="layer.kind === 'raster' && layer.style && layersApi.metaOf(layer.id)" :layer="layer" :meta="layersApi.metaOf(layer.id)!" />
        </div>
      </li>
    </ul>

    <!-- The basemap is always below every layer, so its row closes the list (CR-05). -->
    <div class="mt-2 flex items-center gap-2 border-t border-border py-1.5 pr-1 pl-2 text-[13px]">
      <span class="min-w-0 flex-1 truncate">
        <span class="text-muted">Basemap: </span><span class="font-medium">{{ basemapName }}</span>
      </span>
      <!-- data-basemap-opener: the popover does not treat a click on this button as a click outside. -->
      <UiButton variant="ghost" size="sm" data-basemap-opener @click="emit('change-basemap')">Đổi basemap</UiButton>
    </div>
  </section>
</template>
