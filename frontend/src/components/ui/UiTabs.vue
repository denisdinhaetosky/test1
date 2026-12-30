<script setup lang="ts">
import { nextTick } from 'vue'
import { nextIndex } from '../../lib/rovingFocus'
import UiBadge from './UiBadge.vue'

export interface UiTab {
  id: string
  label: string
  /** Number shown next to the label. */
  badge?: number
}

const props = defineProps<{
  tabs: UiTab[]
  /** Id of the selected tab. */
  modelValue: string
  /** Accessible name of the tab list. */
  label: string
  /** Unique within the page; ids of tabs and panels are built from it. */
  idPrefix: string
}>()
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()

const tabId = (id: string) => `${props.idPrefix}-tab-${id}`
const panelId = (id: string) => `${props.idPrefix}-panel-${id}`

/** Selects a tab; `focus` also moves keyboard focus to it (for "Mở tab Dataset"). */
function select(id: string, focus = false): void {
  if (!props.tabs.some((t) => t.id === id)) return
  if (id !== props.modelValue) emit('update:modelValue', id)
  if (focus) void nextTick(() => document.getElementById(tabId(id))?.focus())
}

/** Automatic activation: the arrow keys move focus and select the tab together. */
function onKeydown(event: KeyboardEvent): void {
  const current = props.tabs.findIndex((t) => t.id === props.modelValue)
  const target = nextIndex(event.key, current, props.tabs.map(() => false), 'horizontal')
  if (target === null) return
  event.preventDefault()
  if (target >= 0) select(props.tabs[target].id, true)
}

defineExpose({ select })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div role="tablist" :aria-label="label" class="flex gap-1 border-b border-border px-3" @keydown="onKeydown">
      <button
        v-for="tab in tabs"
        :id="tabId(tab.id)"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="tab.id === modelValue"
        :aria-controls="panelId(tab.id)"
        :tabindex="tab.id === modelValue ? 0 : -1"
        :class="[
          'relative inline-flex h-9 items-center gap-1.5 rounded-t-control px-2.5 font-medium transition-colors duration-150 hover:bg-surface-raised hover:text-text',
          tab.id === modelValue
            ? 'text-text after:absolute after:right-2 after:-bottom-px after:left-2 after:h-0.5 after:rounded-sm after:bg-accent'
            : 'text-muted',
        ]"
        @click="select(tab.id)"
      >
        {{ tab.label }}
        <UiBadge v-if="tab.badge !== undefined">{{ tab.badge }}</UiBadge>
      </button>
    </div>
    <!-- Every panel stays mounted (hidden), so state inside a panel survives a tab change. -->
    <div
      v-for="tab in tabs"
      :id="panelId(tab.id)"
      :key="tab.id"
      role="tabpanel"
      :aria-labelledby="tabId(tab.id)"
      :hidden="tab.id !== modelValue"
      class="mv-scroll min-h-0 flex-1 overflow-y-auto"
    >
      <slot :name="tab.id" />
    </div>
  </div>
</template>
