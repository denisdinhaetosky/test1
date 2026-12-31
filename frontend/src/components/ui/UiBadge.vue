<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'neutral' | 'accent' | 'warning' | 'danger' }>(), { variant: 'neutral' })

const VARIANTS = {
  neutral: 'bg-surface-raised-strong text-text border-transparent',
  accent: 'text-accent border-accent',
  warning: 'text-warning border-warning',
  danger: 'text-danger border-danger',
}
</script>

<template>
  <span
    :class="[
      'inline-flex h-[18px] shrink-0 items-center rounded-full border px-1.5 text-xs leading-none font-semibold whitespace-nowrap',
      VARIANTS[variant],
    ]"
  >
    <slot />
  </span>
</template>
