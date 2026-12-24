import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Sales } from './Sales'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, fetchSales: vi.fn(), fetchSalesOrders: vi.fn() }
})

const nothing: api.SalesAmount = { orders: 0, amount: '0.00' }

const sales: api.Sales = {
  group: 'day',
  current: {
    first_day: '2026-06-15', last_day: '2026-06-16', total_sales: '1352.00', orders: 3,
    average_order: '450.67', gst: '54.00', customers: 2, new_customers: 1,
  },
  previous: {
    first_day: '2026-06-08', last_day: '2026-06-09', total_sales: '900.00', orders: 2,
    average_order: '450.00', gst: '36.00', customers: 5, new_customers: 0,
  },
  payment_types: [
    { type: 'CASH', orders: 1, amount: '452.00' },
    { type: 'UPI', orders: 2, amount: '1000.00' },
    { type: 'CARD', ...nothing },
    { type: 'NETBANKING', ...nothing },
    { type: 'OTHER_ONLINE', ...nothing },
  ],
  refunds: { orders: 1, amount: '100.00' },
  cash_to_collect: { orders: 4, amount: '1808.00' },
  outside_sales: { paid: nothing, given_back: nothing },
  undated_cash: nothing,
  chart: [
    { first_day: '2026-06-15', last_day: '2026-06-15', orders: 1, amount: '452.00' },
    { first_day: '2026-06-16', last_day: '2026-06-16', orders: 2, amount: '900.00' },
  ],
  statuses: [{ status: 'PENDING', status_display: 'To pack', orders: 7 }],
}

const upiOrders: api.SalesOrders = {
  count: 1,
  amount: '1000.00',
  rows: [{
    order: 9, code: 'VAJ-24127', customer_name: 'Asha', happened_at: '2026-06-16T06:30:00Z',
    kind: 'SALE', status: 'PACKED', status_display: 'Packed', amount: '1000.00',
  }],
}

const renderSales = (address = '/sales', onAuthLost = vi.fn()) => {
  render(<MemoryRouter initialEntries={[address]}><Sales onAuthLost={onAuthLost} /></MemoryRouter>)
  return onAuthLost
}

describe('<Sales>', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.fetchSales).mockResolvedValue(sales)
    vi.mocked(api.fetchSalesOrders).mockResolvedValue(upiOrders)
  })

  it('shows today with every number the server added up', async () => {
    renderSales()

    expect(await screen.findByRole('button', { name: 'Total sales ₹1,352.00' })).toBeInTheDocument()
    expect(api.fetchSales).toHaveBeenCalledWith({ period: 'today' })
    expect(screen.getByRole('button', { name: 'Orders 3' })).toBeInTheDocument()
    expect(screen.getByText('₹450.67')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Customers 2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1 new' })).toBeInTheDocument()
    expect(screen.getByText('Before: ₹900.00')).toBeInTheDocument()
    expect(screen.getByText('15 Jun 2026 to 16 Jun 2026, compared with 8 Jun 2026 to 9 Jun 2026'))
      .toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'UPI ₹1,000.00' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refunds −₹100.00' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cash still to collect ₹1,808.00' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'To pack 7' })).toBeInTheDocument()
    expect(screen.getByText('₹54.00')).toBeInTheDocument()
  })

  it('asks again when the period or the bars change', async () => {
    const user = userEvent.setup()
    renderSales()
    await user.click(await screen.findByRole('button', { name: 'This week' }))
    await waitFor(() => expect(api.fetchSales).toHaveBeenLastCalledWith({ period: 'week' }))

    await user.selectOptions(await screen.findByLabelText('One bar is'), 'month')

    await waitFor(() => expect(api.fetchSales).toHaveBeenLastCalledWith({ period: 'week', group: 'month' }))
    expect(screen.getByRole('button', { name: 'This week' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('waits for both chosen dates before it asks', async () => {
    const user = userEvent.setup()
    renderSales()
    await user.click(await screen.findByRole('button', { name: 'Chosen dates' }))
    expect(screen.getByText('Choose both dates.')).toBeInTheDocument()
    expect(api.fetchSales).toHaveBeenCalledTimes(1)

    await user.type(screen.getByLabelText('From'), '2026-06-01')
    await user.type(screen.getByLabelText('To'), '2026-06-02')
    await user.click(screen.getByRole('button', { name: 'Show' }))

    await waitFor(() => expect(api.fetchSales).toHaveBeenLastCalledWith({
      period: 'custom', first_day: '2026-06-01', last_day: '2026-06-02',
    }))
  })

  it('opens the orders behind a number, and closes them', async () => {
    const user = userEvent.setup()
    renderSales()
    await user.click(await screen.findByRole('button', { name: 'UPI ₹1,000.00' }))

    const list = await screen.findByRole('region', { name: 'Orders behind: UPI' })
    expect(await within(list).findByRole('link', { name: 'VAJ-24127' })).toHaveAttribute('href', '/orders/9')
    expect(within(list).getByText('1 order, ₹1,000.00')).toBeInTheDocument()
    expect(api.fetchSalesOrders).toHaveBeenCalledWith({
      set: 'UPI', first_day: '2026-06-15', last_day: '2026-06-16',
    })

    await user.click(within(list).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('region', { name: 'Orders behind: UPI' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'UPI ₹1,000.00' })).toHaveFocus()
  })

  it('keeps the page in place while the bars change, but never shows another period', async () => {
    const user = userEvent.setup()
    renderSales()
    await screen.findByRole('button', { name: 'Orders 3' })
    vi.mocked(api.fetchSales).mockReturnValue(new Promise(() => {}))

    await user.selectOptions(screen.getByLabelText('One bar is'), 'week')
    expect(screen.getByRole('button', { name: 'Orders 3' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'This month' }))
    expect(screen.getByText('Adding up the sales…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Orders 3' })).not.toBeInTheDocument()
    expect(screen.queryByText(/15 Jun 2026/)).not.toBeInTheDocument()
  })

  it('opens the right orders for every number', async () => {
    const user = userEvent.setup()
    vi.mocked(api.fetchSales).mockResolvedValue({
      ...sales,
      outside_sales: { paid: { orders: 1, amount: '500.00' }, given_back: { orders: 1, amount: '400.00' } },
      undated_cash: { orders: 2, amount: '904.00' },
    })
    renderSales()
    await screen.findByRole('button', { name: 'Orders 3' })

    for (const [name, set] of [
      ['Total sales ₹1,352.00', 'TOTAL'], ['Orders 3', 'ORDERS'], ['Customers 2', 'CUSTOMERS'],
      ['1 new', 'NEW_CUSTOMERS'], ['Cash collected ₹452.00', 'CASH'], ['Card ₹0.00', 'CARD'],
      ['Net banking ₹0.00', 'NETBANKING'], ['Other online ₹0.00', 'OTHER_ONLINE'],
      ['Refunds −₹100.00', 'REFUNDS'], ['Cash still to collect ₹1,808.00', 'CASH_TO_COLLECT'],
      ['Paid for orders cancelled later, or paid twice ₹500.00', 'OUTSIDE_PAID'],
      ['Given back −₹400.00', 'OUTSIDE_GIVEN_BACK'], ['Show these orders', 'CASH_UNDATED'],
      ['To pack 7', 'PENDING'],
    ]) {
      await user.click(screen.getByRole('button', { name }))
      await waitFor(() => expect(api.fetchSalesOrders).toHaveBeenLastCalledWith(expect.objectContaining({ set })))
    }
  })

  it('keeps the chosen dates when a number is opened and the bars change', async () => {
    const user = userEvent.setup()
    const dates = { period: 'custom', first_day: '2026-06-01', last_day: '2026-06-02' }
    renderSales('/sales?period=custom&first=2026-06-01&last=2026-06-02')

    await user.click(await screen.findByRole('button', { name: 'Orders 3' }))
    await user.selectOptions(screen.getByLabelText('One bar is'), 'week')

    await waitFor(() => expect(api.fetchSales).toHaveBeenLastCalledWith({ ...dates, group: 'week' }))
    expect(screen.getByLabelText('From')).toHaveValue('2026-06-01')
  })

  it('shows each row with its own amount, and names a refund', async () => {
    const [row] = upiOrders.rows
    vi.mocked(api.fetchSalesOrders).mockResolvedValue({
      count: 2,
      amount: '900.00',
      rows: [row, { ...row, order: 8, code: 'VAJ-24126', kind: 'REFUND', amount: '-100.00' }],
    })
    renderSales('/sales?show=TOTAL')

    expect(await screen.findByRole('row', { name: /VAJ-24127.*₹1,000.00/ })).not.toHaveTextContent('Refund')
    expect(screen.getByRole('row', { name: /VAJ-24126.*Refund.*−₹100.00/ })).toBeInTheDocument()
  })

  it('opens the orders of one bar with the dates of that bar', async () => {
    const user = userEvent.setup()
    renderSales()

    await user.click(await screen.findByRole('button', { name: '16 Jun ₹900.00' }))

    await waitFor(() => expect(api.fetchSalesOrders).toHaveBeenCalledWith({
      set: 'TOTAL', first_day: '2026-06-16', last_day: '2026-06-16',
    }))
  })

  it('says when only the newest rows are shown', async () => {
    vi.mocked(api.fetchSalesOrders).mockResolvedValue({ ...upiOrders, count: 700 })
    renderSales('/sales?show=UPI')

    expect(await screen.findByText('700 orders, ₹1,000.00. The newest 1 is shown.')).toBeInTheDocument()
  })

  it('says when no order is behind a number', async () => {
    vi.mocked(api.fetchSalesOrders).mockResolvedValue({ count: 0, amount: '0.00', rows: [] })
    renderSales('/sales?show=CARD')

    expect(await screen.findByText('No orders behind this number.')).toBeInTheDocument()
  })

  it('keeps the numbers when the orders do not load, and tries again', async () => {
    const user = userEvent.setup()
    vi.mocked(api.fetchSalesOrders).mockRejectedValueOnce(new Error('Request failed (500).'))
    renderSales('/sales?show=UPI')

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed (500).')
    expect(screen.getByRole('button', { name: 'Orders 3' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('link', { name: 'VAJ-24127' })).toBeInTheDocument()
  })

  it('says there were no sales', async () => {
    vi.mocked(api.fetchSales).mockResolvedValue({
      ...sales,
      current: { ...sales.current, total_sales: '0.00', orders: 0 },
      chart: [{ first_day: '2026-06-15', last_day: '2026-06-15', ...nothing }],
    })
    renderSales()

    expect(await screen.findByText('No sales in this period.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '15 Jun ₹0.00' })).toBeInTheDocument()
  })

  it('names money outside sales and cash without a delivery date only when there is any', async () => {
    renderSales()
    await screen.findByText('₹54.00')
    expect(screen.queryByText(/Outside sales/)).not.toBeInTheDocument()
    expect(screen.queryByText(/no delivery date/)).not.toBeInTheDocument()
  })

  it('shows money outside sales and cash without a delivery date', async () => {
    vi.mocked(api.fetchSales).mockResolvedValue({
      ...sales,
      outside_sales: { paid: { orders: 1, amount: '500.00' }, given_back: { orders: 1, amount: '500.00' } },
      undated_cash: { orders: 2, amount: '904.00' },
    })
    renderSales()

    expect(await screen.findByRole('button', { name: 'Paid for orders cancelled later, or paid twice ₹500.00' }))
      .toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Given back −₹500.00' })).toBeInTheDocument()
    expect(screen.getByText(/2 delivered cash orders worth ₹904.00/)).toBeInTheDocument()
  })

  it('shows why the sales did not load, and tries again', async () => {
    const user = userEvent.setup()
    vi.mocked(api.fetchSales).mockRejectedValueOnce(new Error('Choose at most 366 days.'))
    renderSales()

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose at most 366 days.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('button', { name: 'Orders 3' })).toBeInTheDocument()
  })

  it('returns to sign-in when the session is lost', async () => {
    vi.mocked(api.fetchSales).mockRejectedValue(new api.AuthError('expired'))

    const onAuthLost = renderSales()

    await waitFor(() => expect(onAuthLost).toHaveBeenCalled())
  })
})
