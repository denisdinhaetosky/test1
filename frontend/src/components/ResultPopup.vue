<script setup lang="ts">
/**
 * Popup of a click on a result layer (FE-35, CR-10 spec §8.3, mockup SH-06): for each result layer under the point,
 * the value of the pixel and the figures of the region. A non-modal dialog that never takes the focus when it opens.
 * It sits next to the clicked point (`placePopover`) and follows the map.
 */
import { Ban, CircleAlert, Info, Loader, X } from '@lucide/vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { PickResultApi, PopupEntry } from '../composables/usePickResult'
import { useRamps } from '../composables/useRamps'
import type { LogicalLayer } from '../lib/layerStack'
import { placePopover, type PopoverPlacement, type Size } from '../lib/popoverPlacement'
import { PIXEL_GROUP_LABEL, PIXEL_LOADING, PIXEL_RETRY_LABEL, POPUP_CLOSE_LABEL, POPUP_LIST_LABEL, pixelCaption, popupTitle } from '../lib/resultMessages'
import { rampStops, zoneColor } from '../lib/resultLayer'
import { pixelView } from '../lib/resultPopup'
import { gradientOf, rangeOf } from '../lib/resultView'
import ResultSummary from './ResultSummary.vue'
import UiButton from './ui/UiButton.vue'
import UiIconButton from './ui/UiIconButton.vue'

const props = defineProps<{ api: PickResultApi }>()
const ramps = useRamps()

const root = ref<HTMLElement | null>(null)
const viewport = ref<Size>({ width: 0, height: 0 })
const box = ref<Size>({ width: 320, height: 200 })
let observer: ResizeObserver | null = null

/** Half the size of the free square around the clicked point: the popup does not cover the point. */
const POINT_GAP = 12
const MARGIN = 12
const titleId = 'mv-result-popup-title'

const placement = computed<PopoverPlacement | null>(() => {
  const at = props.api.screen.value
  if (!at || viewport.value.width === 0) return null
  const anchor = { left: at.x - POINT_GAP, right: at.x + POINT_GAP, top: at.y - POINT_GAP, bottom: at.y + POINT_GAP }
  return placePopover(anchor, at, box.value, viewport.value, MARGIN)
})

const style = computed(() => {
  const p = placement.value
  const at = props.api.screen.value
  if (!p || !at) return { visibility: 'hidden' as const }
  return {
    left: `${p.left}px`,
    top: `${p.top}px`,
    '--ty': `${Math.min(Math.max(at.y - p.top, 14), Math.max(box.value.height - 14, 14))}px`,
  }
})

function measure(): void {
  const el = root.value
  if (!el) return
  const parent = el.offsetParent ?? el.parentElement
  if (parent) viewport.value = { width: parent.clientWidth, height: parent.clientHeight }
  box.value = { width: el.offsetWidth, height: el.offsetHeight }
}

// The element exists only while the popup is open: measure it and watch its size (a result arriving changes the height).
watch(
  root,
  (el) => {
    observer?.disconnect()
    observer = null
    if (!el) return
    measure()
    if (typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(measure)
    observer.observe(el)
    if (el.offsetParent) observer.observe(el.offsetParent)
  },
  { flush: 'post' },
)
onBeforeUnmount(() => observer?.disconnect())

function colorOf(entry: PopupEntry, mid: number): string {
  const { min, max } = rangeOf(entry.layer.result?.index ?? 'ndvi')
  return zoneColor(rampStops(entry.layer.resultStyle?.rampId ?? 'rdylgn', ramps.value), min, max, mid)
}

const gradientFor = (layer: LogicalLayer): string => gradientOf(rampStops(layer.resultStyle?.rampId ?? 'rdylgn', ramps.value))
const viewOf = (entry: PopupEntry) => pixelView(entry.state, entry.layer.result?.properties.zonesEstimated === true)
const indexNameOf = (layer: LogicalLayer): string => String(layer.result?.properties.indexName ?? '')
</script>

<template>
  <div
    v-if="api.open.value"
    ref="root"
    data-result-popup
    role="dialog"
    :aria-labelledby="titleId"
    :data-side="placement?.side"
    :style="style"
    class="mv-float absolute z-30 flex max-h-[min(440px,calc(100%-24px))] w-80 flex-col rounded-panel text-[13px] max-[1199px]:w-[300px]"
  >
    <span
      v-if="placement && placement.side !== 'below'"
      aria-hidden="true"
      :class="[
        'absolute top-[var(--ty)] -mt-[5px] size-2.5 rotate-45 border border-border bg-surface',
        placement.side === 'right' ? '-left-1.5 border-t-0 border-r-0' : '-right-1.5 border-b-0 border-l-0',
      ]"
    />
    <header class="flex items-center gap-1 border-b border-border py-2 pr-1.5 pl-3">
      <h3 :id="titleId" class="m-0 flex-1 text-[13px] font-semibold normal-case">{{ popupTitle(api.entries.value.length) }}</h3>
      <UiIconButton :label="POPUP_CLOSE_LABEL" :icon="X" size="sm" tooltip-side="left" @click="api.close()" />
    </header>
    <div
      class="flex flex-col gap-3 overflow-y-auto px-3 pt-2.5 pb-3"
      tabindex="0"
      role="region"
      :aria-label="POPUP_LIST_LABEL"
    >
      <div v-for="entry in api.entries.value" :key="entry.layer.id" class="not-first:border-t not-first:border-border not-first:pt-3">
        <ResultSummary
          :properties="entry.layer.result!.properties"
          :name="entry.layer.name"
          :gradient="gradientFor(entry.layer)"
          :heading-level="4"
        >
          <template #pixel>
            <div
              class="flex flex-col gap-1 rounded-control border border-border bg-surface-raised px-2.5 py-2"
              role="group"
              :aria-label="PIXEL_GROUP_LABEL"
            >
              <span class="text-xs text-muted">{{ pixelCaption(indexNameOf(entry.layer)) }}</span>
              <template v-for="view in [viewOf(entry)]" :key="entry.layer.id">
                <div v-if="view.kind === 'value'" class="flex flex-wrap items-baseline gap-2">
                  <span
                    class="size-[18px] self-center rounded-[4px] ring-1 ring-border-strong"
                    :style="{ backgroundColor: colorOf(entry, view.mid ?? 0) }"
                    aria-hidden="true"
                  />
                  <span class="text-2xl leading-tight font-semibold tabular-nums">{{ view.value }}</span>
                  <span class="text-xs text-muted">{{ view.zone }}</span>
                </div>
                <p v-for="note in view.kind === 'value' ? (view.notes ?? []) : []" :key="note" class="m-0 text-xs text-muted">{{ note }}</p>
                <template v-if="view.kind === 'text'">
                  <div class="flex items-center gap-2">
                    <Ban v-if="entry.state.status === 'nodata' || entry.state.status === 'zeroDenominator'" :size="16" aria-hidden="true" class="shrink-0 text-muted" />
                    <Info v-else :size="16" aria-hidden="true" class="shrink-0 text-muted" />
                    <span>{{ view.text }}</span>
                  </div>
                  <p class="m-0 text-xs text-muted">{{ view.note }}</p>
                </template>
                <div v-if="view.kind === 'error'" class="flex flex-wrap items-center gap-2" role="alert">
                  <CircleAlert :size="16" aria-hidden="true" class="shrink-0 text-danger" />
                  <span>{{ view.text }}.</span>
                  <UiButton size="sm" @click="api.retry(entry.layer.id)">{{ PIXEL_RETRY_LABEL }}</UiButton>
                  <span v-if="view.note" class="basis-full text-xs text-muted">{{ view.note }}</span>
                </div>
              </template>
              <!-- Always in the DOM before it has text, so the screen reader announces the change. -->
              <p class="m-0 flex items-center gap-2" role="status">
                <template v-if="entry.state.status === 'loading'">
                  <Loader :size="16" aria-hidden="true" class="shrink-0 animate-spin text-muted" />
                  <span>{{ PIXEL_LOADING }}</span>
                </template>
              </p>
              <div v-if="entry.state.status === 'loading'" class="h-3.5 w-3/5 animate-pulse rounded-[4px] bg-surface-raised-strong" aria-hidden="true" />
            </div>
          </template>
        </ResultSummary>
      </div>
    </div>
  </div>
</template>
