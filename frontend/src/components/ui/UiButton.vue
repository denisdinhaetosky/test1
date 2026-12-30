<script setup lang="ts">
import { computed } from 'vue'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const props = withDefaults(
  defineProps<{
    variant?: Variant
    size?: 'sm' | 'md'
    disabled?: boolean
    /** Looks disabled and does nothing, but stays focusable (for a button that has to explain why it cannot act). */
    ariaDisabled?: boolean
  }>(),
  { variant: 'secondary', size: 'md', disabled: false, ariaDisabled: false },
)
const emit = defineEmits<{ click: [event: MouseEvent] }>()

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent-solid text-on-accent enabled:not-aria-disabled:hover:brightness-110',
  secondary:
    'bg-surface-raised border-border-strong enabled:not-aria-disabled:hover:bg-surface-raised-strong',
  ghost: 'enabled:not-aria-disabled:hover:bg-surface-raised',
  danger: 'text-danger border-danger enabled:not-aria-disabled:hover:bg-surface-raised',
}
const SIZES = { md: 'h-8 px-3', sm: 'h-7 px-2.5 text-[13px]' }

const classes = computed(() => [
  'inline-flex items-center justify-center gap-1.5 rounded-control border border-transparent font-medium whitespace-nowrap',
  'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
  SIZES[props.size],
  VARIANTS[props.variant],
])

function onClick(event: MouseEvent): void {
  if (!props.ariaDisabled) emit('click', event)
}
</script>

<template>
  <button type="button" :class="classes" :disabled="disabled" :aria-disabled="ariaDisabled || undefined" @click="onClick">
    <slot />
  </button>
</template>
