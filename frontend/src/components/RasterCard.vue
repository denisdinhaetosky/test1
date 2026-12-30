<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import TilePreviewPopover from './TilePreviewPopover.vue'
import { useTileHover } from '../composables/useTileHover'
import type { RasterMetadata } from '../lib/api'
import { renderNotice } from '../lib/renderNotice'
import { pointerToTile } from '../lib/tileMath'

const props = defineProps<{ raster: RasterMetadata }>()

const bandLabel = computed(() => `${props.raster.bandCount} ${props.raster.bandCount === 1 ? 'band' : 'bands'}`)
const notice = computed(() => renderNotice(props.raster))

const imageEl = ref<HTMLImageElement | null>(null)
const {
  tile, popoverVisible, status, previewSrc, highlight, placement,
  onMove, onLeaveImage, onEnterPopover, onLeavePopover, closeNow,
} = useTileHover(() => props.raster, imageEl)

const router = useRouter()

/** Clicking a tile opens its detail page in a new tab, like the View button in the preview. */
function onClickImage(event: MouseEvent) {
  const image = imageEl.value
  if (!image || event.button !== 0) return
  const rect = image.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  const { id, width, height, tileSize } = props.raster
  // Computed from the click position, not from the hover state, so it never opens a stale tile.
  const { x, y } = pointerToTile(
    event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, width, height, tileSize,
  )
  closeNow()
  window.open(router.resolve({ name: 'tile-detail', params: { id, x, y } }).href, '_blank', 'noopener')
}
</script>

<template>
  <article class="rounded border border-gray-200 p-3">
    <div class="relative inline-block max-w-full">
      <!-- No object-fit: the image must keep its own aspect ratio so hover maths matches. -->
      <img
        ref="imageEl"
        :src="raster.thumbnailUrl"
        :width="raster.thumbnailWidth"
        :height="raster.thumbnailHeight"
        :alt="raster.filename"
        draggable="false"
        title="Click để mở tile ở tab mới"
        class="block h-auto max-w-full cursor-pointer"
        @click="onClickImage"
        @mousemove="onMove"
        @mouseleave="onLeaveImage"
      />
      <div
        v-if="highlight"
        class="pointer-events-none absolute border-2 border-yellow-400 bg-yellow-300/20"
        :style="{
          left: `${highlight.left}px`,
          top: `${highlight.top}px`,
          width: `${highlight.width}px`,
          height: `${highlight.height}px`,
        }"
      />
    </div>
    <h2 class="mt-2 truncate text-sm font-medium" :title="raster.filename">{{ raster.filename }}</h2>
    <p class="text-xs text-gray-600">{{ raster.width }} × {{ raster.height }} · {{ bandLabel }}</p>
    <p
      v-if="notice"
      class="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900"
      :title="notice.description"
    >
      <span aria-hidden="true">⚠ </span>{{ notice.label }}<span class="sr-only">. {{ notice.description }}</span>
    </p>

    <TilePreviewPopover
      v-if="popoverVisible && tile && placement"
      :raster-id="raster.id"
      :tile-size="raster.tileSize"
      :raster-width="raster.width"
      :raster-height="raster.height"
      :tile="tile"
      :status="status"
      :src="previewSrc"
      :position="placement"
      @enter="onEnterPopover"
      @leave="onLeavePopover"
    />
  </article>
</template>
