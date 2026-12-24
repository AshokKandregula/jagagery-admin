import { expect, expectNoSidewaysScroll, openAtWidth, signIn, snap, test } from './test'

for (const width of [375, 800, 1280]) {
  test(`customers at ${width} px: find one by phone and open an order`, async ({ page, backend }) => {
    await page.setViewportSize({ width, height: 800 })
    await signIn(page)
    await openAtWidth(page, width, 'Customers')
    await page.getByLabel('Name, phone or order number').fill('9000000001')
    await page.getByRole('button', { name: 'Search' }).click()
    await expect(page.getByRole('link', { name: 'Test Customer 1003' })).toBeVisible()
    await snap(page, `customers-${width}`)
    await expectNoSidewaysScroll(page)
    expect(page.url()).not.toContain('9000000001')
    expect(backend.requests.map((request) => request.path + request.query).join()).not.toContain('9000000001')

    await page.getByRole('link', { name: 'Test Customer 1003' }).click()
    await expect(page.getByRole('link', { name: '+919000000001' })).toBeVisible()
    await snap(page, `customer-${width}`)
    await expectNoSidewaysScroll(page)
    await page.getByRole('link', { name: 'JAG-1003' }).click()
    await expect(page.getByRole('heading', { name: 'JAG-1003' })).toBeVisible()
  })
}
