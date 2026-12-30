<script setup lang="ts">
import { Ban, Check, Globe, Layers, LoaderCircle, X } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, ref, watch, type Component } from 'vue'
import { groupForPicker, type Basemap } from '../lib/basemaps'
import {
  BASEMAP_BUTTON_LABEL,
  BASEMAP_CLOSE_LABEL,
  BASEMAP_DIALOG_LABEL,
  BASEMAP_GROUP_LABELS,
  BASEMAP_LOADING_MESSAGE,
} from '../lib/basemapMessages'
import { thumbnailFor } from '../lib/basemapThumbnails'
import UiIconButton from './ui/UiIconButton.vue'

const props = defineProps<{
  catalog: Basemap[]
  selectedId: string
  loading: boolean
}>()
const emit = defineEmits<{ select: [id: string] }>()
// The popover can also be opened from the Basemap row of the Layer tab, so MapView holds the state.
const open = defineModel<boolean>('open', { default: false })

/** Anything that opens the popover from elsewhere carries this attribute; a click on it is not "outside". */
const OPENER_ATTRIBUTE = 'data-basemap-opener'

const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const dialog = ref<HTMLElement | null>(null)

const groups = computed(() => groupForPicker(props.catalog))
const sections = computed(() =>
  [
    { id: 'vector', title: BASEMAP_GROUP_LABELS.vector as string | null, items: groups.value.vector },
    { id: 'raster', title: BASEMAP_GROUP_LABELS.raster as string | null, items: groups.value.raster },
    { id: 'none', title: null, items: groups.value.none },
  ].filter((s) => s.items.length > 0),
)
const current = computed(() => props.catalog.find((b) => b.id === props.selectedId) ?? null)

/** A basemap without a preview image gets an icon. */
function fallbackIcon(basemap: Basemap): Component {
  return basemap.kind === 'none' ? Ban : Globe
}

function choose(id: string): void {
  emit('select', id)
}

function close(returnFocus: boolean): void {
  open.value = false
  if (returnFocus) void nextTick(() => trigger.value?.focus())
}

/** Opening puts focus on the radio of the current basemap, so the arrow keys work at once. */
watch(open, (isOpen) => {
  if (!isOpen) return
  void nextTick(() => dialog.value?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus())
})

// Esc closes it wherever the focus is (it may be on the "Đổi basemap" button of the Layer tab), focus goes to the button.
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && open.value) close(true)
}

// Not modal: a click outside closes it, and focus goes where the click put it.
function onPointerdown(event: PointerEvent): void {
  const target = event.target as Element | null
  if (!open.value || !target || root.value?.contains(target) || target.closest(`[${OPENER_ATTRIBUTE}]`)) return
  close(false)
}
document.addEventListener('pointerdown', onPointerdown)
document.addEventListener('keydown', onKeydown)
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerdown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="root" class="absolute top-3 right-3 z-30">
    <button
      id="mv-basemap-button"
      ref="trigger"
      type="button"
      aria-haspopup="dialog"
      :aria-expanded="open"
      class="mv-float inline-flex h-10 cursor-pointer items-center gap-2 rounded-[12px] pr-3 pl-1.5 font-medium hover:bg-surface-raised"
      @click="open = !open"
    >
      <span class="grid h-7 w-[30px] place-items-center overflow-hidden rounded-[7px] border border-border-strong bg-surface-raised text-muted" aria-hidden="true">
        <img v-if="current && thumbnailFor(current.id)" :src="thumbnailFor(current.id)!" alt="" width="30" height="28" class="h-full w-full object-cover" />
        <component :is="current ? fallbackIcon(current) : Globe" v-else :size="16" />
      </span>
      <Layers :size="16" aria-hidden="true" />{{ BASEMAP_BUTTON_LABEL }}
    </button>

    <div
      v-show="open"
      ref="dialog"
      role="dialog"
      :aria-label="BASEMAP_DIALOG_LABEL"
      class="mv-float absolute top-full right-0 mt-2 max-h-[calc(100vh-72px)] w-[320px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-panel p-3 max-[1023px]:w-[300px]"
    >
      <div class="mb-1 flex justify-end">
        <UiIconButton :label="BASEMAP_CLOSE_LABEL" :icon="X" size="sm" @click="close(true)" />
      </div>
      <div v-for="section in sections" :key="section.id" role="group" :aria-label="section.title ?? undefined" class="not-first:mt-3">
        <h3 v-if="section.title" class="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{{ section.title }}</h3>
        <div class="grid grid-cols-2 gap-2">
          <label
            v-for="basemap in section.items"
            :key="basemap.id"
            class="relative flex cursor-pointer flex-col gap-1 rounded-row border-2 border-transparent p-1 text-[13px] hover:bg-surface-raised has-checked:border-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="basemap"
              :value="basemap.id"
              :checked="basemap.id === selectedId"
              class="sr-only"
              @change="choose(basemap.id)"
            />
            <span
              :class="[
                'relative grid h-20 place-items-center overflow-hidden rounded-[7px] border border-border-strong bg-surface-raised text-muted',
                basemap.kind === 'none' ? 'border-dashed' : '',
              ]"
            >
              <img v-if="thumbnailFor(basemap.id)" :src="thumbnailFor(basemap.id)!" alt="" width="192" height="120" class="h-full w-full object-cover" />
              <component :is="fallbackIcon(basemap)" v-else :size="24" aria-hidden="true" />
              <template v-if="basemap.id === selectedId">
                <span v-if="loading" class="absolute inset-0 grid place-items-center bg-surface/70 text-accent">
                  <LoaderCircle :size="22" aria-hidden="true" class="motion-safe:animate-spin" />
                </span>
                <span v-else class="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-accent-solid text-on-accent">
                  <Check :size="12" aria-hidden="true" />
                </span>
              </template>
            </span>
            <span class="truncate px-0.5">{{ basemap.name }}</span>
          </label>
        </div>
      </div>
      <!-- Always in the DOM: a live region that is inserted together with its text is often not announced. -->
      <p role="status" class="mt-2.5 min-h-4 text-xs text-muted">{{ loading ? BASEMAP_LOADING_MESSAGE : '' }}</p>
    </div>
  </div>
</template>
