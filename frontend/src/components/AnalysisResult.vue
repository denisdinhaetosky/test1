<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import type { AnalysisResult } from '../composables/useAnalysis'
import {
  classRows,
  colorAt,
  coverageWarningPercent,
  formatArea,
  formatCount,
  formatIndex,
  formatPercent,
  histogramBars,
  histogramSummary,
  resultContext,
  type RampStops,
} from '../lib/analysis'
import {
  CLASSES_LABEL,
  CLASSES_NOTE,
  coverageNotice,
  ESTIMATED_BADGE,
  estimatedNote,
  outOfRangeNotice,
  RESULT_TITLE,
  STALE_BADGE,
  STALE_NOTE,
} from '../lib/analysisMessages'
import UiBadge from './ui/UiBadge.vue'

const props = defineProps<{ item: AnalysisResult; stale: boolean; ramp: RampStops | null }>()

const WIDTH = 336
const HEIGHT = 56
const AXIS = [
  ['−1', -1],
  ['0', 0],
  ['0,2', 0.2],
  ['0,5', 0.5],
  ['1', 1],
] as const
const TICKS = [0, 0.2, 0.5]

const r = computed(() => props.item.response)
const bars = computed(() => histogramBars(r.value.histogram))
const rows = computed(() => classRows(r.value.classes))
const summary = computed(() => histogramSummary(r.value))
const context = computed(() => resultContext(props.item.regionLabel, r.value.bands))
const coverage = computed(() => {
  const percent = coverageWarningPercent(r.value.region.coverage)
  return percent === null ? null : coverageNotice(percent)
})
const outOfRange = computed(() =>
  r.value.outOfRange > 0 ? outOfRangeNotice(formatCount(r.value.outOfRange), formatPercent((r.value.outOfRange / Math.max(1, r.value.pixels.valid)) * 100)) : null,
)
const skipped = computed(() => r.value.pixels.nodata + r.value.pixels.zeroDenominator)
const barWidth = WIDTH / 100

const scalingText = (band: number, s: { scale: number; offset: number; source: string }) =>
  `Band ${band}: scale ${formatIndex(s.scale).replace(',00', '')} · offset ${formatIndex(s.offset).replace(',00', '')} (${s.source === 'override' ? 'ghi đè' : 'từ file'})`
const used = computed(() => [scalingText(r.value.bands.red, r.value.scaling.red), scalingText(r.value.bands.nir, r.value.scaling.nir)])
const axisLeft = (v: number) => `${((v + 1) / 2) * 100}%`
</script>

<template>
  <section :aria-label="RESULT_TITLE" class="flex flex-col gap-2.5">
    <h2 class="m-0 flex flex-wrap items-center gap-2 text-sm font-semibold normal-case">
      {{ RESULT_TITLE }}
      <UiBadge v-if="r.resolution.estimated" variant="warning">{{ ESTIMATED_BADGE }}</UiBadge>
      <UiBadge v-if="stale" variant="warning">{{ STALE_BADGE }}</UiBadge>
    </h2>
    <p class="m-0 text-xs text-muted">{{ context }}</p>

    <div v-if="stale" class="flex items-center gap-2 rounded-control border border-warning px-2.5 py-1.5 text-[13px]">
      <TriangleAlert :size="16" aria-hidden="true" class="shrink-0 text-warning" />
      <span>{{ STALE_NOTE }}</span>
    </div>
    <div v-if="coverage" class="flex items-start gap-2 rounded-control border border-warning px-2.5 py-2 text-[13px]">
      <TriangleAlert :size="16" aria-hidden="true" class="mt-px shrink-0 text-warning" />
      <span><b>{{ coverage.title }}</b> {{ coverage.text }}</span>
    </div>
    <div v-if="outOfRange" class="flex items-start gap-2 rounded-control border border-warning px-2.5 py-2 text-[13px]">
      <TriangleAlert :size="16" aria-hidden="true" class="mt-px shrink-0 text-warning" />
      <span><b>{{ outOfRange.title }}</b> {{ outOfRange.text }}</span>
    </div>
    <p v-if="r.resolution.estimated" class="m-0 text-xs text-muted">{{ estimatedNote(r.resolution.decimation) }}</p>

    <div class="grid grid-cols-2 gap-2">
      <div v-for="[k, v] in [['Mean', r.stats.mean], ['Median', r.stats.median]] as const" :key="k" class="flex flex-col rounded-control border border-border bg-surface-raised px-2.5 py-1.5">
        <span class="text-xs text-muted">{{ k }}</span>
        <span :class="['text-lg font-semibold tabular-nums', stale ? 'text-muted' : '']">{{ formatIndex(v) }}</span>
      </div>
    </div>
    <dl class="m-0 grid grid-cols-3 gap-x-2 gap-y-1.5">
      <div v-for="[k, v] in [['Min', r.stats.min], ['Max', r.stats.max], ['Std', r.stats.std], ['P10', r.stats.p10], ['P90', r.stats.p90]] as const" :key="k" class="flex flex-col">
        <dt class="text-xs text-muted">{{ k }}</dt>
        <dd :class="['m-0 font-medium tabular-nums', stale ? 'text-muted' : '']">{{ formatIndex(v) }}</dd>
      </div>
    </dl>
    <p class="m-0 flex flex-col gap-0.5 text-[13px]">
      <span :class="stale ? 'text-muted' : ''">Pixel hợp lệ {{ formatCount(r.pixels.valid) }} / {{ formatCount(r.pixels.inRegion) }} · {{ formatArea(r.region.validAreaM2) }}</span>
      <span v-if="skipped > 0" class="text-xs text-muted">{{ formatCount(skipped) }} pixel NoData bỏ qua</span>
    </p>

    <figure :class="['m-0 flex flex-col gap-1', stale ? 'opacity-55 grayscale' : '']">
      <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" preserveAspectRatio="none" role="img" :aria-label="summary" class="block h-14 w-full rounded-control bg-surface-raised">
        <rect
          v-for="(b, i) in bars"
          :key="i"
          :x="(i * barWidth + 0.25).toFixed(2)"
          :y="(HEIGHT - b.height * (HEIGHT - 6)).toFixed(2)"
          :width="(barWidth - 0.5).toFixed(2)"
          :height="(b.height * (HEIGHT - 6)).toFixed(2)"
          :fill="ramp ? colorAt(ramp, b.at) : 'currentColor'"
          :class="ramp ? '' : 'text-accent'"
        />
        <line v-for="t in TICKS" :key="t" :x1="((t + 1) / 2) * WIDTH" :x2="((t + 1) / 2) * WIDTH" y1="0" :y2="HEIGHT" stroke="currentColor" stroke-opacity="0.55" stroke-dasharray="2 2" class="text-text" />
      </svg>
      <div class="relative h-3.5 text-[11px] text-muted" aria-hidden="true">
        <span v-for="[t, v] in AXIS" :key="t" class="absolute top-0" :style="{ left: axisLeft(v), transform: v === -1 ? 'none' : v === 1 ? 'translateX(-100%)' : 'translateX(-50%)' }">{{ t }}</span>
      </div>
    </figure>

    <div :class="['flex h-2.5 gap-px overflow-hidden rounded-[5px] border border-border-strong bg-border-strong', stale ? 'opacity-55 grayscale' : '']" aria-hidden="true">
      <i v-for="c in rows" :key="c.id" class="block min-w-0.5" :style="{ width: `${c.percent}%`, backgroundColor: c.color }" />
    </div>
    <ul class="m-0 flex list-none flex-col gap-1 p-0 text-[13px]" :aria-label="CLASSES_LABEL">
      <li v-for="c in rows" :key="c.id" class="grid grid-cols-[12px_1fr_auto] items-center gap-2">
        <span class="size-3 rounded-[3px] border border-border-strong" :style="{ backgroundColor: c.color }" aria-hidden="true" />
        <span>{{ c.short }} <span class="text-xs text-muted">({{ c.range }})</span></span>
        <span :class="['font-semibold tabular-nums', stale ? 'text-muted' : '']">{{ formatPercent(c.percent) }} %</span>
      </li>
    </ul>
    <p class="m-0 text-xs text-muted">{{ CLASSES_NOTE }}</p>
    <p class="m-0 flex flex-col text-xs text-muted">
      <span v-for="line in used" :key="line">{{ line }}</span>
    </p>
  </section>
</template>
