<script setup lang="ts">
/** Style block of a result layer (CR-10 spec §7, §8.1): colour ramp and fill opacity, no request. */
import { computed, inject } from 'vue'
import { layersKey } from '../composables/layersKey'
import { useRamps } from '../composables/useRamps'
import type { LogicalLayer } from '../lib/layerStack'
import { defaultResultStyle, RESULT_FILL_OPACITY, rampStops } from '../lib/resultLayer'
import {
  RESULT_FIELD_LABELS,
  RESULT_RESTORE_LABEL,
  RESULT_STYLE_NOTE,
  RESULT_STYLE_TITLE,
  resultAriaLabels,
} from '../lib/resultMessages'
import { formatFill, gradientOf, isDefaultResultStyle, rampOptions } from '../lib/resultView'
import UiButton from './ui/UiButton.vue'
import UiSelect from './ui/UiSelect.vue'
import UiSlider from './ui/UiSlider.vue'

const props = defineProps<{ layer: LogicalLayer }>()

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('ResultStylePanel needs the layer state provided by MapView.')
const ramps = useRamps()

const index = computed(() => props.layer.result?.index ?? '')
const style = computed(() => props.layer.resultStyle ?? defaultResultStyle(index.value))
const labels = computed(() => resultAriaLabels(props.layer.name))
const options = computed(() => rampOptions(ramps.value, style.value.rampId))
const isDefault = computed(() => isDefaultResultStyle(style.value, index.value))
const gradient = computed(() => gradientOf(rampStops(style.value.rampId, ramps.value)))

const onRamp = (value: string | number) => layersApi!.setResultStyle(props.layer.id, { rampId: String(value) })
const onFill = (percent: number) => layersApi!.setResultStyle(props.layer.id, { fillOpacity: percent / 100 })
const restore = () => layersApi!.resetResultStyle(props.layer.id)
</script>

<template>
  <div role="group" :aria-label="labels.style" class="flex flex-col gap-2 border-t border-border pt-2.5">
    <div class="text-xs font-semibold tracking-wide text-muted uppercase">{{ RESULT_STYLE_TITLE }}</div>

    <div class="grid grid-cols-[56px_1fr] items-start gap-x-2 gap-y-2">
      <span class="pt-1.5 text-[13px] text-muted">{{ RESULT_FIELD_LABELS.ramp }}</span>
      <div class="flex min-w-0 flex-col gap-1">
        <UiSelect :model-value="style.rampId" :options="options" :label="labels.ramp" @update:model-value="onRamp" />
        <div class="h-2.5 rounded-full border border-border-strong" :style="{ background: gradient }" aria-hidden="true" />
      </div>
    </div>

    <div class="grid grid-cols-[56px_1fr_48px] items-center gap-2">
      <span class="text-[13px] text-muted">{{ RESULT_FIELD_LABELS.fill }}</span>
      <UiSlider
        :model-value="Math.round(style.fillOpacity * 100)"
        :min="RESULT_FILL_OPACITY.min * 100"
        :max="RESULT_FILL_OPACITY.max * 100"
        :step="RESULT_FILL_OPACITY.step * 100"
        :label="labels.fill"
        :value-text="formatFill(style.fillOpacity)"
        @update:model-value="onFill"
      />
      <output class="text-right text-[13px] tabular-nums">{{ formatFill(style.fillOpacity) }}</output>
    </div>

    <p class="m-0 text-xs text-muted">{{ RESULT_STYLE_NOTE }}</p>
    <div>
      <UiButton :aria-label="labels.restore" :aria-disabled="isDefault" @click="restore">{{ RESULT_RESTORE_LABEL }}</UiButton>
    </div>
  </div>
</template>
