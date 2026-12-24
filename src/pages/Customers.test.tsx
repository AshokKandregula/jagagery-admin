import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Customers } from './Customers'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, searchCustomers: vi.fn() }
})

const asha: api.CustomerRow = {
  id: 5, name: 'Asha Rao', phone_last4: '0001', city: 'Vizag', joined_at: '2026-06-01T06:30:00Z',
  orders: 3, spent: '1452.00', last_order_at: '2026-06-17T06:30:00Z',
}
const pageOf = (results: api.CustomerRow[], count = results.length, page = 1): api.CustomerPage =>
  ({ count, page, page_size: 20, results })

const renderCustomers = () => {
  const onAuthLost = vi.fn()
  render(<MemoryRouter><Customers onAuthLost={onAuthLost} /></MemoryRouter>)
  return onAuthLost
}

describe('<Customers>', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.searchCustomers).mockResolvedValue(pageOf([asha]))
  })

  it('lists the newest customers with the end of their phone only', async () => {
    renderCustomers()

    expect(await screen.findByRole('link', { name: 'Asha Rao' })).toHaveAttribute('href', '/customers/5')
    expect(screen.getByText('ends in 0001')).toBeInTheDocument()
    expect(screen.getByText('Vizag')).toBeInTheDocument()
    expect(screen.getByText('₹1,452.00')).toBeInTheDocument()
    expect(screen.getByText('1 Jun 2026')).toBeInTheDocument()
    expect(screen.getByText('17 Jun 2026')).toBeInTheDocument()
    expect(api.searchCustomers).toHaveBeenCalledWith({ search: '', sort: 'NEWEST', page: 1 })
  })

  it('names a customer without a name or an order', async () => {
    vi.mocked(api.searchCustomers).mockResolvedValue(pageOf([
      { ...asha, name: '', city: '', orders: 0, spent: '0.00', last_order_at: null },
    ]))
    renderCustomers()

    expect(await screen.findByRole('link', { name: 'No name yet' })).toBeInTheDocument()
    expect(screen.getByText('None yet')).toBeInTheDocument()
  })

  it('searches on submit and starts again at the first page', async () => {
    const user = userEvent.setup()
    vi.mocked(api.searchCustomers).mockResolvedValue(pageOf([asha], 45))
    renderCustomers()
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await waitFor(() => expect(api.searchCustomers).toHaveBeenLastCalledWith({ search: '', sort: 'NEWEST', page: 2 }))

    await user.type(screen.getByLabelText('Name, phone or order number'), ' 90000 00001 ')
    await user.click(screen.getByRole('button', { name: 'Search' }))

    await waitFor(() => expect(api.searchCustomers).toHaveBeenLastCalledWith({
      search: '90000 00001', sort: 'NEWEST', page: 1,
    }))
  })

  it('sorts, and starts again at the first page', async () => {
    const user = userEvent.setup()
    vi.mocked(api.searchCustomers).mockResolvedValue(pageOf([asha], 45))
    renderCustomers()
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await waitFor(() => expect(api.searchCustomers).toHaveBeenLastCalledWith({ search: '', sort: 'NEWEST', page: 2 }))

    await user.selectOptions(screen.getByLabelText('Sort by'), 'Amount spent')

    await waitFor(() => expect(api.searchCustomers).toHaveBeenLastCalledWith({ search: '', sort: 'SPENT', page: 1 }))
  })

  it('says which customers of how many are shown, and stops at both ends', async () => {
    const user = userEvent.setup()
    vi.mocked(api.searchCustomers).mockImplementation(async ({ page }) => (
      pageOf(page === 1 ? Array.from({ length: 20 }, (_, id) => ({ ...asha, id })) : [asha], 21, page)
    ))
    renderCustomers()

    expect(await screen.findByText('1 to 20 of 21')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('21 to 21 of 21')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('says it is loading, and keeps the list in place while the next page loads', async () => {
    const user = userEvent.setup()
    vi.mocked(api.searchCustomers).mockReturnValueOnce(new Promise(() => {}))
    renderCustomers()
    expect(screen.getByRole('status')).toHaveTextContent('Looking up customers…')

    vi.mocked(api.searchCustomers).mockResolvedValueOnce(pageOf([asha], 45))
    await user.click(screen.getByRole('button', { name: 'Search' }))
    const next = await screen.findByRole('button', { name: 'Next' })
    vi.mocked(api.searchCustomers).mockReturnValueOnce(new Promise(() => {}))
    await user.click(next)

    expect(next).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Looking up customers…')
    expect(screen.getByRole('link', { name: 'Asha Rao' })).toBeInTheDocument()
  })

  it('tells an empty shop from a search without a match', async () => {
    const user = userEvent.setup()
    vi.mocked(api.searchCustomers).mockResolvedValue(pageOf([]))
    renderCustomers()
    expect(await screen.findByText('No customers yet.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Name, phone or order number'), 'nobody{Enter}')

    expect(await screen.findByText('No customer matches this search.')).toBeInTheDocument()
  })

  it('shows why the list did not load, and tries again', async () => {
    const user = userEvent.setup()
    vi.mocked(api.searchCustomers).mockRejectedValueOnce(new Error('Request failed (500).'))
    renderCustomers()

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed (500).')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('link', { name: 'Asha Rao' })).toBeInTheDocument()
  })

  it('returns to sign-in when the session is lost', async () => {
    vi.mocked(api.searchCustomers).mockRejectedValue(new api.AuthError('expired'))

    const onAuthLost = renderCustomers()

    await waitFor(() => expect(onAuthLost).toHaveBeenCalled())
  })
})
