<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { PreviewStatus } from '../composables/useTileHover'
import { placePopover, POPOVER_SIZE, type ScreenRect } from '../lib/popoverPlacement'
import { tileWindow, type Point } from '../lib/tileMath'

const props = defineProps<{
  rasterId: string
  tileSize: number
  rasterWidth: number
  rasterHeight: number
  tile: Point
  status: PreviewStatus
  src: string | null
  anchor: ScreenRect
}>()

const emit = defineEmits<{ enter: []; leave: [] }>()

const router = useRouter()

const position = computed(() =>
  placePopover(
    props.anchor,
    POPOVER_SIZE,
    { width: window.innerWidth, height: window.innerHeight },
  ),
)
const win = computed(() =>
  tileWindow(props.tile.x, props.tile.y, props.tileSize, props.rasterWidth, props.rasterHeight),
)
const viewHref = computed(
  () =>
    router.resolve({
      name: 'tile-detail',
      params: { id: props.rasterId, x: props.tile.x, y: props.tile.y },
    }).href,
)
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed z-50 w-44 rounded border border-gray-300 bg-white p-2 text-xs shadow-lg"
      :style="{ left: `${position.left}px`, top: `${position.top}px` }"
      role="region"
      aria-label="Tile preview"
      @mouseenter="emit('enter')"
      @mouseleave="emit('leave')"
    >
      <div class="flex h-32 w-32 items-center justify-center bg-gray-100 text-gray-600">
        <a
          v-if="status === 'ready' && src"
          :href="viewHref"
          target="_blank"
          rel="noopener"
          title="Click để mở tile ở tab mới"
          class="cursor-pointer"
        >
          <img :src="src" :alt="`Tile (${tile.x}, ${tile.y})`" class="max-h-32 max-w-32" />
        </a>
        <span v-else-if="status === 'error'" role="alert" class="px-1 text-center">Không tải được preview.</span>
        <span v-else role="status">Đang tải…</span>
      </div>
      <p class="mt-1 font-medium">Tile ({{ tile.x }}, {{ tile.y }})</p>
      <p class="text-gray-600">
        Pixels: {{ win.colOff }}, {{ win.rowOff }} – {{ win.width }} × {{ win.height }}
      </p>
      <a
        :href="viewHref"
        target="_blank"
        rel="noopener"
        :aria-label="`Xem chi tiết tile (${tile.x}, ${tile.y}) ở tab mới`"
        class="mt-2 block rounded bg-blue-600 px-3 py-1.5 text-center text-sm font-semibold text-white shadow hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        View ↗&#xFE0E;
      </a>
    </div>
  </Teleport>
</template>
