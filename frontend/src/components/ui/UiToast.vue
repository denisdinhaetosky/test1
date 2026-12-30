<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert, X } from '@lucide/vue'
import { ref, watch, type Component } from 'vue'
import type { Toast, ToastKind } from '../../lib/toasts'
import UiButton from './UiButton.vue'
import UiIconButton from './UiIconButton.vue'

const props = defineProps<{ toast: Toast }>()
const emit = defineEmits<{ dismiss: []; pause: []; resume: [] }>()

const ICONS: Record<ToastKind, Component> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
  progress: LoaderCircle,
}
const ICON_COLORS: Record<ToastKind, string> = {
  info: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-danger',
  progress: 'text-accent',
}
const BORDERS: Partial<Record<ToastKind, string>> = { error: 'border-danger', warning: 'border-warning' }

// The countdown stops while the pointer is over the toast or focus is inside it.
const hovered = ref(false)
const focused = ref(false)
watch([hovered, focused], ([h, f]) => {
  if (h || f) emit('pause')
  else emit('resume')
})

function onFocusout(event: FocusEvent): void {
  const root = event.currentTarget as HTMLElement
  if (!root.contains(event.relatedTarget as Node | null)) focused.value = false
}
</script>

<template>
  <div
    :class="['mv-float pointer-events-auto flex items-start gap-2.5 rounded-[12px] py-2.5 pr-2.5 pl-3 text-[13px]', BORDERS[toast.kind]]"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
    @focusin="focused = true"
    @focusout="onFocusout"
  >
    <component
      :is="ICONS[toast.kind]"
      :size="18"
      aria-hidden="true"
      :class="['mt-px', ICON_COLORS[toast.kind], toast.kind === 'progress' ? 'motion-safe:animate-spin' : '']"
    />
    <div class="flex min-w-0 flex-1 flex-col gap-1.5">
      <span class="truncate font-semibold">{{ toast.title }}</span>
      <span v-if="toast.text" class="text-muted">{{ toast.text }}</span>
      <div
        v-if="toast.progress"
        role="progressbar"
        :aria-label="toast.progress.label"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="toast.progress.percent ?? undefined"
        :aria-valuetext="toast.progress.valueText"
        class="relative h-1.5 overflow-hidden rounded-full bg-border-strong"
      >
        <i
          v-if="toast.progress.percent !== null"
          class="block h-full rounded-full bg-accent transition-[width] duration-150"
          :style="{ width: `${toast.progress.percent}%` }"
        />
        <i v-else class="absolute h-full w-1/3 rounded-full bg-accent motion-safe:animate-pulse" />
      </div>
    </div>
    <UiButton v-if="toast.action" variant="ghost" size="sm" @click="toast.action.run()">{{ toast.action.label }}</UiButton>
    <UiIconButton v-if="props.toast.kind !== 'progress'" label="Đóng thông báo" :icon="X" size="sm" @click="emit('dismiss')" />
  </div>
</template>
