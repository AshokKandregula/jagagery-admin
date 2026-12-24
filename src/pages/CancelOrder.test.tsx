import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../staffApi'
import { OrderDetail } from './OrderDetail'
import { Orders } from './Orders'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return {
    ...actual, fetchOrder: vi.fn(), fetchOrders: vi.fn(), updateOrderStatus: vi.fn(),
    cancelOrder: vi.fn(), retryRefund: vi.fn(),
  }
})

const order: api.Order = {
  id: 7, code: 'VAJ-7', status: 'PENDING', status_display: 'To pack', payment_method: 'UPI',
  ship_name: 'Test Customer', ship_city: 'Testpur', ship_state: 'AP',
  subtotal: '360.00', discount: '0.00', shipping: '49.00', tax: '18.00', total: '427.00',
  items: [], created_at: '2026-12-24T10:00:00Z',
  cancellation: null, refund_state_display: '', refund_due: '0.00',
}
const cancelled: api.Order = {
  ...order, status: 'CANCELLED', status_display: 'Cancelled', refund_state_display: 'On its way',
  cancellation: {
    cancelled_by: 'MILL', cancelled_by_display: 'The mill', staff_name: 'Test Staff',
    reason: 'OUT_OF_STOCK', reason_display: 'Not enough stock', note: 'The lot was wet',
    cancelled_at: '2026-12-24T19:40:00Z',
  },
}
const owed: api.Order = { ...cancelled, refund_state_display: 'Being arranged', refund_due: '427.00' }

const onAuthLost = vi.fn()
const open = (path = '/orders/7') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/orders" element={<Orders onAuthLost={onAuthLost} />} />
      <Route path="/orders/:id" element={<OrderDetail onAuthLost={onAuthLost} />} />
    </Routes>
  </MemoryRouter>,
)
const confirmButton = () => screen.getByRole('button', { name: 'Yes, cancel the order' })

describe('cancelling an order in the console', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(api.fetchOrder).mockResolvedValue(order)
  })

  it('cancels only after a reason was chosen and confirmed, then shows who, when and why', async () => {
    vi.mocked(api.cancelOrder).mockResolvedValue(cancelled)
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order…' }))
    expect(confirmButton()).toBeDisabled()
    await userEvent.selectOptions(screen.getByLabelText('Reason'), 'Not enough stock')
    await userEvent.type(screen.getByLabelText('Note (if needed)'), ' The lot was wet ')
    expect(api.cancelOrder).not.toHaveBeenCalled()
    await userEvent.click(confirmButton())
    expect(api.cancelOrder).toHaveBeenCalledWith(7, 'OUT_OF_STOCK', 'The lot was wet')

    const panel = await screen.findByRole('region', { name: 'Cancelled' })
    for (const fact of ['The mill (Test Staff)', '25 Dec 2026, 1:10 am', 'Not enough stock', 'The lot was wet', 'On its way']) {
      expect(within(panel).getByText(fact)).toBeInTheDocument()
    }
    expect(screen.queryByRole('region', { name: 'Cancel this order' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try the refund again' })).not.toBeInTheDocument()
  })

  it('wants words for another reason', async () => {
    open('/orders/7?cancel')
    await userEvent.selectOptions(await screen.findByLabelText('Reason'), 'Another reason')
    expect(confirmButton()).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Note'), '  ')
    expect(confirmButton()).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Note'), 'Ordered twice')
    expect(confirmButton()).toBeEnabled()
  })

  it('keeps the order when staff change their mind', async () => {
    open('/orders/7?cancel')
    await userEvent.click(await screen.findByRole('button', { name: 'Keep the order' }))
    expect(screen.getByRole('button', { name: 'Cancel order…' })).toBeInTheDocument()
    expect(api.cancelOrder).not.toHaveBeenCalled()
  })

  it('shows why the server refused and lets staff try again', async () => {
    vi.mocked(api.cancelOrder).mockRejectedValue(new Error('This order is shipped, so it can no longer be cancelled.'))
    open('/orders/7?cancel')
    await userEvent.selectOptions(await screen.findByLabelText('Reason'), 'Not enough stock')
    await userEvent.click(confirmButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('This order is shipped')
    await waitFor(() => expect(confirmButton()).toBeEnabled())
  })

  it('shows an order that was shipped meanwhile as it is, with the reason', async () => {
    vi.mocked(api.cancelOrder).mockRejectedValue(new Error('This order is shipped, so it can no longer be cancelled.'))
    open('/orders/7?cancel')
    await userEvent.selectOptions(await screen.findByLabelText('Reason'), 'Not enough stock')
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, status: 'SHIPPED', status_display: 'Shipped' })
    await userEvent.click(confirmButton())
    expect(await screen.findByText('Shipped')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('This order is shipped')
    expect(screen.queryByRole('region', { name: 'Cancel this order' })).not.toBeInTheDocument()
  })

  it('shows no failure when only the answer was lost and the order is cancelled', async () => {
    vi.mocked(api.cancelOrder).mockRejectedValue(new TypeError('Failed to fetch'))
    open('/orders/7?cancel')
    await userEvent.selectOptions(await screen.findByLabelText('Reason'), 'Not enough stock')
    vi.mocked(api.fetchOrder).mockResolvedValue(cancelled)
    await userEvent.click(confirmButton())
    expect(await screen.findByRole('region', { name: 'Cancelled' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('sends one cancel for a double press', async () => {
    vi.mocked(api.cancelOrder).mockReturnValue(new Promise(() => {}))
    open('/orders/7?cancel')
    await userEvent.selectOptions(await screen.findByLabelText('Reason'), 'Not enough stock')
    await userEvent.dblClick(confirmButton())
    expect(api.cancelOrder).toHaveBeenCalledTimes(1)
  })

  it.each(['SHIPPED', 'DELIVERED'] as const)('offers no cancel for a %s order', async (status) => {
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, status })
    open('/orders/7?cancel')
    expect(await screen.findByRole('heading', { name: 'Items' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Cancel this order' })).not.toBeInTheDocument()
  })

  it('from the queue opens the order and changes nothing yet', async () => {
    vi.mocked(api.fetchOrders).mockResolvedValue([order])
    open('/orders')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelled' }))
    expect(await screen.findByLabelText('Reason')).toBeInTheDocument()
    expect(api.updateOrderStatus).not.toHaveBeenCalled()
    expect(api.cancelOrder).not.toHaveBeenCalled()
  })

  it('shows a refund that did not work and tries it again', async () => {
    vi.mocked(api.fetchOrder).mockResolvedValue(owed)
    vi.mocked(api.retryRefund).mockResolvedValueOnce(owed).mockResolvedValueOnce(cancelled)
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('₹427.00 has not gone back to the customer yet.')
    const again = screen.getByRole('button', { name: 'Try the refund again' })
    await userEvent.click(again)
    expect(await screen.findByText('Razorpay has not taken the refund on yet.')).toBeInTheDocument()
    await userEvent.click(again)
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(api.retryRefund).toHaveBeenCalledWith(7)
  })

  it('shows money to give back for a live order that was switched to cash', async () => {
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, payment_method: 'COD', refund_due: '427.00' })
    open()
    expect(await screen.findByRole('button', { name: 'Try the refund again' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Cancelled' })).not.toBeInTheDocument()
  })

  it('says so when nobody recorded who cancelled', async () => {
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...cancelled, cancellation: null })
    open()
    expect(await screen.findByText(/^Not recorded/)).toBeInTheDocument()
  })

  it('bounces to sign-in when the session ended', async () => {
    vi.mocked(api.cancelOrder).mockRejectedValue(new api.AuthError('expired'))
    open('/orders/7?cancel')
    await userEvent.selectOptions(await screen.findByLabelText('Reason'), 'Not enough stock')
    await userEvent.click(confirmButton())
    await waitFor(() => expect(onAuthLost).toHaveBeenCalled())
  })
})
