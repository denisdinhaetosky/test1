<script setup lang="ts">
import UiBadge from './ui/UiBadge.vue'
/** Colour scale of a result layer (CR-10 spec §8.2): one cell for each value band of the map, drawn in its colour. */
defineProps<{
  /** Colour of each cell, from the lowest band to the highest. */
  colors: string[]
  /** Sentence for screen readers; the cells and ticks themselves are decoration. */
  label: string
  note: string
  ticks: string[]
  /** Set when the band polygons come from a grid coarser than the file: a badge and a sentence under the scale. */
  estimated?: { badge: string; note: string } | null
}>()
</script>

<template>
  <div class="flex flex-col gap-1" role="group" :aria-label="label">
    <div class="flex h-2.5 gap-px overflow-hidden rounded-[3px] border border-border-strong bg-border-strong" aria-hidden="true">
      <i v-for="(color, i) in colors" :key="i" class="block h-full min-w-0 flex-1" :style="{ backgroundColor: color }" />
    </div>
    <div class="flex justify-between text-[11px] text-muted tabular-nums" aria-hidden="true">
      <span v-for="tick in ticks" :key="tick">{{ tick }}</span>
    </div>
    <p class="m-0 text-xs text-muted">{{ note }}</p>
    <p v-if="estimated" class="m-0 flex items-start gap-1.5 text-xs text-muted">
      <UiBadge variant="warning">{{ estimated.badge }}</UiBadge>
      <span>{{ estimated.note }}</span>
    </p>
  </div>
</template>
