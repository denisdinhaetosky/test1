<script setup lang="ts">
import { Settings } from '@lucide/vue'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CameraMotion } from '../lib/cameraMotion'
import {
  CAMERA_MOTION_LEGEND,
  CAMERA_MOTION_OPTIONS,
  SETTINGS_BUTTON_LABEL,
  SETTINGS_DIALOG_LABEL,
} from '../lib/settingsMessages'
import UiIconButton from './ui/UiIconButton.vue'

/** The Settings of the Map Viewer (CR-11, spec §4.3). Choosing applies at once; there is no Save button. */
const props = defineProps<{
  /** False while the panel is collapsed: the button is hidden with it, so an open popover is closed. */
  panelOpen: boolean
}>()
const motion = defineModel<CameraMotion>('motion', { required: true })

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<InstanceType<typeof UiIconButton> | null>(null)
const dialog = ref<HTMLElement | null>(null)
const host = ref<HTMLElement | null>(null)
const position = ref({ left: 0, top: 0, width: 300 })

const buttonEl = () => (trigger.value?.$el as HTMLElement | undefined) ?? null

/** The dialog lives in .mv-root (the panel clips its content); it sits under the button, on the right edge of the panel. */
function place(): void {
  const button = buttonEl()
  const panel = button?.closest('section')
  if (!button || !panel) return
  const anchor = button.getBoundingClientRect()
  const edge = panel.getBoundingClientRect()
  const width = Math.min(300, edge.width - 24)
  position.value = { left: Math.max(8, edge.right - 12 - width), top: anchor.bottom + 6, width }
}

function close(returnFocus: boolean): void {
  if (!open.value) return
  open.value = false
  if (returnFocus) void nextTick(() => buttonEl()?.focus())
}

async function toggle(): Promise<void> {
  if (open.value) return close(true)
  place()
  open.value = true
  // Focus goes to the radio of the current choice, so the arrow keys work at once.
  await nextTick()
  dialog.value?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus()
}

watch(
  () => props.panelOpen,
  (isOpen) => {
    if (!isOpen) close(false)
  },
)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && open.value) close(true)
}

// Not modal: a click outside closes it, and focus goes where the click put it.
function onPointerdown(event: PointerEvent): void {
  const target = event.target as Node | null
  if (!open.value || !target || dialog.value?.contains(target) || buttonEl()?.contains(target)) return
  close(false)
}
function onResize(): void {
  if (open.value) place()
}

document.addEventListener('pointerdown', onPointerdown)
document.addEventListener('keydown', onKeydown)
window.addEventListener('resize', onResize)
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerdown)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onResize)
})

onMounted(() => {
  host.value = root.value?.closest<HTMLElement>('.mv-root') ?? document.body
})
</script>

<template>
  <span ref="root" class="inline-flex">
    <UiIconButton
      id="mv-settings-button"
      ref="trigger"
      :label="SETTINGS_BUTTON_LABEL"
      :icon="Settings"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="toggle"
    />
    <Teleport v-if="host" :to="host">
      <div
        v-show="open"
        ref="dialog"
        role="dialog"
        :aria-label="SETTINGS_DIALOG_LABEL"
        class="mv-float fixed z-30 flex flex-col gap-2.5 rounded-panel p-3"
        :style="{ left: `${position.left}px`, top: `${position.top}px`, width: `${position.width}px` }"
      >
        <h2 class="m-0 text-sm font-semibold">{{ SETTINGS_DIALOG_LABEL }}</h2>
        <fieldset class="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
          <legend class="pb-1 text-xs font-semibold tracking-wide text-muted uppercase">{{ CAMERA_MOTION_LEGEND }}</legend>
          <label
            v-for="option in CAMERA_MOTION_OPTIONS"
            :key="option.value"
            :class="[
              'grid cursor-pointer grid-cols-[18px_1fr] items-start gap-x-2 gap-y-1 rounded-row p-2 hover:bg-surface-raised',
              motion === option.value ? 'bg-surface-raised' : '',
            ]"
          >
            <input
              v-model="motion"
              type="radio"
              name="cameraMotion"
              :value="option.value"
              :aria-describedby="`mv-cm-${option.value}`"
              class="mt-0.5 size-4 accent-accent-solid"
            />
            <span class="text-sm font-medium">{{ option.label }}</span>
            <span :id="`mv-cm-${option.value}`" class="col-start-2 text-xs text-muted">{{ option.description }}</span>
          </label>
        </fieldset>
      </div>
    </Teleport>
  </span>
</template>
