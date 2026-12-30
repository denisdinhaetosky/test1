<script setup lang="ts">
import { Info, Pentagon, Square, Trash2, VectorSquare } from '@lucide/vue'
import { computed, inject, nextTick, onBeforeUnmount, onMounted } from 'vue'
import { drawKey } from '../composables/drawKey'
import { shouldLeaveToolOnEscape, TOOL_BUTTON_ID } from '../lib/drawKeys'
import { DRAW_BUTTON_LABELS, DRAW_TOOLBAR_LABEL, drawHint } from '../lib/drawMessages'
import type { DrawMode } from '../lib/drawRegions'
import UiIconButton from './ui/UiIconButton.vue'

const injected = inject(drawKey)
if (!injected) throw new Error('DrawToolbar needs the draw state provided by MapView.')
const draw = injected

const hint = computed(() => drawHint(draw.mode.value))
const canRemove = computed(() => draw.selectedId.value !== null)

/** A tool button is a toggle: pressing the tool that is on turns it off. */
function toggle(tool: 'rectangle' | 'polygon' | 'edit'): void {
  draw.setMode(draw.mode.value === tool ? 'idle' : tool)
}

/** Esc leaves the tool; focus goes back to its button when it was on the map (or nowhere), not when it is in a form. */
function onKeydown(event: KeyboardEvent): void {
  const target = event.target instanceof Element ? event.target : null
  const mode: DrawMode = draw.mode.value
  const leave = shouldLeaveToolOnEscape({
    key: event.key,
    defaultPrevented: event.defaultPrevented,
    insideOverlay: !!target?.closest('[role="dialog"], [role="menu"], [role="listbox"]'),
    mode,
  })
  if (!leave) return
  draw.setMode('idle')
  const active = document.activeElement
  if (!active || active === document.body || active.closest('.maplibregl-map')) {
    const id = TOOL_BUTTON_ID[mode]
    if (id) void nextTick(() => document.getElementById(id)?.focus())
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

// Pressed: filled with the accent (also while hovered); not pressed: normal text colour instead of the muted toggle colour.
const TOOL_CLASS =
  'size-9 aria-[pressed=false]:text-text aria-pressed:bg-accent-solid aria-pressed:text-on-accent aria-pressed:enabled:hover:bg-accent-solid'
</script>

<template>
  <!-- Below the zoom control (top 52px + 65px + gap). The hint is part of the toolbar and its live region is always there. -->
  <div
    role="toolbar"
    :aria-label="DRAW_TOOLBAR_LABEL"
    aria-orientation="vertical"
    class="mv-float absolute top-[125px] right-3 z-20 flex items-stretch rounded-[12px]"
  >
    <div
      role="status"
      :class="[
        'flex gap-2 text-xs leading-[1.45]',
        hint ? 'w-[214px] items-start border-r border-border py-2.5 pr-1.5 pl-3' : 'w-0 overflow-hidden',
      ]"
    >
      <template v-if="hint">
        <Info :size="16" aria-hidden="true" class="mt-px shrink-0 text-accent" />
        <p class="m-0">
          <b class="font-semibold">{{ hint.title }}.</b> {{ hint.text }}
        </p>
      </template>
    </div>
    <div class="flex flex-col gap-0.5 p-1">
      <UiIconButton
        id="mv-draw-rectangle"
        :class="TOOL_CLASS"
        :label="DRAW_BUTTON_LABELS.rectangle"
        :icon="Square"
        :pressed="draw.mode.value === 'rectangle'"
        tooltip-side="left"
        @click="toggle('rectangle')"
      />
      <UiIconButton
        id="mv-draw-polygon"
        :class="TOOL_CLASS"
        :label="DRAW_BUTTON_LABELS.polygon"
        :icon="Pentagon"
        :pressed="draw.mode.value === 'polygon'"
        tooltip-side="left"
        @click="toggle('polygon')"
      />
      <UiIconButton
        id="mv-draw-edit"
        :class="TOOL_CLASS"
        :label="DRAW_BUTTON_LABELS.edit"
        :icon="VectorSquare"
        :pressed="draw.mode.value === 'edit'"
        tooltip-side="left"
        @click="toggle('edit')"
      />
      <span aria-hidden="true" class="mx-1 my-0.5 h-px bg-border" />
      <UiIconButton
        id="mv-draw-remove"
        class="size-9"
        :label="DRAW_BUTTON_LABELS.remove"
        :icon="Trash2"
        :aria-disabled="!canRemove"
        tooltip-side="left"
        @click="draw.removeSelected()"
      />
    </div>
  </div>
</template>
