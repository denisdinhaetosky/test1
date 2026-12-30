<script setup lang="ts">
/** Floating surface for the main panel. Position and size come from the place that uses it (class). */
defineProps<{ label: string }>()
</script>

<template>
  <section :aria-label="label" class="mv-float flex flex-col overflow-hidden rounded-panel">
    <slot />
  </section>
</template>
