<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'

export interface UiSelectOption {
  value: string | number
  label: string
  disabled?: boolean
}

const props = defineProps<{
  modelValue: string | number
  options: UiSelectOption[]
  /** Accessible name. */
  label: string
  disabled?: boolean
  /** Marks the value as missing or wrong: `aria-invalid` and a danger border. */
  invalid?: boolean
  /** Id of the text that explains the problem (`aria-describedby`). */
  describedby?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()

function onChange(event: Event): void {
  const raw = (event.target as HTMLSelectElement).value
  // Give back the value in the type the option has (numbers stay numbers).
  const option = props.options.find((o) => String(o.value) === raw)
  if (option) emit('update:modelValue', option.value)
}
</script>

<template>
  <span class="relative block min-w-0">
    <select
      class="mv-select h-8 w-full cursor-pointer appearance-none truncate rounded-control border border-border-strong bg-surface-raised py-0 pr-7 pl-2.5 enabled:hover:bg-surface-raised-strong disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger"
      :value="String(modelValue)"
      :aria-label="label"
      :aria-invalid="invalid ? true : undefined"
      :aria-describedby="describedby"
      :disabled="disabled"
      @change="onChange"
    >
      <option v-for="o in options" :key="o.value" :value="String(o.value)" :disabled="o.disabled">{{ o.label }}</option>
    </select>
    <ChevronDown :size="14" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-2 -mt-[7px] text-muted" />
  </span>
</template>
