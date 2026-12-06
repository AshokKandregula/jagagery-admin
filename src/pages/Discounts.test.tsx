import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Discounts } from './Discounts'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return {
    ...actual,
    fetchCoupons: vi.fn(),
    createCoupon: vi.fn(),
    setCouponActive: vi.fn(),
    setCouponPublic: vi.fn(),
    deleteCoupon: vi.fn(),
  }
})

const coupon: api.Coupon = {
  id: 1, code: 'HARVEST10', percent_off: 10, amount_off: null,
  min_subtotal: '499.00', is_active: true, is_public: false,
}

describe('<Discounts>', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates a coupon from the form (uppercased) and reloads', async () => {
    vi.mocked(api.fetchCoupons).mockResolvedValue([])   // first load: empty
    vi.mocked(api.createCoupon).mockResolvedValue(coupon)

    render(<Discounts onAuthLost={vi.fn()} />)
    await screen.findByText('No coupons yet.')

    await userEvent.type(screen.getByLabelText('Coupon code'), 'harvest10')
    await userEvent.type(screen.getByLabelText('Percent off'), '10')
    vi.mocked(api.fetchCoupons).mockResolvedValue([coupon])   // reload after create
    await userEvent.click(screen.getByRole('button', { name: 'Add coupon' }))

    await waitFor(() =>
      expect(api.createCoupon).toHaveBeenCalledWith({
        code: 'HARVEST10', percent_off: 10, is_active: true,
      }),
    )
    expect(await screen.findByText('HARVEST10')).toBeInTheDocument()
  })

  it('deletes a coupon', async () => {
    vi.mocked(api.fetchCoupons).mockResolvedValue([coupon])
    vi.mocked(api.deleteCoupon).mockResolvedValue(undefined)

    render(<Discounts onAuthLost={vi.fn()} />)
    await screen.findByText('HARVEST10')

    vi.mocked(api.fetchCoupons).mockResolvedValue([])   // reload after delete
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(api.deleteCoupon).toHaveBeenCalledWith(1))
  })

  it('shows whether each coupon is advertised on the storefront', async () => {
    vi.mocked(api.fetchCoupons).mockResolvedValue([
      coupon,
      { ...coupon, id: 2, code: 'FLAT50', is_public: true },
    ])

    render(<Discounts onAuthLost={vi.fn()} />)
    await screen.findByText('HARVEST10')

    expect(screen.getByText('HIDDEN')).toBeInTheDocument()
    expect(screen.getByText('SHOWN')).toBeInTheDocument()
  })

  it('publishes a hidden coupon to the storefront and reloads', async () => {
    vi.mocked(api.fetchCoupons).mockResolvedValue([coupon])
    vi.mocked(api.setCouponPublic).mockResolvedValue({ ...coupon, is_public: true })

    render(<Discounts onAuthLost={vi.fn()} />)
    await screen.findByText('HARVEST10')

    vi.mocked(api.fetchCoupons).mockResolvedValue([{ ...coupon, is_public: true }])
    await userEvent.click(screen.getByRole('button', { name: 'Show HARVEST10 on storefront' }))

    await waitFor(() => expect(api.setCouponPublic).toHaveBeenCalledWith(1, true))
    expect(await screen.findByRole('button', { name: 'Hide HARVEST10 from storefront' })).toBeInTheDocument()
  })

  it('hides an advertised coupon from the storefront', async () => {
    vi.mocked(api.fetchCoupons).mockResolvedValue([{ ...coupon, is_public: true }])
    vi.mocked(api.setCouponPublic).mockResolvedValue(coupon)

    render(<Discounts onAuthLost={vi.fn()} />)
    await screen.findByText('HARVEST10')
    await userEvent.click(screen.getByRole('button', { name: 'Hide HARVEST10 from storefront' }))

    await waitFor(() => expect(api.setCouponPublic).toHaveBeenCalledWith(1, false))
  })
})
