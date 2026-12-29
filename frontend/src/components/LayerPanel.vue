<script setup lang="ts">
import { inject, nextTick, ref } from 'vue'
import { layersKey } from '../composables/layersKey'
import type { LogicalLayer } from '../lib/layerStack'

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('LayerPanel needs the layer state provided by MapView.')
const { layers } = layersApi

const heading = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)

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
    // The layer that took its place (the next one down), else the last one, else the heading of the list.
    const next = layers.value[Math.min(index, layers.value.length - 1)]
    ;(next ? control(next.id, 'visible') : heading.value)?.focus()
  })
}

function onOpacity(layer: LogicalLayer, event: Event): void {
  layersApi!.setOpacity(layer.id, Number((event.target as HTMLInputElement).value) / 100)
}

function percent(layer: LogicalLayer): number {
  return Math.round(layer.opacity * 100)
}

const BUTTON = 'rounded border border-gray-400 px-2 py-0.5 text-xs hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'
</script>

<template>
  <section class="mt-4" aria-labelledby="panel-layers">
    <h2 id="panel-layers" ref="heading" tabindex="-1" class="text-sm font-semibold text-gray-700">Layer</h2>

    <p v-if="layers.length === 0" class="mt-1 text-sm text-gray-500">
      Chưa có layer. Chọn dataset ở trên để thêm vào bản đồ.
    </p>

    <template v-else>
      <ul ref="list" class="mt-1 max-h-96 divide-y divide-gray-200 overflow-y-auto rounded border border-gray-200">
        <li v-for="(layer, index) in layers" :key="layer.id" class="p-2">
          <div class="flex items-center gap-2">
            <span
              v-if="layer.kind === 'vector'"
              class="inline-block h-3 w-3 shrink-0 rounded-sm border border-gray-400"
              :style="{ backgroundColor: layer.color }"
              aria-hidden="true"
            />
            <p class="min-w-0 flex-1 truncate text-sm font-medium" :title="layer.name">{{ layer.name }}</p>
            <span class="shrink-0 rounded bg-gray-100 px-1 text-xs font-medium text-gray-700">{{
              layer.kind === 'raster' ? 'Raster' : 'Vector'
            }}</span>
          </div>
          <p v-if="layer.error" class="mt-1 text-xs text-red-600">{{ layer.error }}</p>

          <div class="mt-1 flex items-center gap-2 text-xs">
            <label class="flex items-center gap-1">
              <input
                type="checkbox"
                :checked="layer.visible"
                :data-layer="layer.id"
                data-control="visible"
                @change="layersApi.setVisible(layer.id, ($event.target as HTMLInputElement).checked)"
              />
              Hiện
              <span class="sr-only">layer {{ layer.name }}</span>
            </label>
            <label class="flex min-w-0 flex-1 items-center gap-1">
              <span class="shrink-0">Độ đục<span class="sr-only"> của {{ layer.name }}</span></span>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                :value="percent(layer)"
                class="min-w-0 flex-1"
                @input="onOpacity(layer, $event)"
              />
              <output class="w-9 shrink-0 text-right tabular-nums">{{ percent(layer) }}%</output>
            </label>
          </div>

          <div class="mt-1 flex flex-wrap gap-1">
            <button
              type="button"
              :class="BUTTON"
              :disabled="index === 0"
              :aria-label="`Đưa layer ${layer.name} lên trên`"
              :data-layer="layer.id"
              data-control="up"
              @click="move(layer, 'up')"
            >
              Lên
            </button>
            <button
              type="button"
              :class="BUTTON"
              :disabled="index === layers.length - 1"
              :aria-label="`Đưa layer ${layer.name} xuống dưới`"
              :data-layer="layer.id"
              data-control="down"
              @click="move(layer, 'down')"
            >
              Xuống
            </button>
            <button
              type="button"
              :class="BUTTON"
              :aria-label="`Zoom tới layer ${layer.name}`"
              @click="layersApi.zoomTo(layer.id)"
            >
              Zoom tới
            </button>
            <button
              type="button"
              :class="BUTTON"
              :aria-label="`Gỡ layer ${layer.name} khỏi bản đồ`"
              @click="removeLayer(layer)"
            >
              Gỡ khỏi bản đồ
            </button>
          </div>
        </li>
      </ul>
      <p class="mt-1 text-xs text-gray-500">Bản đồ nền luôn ở dưới cùng.</p>
    </template>
    <!-- The basemap is always below every layer, so its picker closes the Layer section (CR-05). -->
    <slot />
  </section>
</template>
