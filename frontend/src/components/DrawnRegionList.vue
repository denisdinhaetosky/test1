<script setup lang="ts">
import { Focus, Info, Trash2 } from '@lucide/vue'
import { computed, inject, nextTick, ref } from 'vue'
import { drawKey } from '../composables/drawKey'
import { formatArea } from '../lib/analysis'
import { NO_REGION_TEXT, NO_REGION_TITLE, regionCountNote } from '../lib/analysisMessages'
import { REGION_COLOR } from '../lib/drawStyle'
import { polygonAreaM2 } from '../lib/geoArea'
import UiIconButton from './ui/UiIconButton.vue'

/** The regions drawn on the map; the selected one is the region to analyse (one at a time, spec §3 #5). */
const injected = inject(drawKey)
if (!injected) throw new Error('DrawnRegionList needs the draw API provided by MapView')
const draw = injected

const list = ref<HTMLElement | null>(null)
const rows = computed(() =>
  draw.regions.value.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind === 'rectangle' ? 'Chữ nhật' : 'Polygon',
    area: formatArea(polygonAreaM2(r.geometry)),
  })),
)

function remove(id: string): void {
  draw.select(id)
  draw.removeSelected()
  // The button that had focus is gone: keep focus in the list.
  void nextTick(() => list.value?.querySelector<HTMLInputElement>('input[type=radio]')?.focus())
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div v-if="rows.length === 0" class="flex items-start gap-2 rounded-control border border-border bg-surface-raised p-2.5 text-[13px]">
      <Info :size="16" aria-hidden="true" class="mt-px shrink-0 text-accent" />
      <div>
        <b class="block">{{ NO_REGION_TITLE }}</b>
        {{ NO_REGION_TEXT }}
      </div>
    </div>
    <template v-else>
      <p class="m-0 text-xs text-muted">{{ regionCountNote(rows.length) }}</p>
      <!-- The group is on a wrapper: a role on the <ul> would take the list semantics away from its <li>. -->
      <div ref="list" role="radiogroup" aria-label="Vùng đã vẽ">
      <ul class="m-0 flex list-none flex-col gap-1 p-0">
        <li v-for="r in rows" :key="r.id" class="flex items-center gap-1">
          <label
            :class="[
              'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-row border px-2.5 py-1.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
              draw.selectedId.value === r.id ? 'border-accent bg-surface-raised-strong' : 'border-border bg-surface-raised hover:bg-surface-raised-strong',
            ]"
          >
            <input type="radio" name="analysis-region" class="size-3.5 shrink-0 accent-[var(--mv-accent-solid)]" :checked="draw.selectedId.value === r.id" @change="draw.select(r.id)" />
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="truncate font-medium">{{ r.name }}</span>
              <span class="text-xs text-muted">{{ r.kind }} · {{ r.area }}</span>
            </span>
            <span class="size-3 shrink-0 rounded-[3px] border border-border-strong" :style="{ backgroundColor: REGION_COLOR }" aria-hidden="true" />
          </label>
          <UiIconButton :label="`Phóng tới ${r.name}`" :icon="Focus" @click="draw.zoomTo(r.id)" />
          <UiIconButton :label="`Xoá ${r.name}`" :icon="Trash2" tooltip-align="end" @click="remove(r.id)" />
        </li>
      </ul>
      </div>
    </template>
  </div>
</template>
