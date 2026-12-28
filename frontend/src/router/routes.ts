import type { RouteRecordRaw } from 'vue-router'
import GalleryView from '../views/GalleryView.vue'
import TileDetailView from '../views/TileDetailView.vue'

export const routes: RouteRecordRaw[] = [
  // Lazy: keeps maplibre-gl out of the legacy pages' bundle.
  { path: '/', name: 'map', component: () => import('../views/MapView.vue') },
  { path: '/raster-viewer', name: 'gallery', component: GalleryView },
  { path: '/raster-viewer/rasters/:id/tiles/:x/:y', name: 'tile-detail', component: TileDetailView },
  // Old detail URL (before CR-04) keeps working.
  {
    path: '/rasters/:id/tiles/:x/:y',
    redirect: (to) => ({ name: 'tile-detail', params: to.params }),
  },
]
