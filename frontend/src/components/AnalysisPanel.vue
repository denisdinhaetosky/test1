<script setup lang="ts">
import { ChevronDown, ChevronRight, CircleAlert, Focus, Info, LoaderCircle } from '@lucide/vue'
import { computed, inject, nextTick, ref, watch } from 'vue'
import { drawKey } from '../composables/drawKey'
import { toastsKey } from '../composables/toastsKey'
import { useAnalysis } from '../composables/useAnalysis'
import { layersKey } from '../composables/layersKey'
import { pickKey } from '../composables/pickKey'
import { useRamps } from '../composables/useRamps'
import { bandOptions, candidateLabel, fileScaling, fileScalingText, parseDecimal } from '../lib/analysis'
import {
  BAND_PLACEHOLDER,
  CANCEL_LABEL,
  COMPUTE_LABEL,
  COMPUTING_LABEL,
  COMPUTING_STATUS,
  hiddenRastersNote,
  missingBandsText,
  SAME_BAND_TEXT,
  NO_COVERING_RASTER_TEXT,
  NO_COVERING_RASTER_TITLE,
  INDEX_FORMULA,
  INDEX_LABEL,
  NO_RASTER_TEXT,
  NO_RASTER_TITLE,
  OPEN_DATASET_TAB,
  RECOMPUTE_LABEL,
  REGION_SOURCE_DRAWN,
  REGION_SOURCE_FEATURE,
  REGION_SOURCE_LABEL,
  RESULT_TITLE,
  SCALE_FORMULA_NOTE,
  SCALE_OVERRIDE_ACTIVE,
  SCALE_OVERRIDE_BUTTON,
  SCALE_OVERRIDE_NOTE,
  SCALE_RESET_BUTTON,
  SCALE_TITLE,
  zoomToRasterLabel,
} from '../lib/analysisMessages'
import AnalysisResult from './AnalysisResult.vue'
import DrawnRegionList from './DrawnRegionList.vue'
import VectorFeaturePicker from './VectorFeaturePicker.vue'
import UiButton from './ui/UiButton.vue'
import UiIconButton from './ui/UiIconButton.vue'
import UiSelect from './ui/UiSelect.vue'

defineEmits<{ 'open-dataset-tab': [] }>()

const injected = { layers: inject(layersKey), draw: inject(drawKey), pick: inject(pickKey), toasts: inject(toastsKey) }
if (!injected.layers || !injected.draw || !injected.pick || !injected.toasts) throw new Error('AnalysisPanel needs the layers, draw, pick and toast APIs provided by MapView')
const { layers: layersApi, draw, pick, toasts } = injected

const analysis = useAnalysis(layersApi, draw, pick, toasts)
const ramps = useRamps()
const ramp = computed(() => ramps.value.find((r) => r.id === 'rdylgn')?.stops ?? null)

const NONE = 0
const rasterOptions = computed(() => analysis.candidates.value.map((c) => ({ value: c.raster.layer.id, label: candidateLabel(c) })))
const options = computed(() => (analysis.raster.value ? [{ value: NONE, label: BAND_PLACEHOLDER }, ...bandOptions(analysis.raster.value.meta)] : []))
const scaleOpen = ref(false)
const overriding = computed(() => analysis.override.value.enabled)
const fileText = computed(() => (analysis.raster.value ? fileScalingText(analysis.raster.value.meta, analysis.bands.value) : ''))
const scaleNote = computed(() => (overriding.value ? SCALE_OVERRIDE_ACTIVE : fileText.value))
const sameBands = computed(() => analysis.reason.value === 'sameBand')
/** Bands still to choose: the selects are marked and a line says what is missing, so the blocked Compute button explains itself (FE-32). */
const missing = computed(() => ({ red: !!analysis.raster.value && analysis.bands.value.red === null, nir: !!analysis.raster.value && analysis.bands.value.nir === null }))
const missingText = computed(() => missingBandsText(missing.value.red, missing.value.nir))
const bandMessageId = computed(() => (sameBands.value ? 'mv-an-bands-same' : missingText.value ? 'mv-an-bands-missing' : undefined))

const SCALE_ROWS = [
  { role: 'red', name: 'Red' },
  { role: 'nir', name: 'NIR' },
] as const

function shown(role: 'red' | 'nir', field: 'scale' | 'offset'): string {
  if (overriding.value) return analysis.override.value[role][field]
  const meta = analysis.raster.value?.meta
  if (!meta) return ''
  return String(fileScaling(meta, analysis.bands.value[role])[field]).replace('.', ',')
}

function invalid(role: 'red' | 'nir', field: 'scale' | 'offset'): boolean {
  if (!overriding.value) return false
  const value = parseDecimal(analysis.override.value[role][field])
  return value === null || (field === 'scale' && value === 0)
}

function onBand(role: 'red' | 'nir', value: string | number): void {
  analysis.setBand(role, Number(value) === NONE ? null : Number(value))
}

function onSource(next: 'drawn' | 'feature'): void {
  analysis.setSource(next)
  if (next === 'drawn' && draw.mode.value === 'pickFeature') draw.setMode('idle')
}

watch(
  () => analysis.override.value.enabled,
  (on) => {
    if (on) scaleOpen.value = true
  },
)

// While computing the button is disabled, so focus goes to "Hủy" and comes back when it ends (keyboard users keep their place).
async function run(): Promise<void> {
  const running = analysis.compute()
  await nextTick()
  document.getElementById('mv-an-cancel')?.focus()
  await running
  await nextTick()
  const active = document.activeElement
  if (!active || active === document.body || active.id === 'mv-an-cancel') document.getElementById('mv-an-compute')?.focus()
}

function cancel(): void {
  analysis.cancel()
  void nextTick(() => document.getElementById('mv-an-compute')?.focus())
}

const blocked = computed(() => analysis.reason.value !== null)
const status = computed(() => (analysis.computing.value ? COMPUTING_STATUS : analysis.announcement.value))
</script>

<template>
  <div class="flex flex-col gap-4 px-3 pt-2 pb-3">
    <section aria-label="Đầu vào" class="flex flex-col gap-2.5">
      <h2 class="m-0 text-xs font-semibold tracking-wide text-muted uppercase">Đầu vào</h2>
      <p role="status" :class="analysis.rasterNotice.value ? 'm-0 flex items-start gap-2 rounded-control border border-accent px-2.5 py-1.5 text-[13px]' : 'sr-only'">
        <Info v-if="analysis.rasterNotice.value" :size="14" aria-hidden="true" class="mt-0.5 shrink-0 text-accent" />
        <span>{{ analysis.rasterNotice.value }}</span>
      </p>
      <div v-if="analysis.rasters.value.length === 0" class="flex items-start gap-2 rounded-control border border-border bg-surface-raised p-2.5 text-[13px]">
        <Info :size="16" aria-hidden="true" class="mt-px shrink-0 text-accent" />
        <div class="flex flex-col items-start gap-2">
          <div>
            <b class="block">{{ NO_RASTER_TITLE }}</b>
            {{ NO_RASTER_TEXT }}
          </div>
          <UiButton size="sm" @click="$emit('open-dataset-tab')">{{ OPEN_DATASET_TAB }}</UiButton>
        </div>
      </div>
      <div v-else-if="analysis.candidates.value.length === 0" class="flex items-start gap-2 rounded-control border border-border bg-surface-raised p-2.5 text-[13px]">
        <Info :size="16" aria-hidden="true" class="mt-px shrink-0 text-accent" />
        <div>
          <b class="block">{{ NO_COVERING_RASTER_TITLE }}</b>
          {{ NO_COVERING_RASTER_TEXT }}
        </div>
      </div>
      <template v-else>
        <div class="grid grid-cols-[56px_1fr] items-center gap-x-2 gap-y-2">
          <span class="text-[13px] text-muted">Raster</span>
          <div class="flex min-w-0 items-center gap-1">
            <UiSelect class="flex-1" :model-value="analysis.rasterLayerId.value ?? ''" :options="rasterOptions" label="Raster" @update:model-value="analysis.setRaster(String($event))" />
            <UiIconButton v-if="analysis.raster.value" :label="zoomToRasterLabel(analysis.raster.value.layer.name)" :icon="Focus" size="sm" @click="layersApi.zoomTo(analysis.raster.value.layer.id)" />
          </div>
          <p v-if="analysis.hiddenRasters.value > 0" class="col-start-2 m-0 -mt-1 text-xs text-muted">{{ hiddenRastersNote(analysis.hiddenRasters.value) }}</p>
          <span class="text-[13px] text-muted">Chỉ số</span>
          <span class="flex items-baseline gap-2">{{ INDEX_LABEL }} <span class="text-xs text-muted">{{ INDEX_FORMULA }}</span></span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div class="flex flex-col gap-1">
            <span class="text-[13px] text-muted">Red</span>
            <UiSelect
              :model-value="analysis.bands.value.red ?? NONE"
              :options="options"
              label="Band Red"
              :invalid="missing.red || sameBands"
              :describedby="missing.red || sameBands ? bandMessageId : undefined"
              @update:model-value="onBand('red', $event)"
            />
          </div>
          <div class="flex flex-col gap-1">
            <span class="text-[13px] text-muted">NIR</span>
            <UiSelect
              :model-value="analysis.bands.value.nir ?? NONE"
              :options="options"
              label="Band NIR"
              :invalid="missing.nir || sameBands"
              :describedby="missing.nir || sameBands ? bandMessageId : undefined"
              @update:model-value="onBand('nir', $event)"
            />
          </div>
        </div>
        <p v-if="sameBands" id="mv-an-bands-same" class="m-0 flex items-start gap-2 text-[13px] text-danger" role="alert">
          <CircleAlert :size="14" aria-hidden="true" class="mt-0.5 shrink-0" />
          <span>{{ SAME_BAND_TEXT }}</span>
        </p>
        <p v-else-if="missingText" id="mv-an-bands-missing" class="m-0 flex items-start gap-2 text-[13px] text-danger">
          <CircleAlert :size="14" aria-hidden="true" class="mt-0.5 shrink-0" />
          <span>{{ missingText }}</span>
        </p>
        <p v-if="analysis.hint.value && !sameBands" class="m-0 flex items-start gap-2 text-[13px] text-muted">
          <Info :size="14" aria-hidden="true" class="mt-0.5 shrink-0" />
          <span>{{ analysis.hint.value }}</span>
        </p>

        <div class="flex flex-col gap-2">
          <button
            type="button"
            class="flex w-full items-center gap-1.5 rounded-control py-1 text-left hover:bg-surface-raised"
            :aria-expanded="scaleOpen"
            aria-controls="mv-an-scale"
            @click="scaleOpen = !scaleOpen"
          >
            <component :is="scaleOpen ? ChevronDown : ChevronRight" :size="16" aria-hidden="true" class="shrink-0" />
            <span class="font-medium">{{ SCALE_TITLE }}</span>
            <span class="min-w-0 truncate text-xs text-muted">{{ scaleNote }}</span>
          </button>
          <div v-show="scaleOpen" id="mv-an-scale" class="flex flex-col gap-2">
            <div class="grid grid-cols-[44px_1fr_1fr] items-center gap-x-2 gap-y-1.5" role="group" aria-label="Scale và offset của từng band">
              <span />
              <span class="text-xs text-muted">Scale</span>
              <span class="text-xs text-muted">Offset</span>
              <template v-for="row in SCALE_ROWS" :key="row.role">
                <span class="text-[13px] text-muted">{{ row.name }}</span>
                <template v-for="field in ['scale', 'offset'] as const" :key="field">
                  <input
                    type="text"
                    inputmode="decimal"
                    autocomplete="off"
                    :aria-label="`${field === 'scale' ? 'Scale' : 'Offset'} của band ${row.name}`"
                    :aria-invalid="invalid(row.role, field) ? true : undefined"
                    :disabled="!overriding"
                    :value="shown(row.role, field)"
                    class="h-8 w-full rounded-control border border-border-strong bg-surface-raised px-2 tabular-nums disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger"
                    @input="analysis.setOverrideField(row.role, field, ($event.target as HTMLInputElement).value)"
                  />
                </template>
              </template>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <UiButton v-if="!overriding" size="sm" @click="analysis.startOverride()">{{ SCALE_OVERRIDE_BUTTON }}</UiButton>
              <UiButton v-else size="sm" @click="analysis.stopOverride()">{{ SCALE_RESET_BUTTON }}</UiButton>
              <span class="text-xs text-muted">{{ overriding ? SCALE_OVERRIDE_NOTE : SCALE_FORMULA_NOTE }}</span>
            </div>
          </div>
        </div>
      </template>
    </section>

    <section aria-label="Vùng" class="flex flex-col gap-2.5">
      <h2 class="m-0 text-xs font-semibold tracking-wide text-muted uppercase">Vùng</h2>
      <div role="radiogroup" :aria-label="REGION_SOURCE_LABEL" class="grid grid-cols-2 gap-1 rounded-control border border-border-strong bg-surface-raised p-0.5">
        <label
          v-for="s in [['drawn', REGION_SOURCE_DRAWN], ['feature', REGION_SOURCE_FEATURE]] as const"
          :key="s[0]"
          :class="[
            'relative flex h-7 cursor-pointer items-center justify-center rounded-[4px] px-2 text-[13px] font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-accent',
            analysis.source.value === s[0] ? 'bg-accent-solid text-on-accent' : 'hover:bg-surface-raised-strong',
          ]"
        >
          <input type="radio" name="analysis-source" class="absolute inset-0 m-0 cursor-pointer opacity-0" :value="s[0]" :checked="analysis.source.value === s[0]" @change="onSource(s[0])" />
          {{ s[1] }}
        </label>
      </div>
      <DrawnRegionList v-if="analysis.source.value === 'drawn'" />
      <VectorFeaturePicker v-else />
    </section>

    <section aria-label="Tính" class="flex flex-col gap-2.5">
      <div v-if="analysis.computing.value" class="grid grid-cols-[1fr_auto] gap-2">
        <UiButton variant="primary" disabled>
          <LoaderCircle :size="16" aria-hidden="true" class="motion-safe:animate-spin" />
          {{ COMPUTING_LABEL }}
        </UiButton>
        <UiButton id="mv-an-cancel" @click="cancel">{{ CANCEL_LABEL }}</UiButton>
      </div>
      <UiButton v-else id="mv-an-compute" variant="primary" class="w-full" :aria-disabled="blocked" :aria-describedby="blocked ? 'mv-an-why' : undefined" @click="run">
        {{ analysis.result.value ? RECOMPUTE_LABEL : COMPUTE_LABEL }}
      </UiButton>
      <p v-if="analysis.reasonText.value && !analysis.computing.value" id="mv-an-why" class="m-0 flex items-start gap-2 text-[13px] text-muted">
        <Info :size="14" aria-hidden="true" class="mt-0.5 shrink-0" />
        <span>{{ analysis.reasonText.value }}</span>
      </p>

      <div :aria-busy="analysis.computing.value">
        <p role="status" class="sr-only">{{ status }}</p>
        <div v-if="analysis.computing.value" class="flex flex-col gap-2" aria-hidden="true">
          <h2 class="m-0 text-sm font-semibold normal-case">{{ RESULT_TITLE }}</h2>
          <div class="flex items-center gap-2 text-[13px] text-muted">
            <LoaderCircle :size="14" class="motion-safe:animate-spin" />{{ COMPUTING_STATUS }}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="h-[58px] animate-pulse rounded-control bg-surface-raised-strong motion-reduce:animate-none" />
            <div class="h-[58px] animate-pulse rounded-control bg-surface-raised-strong motion-reduce:animate-none" />
          </div>
          <div class="h-14 animate-pulse rounded-control bg-surface-raised-strong motion-reduce:animate-none" />
        </div>
        <AnalysisResult v-else-if="analysis.result.value" :item="analysis.result.value" :stale="analysis.stale.value" :ramp="ramp" />
      </div>
    </section>
  </div>
</template>
