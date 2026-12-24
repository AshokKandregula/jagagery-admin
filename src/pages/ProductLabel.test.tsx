import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../staffApi'
import { ProductLabel } from './ProductLabel'

vi.mock('../staffApi', async (actual) => ({
  ...(await actual<typeof api>()),
  fetchProduct: vi.fn(),
  fetchProductLabel: vi.fn(),
  saveProductLabel: vi.fn(),
}))

const product: api.StaffProduct = {
  id: 7, name: 'Organic Block', jaggery_type: 'SUGARCANE', jaggery_type_display: 'Sugarcane',
  description: '', is_published: true, variants: [],
}
const label: api.ProductLabelFacts = {
  country_of_origin: 'India',
  organic_certificate: { number: 'TEST-1', certifier: 'Test Certifier', valid_until_on: '2027-03-31' },
  problem: '',
}

function open(onAuthLost = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/products/7/label']}>
      <Routes><Route path="/products/:id/label" element={<ProductLabel onAuthLost={onAuthLost} />} /></Routes>
    </MemoryRouter>,
  )
  return onAuthLost
}

describe('<ProductLabel>', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.fetchProduct).mockResolvedValue(product)
    vi.mocked(api.fetchProductLabel).mockResolvedValue(label)
  })

  it('shows what is recorded for the product', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Organic Block' })).toBeInTheDocument()
    expect(screen.getByLabelText('Country of origin')).toHaveValue('India')
    expect(screen.getByLabelText('Certificate number')).toHaveValue('TEST-1')
    expect(screen.getByLabelText('Certified by')).toHaveValue('Test Certifier')
    expect(screen.getByLabelText('Last valid day')).toHaveValue('2027-03-31')
  })

  it('saves the form and shows what the server stored', async () => {
    vi.mocked(api.saveProductLabel).mockResolvedValue({ ...label, country_of_origin: 'Stored India' })
    const user = userEvent.setup()
    open()
    const country = await screen.findByLabelText('Country of origin')
    await user.clear(country)
    await user.type(country, 'Bharat')
    await user.click(screen.getByRole('button', { name: 'Save label facts' }))

    expect(api.saveProductLabel).toHaveBeenCalledWith(7, {
      country_of_origin: 'Bharat', organic_certificate: label.organic_certificate,
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Saved.')
    expect(country).toHaveValue('Stored India')
  })

  it('sends no certificate once it is unticked, and shows the problem that follows', async () => {
    vi.mocked(api.saveProductLabel).mockResolvedValue({
      ...label, organic_certificate: null, problem: 'The shop does not show it.',
    })
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('checkbox', { name: 'This product has an organic certificate' }))
    expect(screen.queryByLabelText('Certificate number')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save label facts' }))

    expect(api.saveProductLabel).toHaveBeenCalledWith(7, { country_of_origin: 'India', organic_certificate: null })
    expect(await screen.findByRole('alert')).toHaveTextContent('The shop does not show it.')
  })

  it('keeps the form and shows the reason when saving is refused', async () => {
    vi.mocked(api.saveProductLabel).mockRejectedValue(new Error('Last valid day: Enter a date.'))
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'Save label facts' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Last valid day: Enter a date.')
    expect(screen.getByLabelText('Country of origin')).toHaveValue('India')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('offers another try when the facts do not load', async () => {
    vi.mocked(api.fetchProductLabel).mockRejectedValueOnce(new Error('Request failed (500).'))
    const user = userEvent.setup()
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed (500).')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Country of origin')).toHaveValue('India')
  })

  it('returns to sign-in when the session ends while loading or saving', async () => {
    vi.mocked(api.saveProductLabel).mockRejectedValue(new api.AuthError('gone'))
    const user = userEvent.setup()
    const lost = open()
    await user.click(await screen.findByRole('button', { name: 'Save label facts' }))
    expect(lost).toHaveBeenCalledTimes(1)
  })
})
