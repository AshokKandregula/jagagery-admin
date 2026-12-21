import { defineConfig, devices } from '@playwright/test'

// Browser tests for the mill console (Class 3 C3-10, C3-12). Every API call is
// answered by the fake backend in e2e/fakeBackend.ts; no real server is used.
// Reference images are made and compared on Linux in CI only (see e2e/visual.spec.ts).
const PORT = 4175

export default defineConfig({
  testDir: './e2e',
  // One file per reference image, without the platform in the name: CI on Linux
  // is the only judge, so there is one set of images.
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  expect: {
    // Exact: no pixel may differ, by any amount; no animation or text caret.
    toHaveScreenshot: { maxDiffPixelRatio: 0, threshold: 0, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    // Dates and numbers render with the locale and zone; fix both so screens match.
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    screenshot: 'on',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }],
  // The production build, as staff get it: no dev-only StrictMode double effects and
  // no dependency re-optimisation reloads. Built fresh every run, never reused.
  webServer: {
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
