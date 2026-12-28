import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const backend = 'http://127.0.0.1:5001'

export default defineConfig({
  plugins: [react()],

  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,

    allowedHosts: [
      '89rwphp8-5173.eun1.devtunnels.ms',
    ],

    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
        ws: true,
      },

      '/uploads': {
        target: backend,
        changeOrigin: true,
      },

      '/media': {
        target: backend,
        changeOrigin: true,
      },
    },
  },

  preview: {
    host: '127.0.0.1',
    port: 4173,

    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
      },

      '/uploads': {
        target: backend,
        changeOrigin: true,
      },

      '/media': {
        target: backend,
        changeOrigin: true,
      },
    },
  },
})
