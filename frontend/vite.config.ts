/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  // maplibre-gl alone is about 1 MB; it is lazy-loaded with the map route, so the warning is expected.
  build: { chunkSizeWarningLimit: 1100 },
  server: {
    port: 5173,
    // Docker Desktop bind mounts from Windows do not deliver file events; compose.yaml turns polling on.
    watch: { usePolling: process.env.VITE_USE_POLLING === 'true' },
    proxy: {
      // 127.0.0.1 instead of localhost: Node may resolve localhost to ::1 first.
      // In Docker the backend is another container, so compose.yaml sets VITE_API_PROXY_TARGET.
      '/api': process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8000',
    },
  },
  test: {
    include: ['src/**/*.spec.ts'],
  },
})
