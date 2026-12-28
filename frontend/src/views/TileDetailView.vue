<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError, getRaster, tileUrl, type RasterMetadata } from '../lib/api'
import { DETAIL_SIZE } from '../lib/config'
import { isTileInRange, parseTileCoordinate, tileWindow } from '../lib/tileMath'

type State = 'loading' | 'ready' | 'raster-not-found' | 'invalid-tile' | 'load-failed'

const DEFAULT_TITLE = document.title

const route = useRoute()
const state = ref<State>('loading')
const raster = ref<RasterMetadata | null>(null)
const imageFailed = ref(false)

const rasterId = computed(() => String(route.params.id))
const x = computed(() => parseTileCoordinate(route.params.x))
const y = computed(() => parseTileCoordinate(route.params.y))

const win = computed(() =>
  raster.value && x.value !== null && y.value !== null
    ? tileWindow(x.value, y.value, raster.value.tileSize, raster.value.width, raster.value.height)
    : null,
)

let loadToken = 0

async function load() {
  const token = ++loadToken
  imageFailed.value = false
  raster.value = null
  document.title = DEFAULT_TITLE

  if (x.value === null || y.value === null) {
    state.value = 'invalid-tile' // no API call at all for malformed coordinates
    return
  }
  state.value = 'loading'
  try {
    const metadata = await getRaster(rasterId.value)
    if (token !== loadToken) return
    if (!isTileInRange(x.value, y.value, metadata.tileColumns, metadata.tileRows)) {
      state.value = 'invalid-tile'
      return
    }
    raster.value = metadata
    document.title = `${metadata.filename} — Tile (${x.value}, ${y.value})`
    state.value = 'ready'
  } catch (error) {
    if (token !== loadToken) return
    state.value = error instanceof ApiError && error.code === 'RASTER_NOT_FOUND' ? 'raster-not-found' : 'load-failed'
  }
}

watch(() => [route.params.id, route.params.x, route.params.y], load, { immediate: true })
onBeforeUnmount(() => {
  loadToken++
  document.title = DEFAULT_TITLE
})
</script>

<template>
  <main class="mx-auto max-w-7xl p-4">
    <RouterLink :to="{ name: 'gallery' }" class="text-sm text-blue-600 underline">← Gallery</RouterLink>

    <p v-if="state === 'loading'" role="status" class="mt-4">Đang tải…</p>
    <p v-else-if="state === 'raster-not-found'" role="alert" class="mt-4 text-red-600">Không tìm thấy raster.</p>
    <p v-else-if="state === 'invalid-tile'" role="alert" class="mt-4 text-red-600">
      Tile không hợp lệ cho raster này.
    </p>
    <p v-else-if="state === 'load-failed'" role="alert" class="mt-4 text-red-600">
      Không tải được thông tin raster.
    </p>

    <section v-else-if="raster && win" class="mt-4">
      <h1 class="text-lg font-semibold">{{ raster.filename }}</h1>
      <p class="text-sm">Tile ({{ x }}, {{ y }})</p>
      <p class="mb-4 text-sm text-gray-600">
        Pixels: {{ win.colOff }}, {{ win.rowOff }} – {{ win.width }} × {{ win.height }}
      </p>

      <p v-if="imageFailed" role="alert" class="text-red-600">Không tải được ảnh tile.</p>
      <div v-else class="overflow-x-auto">
        <!-- Natural size only: max-w-none overrides Tailwind's `img { max-width: 100% }`. -->
        <img
          :src="tileUrl(raster.id, x!, y!, DETAIL_SIZE)"
          :alt="`${raster.filename} — Tile (${x}, ${y})`"
          class="block h-auto max-w-none"
          @error="imageFailed = true"
        />
      </div>
    </section>
  </main>
</template>
