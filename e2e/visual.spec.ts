import { expect, openFromNav, signIn, test } from './test'

// Reference images for the key screens (C3-12), at 1280x800. They are made and
// compared in the CI image (ubuntu-latest) only: fonts and anti-aliasing differ per
// operating system, so an image made on Windows or macOS would never match.
// Update them with `npm run e2e:update` on Linux, never on another platform.
test.describe('key screens match their reference images', () => {
  test.skip(process.platform !== 'linux', 'reference images are made and compared on Linux in CI')

  test('sign-in', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await expect(page).toHaveScreenshot('sign-in.png', { fullPage: true })
  })

  test('overview', async ({ page }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Good morning.' })).toBeVisible()
    await expect(page).toHaveScreenshot('overview.png', { fullPage: true })
  })

  test('orders list', async ({ page }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')
    await expect(page.getByRole('link', { name: 'JAG-1001' })).toBeVisible()
    await expect(page).toHaveScreenshot('orders-list.png', { fullPage: true })
  })

  test('order detail', async ({ page }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')
    await page.getByRole('link', { name: 'JAG-1001' }).click()
    await expect(page.getByRole('heading', { name: 'Items' })).toBeVisible()
    await expect(page).toHaveScreenshot('order-detail.png', { fullPage: true })
  })

  test('products', async ({ page }) => {
    await signIn(page)
    await openFromNav(page, 'Products')
    await expect(page.getByRole('cell', { name: 'Jaggery powder', exact: true })).toBeVisible()
    await expect(page).toHaveScreenshot('products.png', { fullPage: true })
  })

  test('inventory', async ({ page }) => {
    await signIn(page)
    await openFromNav(page, 'Inventory')
    await expect(page.getByRole('cell', { name: 'LOT-2026-12-A', exact: true })).toBeVisible()
    await expect(page.getByRole('option', { name: /LOT-2026-12-B/ })).toBeAttached()
    await expect(page).toHaveScreenshot('inventory.png', { fullPage: true })
  })
})
