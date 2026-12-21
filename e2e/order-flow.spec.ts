import type { Page } from '@playwright/test'
import { STAFF_TOKEN } from './fixtures'
import { expect, openFromNav, signIn, snap, test } from './test'

const orderRow = (page: Page, code: string) => page.getByRole('row').filter({ hasText: code })
// Orders table columns: Order, Customer, Items, Total, Placed, Status, Advance.
const statusCell = (page: Page, code: string) => orderRow(page, code).getByRole('cell').nth(5)

test.describe('staff order journey', () => {
  test('signs in, opens an order and packs it', async ({ page, backend }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Good morning.' })).toBeVisible()
    await expect(page.getByText('Test Lead')).toBeVisible()
    await snap(page, '01-overview')

    await page.getByRole('link', { name: 'All orders →' }).click()
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()
    await expect(statusCell(page, 'JAG-1001')).toHaveText('To pack')
    await snap(page, '02-orders-list')

    await page.getByRole('link', { name: 'JAG-1001' }).click()
    await expect(page.getByRole('heading', { name: 'JAG-1001' })).toBeVisible()
    await expect(page.getByText('To pack')).toBeVisible()
    await expect(page.getByText('Test Customer 1001')).toBeVisible()
    await snap(page, '03-order-detail')

    await page.getByRole('link', { name: '← Back to orders' }).click()
    await orderRow(page, 'JAG-1001').getByRole('button', { name: 'Packed' }).click()
    await expect(statusCell(page, 'JAG-1001')).toHaveText('Packed')
    // The next legal moves from PACKED are offered, and only those.
    await expect(orderRow(page, 'JAG-1001').getByRole('button')).toHaveText(['Shipped', 'Cancelled'])
    await snap(page, '04-order-packed')

    expect(backend.writes()).toEqual([
      { method: 'PATCH', path: '/api/staff/orders/1001/', body: { status: 'PACKED' }, authorization: `Token ${STAFF_TOKEN}` },
    ])
    expect(backend.order(1001).status).toBe('PACKED')

    // The detail page reads the order again from the server and shows the new status.
    await page.getByRole('link', { name: 'JAG-1001' }).click()
    await expect(page.getByRole('heading', { name: 'JAG-1001' })).toBeVisible()
    await expect(page.getByText('Packed', { exact: true })).toBeVisible()
    await snap(page, '05-order-detail-packed')
  })

  test('a wrong password shows the error and stays on sign-in', async ({ page, backend }) => {
    await signIn(page, 'wrong-password')
    await expect(page.getByRole('alert')).toHaveText('Invalid username or password.')
    await expect(page.getByRole('heading', { name: 'Good work starts at the lot.' })).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await snap(page, '01-sign-in-refused')

    expect(backend.requests.map((r) => `${r.method} ${r.path}`)).toEqual(['POST /api/staff/auth/login/'])
  })

  test('a transition the server refuses shows its message and keeps the status', async ({ page, backend }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')
    await expect(statusCell(page, 'JAG-1001')).toHaveText('To pack')

    // Another staff member cancels the order after this list was loaded.
    backend.setServerStatus(1001, 'CANCELLED')
    await orderRow(page, 'JAG-1001').getByRole('button', { name: 'Packed' }).click()

    await expect(page.getByRole('alert')).toHaveText('Cannot move an order from CANCELLED to PACKED.')
    await expect(statusCell(page, 'JAG-1001')).toHaveText('To pack')
    await snap(page, '01-transition-refused')

    expect(backend.writes()).toEqual([
      { method: 'PATCH', path: '/api/staff/orders/1001/', body: { status: 'PACKED' }, authorization: `Token ${STAFF_TOKEN}` },
    ])
  })

  test('an order in a final state offers no further transition', async ({ page, backend }) => {
    await signIn(page)
    await openFromNav(page, 'Orders')

    for (const [code, label] of [['JAG-1003', 'Delivered'], ['JAG-1004', 'Cancelled']]) {
      await expect(statusCell(page, code)).toHaveText(label)
      await expect(orderRow(page, code).getByRole('button')).toHaveCount(0)
    }
    // A shipped order can still be delivered, and nothing else.
    await expect(orderRow(page, 'JAG-1002').getByRole('button')).toHaveText(['Delivered'])
    await snap(page, '01-final-states')

    expect(backend.writes()).toEqual([])
  })
})
