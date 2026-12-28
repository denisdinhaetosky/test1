<script setup lang="ts">
import { computed } from 'vue'
import type { RasterMetadata } from '../lib/api'

const props = defineProps<{ raster: RasterMetadata }>()

const bandLabel = computed(() => `${props.raster.bandCount} ${props.raster.bandCount === 1 ? 'band' : 'bands'}`)
</script>

<template>
  <article class="rounded border border-gray-200 p-3">
    <div class="relative inline-block max-w-full">
      <!-- No object-fit: the image must keep its own aspect ratio so hover maths (FE-03) matches. -->
      <img
        :src="raster.thumbnailUrl"
        :width="raster.thumbnailWidth"
        :height="raster.thumbnailHeight"
        :alt="raster.filename"
        class="block h-auto max-w-full"
      />
    </div>
    <h2 class="mt-2 truncate text-sm font-medium" :title="raster.filename">{{ raster.filename }}</h2>
    <p class="text-xs text-gray-600">{{ raster.width }} × {{ raster.height }} · {{ bandLabel }}</p>
  </article>
</template>
