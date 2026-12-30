<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    min?: number
    max?: number
    step?: number
    /** Accessible name (the native range input keeps its keys and value announcement). */
    label: string
    /** Spoken value (`aria-valuetext`), for example a formatted number. */
    valueText?: string
    disabled?: boolean
  }>(),
  { min: 0, max: 100, step: 1, disabled: false },
)
const emit = defineEmits<{
  'update:modelValue': [value: number]
  /** The value was committed: the end of a drag, or a key press. */
  change: [value: number]
}>()

const fill = computed(() => {
  const span = props.max - props.min
  return `${span > 0 ? Math.min(100, Math.max(0, ((props.modelValue - props.min) / span) * 100)) : 0}%`
})

const read = (event: Event) => Number((event.target as HTMLInputElement).value)
</script>

<template>
  <input
    type="range"
    class="mv-slider"
    :style="{ '--mv-fill': fill }"
    :value="modelValue"
    :min="min"
    :max="max"
    :step="step"
    :aria-label="label"
    :aria-valuetext="valueText"
    :disabled="disabled"
    @input="emit('update:modelValue', read($event))"
    @change="emit('change', read($event))"
  />
</template>
