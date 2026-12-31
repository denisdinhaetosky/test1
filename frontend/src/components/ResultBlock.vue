<script setup lang="ts">
/** The Kết quả block of a result layer row (CR-10 spec §8.2): colour scale and the numbers, readable without the popup. */
import { computed } from 'vue'
import { useRamps } from '../composables/useRamps'
import { formatPercent } from '../lib/analysis'
import type { LogicalLayer } from '../lib/layerStack'
import { rampStops } from '../lib/resultLayer'
import { legendLabel, legendNote, RESULT_BLOCK_TITLE, resultAriaLabels } from '../lib/resultMessages'
import { gradientOf, legendCells, legendStep, rampName, rangeOf, zonesEstimated } from '../lib/resultView'
import ResultLegend from './ResultLegend.vue'
import ResultSummary from './ResultSummary.vue'

const props = defineProps<{ layer: LogicalLayer }>()

const ramps = useRamps()
const labels = computed(() => resultAriaLabels(props.layer.name))
const rampId = computed(() => props.layer.resultStyle?.rampId ?? '')
const stops = computed(() => rampStops(rampId.value, ramps.value))
const range = computed(() => rangeOf(props.layer.result?.index ?? ''))
const name = computed(() => rampName(rampId.value, ramps.value))
const indexName = computed(() => String(props.layer.result?.properties.indexName ?? ''))
</script>

<template>
  <section v-if="layer.result" role="group" :aria-label="labels.block" class="flex flex-col gap-2 border-t border-border pt-2.5">
    <div class="text-xs font-semibold tracking-wide text-muted uppercase">{{ RESULT_BLOCK_TITLE }}</div>
    <ResultLegend
      :colors="legendCells(stops, range.min, range.max)"
      :label="legendLabel(indexName, name)"
      :note="legendNote(name, legendStep(range.min, range.max))"
      :ticks="[range.min, (range.min + range.max) / 2, range.max].map(formatPercent)"
      :estimated="zonesEstimated(layer.result.properties)"
    />
    <ResultSummary :properties="layer.result.properties" :name="layer.name" :gradient="gradientOf(stops)" />
  </section>
</template>
