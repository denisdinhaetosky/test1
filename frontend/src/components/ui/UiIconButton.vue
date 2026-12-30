<script setup lang="ts">
import type { Component } from 'vue'

const props = withDefaults(
  defineProps<{
    /** Accessible name and tooltip text. */
    label: string
    icon: Component
    /** Toggle state; leave undefined for a plain button. A toggle gets `aria-pressed`. */
    pressed?: boolean
    size?: 'sm' | 'md'
    disabled?: boolean
    /** Looks disabled but stays focusable and sends no `click`: the button the keyboard user just pressed keeps focus. */
    ariaDisabled?: boolean
    /** Which edge of the button the tooltip lines up with (when it is below the button). */
    tooltipAlign?: 'start' | 'end'
    /** Where the tooltip goes: below the button, or to its left (a button at the right edge of the map). */
    tooltipSide?: 'bottom' | 'left'
  }>(),
  { pressed: undefined, size: 'md', disabled: false, ariaDisabled: false, tooltipAlign: 'end', tooltipSide: 'bottom' },
)
const emit = defineEmits<{ click: [event: MouseEvent] }>()

function onClick(event: MouseEvent): void {
  if (!props.ariaDisabled) emit('click', event)
}
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :aria-pressed="pressed"
    :disabled="disabled"
    :aria-disabled="ariaDisabled || undefined"
    :class="[
      'group relative inline-grid shrink-0 place-items-center rounded-control border border-transparent p-0 transition-colors duration-150',
      size === 'sm' ? 'size-7' : 'size-8',
      pressed === false ? 'text-muted' : '',
      'enabled:not-aria-disabled:hover:bg-surface-raised disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default',
    ]"
    @click="onClick"
  >
    <component :is="icon" :size="size === 'sm' ? 16 : 18" aria-hidden="true" />
    <span
      aria-hidden="true"
      :class="[
        'pointer-events-none absolute z-50 hidden rounded-control bg-text px-2 py-1 text-xs font-medium whitespace-nowrap text-surface',
        'group-hover:block group-focus-visible:block',
        tooltipSide === 'left' ? 'top-1/2 right-full mr-2 -translate-y-1/2' : ['top-full mt-1.5', tooltipAlign === 'end' ? 'right-0' : 'left-0'],
      ]"
    >
      {{ label }}
    </span>
  </button>
</template>
