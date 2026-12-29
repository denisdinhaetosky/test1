/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import type { Server } from 'node:http'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    {
      // Node closes a request that takes longer than 5 minutes to arrive (server.requestTimeout). A slow
      // upload of a large raster through this dev server would be cut, so the limit is off for dev (CR-04).
      name: 'no-request-timeout',
      configureServer(server) {
        // Vite types httpServer as http or http2; this dev server is plain HTTP.
        if (server.httpServer) (server.httpServer as Server).requestTimeout = 0
      },
    },
  ],
  // maplibre-gl alone is about 1 MB; it is lazy-loaded with the map route, so the warning is expected.
  build: { chunkSizeWarningLimit: 1100 },
  server: {
    port: 5173,
    // Docker Desktop bind mounts from Windows do not deliver file events; compose.yaml turns polling on.
    watch: { usePolling: process.env.VITE_USE_POLLING === 'true' },
    proxy: {
      // 127.0.0.1 instead of localhost: Node may resolve localhost to ::1 first.
      // In Docker the backend is another container, so compose.yaml sets VITE_API_PROXY_TARGET.
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8000',
        // No time limit for slow uploads of large files.
        timeout: 0,
        proxyTimeout: 0,
      },
    },
  },
  test: {
    include: ['src/**/*.spec.ts'],
  },
})
