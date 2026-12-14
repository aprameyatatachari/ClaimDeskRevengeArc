/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const CUSTOMER_PORT = 3000
const apiTarget = process.env.CLAIMDESK_API_URL ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: CUSTOMER_PORT,
    strictPort: true,
    host: true,
    // Same-origin /api keeps the session cookie first-party.
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
  preview: { port: CUSTOMER_PORT, strictPort: true, proxy: { '/api': apiTarget } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
