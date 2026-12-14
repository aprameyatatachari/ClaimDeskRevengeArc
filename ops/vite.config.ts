/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const OPS_PORT = 3001
const apiTarget = process.env.CLAIMDESK_API_URL ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: OPS_PORT,
    strictPort: true,
    host: true,
    // Same-origin /api, like the customer app, so no CORS setup is needed.
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
  preview: { port: OPS_PORT, strictPort: true, proxy: { '/api': apiTarget } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
