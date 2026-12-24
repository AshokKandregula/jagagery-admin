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
}
