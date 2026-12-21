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
    toHaveScreenshot: { maxDiffPixelRatio: 0 },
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
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
