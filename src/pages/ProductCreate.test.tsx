import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductCreate } from './ProductCreate'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, createProduct: vi.fn() }
})

function renderForm(onAuthLost = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/products/new']}>
      <Routes>
        <Route path="/products/new" element={<ProductCreate onAuthLost={onAuthLost} />} />
        <Route path="/products" element={<h1>Product list</h1>} />
      </Routes>
    </MemoryRouter>,
  )
  return onAuthLost
}

async function fillRequiredFields() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Product name'), 'Fresh Jaggery')
  await user.selectOptions(screen.getByLabelText('Jaggery type'), 'SUGARCANE')
  const first = screen.getAllByRole('group', { name: /Variant/ })[0]
  await user.selectOptions(within(first).getByLabelText('Form'), 'BLOCK')
  await user.type(within(first).getByLabelText('Pack size (grams)'), '500')
  await user.type(within(first).getByLabelText('Price'), '180')
  await user.type(within(first).getByLabelText('MRP'), '210')
  return user
}

describe('<ProductCreate>', () => {
  beforeEach(() => vi.clearAllMocks())

  it('starts with one variant and can add and remove another', async () => {
    renderForm()
    expect(screen.getAllByRole('group', { name: /Variant/ })).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Add another variant' }))
    expect(screen.getAllByRole('group', { name: /Variant/ })).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Remove variant 2' }))
    expect(screen.getAllByRole('group', { name: /Variant/ })).toHaveLength(1)
  })

  it('describes a catalog-only product that receives stock later', () => {
    renderForm()
    expect(screen.getByText(/catalog variants once/i)).toBeInTheDocument()
    expect(screen.getByText(/inventory is allocated separately/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/batch|lot/i)).not.toBeInTheDocument()
  })

  it('serializes multiple variants and returns to Products after success', async () => {
    vi.mocked(api.createProduct).mockResolvedValue({
      id: 9, name: 'Fresh Jaggery', jaggery_type: 'SUGARCANE',
      jaggery_type_display: 'Sugarcane', description: '', is_published: false, variants: [],
    })
    renderForm()
    const user = await fillRequiredFields()
    await user.type(screen.getByLabelText('SKU (optional)'), 'VAJ-SUG-BLK-500')
    await user.click(screen.getByRole('button', { name: 'Add another variant' }))
    const second = screen.getAllByRole('group', { name: /Variant/ })[1]
    await user.selectOptions(within(second).getByLabelText('Form'), 'CUBES')
    await user.type(within(second).getByLabelText('Pack size (grams)'), '400')
    await user.type(within(second).getByLabelText('Price'), '120')
    await user.type(within(second).getByLabelText('MRP'), '140')
    await user.click(within(second).getByLabelText('Sample pack'))
    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    await waitFor(() => expect(api.createProduct).toHaveBeenCalledWith({
      name: 'Fresh Jaggery',
      jaggery_type: 'SUGARCANE',
      subtitle: '',
      description: '',
      gst_rate: '5',
      variants: [
        { sku: 'VAJ-SUG-BLK-500', form: 'BLOCK', pack_size_grams: 500, price: '180', mrp: '210', is_sample: false },
        { sku: '', form: 'CUBES', pack_size_grams: 400, price: '120', mrp: '140', is_sample: true },
      ],
    }))
    expect(await screen.findByRole('heading', { name: 'Product list' })).toBeInTheDocument()
  })

  it('shows a labelled nested API error and preserves entered fields', async () => {
    vi.mocked(api.createProduct).mockRejectedValue(new Error('Variant 1 MRP: Must be greater than or equal to price.'))
    renderForm()
    const user = await fillRequiredFields()
    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Variant 1 MRP')
    expect(screen.getByLabelText('Product name')).toHaveValue('Fresh Jaggery')
    expect(screen.getByLabelText('Price')).toHaveValue(180)
  })

  it('clears a stale server error when the operator edits the form', async () => {
    vi.mocked(api.createProduct).mockRejectedValue(new Error('Variant 1 MRP: Fix this value.'))
    renderForm()
    const user = await fillRequiredFields()
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    await user.type(screen.getByLabelText('MRP'), '0')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('disables write controls while saving', async () => {
    let resolve!: (value: api.StaffProduct) => void
    vi.mocked(api.createProduct).mockReturnValue(new Promise((done) => { resolve = done }))
    renderForm()
    const user = await fillRequiredFields()
    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(screen.getByRole('button', { name: 'Saving draft…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add another variant' })).toBeDisabled()
    expect(screen.getByLabelText('Product name')).toBeDisabled()
    expect(screen.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument()
    resolve({ id: 1, name: 'Fresh Jaggery', jaggery_type: 'SUGARCANE', jaggery_type_display: 'Sugarcane', description: '', is_published: false, variants: [] })
    expect(await screen.findByRole('heading', { name: 'Product list' })).toBeInTheDocument()
  })

  it('signs out when the API reports an invalid staff session', async () => {
    vi.mocked(api.createProduct).mockRejectedValue(new api.AuthError('Session expired'))
    const onAuthLost = renderForm()
    const user = await fillRequiredFields()
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    await waitFor(() => expect(onAuthLost).toHaveBeenCalledOnce())
  })

  it('matches backend numeric boundaries in native controls', () => {
    renderForm()
    expect(screen.getByLabelText('Pack size (grams)')).toHaveAttribute('max', '2147483647')
    expect(screen.getByLabelText('Price')).toHaveAttribute('max', '999999.99')
    expect(screen.getByLabelText('MRP')).toHaveAttribute('max', '999999.99')
  })

  it('prefills the GST rate with 5', () => {
    renderForm()
    expect(screen.getByLabelText('GST rate (%)')).toHaveValue(5)
  })

  it('sends the typed GST rate on create', async () => {
    vi.mocked(api.createProduct).mockResolvedValue({
      id: 9, name: 'Fresh Jaggery', jaggery_type: 'SUGARCANE',
      jaggery_type_display: 'Sugarcane', description: '', is_published: false, variants: [],
    })
    renderForm()
    const user = await fillRequiredFields()
    await user.clear(screen.getByLabelText('GST rate (%)'))
    await user.type(screen.getByLabelText('GST rate (%)'), '12')
    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    await waitFor(() => expect(api.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Fresh Jaggery', gst_rate: '12' }),
    ))
  })

  it.each(['40', '-1', '', '5.555'])('blocks submission for GST rate "%s" and keeps the other inputs', async (typed) => {
    renderForm()
    const user = await fillRequiredFields()
    await user.clear(screen.getByLabelText('GST rate (%)'))
    if (typed) await user.type(screen.getByLabelText('GST rate (%)'), typed)
    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('GST rate must be between 0 and 28.')
    expect(api.createProduct).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Product name')).toHaveValue('Fresh Jaggery')
    expect(screen.getByLabelText('Price')).toHaveValue(180)
  })
})
