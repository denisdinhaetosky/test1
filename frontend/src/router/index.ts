import { createRouter, createWebHistory } from 'vue-router'
import GalleryView from '../views/GalleryView.vue'
import TileDetailView from '../views/TileDetailView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'gallery', component: GalleryView },
    { path: '/rasters/:id/tiles/:x/:y', name: 'tile-detail', component: TileDetailView },
  ],
})
