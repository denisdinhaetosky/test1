<script setup lang="ts">
import { Ellipsis } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, type Component } from 'vue'
import { placeMenu } from '../../lib/menuPlacement'
import { firstEnabled, lastEnabled, nextIndex } from '../../lib/rovingFocus'
import UiIconButton from './UiIconButton.vue'

export interface UiMenuItem {
  id: string
  label: string
  icon?: Component
  danger?: boolean
  disabled?: boolean
}

const props = defineProps<{
  /** Accessible name and tooltip of the button that opens the menu. */
  label: string
  items: UiMenuItem[]
}>()
const emit = defineEmits<{ select: [id: string] }>()

const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const itemEls = ref<HTMLButtonElement[]>([])
const position = ref({ left: 0, top: 0 })
const host = ref<HTMLElement | null>(null)
const disabled = computed(() => props.items.map((i) => !!i.disabled))

// The menu is moved into .mv-root so a scrolling or clipping parent cannot cut it off; it keeps the tokens there.
onMounted(() => {
  host.value = trigger.value?.closest<HTMLElement>('.mv-root') ?? document.body
})

function buttonEl(): HTMLButtonElement | null {
  return trigger.value?.querySelector('button') ?? null
}

function placeAndFocus(index: number): void {
  const anchor = buttonEl()?.getBoundingClientRect()
  const box = menu.value
  if (anchor && box) {
    position.value = placeMenu(anchor, { width: box.offsetWidth, height: box.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
  }
  itemEls.value[index]?.focus()
}

async function openMenu(focus: 'first' | 'last' = 'first'): Promise<void> {
  if (open.value) return
  open.value = true
  document.addEventListener('pointerdown', onOutside, true)
  window.addEventListener('resize', onResize)
  await nextTick()
  placeAndFocus(focus === 'first' ? firstEnabled(disabled.value) : lastEnabled(disabled.value))
}

/** Closes the menu. `returnFocus`: put focus back on the button (not when focus went somewhere else on purpose). */
function close(returnFocus = false): void {
  if (!open.value) return
  open.value = false
  document.removeEventListener('pointerdown', onOutside, true)
  window.removeEventListener('resize', onResize)
  if (returnFocus) void nextTick(() => buttonEl()?.focus())
}

function onResize(): void {
  close()
}

function onOutside(event: Event): void {
  const target = event.target as Node
  if (menu.value?.contains(target) || trigger.value?.contains(target)) return
  close()
}

function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    void openMenu('first')
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    void openMenu('last')
  }
}

function onTriggerClick(): void {
  if (open.value) close(true)
  else void openMenu('first')
}

function onMenuKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    close(true)
    return
  }
  if (event.key === 'Tab') {
    close() // focus moves on naturally
    return
  }
  const current = itemEls.value.findIndex((el) => el === document.activeElement)
  const target = nextIndex(event.key, current, disabled.value, 'vertical')
  if (target === null) return
  event.preventDefault()
  if (target >= 0) itemEls.value[target]?.focus()
}

async function choose(item: UiMenuItem): Promise<void> {
  if (item.disabled) return
  close()
  emit('select', item.id)
  // Back to the button unless the handler already moved focus somewhere real (for example the next layer's row).
  await nextTick()
  const active = document.activeElement
  if (!active || active === document.body) buttonEl()?.focus()
}

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutside, true)
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <span ref="trigger" class="inline-flex" @keydown="onTriggerKeydown">
    <UiIconButton
      :label="label"
      :icon="Ellipsis"
      size="sm"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="onTriggerClick"
    />
    <Teleport v-if="host" :to="host">
    <div
      v-if="open"
      ref="menu"
      role="menu"
      :aria-label="label"
      class="mv-float fixed z-30 min-w-[220px] rounded-row p-1"
      :style="{ left: `${position.left}px`, top: `${position.top}px` }"
      @keydown="onMenuKeydown"
    >
      <button
        v-for="item in items"
        :key="item.id"
        ref="itemEls"
        type="button"
        role="menuitem"
        tabindex="-1"
        :disabled="item.disabled"
        :class="[
          'flex h-[34px] w-full items-center gap-2 rounded-control px-2.5 text-left hover:bg-surface-raised-strong focus-visible:bg-surface-raised-strong disabled:cursor-not-allowed disabled:opacity-50',
          item.danger ? 'text-danger' : '',
        ]"
        @click="choose(item)"
      >
        <component :is="item.icon" v-if="item.icon" :size="16" aria-hidden="true" />
        {{ item.label }}
      </button>
    </div>
    </Teleport>
  </span>
</template>
