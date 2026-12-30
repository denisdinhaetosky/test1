<script setup lang="ts">
import { Check } from '@lucide/vue'
import { computed, inject } from 'vue'
import { layersKey } from '../composables/layersKey'
import type { LogicalLayer } from '../lib/layerStack'
import {
  defaultVectorStyle,
  isDefaultVectorStyle,
  POINT_STROKE_COLOR,
  styleControlsFor,
  VECTOR_FILL_OPACITY,
  VECTOR_LINE_WIDTH,
  VECTOR_PALETTE,
  VECTOR_POINT_RADIUS,
  type VectorStyle,
} from '../lib/vectorStyle'
import {
  colorName,
  CUSTOM_COLOR_TEXT,
  formatFillOpacity,
  formatLineWidth,
  formatPointRadius,
  VECTOR_FIELD_LABELS,
  VECTOR_RESTORE_LABEL,
  VECTOR_STYLE_TITLE,
  vectorAriaLabels,
} from '../lib/vectorStyleMessages'
import UiButton from './ui/UiButton.vue'
import UiSlider from './ui/UiSlider.vue'

const props = defineProps<{ layer: LogicalLayer }>()

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('VectorStylePanel needs the layer state provided by MapView.')

const style = computed<VectorStyle>(() => props.layer.vectorStyle ?? defaultVectorStyle(props.layer.color ?? VECTOR_PALETTE[0].color))
const labels = computed(() => vectorAriaLabels(props.layer.name))
const controls = computed(() => styleControlsFor(props.layer.geometryTypes ?? []))
const isDefault = computed(() => isDefaultVectorStyle(style.value, props.layer.defaultColor ?? style.value.color))
const isCustomColor = computed(() => !VECTOR_PALETTE.some((p) => p.color === style.value.color))

const change = (patch: Partial<VectorStyle>) => layersApi!.setVectorStyle(props.layer.id, patch)
const restore = () => layersApi!.resetVectorStyle(props.layer.id)
const onCustom = (event: Event) => change({ color: (event.target as HTMLInputElement).value })
</script>

<template>
  <div class="flex flex-col gap-2 border-t border-border pt-2.5">
    <div class="text-xs font-semibold tracking-wide text-muted uppercase">{{ VECTOR_STYLE_TITLE }}</div>

    <div class="grid grid-cols-[56px_1fr] items-start gap-x-2 gap-y-2">
      <span class="pt-1 text-[13px] text-muted">{{ VECTOR_FIELD_LABELS.color }}</span>
      <div class="flex flex-col gap-2">
        <div role="radiogroup" :aria-label="labels.colorGroup" class="grid grid-cols-8 gap-1.5">
          <label
            v-for="p in VECTOR_PALETTE"
            :key="p.color"
            class="relative grid h-6 w-6 cursor-pointer place-items-center rounded-full border border-border-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
            :style="{ backgroundColor: p.color }"
          >
            <input
              type="radio"
              :name="`vector-color-${layer.id}`"
              class="absolute inset-0 m-0 cursor-pointer opacity-0"
              :value="p.color"
              :checked="style.color === p.color"
              :aria-label="p.name"
              @change="change({ color: p.color })"
            />
            <Check v-if="style.color === p.color" :size="14" :stroke-width="3" aria-hidden="true" :style="{ color: POINT_STROKE_COLOR }" />
          </label>
        </div>
        <label class="flex items-center gap-2 text-[13px] text-muted">
          <input
            type="color"
            :value="style.color"
            :aria-label="labels.custom"
            class="h-7 w-9 cursor-pointer rounded-control border border-border-strong bg-surface-raised p-0.5"
            @input="onCustom"
          />
          <span>{{ CUSTOM_COLOR_TEXT }}</span>
          <span class="text-text tabular-nums">{{ isCustomColor ? style.color : colorName(style.color) }}</span>
        </label>
      </div>
    </div>

    <div v-if="controls.line" class="grid grid-cols-[56px_1fr_48px] items-center gap-2">
      <span class="text-[13px] text-muted">{{ VECTOR_FIELD_LABELS.lineWidth }}</span>
      <UiSlider
        :model-value="style.lineWidth"
        :min="VECTOR_LINE_WIDTH.min"
        :max="VECTOR_LINE_WIDTH.max"
        :step="VECTOR_LINE_WIDTH.step"
        :label="labels.lineWidth"
        :value-text="formatLineWidth(style.lineWidth)"
        @update:model-value="change({ lineWidth: $event })"
      />
      <output class="text-right text-[13px] tabular-nums">{{ formatLineWidth(style.lineWidth) }}</output>
    </div>

    <div v-if="controls.point" class="grid grid-cols-[56px_1fr_48px] items-center gap-2">
      <span class="text-[13px] text-muted">{{ VECTOR_FIELD_LABELS.pointRadius }}</span>
      <UiSlider
        :model-value="style.pointRadius"
        :min="VECTOR_POINT_RADIUS.min"
        :max="VECTOR_POINT_RADIUS.max"
        :step="VECTOR_POINT_RADIUS.step"
        :label="labels.pointRadius"
        :value-text="formatPointRadius(style.pointRadius)"
        @update:model-value="change({ pointRadius: $event })"
      />
      <output class="text-right text-[13px] tabular-nums">{{ formatPointRadius(style.pointRadius) }}</output>
    </div>

    <div v-if="controls.area" class="grid grid-cols-[56px_1fr_48px] items-center gap-2">
      <span class="text-[13px] text-muted">{{ VECTOR_FIELD_LABELS.fillOpacity }}</span>
      <UiSlider
        :model-value="Math.round(style.fillOpacity * 100)"
        :min="VECTOR_FILL_OPACITY.min * 100"
        :max="VECTOR_FILL_OPACITY.max * 100"
        :step="VECTOR_FILL_OPACITY.step * 100"
        :label="labels.fillOpacity"
        :value-text="formatFillOpacity(style.fillOpacity)"
        @update:model-value="change({ fillOpacity: $event / 100 })"
      />
      <output class="text-right text-[13px] tabular-nums">{{ formatFillOpacity(style.fillOpacity) }}</output>
    </div>

    <div>
      <UiButton :aria-label="labels.restore" :aria-disabled="isDefault" @click="restore">{{ VECTOR_RESTORE_LABEL }}</UiButton>
    </div>
  </div>
</template>
