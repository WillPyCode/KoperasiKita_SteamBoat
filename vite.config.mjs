import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// UI React ada di frontend-web/, tapi konfigurasi & dependency tinggal di root.
export default defineConfig({
  root: 'frontend-web',
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    open: false,
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
    },
  },
})
