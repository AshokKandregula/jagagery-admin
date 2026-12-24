import { sales } from './fixtures'
import { expect, openFromNav, signIn, snap, test } from './test'

for (const width of [375, 1280]) {
  test(`sales at ${width} px: from a number to the order behind it, and back`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await signIn(page)
    if (width < 760) await page.getByRole('button', { name: /Menu/ }).click()
    await openFromNav(page, 'Sales')
    await expect(page.getByRole('button', { name: 'Total sales ₹1,732.00' })).toBeVisible()
    if (width < 760) await expect(page.getByRole('navigation')).not.toBeInViewport()   // the menu has slid away
    await snap(page, `sales-${width}`)

    const isWider = await page.evaluate(() => (
      document.documentElement.scrollWidth > document.documentElement.clientWidth
    ))
    expect(isWider, 'the page scrolls sideways').toBe(false)

    await page.getByRole('button', { name: 'Card ₹580.00' }).click()
    const orders = page.getByRole('region', { name: 'Orders behind: Card' })
    await expect(orders.getByRole('link', { name: 'JAG-1003' })).toBeVisible()
    await snap(page, `sales-orders-${width}`)
    await orders.getByRole('link', { name: 'JAG-1003' }).click()
    await expect(page.getByRole('heading', { name: 'JAG-1003' })).toBeVisible()

    await page.goBack()
    await expect(orders).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Total sales ₹1,732.00' })).toBeVisible()
    await expect(orders).toBeHidden()
  })

  test(`sales at ${width} px: chosen dates, a failure, and large amounts`, async ({ page, backend }) => {
    await page.setViewportSize({ width, height: 800 })
    await signIn(page)
    if (width < 760) await page.getByRole('button', { name: /Menu/ }).click()
    backend.failNext('GET /api/staff/sales/')
    await openFromNav(page, 'Sales')
    await expect(page.getByRole('alert')).toBeVisible()
    if (width < 760) await expect(page.getByRole('navigation')).not.toBeInViewport()
    await snap(page, `sales-failed-${width}`)

    await page.route('**/api/staff/sales/?*', (route) => route.fulfill({
      json: {
        ...sales,
        current: { ...sales.current, total_sales: '12345678.90' },
        chart: [{ first_day: '2026-12-01', last_day: '2026-12-31', orders: 900, amount: '12345678.90' }],
        group: 'month',
      },
    }))
    await page.getByRole('button', { name: 'Chosen dates' }).click()
    await expect(page.getByText('Choose both dates.')).toBeVisible()
    await page.getByLabel('From').fill('2026-12-01')
    await page.getByLabel('To', { exact: true }).fill('2026-12-31')
    await page.getByRole('button', { name: 'Show', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Dec 2026 ₹1,23,45,678.90' })).toBeVisible()
    await snap(page, `sales-large-${width}`)
    const isWider = await page.evaluate(() => (
      document.documentElement.scrollWidth > document.documentElement.clientWidth
    ))
    expect(isWider, 'the page scrolls sideways').toBe(false)
  })
}
