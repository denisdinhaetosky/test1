<script setup lang="ts">
/**
 * The numbers of one result: statistics, pixels, shares by class and the warnings (CR-10 spec §8.2). Shared by the
 * Kết quả block of the layer row and the popup (FE-35); the popup puts the value of the clicked pixel in the `pixel` slot.
 */
import { TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { CLASSES_LABEL, CLASSES_NOTE } from '../lib/analysisMessages'
import { formatPercent } from '../lib/analysis'
import type { ResultProperties } from '../lib/resultLayer'
import { RESULT_ESTIMATED_BADGE, RESULT_ESTIMATED_NOTE } from '../lib/resultMessages'
import { resultSummary } from '../lib/resultView'
import UiBadge from './ui/UiBadge.vue'

const props = defineProps<{
  properties: ResultProperties
  /** With a name: a heading line with the colour strip and the "Ước lượng" badge. */
  name?: string
  /** CSS `background` of the colour strip in the heading. */
  gradient?: string
  /** Level of the heading: 3 under the panel title of a layer row, 4 under the title of the popup. */
  headingLevel?: 3 | 4
}>()

const view = computed(() => resultSummary(props.properties))
</script>

<template>
  <div class="flex flex-col gap-2">
    <component :is="`h${headingLevel ?? 3}`" v-if="name" class="m-0 flex items-center gap-2 text-[13px] font-semibold normal-case">
      <span class="h-2.5 w-5 shrink-0 rounded-[3px] border border-border-strong" :style="{ background: gradient }" aria-hidden="true" />
      <span class="min-w-0 break-words">{{ name }}</span>
      <UiBadge v-if="view.estimated" variant="warning">{{ RESULT_ESTIMATED_BADGE }}</UiBadge>
    </component>
    <slot name="pixel" />
    <p class="m-0 text-xs text-muted">{{ view.context }}<br />{{ view.bands }}</p>

    <div v-if="view.coverage" class="flex items-start gap-2 rounded-control border border-warning px-2.5 py-2 text-[13px]">
      <TriangleAlert :size="16" aria-hidden="true" class="mt-px shrink-0 text-warning" />
      <span><b>{{ view.coverage.title }}</b> {{ view.coverage.text }}</span>
    </div>
    <div v-if="view.outOfRange" class="flex items-start gap-2 rounded-control border border-warning px-2.5 py-2 text-[13px]">
      <TriangleAlert :size="16" aria-hidden="true" class="mt-px shrink-0 text-warning" />
      <span><b>{{ view.outOfRange.title }}</b> {{ view.outOfRange.text }}</span>
    </div>
    <p v-if="view.estimated" class="m-0 text-xs text-muted">{{ RESULT_ESTIMATED_NOTE }}</p>

    <dl class="m-0 grid grid-cols-4 gap-x-2 gap-y-1">
      <div v-for="stat in view.stats" :key="stat.label" class="flex flex-col">
        <dt class="text-xs text-muted">{{ stat.label }}</dt>
        <dd class="m-0 font-semibold tabular-nums">{{ stat.value }}</dd>
      </div>
    </dl>
    <p class="m-0 flex flex-col gap-0.5 text-[13px]">
      <span class="font-medium">{{ view.pixels.area }}</span>
      <span v-if="view.pixels.skipped" class="text-xs text-muted">{{ view.pixels.skipped }}</span>
    </p>

    <template v-if="view.classes.length > 0">
      <div class="flex h-2.5 gap-px overflow-hidden rounded-[5px] border border-border-strong bg-border-strong" aria-hidden="true">
        <i v-for="c in view.classes" :key="c.id" class="block min-w-0.5" :style="{ width: `${c.percent}%`, backgroundColor: c.color }" />
      </div>
      <ul class="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-1 p-0 text-[13px]" :aria-label="CLASSES_LABEL">
        <li v-for="c in view.classes" :key="c.id" class="grid grid-cols-[12px_1fr_auto] items-center gap-1.5">
          <span class="size-3 rounded-[3px] border border-border-strong" :style="{ backgroundColor: c.color }" aria-hidden="true" />
          <span>{{ c.short }}</span>
          <span class="font-semibold tabular-nums">{{ formatPercent(c.percent) }} %</span>
        </li>
      </ul>
      <p class="sr-only">{{ CLASSES_NOTE }}</p>
    </template>
  </div>
</template>
