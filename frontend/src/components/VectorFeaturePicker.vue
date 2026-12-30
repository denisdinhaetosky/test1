<script setup lang="ts">
import { Focus, Info, MousePointerClick } from '@lucide/vue'
import { computed, inject, ref, watch } from 'vue'
import { pickKey } from '../composables/pickKey'
import { featureOptionLabel, listMode, parseFid } from '../lib/featurePick'
import {
  FEATURE_PLACEHOLDER,
  featureDisplayName,
  FEATURES_EMPTY,
  FEATURES_ERROR,
  FEATURES_LOADING,
  fidErrorMessage,
  PICK_BUTTON_LABEL,
  PICK_HINT,
  PICK_LAYER_NOTE,
  PICK_NO_LAYER,
  selectedFeatureMessage,
  tooManyFeaturesMessage,
  zoomToFeatureLabel,
} from '../lib/featurePickMessages'
import UiButton from './ui/UiButton.vue'
import UiIconButton from './ui/UiIconButton.vue'
import UiSelect from './ui/UiSelect.vue'

/** Choosing one polygon of a vector layer as the region to analyse (CR-09 FE-27); the Analysis tab (FE-28) shows it. */
const injected = inject(pickKey)
if (!injected) throw new Error('VectorFeaturePicker needs the pick API provided by MapView')
const pick = injected

const NONE = -1
const layerId = ref<string | null>(null)
const fidText = ref('')
const fidError = ref<string | null>(null)

const layerOptions = computed(() => pick.pickable.value.map((l) => ({ value: l.id, label: l.name })))
const list = computed(() => pick.featureList.value)
const mode = computed(() => listMode(list.value.items.length))
const featureOptions = computed(() => [
  { value: NONE, label: FEATURE_PLACEHOLDER },
  ...list.value.items.map((i) => ({ value: i.fid, label: featureOptionLabel(i) })),
])
const chosen = computed(() => (pick.selection.value && pick.selection.value.layerId === layerId.value ? pick.selection.value.fid : NONE))
const selectedText = computed(() => {
  const item = pick.selectedItem.value
  if (!item || chosen.value === NONE) return null
  return selectedFeatureMessage(featureDisplayName(item), item.geometryType)
})
/** Shown with the selected feature, not while picking on the map. */
const zoomLabel = computed(() => (pick.selectedItem.value && selectedText.value && !pick.picking.value ? zoomToFeatureLabel(featureDisplayName(pick.selectedItem.value)) : null))

// Keep the layer of this form one that can be picked from; a layer that was picked from stays the default.
watch(
  pick.pickable,
  (layers) => {
    if (layers.some((l) => l.id === layerId.value)) return
    layerId.value = pick.selection.value && layers.some((l) => l.id === pick.selection.value?.layerId) ? pick.selection.value.layerId : (layers[0]?.id ?? null)
  },
  { immediate: true },
)

watch(
  layerId,
  (id, previous) => {
    fidText.value = ''
    fidError.value = null
    if (previous && pick.picking.value && pick.pickTarget.value === previous) pick.togglePicking(previous)
    if (id) void pick.loadFeatures(id)
  },
  { immediate: true },
)

function onLayer(value: string | number): void {
  const id = String(value)
  // The form shows one layer; a feature chosen on another one would stay selected without being shown.
  if (pick.selection.value && pick.selection.value.layerId !== id) pick.clear()
  layerId.value = id
}

function onFeature(value: string | number): void {
  if (!layerId.value) return
  if (value === NONE) pick.clear()
  else pick.select(layerId.value, Number(value))
}

function applyFid(): void {
  if (!layerId.value) return
  const result = parseFid(fidText.value, list.value.items)
  if (!result.ok) {
    fidError.value = fidErrorMessage(result.error, fidText.value.trim())
    return
  }
  fidError.value = null
  pick.select(layerId.value, result.fid)
}

function retry(): void {
  if (layerId.value) void pick.loadFeatures(layerId.value)
}
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div v-if="!layerId" class="flex items-start gap-2 rounded-control border border-border bg-surface-raised p-2.5 text-[13px]">
      <Info :size="16" aria-hidden="true" class="mt-px shrink-0 text-accent" />
      <p class="m-0">{{ PICK_NO_LAYER }}</p>
    </div>

    <template v-else>
      <div class="grid grid-cols-[56px_1fr] items-center gap-x-2 gap-y-2">
        <span class="text-[13px] text-muted">Layer</span>
        <UiSelect :model-value="layerId" :options="layerOptions" label="Layer vector" @update:model-value="onLayer" />
      </div>
      <p class="m-0 -mt-1 text-xs text-muted">{{ PICK_LAYER_NOTE }}</p>

      <p v-if="list.status === 'loading'" class="m-0 text-[13px] text-muted" role="status">{{ FEATURES_LOADING }}</p>
      <div v-else-if="list.status === 'error'" class="flex flex-col items-start gap-2 text-[13px]" role="alert">
        <p class="m-0 text-danger">{{ FEATURES_ERROR }}</p>
        <UiButton size="sm" @click="retry">Thử lại</UiButton>
      </div>
      <p v-else-if="list.items.length === 0" class="m-0 text-[13px] text-muted">{{ FEATURES_EMPTY }}</p>
      <template v-else-if="mode === 'select'">
        <div class="grid grid-cols-[56px_1fr] items-center gap-x-2">
          <span class="text-[13px] text-muted">Feature</span>
          <UiSelect :model-value="chosen" :options="featureOptions" label="Feature" @update:model-value="onFeature" />
        </div>
      </template>
      <template v-else>
        <div class="grid grid-cols-[56px_1fr] items-center gap-x-2">
          <label class="text-[13px] text-muted" for="mv-pick-fid">fid</label>
          <input
            id="mv-pick-fid"
            v-model="fidText"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            aria-label="fid của feature"
            :aria-invalid="fidError ? true : undefined"
            :aria-describedby="fidError ? 'mv-pick-fid-error' : undefined"
            class="h-8 w-full rounded-control border border-border-strong bg-surface-raised px-2.5 tabular-nums aria-[invalid=true]:border-danger"
            @change="applyFid"
            @keydown.enter="applyFid"
          />
        </div>
        <p class="m-0 text-xs text-muted">{{ tooManyFeaturesMessage(list.items.length) }}</p>
        <p v-if="fidError" id="mv-pick-fid-error" class="m-0 text-[13px] text-danger" role="alert">{{ fidError }}</p>
      </template>

      <div>
        <UiButton
          id="mv-pick-feature"
          size="sm"
          :variant="pick.picking.value ? 'primary' : 'secondary'"
          :aria-pressed="pick.picking.value"
          @click="pick.togglePicking(layerId)"
        >
          <MousePointerClick :size="16" aria-hidden="true" />
          {{ PICK_BUTTON_LABEL }}
        </UiButton>
      </div>
      <div class="flex items-center gap-2">
        <div role="status" class="min-w-0 flex-1 text-xs leading-[1.45]">
          <p v-if="pick.picking.value" class="m-0 flex items-start gap-2">
            <Info :size="16" aria-hidden="true" class="mt-px shrink-0 text-accent" />
            <span>{{ PICK_HINT }}</span>
          </p>
          <p v-else-if="selectedText" class="m-0 text-[13px]">{{ selectedText }}</p>
        </div>
        <!-- Outside the status region: a button must not be read out as part of the announcement. -->
        <UiIconButton v-if="zoomLabel" :label="zoomLabel" :icon="Focus" size="sm" @click="pick.zoomToSelected()" />
      </div>
    </template>
  </div>
</template>
