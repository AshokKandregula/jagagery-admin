import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerDetail } from './CustomerDetail'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, fetchCustomer: vi.fn() }
})

const address: api.CustomerAddress = {
  name: 'Asha Rao', phone: '+919000000001', line: '1 Test Street', city: 'Vizag',
  pincode: '530001', state: 'Andhra Pradesh',
}
const asha: api.Customer = {
  id: 5, name: 'Asha Rao', phone: '+919000000001', joined_at: '2026-06-01T06:30:00Z',
  consents: [
    { purpose: 'FULFILMENT', purpose_display: 'Order fulfilment', granted: true, answered_at: '2026-06-01T06:30:00Z' },
    { purpose: 'MARKETING', purpose_display: 'Marketing messages', granted: false, answered_at: '2026-06-02T06:30:00Z' },
  ],
  totals: { orders: 2, spent: '1452.00', cancelled_orders: 1, refunded: '50.00' },
  saved_addresses: [{ id: 1, ...address, line: 'Home, 2 Test Street' }],
  order_addresses: [address],
  orders: [{
    id: 9, code: 'VAJ-24127', created_at: '2026-06-17T06:30:00Z', amount: '452.00',
    payment_method_display: 'Cash on delivery', payment_display: 'To collect', status: 'PENDING', status_display: 'To pack',
  }],
}

const renderCustomer = () => {
  const onAuthLost = vi.fn()
  render(
    <MemoryRouter initialEntries={['/customers/5']}>
      <Routes><Route path="/customers/:id" element={<CustomerDetail onAuthLost={onAuthLost} />} /></Routes>
    </MemoryRouter>,
  )
  return onAuthLost
}

describe('<CustomerDetail>', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.fetchCustomer).mockResolvedValue(asha)
  })

  it('shows the profile, the totals, the addresses and every order', async () => {
    renderCustomer()

    expect(await screen.findByRole('heading', { name: 'Asha Rao' })).toBeInTheDocument()
    expect(api.fetchCustomer).toHaveBeenCalledWith(5)
    const profile = screen.getByRole('region', { name: 'Profile' })
    expect(within(profile).getByRole('link', { name: '+919000000001' })).toHaveAttribute('href', 'tel:+919000000001')
    expect(within(profile).getByText('Yes, on 1 Jun 2026')).toBeInTheDocument()
    expect(within(profile).getByText('No, on 2 Jun 2026')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Totals' })).getAllByRole('article').map((tile) => tile.textContent))
      .toEqual(['Orders2', 'Spent₹1,452.00Paid, minus refunds', 'Cancelled orders1', 'Refunds₹50.00'])
    expect(within(screen.getByRole('region', { name: 'Saved addresses' })).getByText(/Home, 2 Test Street/))
      .toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Addresses on orders' })).getByText(/1 Test Street/))
      .toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'VAJ-24127' })).toHaveAttribute('href', '/orders/9')
    expect(screen.getByRole('cell', { name: '₹452.00' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'To pack' })).toBeInTheDocument()
    expect(screen.getByText('Cash on delivery: To collect')).toBeInTheDocument()
  })

  it('says it is loading', () => {
    vi.mocked(api.fetchCustomer).mockReturnValue(new Promise(() => {}))
    renderCustomer()

    expect(screen.getByRole('status')).toHaveTextContent('Opening the customer…')
  })

  it('says what is not there yet', async () => {
    vi.mocked(api.fetchCustomer).mockResolvedValue({
      ...asha, name: '', consents: [], saved_addresses: [], order_addresses: [], orders: [],
    })
    renderCustomer()

    expect(await screen.findByRole('heading', { name: 'No name yet' })).toBeInTheDocument()
    expect(screen.getByText('No saved addresses.')).toBeInTheDocument()
    expect(screen.getAllByText('No orders yet.')).toHaveLength(2)
    expect(screen.getByText('Nothing recorded.')).toBeInTheDocument()
  })

  it('shows why the customer did not load, and tries again', async () => {
    const user = userEvent.setup()
    vi.mocked(api.fetchCustomer).mockRejectedValueOnce(new Error('Request failed (500).'))
    renderCustomer()

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed (500).')
    expect(screen.getByRole('link', { name: '← Customers' })).toHaveAttribute('href', '/customers')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Asha Rao' })).toBeInTheDocument()
  })

  it('returns to sign-in when the session is lost', async () => {
    vi.mocked(api.fetchCustomer).mockRejectedValue(new api.AuthError('expired'))

    const onAuthLost = renderCustomer()

    await waitFor(() => expect(onAuthLost).toHaveBeenCalled())
  })
})
