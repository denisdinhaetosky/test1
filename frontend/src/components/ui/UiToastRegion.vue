<script setup lang="ts">
import { computed } from 'vue'
import type { ToastsApi } from '../../composables/useToasts'
import UiToast from './UiToast.vue'

const props = defineProps<{ api: ToastsApi }>()

const polite = computed(() => props.api.toasts.value.filter((t) => t.kind !== 'error'))
const errors = computed(() => props.api.toasts.value.filter((t) => t.kind === 'error'))
</script>

<template>
  <!-- Position and width come from the parent (class). The live region is always in the DOM, before it has text. -->
  <div class="pointer-events-none flex flex-col gap-2">
    <div aria-live="polite" class="flex flex-col gap-2">
      <UiToast
        v-for="toast in polite"
        :key="toast.id"
        :toast="toast"
        @dismiss="api.dismiss(toast.id)"
        @pause="api.pause(toast.id)"
        @resume="api.resume(toast.id)"
      />
    </div>
    <!-- A new element for every error and every update of one (revision in the key), so it is read out again. -->
    <div class="flex flex-col gap-2">
      <div v-for="toast in errors" :key="`${toast.id}:${toast.revision}`" role="alert">
        <UiToast
          :toast="toast"
          @dismiss="api.dismiss(toast.id)"
          @pause="api.pause(toast.id)"
          @resume="api.resume(toast.id)"
        />
      </div>
    </div>
  </div>
</template>
