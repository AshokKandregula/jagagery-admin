import type { Page } from '@playwright/test'
import { STAFF_TOKEN } from './fixtures'
import { expect, openFromNav, signIn, snap, test } from './test'

const orderRow = (page: Page, code: string) => page.getByRole('row').filter({ hasText: code })

/** The order's cell under the "Status" header, wherever that column sits. */
async function statusCell(page: Page, code: string) {
  await expect(page.getByRole('columnheader', { name: 'Status' })).toBeVisible()
  const headers = (await page.getByRole('columnheader').allTextContents()).map((h) => h.trim())
  return orderRow(page, code).getByRole('cell').nth(headers.indexOf('Status'))
}

const patchTo = (id: number, status: string) => ({
  method: 'PATCH', path: `/api/staff/orders/${id}/`, body: { status }, authorization: `Token ${STAFF_TOKEN}`,
})

test.describe('staff order journey', () => {
  test('signs in, opens an order and packs it', async ({ page, backend }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Good morning.' })).toBeVisible()
    await expect(page.getByText('Test Lead')).toBeVisible()
    await snap(page, '01-overview')

    await page.getByRole('link', { name: 'All orders →' }).click()
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('To pack')
    await snap(page, '02-orders-list')

    await page.getByRole('link', { name: 'JAG-1001' }).click()
    await expect(page.getByRole('heading', { name: 'JAG-1001' })).toBeVisible()
    await expect(page.getByText('To pack')).toBeVisible()
    await expect(page.getByText('Test Customer 1001')).toBeVisible()
    await snap(page, '03-order-detail')

    await page.getByRole('link', { name: '← Back to orders' }).click()
    await orderRow(page, 'JAG-1001').getByRole('button', { name: 'Packed' }).click()
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('Packed')
    // The next legal moves from PACKED are offered, and only those.
    await expect(orderRow(page, 'JAG-1001').getByRole('button')).toHaveText(['Shipped', 'Cancelled'])
    await snap(page, '04-order-packed')

    expect(backend.writes()).toEqual([patchTo(1001, 'PACKED')])
    expect(backend.order(1001).status).toBe('PACKED')

    // The detail page reads the order again from the server and shows the new status.
    await page.getByRole('link', { name: 'JAG-1001' }).click()
    await expect(page.getByRole('heading', { name: 'JAG-1001' })).toBeVisible()
    await expect(page.getByText('Packed', { exact: true })).toBeVisible()
    await snap(page, '05-order-detail-packed')
  })

  test('cancels an order that is still to pack', async ({ page, backend }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')
    // A PENDING order offers exactly the two moves the server allows.
    await expect(orderRow(page, 'JAG-1001').getByRole('button')).toHaveText(['Packed', 'Cancelled'])
    await orderRow(page, 'JAG-1001').getByRole('button', { name: 'Cancelled' }).click()

    // The order's page asks for a reason first: nothing is cancelled with one press.
    const confirm = page.getByRole('button', { name: 'Yes, cancel the order' })
    await expect(confirm).toBeDisabled()
    expect(backend.writes()).toEqual([])
    await page.getByLabel('Reason').selectOption('Not enough stock')
    await snap(page, '01-cancel-reason')
    await confirm.click()

    const panel = page.getByRole('region', { name: 'Cancelled' })
    for (const fact of ['The mill (Test Lead)', 'Not enough stock', 'On its way']) {
      await expect(panel.getByText(fact)).toBeVisible()
    }
    await snap(page, '02-order-cancelled')
    expect(backend.writes()).toEqual([{
      method: 'POST', path: '/api/staff/orders/1001/cancel/',
      body: { reason: 'OUT_OF_STOCK', note: '' }, authorization: `Token ${STAFF_TOKEN}`,
    }])

    await page.getByRole('link', { name: '← Back to orders' }).click()
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('Cancelled')
    await expect(orderRow(page, 'JAG-1001').getByRole('button')).toHaveCount(0)
    expect(backend.order(1001).status).toBe('CANCELLED')
  })

  test('a refund that did not work is shown and tried again', async ({ page, backend }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    backend.setRefundsWork(false)
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Good morning.' })).toBeVisible()
    await page.goto('/orders/1001?cancel')
    await page.getByLabel('Reason').selectOption('Another reason')
    await page.getByLabel('Note').fill('Ordered twice')
    await page.getByRole('button', { name: 'Yes, cancel the order' }).click()

    await expect(page.getByRole('alert')).toHaveText('₹400.00 has not gone back to the customer yet.')
    await snap(page, '01-refund-failed-375')
    backend.setRefundsWork(true)
    await page.getByRole('button', { name: 'Try the refund again' }).click()
    await expect(page.getByRole('region', { name: 'Cancelled' }).getByText('On its way')).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  for (const width of [1280, 375]) {
    test(`a payment warning opens its order, and a part is refunded at ${width} px`, async ({ page, backend }) => {
      await page.setViewportSize({ width, height: 800 })
      backend.warnAboutPayment(1001)
      await signIn(page)
      await page.getByRole('link', { name: 'JAG-1001 needs a refund of ₹100.00' }).click()
      await expect(page.getByRole('heading', { name: 'JAG-1001' })).toBeVisible()
      await page.getByRole('button', { name: 'Refund…' }).click()
      await page.getByRole('radio', { name: 'A part' }).check()
      await page.getByLabel('Amount in rupees').fill('100')
      await page.getByRole('region', { name: 'Payment' }).getByLabel('Reason').fill('One pack was broken')
      await snap(page, `01-refund-form-${width}`)
      await page.getByRole('button', { name: 'Go on' }).click()
      await page.getByRole('button', { name: 'Yes, send ₹100.00' }).click()
      await expect(page.getByRole('cell', { name: 'One pack was broken' })).toBeVisible()
      await snap(page, `02-refunded-${width}`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

      expect(backend.writes()).toEqual([{
        method: 'POST', path: '/api/staff/orders/1001/refund/', authorization: `Token ${STAFF_TOKEN}`,
        body: { request_key: expect.any(String), amount: '100.00', reason: 'One pack was broken' },
      }])
    })
  }

  test('a wrong password shows the error and stays on sign-in', async ({ page, backend }) => {
    await signIn(page, 'wrong-password')
    await expect(page.getByRole('alert')).toHaveText('Invalid username or password.')
    await expect(page.getByRole('heading', { name: 'Good work starts at the lot.' })).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await snap(page, '01-sign-in-refused')

    expect(backend.requests.map((r) => `${r.method} ${r.path}`)).toEqual(['POST /api/staff/auth/login/'])
  })

  test('a token the server no longer accepts returns to sign-in and is forgotten', async ({ page, backend }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Good morning.' })).toBeVisible()

    backend.revokeToken()
    await openFromNav(page, 'Orders')

    await expect(page.getByRole('heading', { name: 'Good work starts at the lot.' })).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
    const stored = await page.evaluate(() => Object.values(window.localStorage))
    expect(stored).not.toContain(STAFF_TOKEN)
    await snap(page, '01-session-expired')

    // A reload stays signed out: nothing kept the token.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  })

  test('a transition the server refuses shows its message and keeps the status', async ({ page, backend }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('To pack')

    // Another staff member cancels the order after this list was loaded.
    backend.setServerStatus(1001, 'CANCELLED')
    await orderRow(page, 'JAG-1001').getByRole('button', { name: 'Packed' }).click()

    await expect(page.getByRole('alert')).toHaveText('Cannot move an order from CANCELLED to PACKED.')
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('To pack')
    await snap(page, '01-transition-refused')

    expect(backend.writes()).toEqual([patchTo(1001, 'PACKED')])
  })

  test('a server error on a transition shows an error and keeps the status', async ({ page, backend }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('To pack')

    backend.failNext('PATCH /api/staff/orders/1001/')
    await orderRow(page, 'JAG-1001').getByRole('button', { name: 'Packed' }).click()

    await expect(page.getByRole('alert')).toHaveText('Could not update the order (500).')
    await expect(await statusCell(page, 'JAG-1001')).toHaveText('To pack')
    // The buttons come back so the staff member can try again.
    await expect(orderRow(page, 'JAG-1001').getByRole('button', { name: 'Packed' })).toBeEnabled()
    await snap(page, '01-transition-server-error')

    expect(backend.writes()).toEqual([patchTo(1001, 'PACKED')])
    expect(backend.order(1001).status).toBe('PENDING')
  })

  test('a server error on the orders list shows the failure, not an empty list', async ({ page, backend }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Good morning.' })).toBeVisible()

    backend.failNext('GET /api/staff/orders/')
    await openFromNav(page, 'Orders')

    await expect(page.getByRole('alert')).toHaveText('Could not load orders (500).')
    await snap(page, '01-orders-load-failed')
    await expect(page.getByText('No orders yet.')).toHaveCount(0)
  })

  test('an order in a final state offers no further transition', async ({ page, backend }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')

    for (const [code, label] of [['JAG-1003', 'Delivered'], ['JAG-1004', 'Cancelled']]) {
      await expect(await statusCell(page, code)).toHaveText(label)
      await expect(orderRow(page, code).getByRole('button')).toHaveCount(0)
    }
    // A shipped order can still be delivered, and nothing else.
    await expect(orderRow(page, 'JAG-1002').getByRole('button')).toHaveText(['Delivered'])
    await snap(page, '01-final-states')

    expect(backend.writes()).toEqual([])
  })
})
