import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      // 127.0.0.1 instead of localhost: Node may resolve localhost to ::1 first.
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
