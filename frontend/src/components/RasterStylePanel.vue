<script setup lang="ts">
import { Check, LoaderCircle, TriangleAlert } from '@lucide/vue'
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { layersKey } from '../composables/layersKey'
import { useRamps } from '../composables/useRamps'
import { getRasterStats, type RasterMetadata, type RasterStats } from '../lib/api'
import type { LogicalLayer } from '../lib/layerStack'
import {
  applyStats,
  type BandStats,
  availablePresets,
  defaultStyle,
  displayPreset,
  effectiveRequest,
  formatStretchValue,
  isDefaultStyle,
  needsStats,
  sliderStep,
  statsBands,
  withBands,
  withMax,
  withMin,
  withMode,
  withPreset,
  withRamp,
  type RasterMode,
  type RasterStyle,
  type StretchPreset,
} from '../lib/rasterStyle'
import {
  BAND_ORDER_NOTE,
  bandLabel,
  CHANNEL_LEGEND,
  channelAriaLabels,
  channelGroupLabel,
  channelOptionName,
  FIELD_LABELS,
  MODE_LABELS,
  MODE_OPTIONS,
  NO_COLORMAP_MESSAGE,
  NO_VALID_PIXELS_MESSAGE,
  presetDescription,
  PRESET_LABELS,
  RESTORE_DEFAULT_LABEL,
  STATS_ERROR_MESSAGE,
  STATS_ESTIMATE_NOTE,
  STATS_LOADING_MESSAGE,
  STATS_RETRY_LABEL,
  STYLE_TITLE,
  STYLE_UPDATING_MESSAGE,
  styleAriaLabels,
} from '../lib/rasterStyleMessages'
import {
  channelRangeText,
  displayRange,
  displayRanges,
  histogramView,
  isEightBit,
  showsBandOrderNote,
  rampGradient,
  sliderDomain,
  styleDtype,
  withDisplayedRange,
} from '../lib/rasterStyleView'
import { bandsToAbort, bandsToLoad, bandsToRetry, summarize, type BandLoad } from '../lib/statsLoad'
import UiButton from './ui/UiButton.vue'
import UiSelect from './ui/UiSelect.vue'
import UiSlider from './ui/UiSlider.vue'

const props = defineProps<{ layer: LogicalLayer; meta: RasterMetadata }>()

const layersApi = inject(layersKey)
if (!layersApi) throw new Error('RasterStylePanel needs the layer state provided by MapView.')
const ramps = useRamps()

const style = computed<RasterStyle>(() => props.layer.style ?? defaultStyle(props.meta))
const baseLabels = computed(() => styleAriaLabels(props.layer.name))

// ---- Statistics of the bands in use (spec CR-11 §6.4): one request per band, all in parallel; a band that is
// loaded stays in the cache, a request for a band the style no longer uses is cancelled.
const bandStats = ref<Record<number, RasterStats>>({})
const bandLoad = ref<Record<number, BandLoad>>({})
const controllers = new Map<number, AbortController>()

// Palette on a palette file needs no statistics (no stretch, and the file has its colormap).
const wantedBands = computed(() =>
  style.value.mode === 'palette' && props.meta.render.mode === 'palette' ? [] : statsBands(style.value),
)
const statsKey = computed(() => wantedBands.value.join(','))
const statsStatus = computed(() => summarize(wantedBands.value, bandLoad.value))

/** The statistics of the bands this style uses, or null while one of them is missing. */
function matchingStats(s: RasterStyle): BandStats | null {
  const own: Record<number, RasterStats> = {}
  for (const band of statsBands(s)) {
    const loaded = bandStats.value[band]
    if (!loaded) return null
    own[band] = loaded
  }
  return own
}

async function loadBand(band: number): Promise<void> {
  const mine = new AbortController()
  controllers.set(band, mine)
  bandLoad.value = { ...bandLoad.value, [band]: 'loading' }
  try {
    const result = await getRasterStats(props.meta.id, [band], mine.signal)
    if (controllers.get(band) !== mine) return
    controllers.delete(band)
    bandStats.value = { ...bandStats.value, [band]: result }
    bandLoad.value = { ...bandLoad.value, [band]: 'ready' }
    // A preset that was waiting for its numbers, or Palette that needs to know whether the file has a colormap.
    const all = matchingStats(style.value)
    const filled = all ? applyStats(style.value, all) : style.value
    if (filled !== style.value || (style.value.mode === 'palette' && all)) apply(filled)
  } catch (e) {
    if (controllers.get(band) !== mine || (e instanceof DOMException && e.name === 'AbortError')) return
    controllers.delete(band)
    bandLoad.value = { ...bandLoad.value, [band]: 'error' }
  }
}

function abortBand(band: number): void {
  controllers.get(band)?.abort()
  controllers.delete(band)
  const { [band]: _gone, ...rest } = bandLoad.value
  bandLoad.value = rest
}

watch(
  statsKey,
  () => {
    for (const band of bandsToAbort(wantedBands.value, bandLoad.value)) abortBand(band)
    for (const band of bandsToLoad(wantedBands.value, bandLoad.value)) void loadBand(band)
  },
  { immediate: true },
)
// A preset waits for numbers that may already be in the cache (a band changed to one that was loaded before):
// no request will finish then, so fill it in here.
watch(
  [() => needsStats(style.value), statsStatus],
  () => {
    const all = matchingStats(style.value)
    const filled = all ? applyStats(style.value, all) : style.value
    if (filled !== style.value) apply(filled)
  },
  { immediate: true },
)
const retryStats = () => {
  for (const band of bandsToRetry(wantedBands.value, bandLoad.value)) void loadBand(band)
}
onBeforeUnmount(() => controllers.forEach((c) => c.abort()))

// ---- Changes: the panel shows the new style at once; the map follows (debounced, or now when `commit`).
function apply(next: RasterStyle, commit = true): void {
  layersApi!.setStyle(props.layer.id, next, bandStats.value[1] ?? null)
  if (commit) layersApi!.commitStyle(props.layer.id)
}

const onMode = (value: string | number) => apply(withMode(props.meta, style.value, value as RasterMode))
const onBand = (value: string | number) => apply(withBands(props.meta, style.value, [Number(value)]))
function onRgbBand(index: number, value: string | number): void {
  const bands = [...style.value.bands]
  bands[index] = Number(value)
  apply(withBands(props.meta, style.value, bands))
}
const onRamp = (value: string | number) => apply(withRamp(style.value, String(value)))
const onPreset = (value: string | number) =>
  apply(withPreset(props.meta, style.value, value as StretchPreset, matchingStats(style.value)))
const restore = () => apply(defaultStyle(props.meta))

// ---- Derived view state
// Until FE-41 adds the channel row the panel edits the first channel (the red one in RGB).
const channel = ref(0)
watch(
  () => style.value.mode,
  () => {
    channel.value = 0
  },
)
const channelBand = computed(() => style.value.bands[channel.value] ?? style.value.bands[0] ?? 1)
const channelStats = computed(() => bandStats.value[channelBand.value] ?? null)
// In RGB the slider and boxes belong to one channel, and their accessible names say which (spec CR-11 §6.6).
const labels = computed(() => {
  if (style.value.mode !== 'rgb') return baseLabels.value
  const box = rgbBoxes[channel.value] ?? rgbBoxes[0]
  return { ...baseLabels.value, ...channelAriaLabels(props.layer.name, box.letter, channelBand.value) }
})
const range = computed(() => displayRange(props.meta, style.value, channel.value))
const dtype = computed(() => styleDtype(props.meta, channelBand.value, channelStats.value))
const domain = computed(() => (range.value ? sliderDomain(channelStats.value, range.value) : null))
const step = computed(() => (domain.value ? sliderStep(dtype.value, domain.value.min, domain.value.max) : 1))
const format = (value: number) => formatStretchValue(dtype.value, value)
const noPixels = computed(() => statsStatus.value === 'ready' && channelStats.value?.validCount === 0)
const request = computed(() => effectiveRequest(props.meta, style.value, bandStats.value[1] ?? null))
const isDefault = computed(() => isDefaultStyle(props.meta, style.value))
const histogram = computed(() =>
  channelStats.value && range.value && statsStatus.value === 'ready'
    ? histogramView(channelStats.value.histogram, range.value)
    : null,
)
const slidersDisabled = computed(() => !range.value || noPixels.value || statsStatus.value === 'loading')
const updating = computed(() => layersApi!.updating.value.has(props.layer.id))
const busyMessage = computed(() => (updating.value ? STYLE_UPDATING_MESSAGE : statsStatus.value === 'loading' ? STATS_LOADING_MESSAGE : ''))

const modeOptions = MODE_OPTIONS.map((value) => ({ value, label: MODE_LABELS[value] }))
const presetOptions = computed(() =>
  availablePresets(props.meta, style.value).map((value) => ({ value, label: PRESET_LABELS[value] })),
)
const bandOptions = computed(() =>
  Array.from({ length: props.meta.bandCount }, (_, i) => ({ value: i + 1, label: bandLabel(i + 1) })),
)
// The three R/G/B boxes are narrow: numbers only, the letter is beside the box.
const rgbOptions = computed(() => bandOptions.value.map((o) => ({ value: o.value, label: String(o.value) })))
const rampOptions = computed(() =>
  ramps.value.length > 0
    ? ramps.value.map((r) => ({ value: r.id, label: r.name }))
    : [{ value: style.value.ramp, label: style.value.ramp }],
)
const currentRamp = computed(() => ramps.value.find((r) => r.id === style.value.ramp))
const rgbBoxes = [
  { letter: 'R', key: 'red' },
  { letter: 'G', key: 'green' },
  { letter: 'B', key: 'blue' },
] as const

// ---- Min and Max: slider and number box
function onSlider(which: 'min' | 'max', value: number): void {
  const base = withDisplayedRange(props.meta, style.value)
  apply(
    which === 'min'
      ? withMin(base, channel.value, value, step.value)
      : withMax(base, channel.value, value, step.value),
    false,
  )
}
const commitSlider = () => layersApi!.commitStyle(props.layer.id)

const minText = ref('')
const maxText = ref('')
watch(
  [range, dtype],
  () => {
    minText.value = range.value ? format(range.value.min) : ''
    maxText.value = range.value ? format(range.value.max) : ''
  },
  { immediate: true },
)

function setText(which: 'min' | 'max', event: Event): void {
  const text = (event.target as HTMLInputElement).value
  if (which === 'min') minText.value = text
  else maxText.value = text
}

/**
 * Applied on Enter or when the box loses focus. Something that is not a number puts the old value back. A box whose
 * text is what it showed already was not edited: leaving it changes nothing (no "Tùy chỉnh", no reflow that would
 * make the click that took the focus miss its button).
 */
function commitNumber(which: 'min' | 'max'): void {
  const text = (which === 'min' ? minText : maxText).value.trim()
  if (text === (range.value ? format(range.value[which]) : '')) return
  const value = text === '' ? Number.NaN : Number(text)
  const base = withDisplayedRange(props.meta, style.value)
  const next = Number.isFinite(value)
    ? which === 'min'
      ? withMin(base, channel.value, value, step.value)
      : withMax(base, channel.value, value, step.value)
    : base
  if (next !== base) apply(next)
  // Show what the style really has (clamped, formatted), also when the input was refused.
  const shown = displayRange(props.meta, next === base ? style.value : next, channel.value)
  if (shown) {
    minText.value = format(shown.min)
    maxText.value = format(shown.max)
  }
}

// Row "Chỉnh" (RGB): the three channels with the range each has now; "…" while the statistics load.
const channelOptions = computed(() => {
  const ranges = displayRanges(props.meta, style.value)
  return rgbBoxes.map((box, i) => {
    const band = style.value.bands[i] ?? 1
    const dt = styleDtype(props.meta, band, bandStats.value[band] ?? null)
    const known = statsStatus.value === 'loading' ? null : (ranges?.[i] ?? null)
    return { ...box, index: i, name: channelOptionName(box.letter, band), range: channelRangeText(known, dt) }
  })
})
const bandOrderNote = computed(() => showsBandOrderNote(props.meta, style.value))
const description = computed(() =>
  presetDescription(displayPreset(style.value), style.value.mode === 'rgb', isEightBit(props.meta, style.value)),
)
const noteVisible = computed(
  () => style.value.mode !== 'palette' && statsBands(style.value).some((b) => bandStats.value[b]?.estimated),
)
const bodyId = computed(() => `style-${props.layer.id}`)
const descriptionId = computed(() => `${bodyId.value}-stretch-note`)
</script>

<template>
  <div :id="bodyId" class="flex flex-col gap-2 border-t border-border pt-2.5">
    <div class="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
      {{ STYLE_TITLE }}
      <LoaderCircle v-if="busyMessage" :size="14" aria-hidden="true" class="text-accent motion-safe:animate-spin" />
    </div>
    <!-- Always in the DOM, before it has text. -->
    <p role="status" class="sr-only">{{ busyMessage }}</p>

    <div class="grid grid-cols-[56px_1fr] items-center gap-x-2 gap-y-2">
      <span class="text-[13px] text-muted">{{ FIELD_LABELS.mode }}</span>
      <UiSelect :model-value="style.mode" :options="modeOptions" :label="labels.mode" @update:model-value="onMode" />

      <template v-if="style.mode === 'rgb'">
        <span class="text-[13px] text-muted">{{ FIELD_LABELS.band }}</span>
        <div class="grid grid-cols-3 gap-1.5">
          <div v-for="(box, i) in rgbBoxes" :key="box.letter" class="flex items-center gap-1">
            <span class="w-3 text-center text-xs font-semibold text-muted" aria-hidden="true">{{ box.letter }}</span>
            <UiSelect
              class="flex-1"
              :model-value="style.bands[i]"
              :options="rgbOptions"
              :label="labels[box.key]"
              @update:model-value="onRgbBand(i, $event)"
            />
          </div>
        </div>
        <p v-if="bandOrderNote" class="col-start-2 text-xs text-muted">{{ BAND_ORDER_NOTE }}</p>
      </template>
      <template v-else-if="style.mode !== 'palette'">
        <span class="text-[13px] text-muted">{{ FIELD_LABELS.band }}</span>
        <UiSelect :model-value="style.bands[0]" :options="bandOptions" :label="labels.band" @update:model-value="onBand" />
      </template>

      <template v-if="style.mode === 'ramp'">
        <span class="text-[13px] text-muted">{{ FIELD_LABELS.ramp }}</span>
        <div class="flex min-w-0 flex-col gap-1">
          <UiSelect :model-value="style.ramp" :options="rampOptions" :label="labels.ramp" @update:model-value="onRamp" />
          <div
            class="h-2.5 rounded-full border border-border-strong"
            :style="{ background: rampGradient(currentRamp) }"
            aria-hidden="true"
          />
          <span class="text-xs text-muted">{{ currentRamp?.name ?? style.ramp }}</span>
        </div>
      </template>

      <template v-if="style.mode !== 'palette'">
        <span class="text-[13px] text-muted">{{ FIELD_LABELS.stretch }}</span>
        <UiSelect
          :model-value="displayPreset(style)"
          :options="presetOptions"
          :label="labels.stretch"
          :describedby="descriptionId"
          :disabled="statsStatus === 'loading' || statsStatus === 'error'"
          @update:model-value="onPreset"
        />
        <p :id="descriptionId" class="col-start-2 text-xs text-muted">{{ description }}</p>
      </template>
    </div>

    <p v-if="request.noColormap" class="flex items-start gap-2 rounded-control border border-warning px-2.5 py-2 text-[13px]">
      <TriangleAlert :size="16" aria-hidden="true" class="mt-0.5 shrink-0 text-warning" />
      <span>{{ NO_COLORMAP_MESSAGE }}</span>
    </p>

    <template v-if="style.mode !== 'palette'">
      <fieldset v-if="style.mode === 'rgb' && statsStatus !== 'error'" :aria-label="channelGroupLabel(layer.name)" class="m-0 min-w-0 border-0 p-0">
        <legend class="pb-1 text-[13px] text-muted">{{ CHANNEL_LEGEND }}</legend>
        <div class="grid grid-cols-3 gap-1.5">
          <label
            v-for="option in channelOptions"
            :key="option.letter"
            class="relative flex min-h-11 cursor-pointer flex-col gap-px rounded-control border border-border-strong px-1.5 py-[5px] text-xs leading-tight hover:bg-surface-raised has-checked:border-2 has-checked:border-accent has-checked:bg-accent/15 has-checked:px-[5px] has-checked:py-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              v-model="channel"
              type="radio"
              :name="`${bodyId}-channel`"
              :value="option.index"
              class="absolute inset-0 m-0 cursor-pointer opacity-0"
            />
            <Check
              v-if="channel === option.index"
              :size="12"
              aria-hidden="true"
              class="absolute top-[3px] right-[3px] text-accent"
            />
            <span :class="['whitespace-nowrap text-text', channel === option.index ? 'font-bold' : 'font-medium']">{{ option.name }}</span>
            <span class="whitespace-nowrap text-muted tabular-nums">{{ option.range }}</span>
          </label>
        </div>
      </fieldset>

      <!-- Statistics are loading: a placeholder of the same size, so the row does not jump. -->
      <template v-if="statsStatus === 'loading'">
        <div class="h-11 animate-pulse rounded-control bg-surface-raised-strong motion-reduce:animate-none" aria-hidden="true" />
        <div class="h-[60px] animate-pulse rounded-control bg-surface-raised-strong motion-reduce:animate-none" aria-hidden="true" />
      </template>

      <div v-else-if="statsStatus === 'error'" class="flex items-center gap-2 text-[13px] text-danger">
        <span>{{ STATS_ERROR_MESSAGE }}</span>
        <UiButton size="sm" @click="retryStats">{{ STATS_RETRY_LABEL }}</UiButton>
      </div>

      <template v-else>
        <svg
          v-if="histogram"
          class="block h-11 w-full rounded-control bg-surface-raised"
          viewBox="0 0 128 44"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect
            v-for="(bar, i) in histogram.bars"
            :key="i"
            :x="i"
            :y="42 - Math.max(bar.height > 0 ? 1 : 0, bar.height * 38)"
            width="1"
            :height="Math.max(bar.height > 0 ? 1 : 0, bar.height * 38)"
            :class="['fill-muted', bar.inRange ? '' : 'opacity-35']"
          />
          <line :x1="histogram.minMark * 128" :x2="histogram.minMark * 128" y1="0" y2="44" class="stroke-accent" stroke-width="1.5" vector-effect="non-scaling-stroke" />
          <line :x1="histogram.maxMark * 128" :x2="histogram.maxMark * 128" y1="0" y2="44" class="stroke-accent" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        </svg>

        <p v-if="noPixels" class="text-[13px] text-muted">{{ NO_VALID_PIXELS_MESSAGE }}</p>

        <div v-for="which in (['min', 'max'] as const)" :key="which" class="grid grid-cols-[28px_1fr_92px] items-center gap-2">
          <span class="text-[13px] text-muted">{{ which === 'min' ? FIELD_LABELS.min : FIELD_LABELS.max }}</span>
          <UiSlider
            :model-value="range ? range[which] : 0"
            :min="domain?.min ?? 0"
            :max="domain?.max ?? 1"
            :step="step"
            :label="which === 'min' ? labels.min : labels.max"
            :value-text="range ? format(range[which]) : undefined"
            :disabled="slidersDisabled"
            @update:model-value="onSlider(which, $event)"
            @change="commitSlider"
          />
          <input
            type="number"
            step="any"
            inputmode="decimal"
            :aria-label="which === 'min' ? labels.minNumber : labels.maxNumber"
            :value="which === 'min' ? minText : maxText"
            :disabled="slidersDisabled"
            class="h-7 w-full rounded-control border border-border-strong bg-surface-raised px-1.5 text-right tabular-nums [appearance:textfield] disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            @input="setText(which, $event)"
            @keydown.enter.prevent="commitNumber(which)"
            @blur="commitNumber(which)"
          />
        </div>
        <p v-if="noteVisible" class="text-xs text-muted">{{ STATS_ESTIMATE_NOTE }}</p>
      </template>
    </template>

    <div>
      <UiButton :aria-label="labels.restore" :aria-disabled="isDefault" @click="restore">{{ RESTORE_DEFAULT_LABEL }}</UiButton>
    </div>
  </div>
</template>
