import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../staffApi'
import { OrderDetail } from './OrderDetail'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, fetchOrder: vi.fn(), refundOrder: vi.fn(), retryRefund: vi.fn() }
})

const payment: api.OrderPayment = {
  provider: 'RAZORPAY', provider_display: 'Razorpay', status_display: 'Paid', amount: '427.00',
  handling_fee: '0.00', paid_at: '2026-12-24T09:42:00Z', reference: 'pay_1',
  attempts: [
    { reference: 'pay_0', amount: '427.00', status_display: 'Failed', method: 'card', error_code: 'BAD_REQUEST_ERROR', created_at: '2026-12-24T09:40:00Z' },
    { reference: 'pay_1', amount: '427.00', status_display: 'Captured', method: 'upi', error_code: '', created_at: '2026-12-24T09:42:00Z' },
  ],
  refunds: [], refundable_amount: '427.00', is_extra_payment: false,
}
const refund: api.OrderRefund = {
  id: 5, amount: '100.00', status: 'PENDING', status_display: 'Pending', reason: 'Broken pack',
  request_key: 'refund-key-1', requested_by_name: 'Test Staff', created_at: '2026-12-24T19:40:00Z',
}
const order: api.Order = {
  id: 7, code: 'VAJ-7', status: 'PENDING', status_display: 'To pack', payment_method: 'UPI',
  ship_name: 'Test Customer', ship_city: 'Testpur', ship_state: 'AP',
  subtotal: '360.00', discount: '0.00', shipping: '49.00', tax: '18.00', total: '427.00',
  items: [], created_at: '2026-12-24T09:30:00Z', refund_due: '0.00', payment,
}

const onAuthLost = vi.fn()
const open = (shown: api.Order = order) => {
  vi.mocked(api.fetchOrder).mockResolvedValue(shown)
  render(
    <MemoryRouter initialEntries={['/orders/7']}>
      <Routes><Route path="/orders/:id" element={<OrderDetail onAuthLost={onAuthLost} />} /></Routes>
    </MemoryRouter>,
  )
}
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))
const askFor = async (amount?: string, reason = 'Broken pack') => {
  await press('Refund…')
  if (amount) {
    await userEvent.click(screen.getByRole('radio', { name: 'A part' }))
    await userEvent.type(screen.getByLabelText('Amount in rupees'), amount)
  }
  if (reason) await userEvent.type(screen.getByLabelText('Reason'), reason)
}
const sent = () => vi.mocked(api.refundOrder).mock.calls.map(([, body]) => body)

describe('the payment of an order in the console', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows the payment, every attempt and every refund', async () => {
    open({ ...order, payment: { ...payment, refunds: [refund] } })
    const panel = within(await screen.findByRole('region', { name: 'Payment' }))
    for (const text of [
      'Razorpay', 'Paid', '24 Dec 2026, 3:12 pm', 'Failed (BAD_REQUEST_ERROR)', 'Captured', 'pay_0',
      '₹100.00', 'Pending', 'Broken pack', 'Test Staff', '25 Dec 2026, 1:10 am',
    ]) expect(panel.getAllByText(text)[0]).toBeInTheDocument()
  })

  it('sends everything back after a second look that says the order is cancelled', async () => {
    open()
    await askFor()
    await press('Go on')
    expect(await screen.findByText('Send ₹427.00 back to the customer?')).toBeInTheDocument()
    expect(screen.getByText('The order is then cancelled and its packs go back to stock.')).toBeInTheDocument()
    expect(api.refundOrder).not.toHaveBeenCalled()
    vi.mocked(api.refundOrder).mockResolvedValue(refund)
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, status: 'CANCELLED', status_display: 'Cancelled' })
    await press('Yes, send ₹427.00')
    expect(await screen.findByRole('region', { name: 'Cancelled' })).toBeInTheDocument()
    expect(sent()).toEqual([{
      request_key: expect.stringMatching(/^[0-9a-f]{32}$/), amount: '427.00', reason: 'Broken pack',
    }])
  })

  it('sends a part, which keeps the order', async () => {
    vi.mocked(api.refundOrder).mockResolvedValue(refund)
    open()
    await askFor('99.5')
    await press('Go on')
    await screen.findByText(/back to the customer\?/)
    expect(screen.queryByText(/then cancelled/)).not.toBeInTheDocument()
    await press('Yes, send ₹99.50')
    await waitFor(() => expect(sent()[0]).toMatchObject({ amount: '99.50' }))
  })

  it.each([
    ['427.01', 'At most ₹427.00 can go back.'], ['1,000', 'Write an amount such as 100 or 99.50.'], ['0', ''],
  ])('refuses %s as an amount and says why', async (amount, why) => {
    open()
    await askFor(amount)
    expect(screen.getByRole('button', { name: 'Go on' })).toBeDisabled()
    expect(screen.queryByRole('alert')?.textContent ?? '').toBe(why)
  })

  it('stops when a colleague refunded the order while this page was open', async () => {
    open()
    await askFor('100')
    vi.mocked(api.fetchOrder).mockResolvedValue({
      ...order, payment: { ...payment, refunds: [refund], refundable_amount: '327.00' },
    })
    await press('Go on')
    expect(await screen.findByRole('alert')).toHaveTextContent('This order changed a moment ago.')
    expect(screen.queryByRole('button', { name: /Yes, send/ })).not.toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Test Staff' })).toBeInTheDocument()
    await press('Go on')
    await press('Yes, send ₹100.00')
    await waitFor(() => expect(sent()).toHaveLength(1))
  })

  it('keeps a refusal on the page when nothing is left to refund', async () => {
    vi.mocked(api.refundOrder).mockRejectedValue(new api.RefusedError('This order has no online payment left to refund.'))
    open()
    await askFor()
    await press('Go on')
    await screen.findByText(/back to the customer\?/)
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, payment: { ...payment, refundable_amount: '0.00' } })
    await press('Yes, send ₹427.00')
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Refund' })).not.toBeInTheDocument())
    expect(screen.getByRole('alert')).toHaveTextContent('This order has no online payment left to refund.')
  })

  it('sends one refund for a double press', async () => {
    vi.mocked(api.refundOrder).mockReturnValue(new Promise(() => {}))
    open()
    await askFor()
    await press('Go on')
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Yes, send ₹427.00' }))
    expect(sent()).toHaveLength(1)
  })

  it('gives a second refund on the same page a key of its own', async () => {
    vi.mocked(api.refundOrder).mockResolvedValue(refund)
    open()
    for (const count of [1, 2]) {
      await askFor('100')
      await press('Go on')
      await press('Yes, send ₹100.00')
      await waitFor(() => expect(sent()).toHaveLength(count))
      await screen.findByRole('button', { name: 'Refund…' })
    }
    expect(sent()[1].request_key).not.toBe(sent()[0].request_key)
  })

  it('repeats an extra payment\'s refund without an amount, also after the page was read again', async () => {
    vi.mocked(api.refundOrder).mockRejectedValueOnce(new Error('No answer.')).mockResolvedValue(refund)
    const waiting = { ...refund, status: 'REQUESTED' as const, status_display: 'Requested' }
    open({ ...order, payment: { ...payment, refunds: [waiting], is_extra_payment: true } })
    await askFor()
    await press('Go on')
    await press('Yes, send ₹427.00')
    await screen.findByRole('button', { name: 'Send it again' })
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, payment: { ...payment, refunds: [waiting] } })
    await press('Send again')
    await waitFor(() => expect(sent()).toHaveLength(2))
    await press('Send it again')
    await waitFor(() => expect(sent()).toHaveLength(3))
    expect(sent()[2]).toEqual(sent()[0])
    expect(sent()[2]).not.toHaveProperty('amount')
  })

  it('wants a reason', async () => {
    open()
    await askFor(undefined, '')
    expect(screen.getByRole('button', { name: 'Go on' })).toBeDisabled()
  })

  it('says nothing about cancelling once the order was shipped', async () => {
    open({ ...order, status: 'SHIPPED', status_display: 'Shipped' })
    await askFor()
    await press('Go on')
    await screen.findByText(/back to the customer\?/)
    expect(screen.queryByText(/then cancelled/)).not.toBeInTheDocument()
  })

  it('repeats the very same request after a lost answer, and only that', async () => {
    vi.mocked(api.refundOrder).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(refund)
    open()
    await askFor('100')
    await press('Go on')
    await press('Yes, send ₹100.00')
    expect(await screen.findByRole('alert')).toHaveTextContent('it never refunds twice')
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
    await press('Send it again')
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).toEqual(sent()[0])
  })

  it('shows a refusal, reads the order again and starts over with a new key', async () => {
    vi.mocked(api.refundOrder)
      .mockRejectedValueOnce(new api.RefusedError('At most ₹327.00 can be refunded.')).mockResolvedValueOnce(refund)
    open()
    await askFor()
    await press('Go on')
    await screen.findByText('Send ₹427.00 back to the customer?')
    vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, payment: { ...payment, refundable_amount: '327.00' } })
    await press('Yes, send ₹427.00')
    expect(await screen.findByRole('alert')).toHaveTextContent('At most ₹327.00 can be refunded.')
    expect(await screen.findByText(/Everything that is left · ₹327.00/)).toBeInTheDocument()
    await press('Go on')
    await press('Yes, send ₹327.00')
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1].request_key).not.toBe(sent()[0].request_key)
  })

  it('gives an extra payment back without an amount, so a second click cannot refund the order', async () => {
    vi.mocked(api.refundOrder).mockResolvedValue(refund)
    open({ ...order, payment: { ...payment, is_extra_payment: true } })
    await askFor()
    expect(screen.getByText(/The extra payment goes back first, and the order stays./)).toBeInTheDocument()
    await press('Go on')
    await screen.findByText(/back to the customer\?/)
    expect(screen.queryByText(/then cancelled/)).not.toBeInTheDocument()
    await press('Yes, send ₹427.00')
    await waitFor(() => expect(sent()).toHaveLength(1))
    expect(sent()[0]).not.toHaveProperty('amount')
  })

  it('sends a refund without an answer again with its own key', async () => {
    vi.mocked(api.refundOrder).mockResolvedValue(refund)
    open({ ...order, payment: { ...payment, refunds: [{ ...refund, status: 'REQUESTED', status_display: 'Requested' }] } })
    await press('Send again')
    await waitFor(() => expect(sent()).toEqual([{ request_key: 'refund-key-1' }]))
    expect(api.fetchOrder).toHaveBeenCalledTimes(2)
  })

  it('takes an old failure away once a later try worked', async () => {
    const waiting = { ...refund, status: 'REQUESTED' as const, status_display: 'Requested' }
    const owed = { ...order, status: 'CANCELLED' as const, refund_due: '427.00', payment: { ...payment, refunds: [waiting] } }
    vi.mocked(api.refundOrder).mockRejectedValue(new Error('Razorpay did not answer.'))
    vi.mocked(api.retryRefund).mockResolvedValue({ ...owed, refund_due: '0.00' })
    open(owed)
    await press('Send again')
    expect(await screen.findByText('Razorpay did not answer.')).toBeInTheDocument()
    await press('Try the refund again')
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it.each<[string, api.Order]>([
    ['nothing is left', { ...order, payment: { ...payment, refundable_amount: '0.00' } }],
    ['it is cancelled', { ...order, status: 'CANCELLED' }],
    ['it has its own refund to do', { ...order, refund_due: '427.00' }],
    ['no payment was started', { ...order, payment: null }],
    ['the API is older', { ...order, payment: undefined }],
  ])('offers no refund form when %s', async (_why, shown) => {
    open(shown)
    expect(await screen.findByRole('heading', { name: 'Items' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refund…' })).not.toBeInTheDocument()
  })

  it('warns when the order cannot be read again after a refund', async () => {
    vi.mocked(api.refundOrder).mockResolvedValue(refund)
    open()
    await askFor()
    await press('Go on')
    await screen.findByText('Send ₹427.00 back to the customer?')
    vi.mocked(api.fetchOrder).mockRejectedValue(new Error('down'))
    await press('Yes, send ₹427.00')
    expect(await screen.findByRole('alert')).toHaveTextContent('Reload this page before you do anything else.')
  })

  it('bounces to sign-in when the session ended', async () => {
    vi.mocked(api.refundOrder).mockRejectedValue(new api.AuthError('expired'))
    open()
    await askFor()
    await press('Go on')
    await press('Yes, send ₹427.00')
    await waitFor(() => expect(onAuthLost).toHaveBeenCalled())
  })
})
