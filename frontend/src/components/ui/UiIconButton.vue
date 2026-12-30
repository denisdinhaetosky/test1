<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(
  defineProps<{
    /** Accessible name and tooltip text. */
    label: string
    icon: Component
    /** Toggle state; leave undefined for a plain button. A toggle gets `aria-pressed`. */
    pressed?: boolean
    size?: 'sm' | 'md'
    disabled?: boolean
    /** Which edge of the button the tooltip lines up with. */
    tooltipAlign?: 'start' | 'end'
  }>(),
  { pressed: undefined, size: 'md', disabled: false, tooltipAlign: 'end' },
)
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :aria-pressed="pressed"
    :disabled="disabled"
    :class="[
      'group relative inline-grid shrink-0 place-items-center rounded-control border border-transparent p-0 transition-colors duration-150',
      size === 'sm' ? 'size-7' : 'size-8',
      pressed === false ? 'text-muted' : '',
      'enabled:hover:bg-surface-raised disabled:cursor-not-allowed disabled:opacity-40',
    ]"
    @click="emit('click', $event)"
  >
    <component :is="icon" :size="size === 'sm' ? 16 : 18" aria-hidden="true" />
    <span
      aria-hidden="true"
      :class="[
        'pointer-events-none absolute top-full z-50 mt-1.5 hidden rounded-control bg-text px-2 py-1 text-xs font-medium whitespace-nowrap text-surface',
        'group-hover:block group-focus-visible:block',
        tooltipAlign === 'end' ? 'right-0' : 'left-0',
      ]"
    >
      {{ label }}
    </span>
  </button>
</template>
