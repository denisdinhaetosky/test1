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
  build: {
    // maplibre-gl and terra-draw get their own chunks (FE-33): they change only on a dependency update, so the browser
    // keeps them cached when the app code changes. Both load lazily with the map route, never with the legacy pages.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'maplibre', test: /node_modules[\\/]maplibre-gl[\\/]/ },
            { name: 'terra-draw', test: /node_modules[\\/]terra-draw/ },
          ],
        },
      },
    },
    // maplibre-gl alone is about 990 kB; the limit sits just above it, so a bigger maplibre or an app chunk that grows
    // past 1 MB shows the warning again.
    chunkSizeWarningLimit: 1024,
  },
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
