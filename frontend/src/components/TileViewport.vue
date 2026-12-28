<script setup lang="ts">
/**
 * Scrollable viewport over the whole raster at a fixed zoom (CR-01).
 *
 * The content block has the size of the full raster; only tiles that touch the view plus
 * PRELOAD_RING extra rings exist in the DOM. A tile that enters that area starts its request
 * after TILE_LOAD_DELAY_MS, so tiles that are only scrolled past are never requested. Tiles seen
 * before load at once: the browser has them in its HTTP cache. The caller re-creates this
 * component (`:key`) when the raster or the selected tile changes.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { tileUrl, type RasterMetadata } from '../lib/api'
import { DETAIL_SIZE, PRELOAD_RING, TILE_LOAD_DELAY_MS } from '../lib/config'
import {
  centeredScroll,
  loadOrderCenter,
  sortByDistance,
  tileDisplayRect,
  tilesInRange,
  visibleTileRange,
  type Point,
} from '../lib/tileMath'

const props = defineProps<{ raster: RasterMetadata; selected: Point }>()

type TileStatus = 'loaded' | 'error'

const scrollEl = ref<HTMLElement | null>(null)
const scrollLeft = ref(0)
const scrollTop = ref(0)
const viewW = ref(0)
const viewH = ref(0)
const dragging = ref(false)

// The tile API returns DETAIL_SIZE px per tile; scale maps raster pixels to content pixels.
const scale = computed(() => DETAIL_SIZE / props.raster.tileSize)
const tileDisplay = computed(() => props.raster.tileSize * scale.value)
const contentW = computed(() => Math.round(props.raster.width * scale.value))
const contentH = computed(() => Math.round(props.raster.height * scale.value))

function rectOf(x: number, y: number) {
  const { tileSize, width, height } = props.raster
  return tileDisplayRect(x, y, tileSize, width, height, scale.value)
}

const selectedRect = computed(() => rectOf(props.selected.x, props.selected.y))

const tiles = computed(() => {
  const range = visibleTileRange(
    scrollLeft.value, scrollTop.value, viewW.value, viewH.value,
    tileDisplay.value, props.raster.tileColumns, props.raster.tileRows, PRELOAD_RING,
  )
  if (!range) return []
  // Selected tile first, then outwards; once it is out of the loading area, start from the middle
  // of the view so the requests follow where the user is looking.
  const middle = {
    x: Math.min(range.colMax, Math.max(range.colMin, Math.floor((scrollLeft.value + viewW.value / 2) / tileDisplay.value))),
    y: Math.min(range.rowMax, Math.max(range.rowMin, Math.floor((scrollTop.value + viewH.value / 2) / tileDisplay.value))),
  }
  const center = loadOrderCenter(range, props.selected, middle)
  return sortByDistance(tilesInRange(range), center).map((t) => ({
    ...t,
    key: `${t.x}_${t.y}`,
    rect: rectOf(t.x, t.y),
    isSelected: t.x === props.selected.x && t.y === props.selected.y,
  }))
})

// --- Which tiles may request their image -------------------------------------------------

const enabled = reactive(new Set<string>())
const status = reactive(new Map<string, TileStatus>())
const seen = new Set<string>() // tiles that loaded once: the browser cache serves them again
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let firstBatch = true

watch(
  tiles,
  (list) => {
    const keys = new Set(list.map((t) => t.key))
    for (const [key, timer] of timers) {
      if (!keys.has(key)) {
        clearTimeout(timer)
        timers.delete(key)
      }
    }
    for (const key of [...enabled]) {
      if (!keys.has(key)) {
        enabled.delete(key)
        status.delete(key) // an error is retried when the tile comes back into view
      }
    }
    const immediate = firstBatch && list.length > 0
    if (immediate) firstBatch = false
    for (const { key } of list) {
      if (enabled.has(key) || timers.has(key)) continue
      if (immediate || seen.has(key)) {
        enabled.add(key)
      } else {
        timers.set(
          key,
          setTimeout(() => {
            timers.delete(key)
            enabled.add(key)
          }, TILE_LOAD_DELAY_MS),
        )
      }
    }
  },
  { immediate: true },
)

function onTileLoad(key: string) {
  seen.add(key)
  status.set(key, 'loaded')
}

// --- Scroll position and view size ---------------------------------------------------------

let frame = 0
let observer: ResizeObserver | null = null

function readView() {
  const el = scrollEl.value
  if (!el) return
  viewW.value = el.clientWidth
  viewH.value = el.clientHeight
  scrollLeft.value = el.scrollLeft
  scrollTop.value = el.scrollTop
}

function onScroll() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    readView()
  })
}

onMounted(() => {
  const el = scrollEl.value
  if (!el) return
  // Centre the selected tile before the first read, so the first batch is the right one.
  const pos = centeredScroll(selectedRect.value, el.clientWidth, el.clientHeight, contentW.value, contentH.value)
  el.scrollLeft = pos.left
  el.scrollTop = pos.top
  readView()
  observer = new ResizeObserver(readView)
  observer.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (frame) cancelAnimationFrame(frame)
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
})

// --- Drag to pan (mouse only; the native scrollbar and wheel keep working) ---------------------

let drag: { pointerId: number; x: number; y: number; left: number; top: number } | null = null

function onPointerDown(event: PointerEvent) {
  const el = scrollEl.value
  if (!el || event.button !== 0 || event.pointerType !== 'mouse') return
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop }
  dragging.value = true
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  const el = scrollEl.value
  if (!el || !drag || event.pointerId !== drag.pointerId) return
  el.scrollLeft = drag.left - (event.clientX - drag.x)
  el.scrollTop = drag.top - (event.clientY - drag.y)
}

function endDrag(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return
  drag = null
  dragging.value = false
}
</script>

<template>
  <div
    ref="scrollEl"
    role="region"
    tabindex="0"
    :aria-label="`${raster.filename}: vùng xem raster, tile đã chọn (${selected.x}, ${selected.y})`"
    class="absolute inset-0 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600"
    @scroll.passive="onScroll"
  >
    <div
      class="relative select-none bg-white"
      :class="dragging ? 'cursor-grabbing' : 'cursor-grab'"
      :style="{ width: `${contentW}px`, height: `${contentH}px` }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="endDrag"
      @pointercancel="endDrag"
      @lostpointercapture="endDrag"
    >
      <div
        v-for="tile in tiles"
        :key="tile.key"
        class="absolute"
        :class="status.get(tile.key) === 'loaded' ? '' : 'bg-gray-100'"
        :style="{
          left: `${tile.rect.left}px`,
          top: `${tile.rect.top}px`,
          width: `${tile.rect.width}px`,
          height: `${tile.rect.height}px`,
        }"
      >
        <img
          v-if="enabled.has(tile.key) && status.get(tile.key) !== 'error'"
          :src="tileUrl(raster.id, tile.x, tile.y, DETAIL_SIZE)"
          :alt="tile.isSelected ? `${raster.filename} — Tile (${tile.x}, ${tile.y})` : ''"
          draggable="false"
          class="block max-w-none"
          :style="{ width: `${tile.rect.width}px`, height: `${tile.rect.height}px` }"
          @load="onTileLoad(tile.key)"
          @error="status.set(tile.key, 'error')"
        />
        <span v-if="status.get(tile.key) === 'error'" role="alert" class="p-1 text-xs text-red-600">
          Lỗi tải tile
        </span>
      </div>
      <!-- Outline of the tile chosen in the gallery; kept above the tiles while scrolling. -->
      <div
        class="pointer-events-none absolute z-10 outline-2 -outline-offset-2 outline-yellow-400"
        :style="{
          left: `${selectedRect.left}px`,
          top: `${selectedRect.top}px`,
          width: `${selectedRect.width}px`,
          height: `${selectedRect.height}px`,
        }"
      />
    </div>
  </div>
</template>
