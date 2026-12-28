<script setup lang="ts">
import { computed, ref } from 'vue'
import TilePreviewPopover from './TilePreviewPopover.vue'
import { useTileHover } from '../composables/useTileHover'
import type { RasterMetadata } from '../lib/api'

const props = defineProps<{ raster: RasterMetadata }>()

const bandLabel = computed(() => `${props.raster.bandCount} ${props.raster.bandCount === 1 ? 'band' : 'bands'}`)

const imageEl = ref<HTMLImageElement | null>(null)
const {
  tile, popoverVisible, status, previewSrc, highlight, anchor,
  onMove, onLeaveImage, onEnterPopover, onLeavePopover,
} = useTileHover(() => props.raster, imageEl)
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
        class="block h-auto max-w-full"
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

    <TilePreviewPopover
      v-if="popoverVisible && tile && anchor"
      :raster-id="raster.id"
      :tile-size="raster.tileSize"
      :raster-width="raster.width"
      :raster-height="raster.height"
      :tile="tile"
      :status="status"
      :src="previewSrc"
      :anchor="anchor"
      @enter="onEnterPopover"
      @leave="onLeavePopover"
    />
  </article>
</template>
