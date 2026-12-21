/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { configDefaults } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,   // different port from the storefront (5173)
    proxy: { '/api': 'http://localhost:8000' },
  },
  // Vitest: run component/logic tests in a browser-like DOM (jsdom), with jest-dom
  // matchers loaded once via the setup file. `globals` lets tests use describe/it/expect
  // without importing them.
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    // Browser tests in e2e/ run under Playwright (`npm run e2e`), not Vitest.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
