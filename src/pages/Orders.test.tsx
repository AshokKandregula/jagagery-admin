import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Orders } from './Orders'
import * as api from '../staffApi'

// Orders links each code to its detail route, so it needs router context.
const renderOrders = (props: { onAuthLost: () => void }) =>
  render(<MemoryRouter><Orders {...props} /></MemoryRouter>)

// Keep the REAL module (so AuthError stays a real class for instanceof) but stub the
// two network functions.
vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, fetchOrders: vi.fn(), updateOrderStatus: vi.fn() }
})

const pendingOrder: api.Order = {
  id: 1, code: 'VAJ-24119', status: 'PENDING', status_display: 'To pack',
  payment_method: 'UPI', ship_name: 'Asha', ship_city: 'Visakhapatnam', ship_state: 'AP',
  subtotal: '500', discount: '0', shipping: '49', total: '549',
  items: [{ id: 1, product_name: 'Jaggery', variant_sku: 'VAJ-1', quantity: 2, unit_price: '250', line_total: '500' }],
  created_at: '2026-08-20T10:00:00Z',
}

describe('<Orders>', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists orders and offers only the legal next moves', async () => {
    vi.mocked(api.fetchOrders).mockResolvedValue([pendingOrder])

    renderOrders({ onAuthLost: vi.fn() })

    expect(await screen.findByText('VAJ-24119')).toBeInTheDocument()
    expect(screen.getByText('To pack')).toBeInTheDocument()      // status badge
    // PENDING -> PACKED or CANCELLED only. No "Shipped"/"Delivered" buttons.
    expect(screen.getByRole('button', { name: 'Packed' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelled' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delivered' })).not.toBeInTheDocument()
  })

  it('advances an order and re-renders the new state + moves', async () => {
    vi.mocked(api.fetchOrders).mockResolvedValue([pendingOrder])
    vi.mocked(api.updateOrderStatus).mockResolvedValue({
      ...pendingOrder, status: 'PACKED', status_display: 'Packed',
    })

    renderOrders({ onAuthLost: vi.fn() })
    await screen.findByText('VAJ-24119')

    await userEvent.click(screen.getByRole('button', { name: 'Packed' }))

    await waitFor(() => expect(api.updateOrderStatus).toHaveBeenCalledWith(1, 'PACKED'))
    // Now in PACKED, the only forward action is "Shipped".
    expect(await screen.findByRole('button', { name: 'Shipped' })).toBeInTheDocument()
  })

  it('bounces to sign-in when the session is rejected', async () => {
    vi.mocked(api.fetchOrders).mockRejectedValue(new api.AuthError('expired'))
    const onAuthLost = vi.fn()

    renderOrders({ onAuthLost })

    await waitFor(() => expect(onAuthLost).toHaveBeenCalled())
  })

  it('says there are no orders when the list loaded and is empty', async () => {
    vi.mocked(api.fetchOrders).mockResolvedValue([])

    renderOrders({ onAuthLost: vi.fn() })

    expect(await screen.findByText('No orders yet.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows only the error when the load fails, and Refresh tries again', async () => {
    vi.mocked(api.fetchOrders)
      .mockRejectedValueOnce(new Error('Could not load orders (500).'))
      .mockResolvedValueOnce([pendingOrder])

    renderOrders({ onAuthLost: vi.fn() })

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load orders (500).')
    expect(screen.queryByText('Loading orders…')).not.toBeInTheDocument()
    expect(screen.queryByText('No orders yet.')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

    expect(await screen.findByText('VAJ-24119')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
