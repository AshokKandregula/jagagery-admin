import { test as base, expect, type Page } from '@playwright/test'
import { FakeBackend } from './fakeBackend'
import { STAFF_PASSWORD, STAFF_USERNAME } from './fixtures'

// `backend` is attached to every page before the app loads. After the test it fails
// the test if the console called anything the fake backend does not know.
export const test = base.extend<{ backend: FakeBackend }>({
  backend: [async ({ page, baseURL }, use) => {
    const backend = new FakeBackend()
    await backend.attach(page, baseURL ?? '')
    await use(backend)
    expect(backend.unexpected, 'the console made API calls the fake backend does not answer').toEqual([])
  }, { auto: true }],
})

export { expect }

/** Save a full-page screenshot under a step name, in test-results and the report. */
export async function snap(page: Page, name: string) {
  const path = test.info().outputPath(`${name}.png`)
  await page.screenshot({ path, fullPage: true })
  await test.info().attach(name, { path, contentType: 'image/png' })
}

export async function signIn(page: Page, password = STAFF_PASSWORD) {
  await page.goto('/')
  await page.getByLabel('Username').fill(STAFF_USERNAME)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** Open a console screen from the side navigation (keeps the signed-in session). */
export async function openFromNav(page: Page, label: string) {
  await page.getByRole('navigation').getByRole('link', { name: new RegExp(`${label}$`) }).click()
}

/** Open a console screen at this width, through the menu button on a phone. */
export async function openAtWidth(page: Page, width: number, label: string) {
  if (width < 760) await page.getByRole('button', { name: /Menu/ }).click()
  await openFromNav(page, label)
  if (width < 760) await expect(page.getByRole('navigation')).not.toBeInViewport()   // the menu slid away
}

export async function expectNoSidewaysScroll(page: Page) {
  const isWider = await page.evaluate(() => (
    document.documentElement.scrollWidth > document.documentElement.clientWidth
  ))
  expect(isWider, 'the page scrolls sideways').toBe(false)
}
