import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Inventory } from './Inventory'
import { Compliance } from './Compliance'
import { Batches } from './Batches'
import { OrderDetail } from './OrderDetail'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return {
    ...actual,
    fetchInventory: vi.fn(), createInventory: vi.fn(), adjustInventory: vi.fn(),
    fetchLabReports: vi.fn(), createLabReport: vi.fn(), setLabReportCleared: vi.fn(),
    fetchBatches: vi.fn(), createBatch: vi.fn(), fetchProducts: vi.fn(),
    fetchOrder: vi.fn(),
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.fetchLabReports).mockResolvedValue([])
  vi.mocked(api.fetchBatches).mockResolvedValue([])
  vi.mocked(api.fetchProducts).mockResolvedValue([])
})

describe('<Inventory>', () => {
  const item: api.InventoryItem = {
    id: 1, variant: 1, variant_label: 'Jaggery — 500g (Block)', batch: 1,
    batch_code: 'AJ-1', product_name: 'Jaggery', sku: 'VAJ-BLK-500', form: 'BLOCK',
    pack_size_grams: 500, quantity: 100, allocated_kg: '50.000', is_sellable: true,
    updated_at: '2026-08-20T00:00:00Z',
  }

  it('adjusts a quantity via PATCH', async () => {
    vi.mocked(api.fetchInventory).mockResolvedValue([item])
    vi.mocked(api.adjustInventory).mockResolvedValue({ ...item, quantity: 75 })

    render(<Inventory onAuthLost={vi.fn()} />)
    const input = await screen.findByLabelText('Quantity for Jaggery — 500g (Block)')
    await userEvent.clear(input)
    await userEvent.type(input, '75')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.adjustInventory).toHaveBeenCalledWith(1, 75))
  })

  it('allocates an existing active variant to an existing current lot', async () => {
    const created = { ...item, id: 2, variant: 7, batch: 2, batch_code: 'AJ-2', quantity: 40 }
    vi.mocked(api.fetchInventory).mockResolvedValueOnce([]).mockResolvedValueOnce([created])
    vi.mocked(api.fetchProducts).mockResolvedValue([{
      id: 4, name: 'Fresh Jaggery', jaggery_type: 'SUGARCANE', jaggery_type_display: 'Sugarcane',
      description: '', is_published: true, variants: [{
        id: 7, sku: 'VAJ-BLK-500', form: 'BLOCK', form_display: 'Block', pack_size_grams: 500,
        price: '180', mrp: '210', is_sample: false, is_active: true,
      }],
    }])
    vi.mocked(api.fetchBatches).mockResolvedValue([{
      id: 2, batch_code: 'AJ-2', manufactured_on: '2026-08-20', expires_on: '2027-08-20',
      purity_note: '', pressed_kg: '100.00', remaining_kg: '100.00', status: 'OPEN', is_expired: false,
    }])
    vi.mocked(api.createInventory).mockResolvedValue(created)

    render(<Inventory onAuthLost={vi.fn()} />)
    await userEvent.selectOptions(await screen.findByLabelText('Variant'), '7')
    await userEvent.selectOptions(screen.getByLabelText('Lot'), '2')
    await userEvent.type(screen.getByLabelText('Pack quantity'), '40')
    await userEvent.click(screen.getByRole('button', { name: 'Allocate stock' }))

    await waitFor(() => expect(api.createInventory).toHaveBeenCalledWith({ variant: 7, batch: 2, quantity: 40 }))
    expect(await screen.findByText('AJ-2')).toBeInTheDocument()
    expect(screen.getByText('SELLABLE')).toBeInTheDocument()
  })
})

describe('<Compliance>', () => {
  const report: api.LabReport = {
    id: 1, batch: 1, batch_code: 'AJ-1', lab_name: 'Envirocare', report_date: '2026-01-02',
    sulphur_detected: false, sulphur_label: 'Not detected', moisture_pct: null,
    best_before: null, fssai_licence: '', is_cleared: false,
  }

  it('clears a pending lab report', async () => {
    vi.mocked(api.fetchLabReports).mockResolvedValue([report])
    vi.mocked(api.setLabReportCleared).mockResolvedValue({ ...report, is_cleared: true })

    render(<MemoryRouter><Compliance onAuthLost={vi.fn()} /></MemoryRouter>)
    await userEvent.click(await screen.findByRole('button', { name: 'Clear lot' }))

    await waitFor(() => expect(api.setLabReportCleared).toHaveBeenCalledWith(1, true))
    expect(await screen.findByText('CLEARED')).toBeInTheDocument()
  })

  it('attaches a cleared lab report to a batch', async () => {
    const batch: api.Batch = {
      id: 2, batch_code: 'AJ-2',
      manufactured_on: '2026-08-20', expires_on: '2027-08-20', purity_note: '',
      pressed_kg: '100.00', remaining_kg: '100.00', status: 'OPEN', is_expired: false,
    }
    const created = { ...report, id: 2, batch: 2, batch_code: 'AJ-2', is_cleared: true }
    vi.mocked(api.fetchBatches).mockResolvedValue([batch])
    vi.mocked(api.fetchLabReports).mockResolvedValueOnce([]).mockResolvedValueOnce([created])
    vi.mocked(api.createLabReport).mockResolvedValue(created)

    render(<MemoryRouter><Compliance onAuthLost={vi.fn()} /></MemoryRouter>)
    expect(screen.getByText(/optional lab evidence/i)).toBeInTheDocument()
    expect(screen.getByText(/certificate clearance/i)).toBeInTheDocument()
    expect(screen.queryByText(/enable allocated stock for sale/i)).not.toBeInTheDocument()
    await userEvent.selectOptions(await screen.findByLabelText('Batch'), '2')
    await userEvent.type(screen.getByLabelText('Laboratory'), 'Envirocare')
    await userEvent.type(screen.getByLabelText('Report date'), '2026-08-21')
    await userEvent.type(screen.getByLabelText('Moisture %'), '4.1')
    await userEvent.type(screen.getByLabelText('FSSAI licence'), '10021003000456')
    await userEvent.click(screen.getByLabelText('Mark report cleared for certificate publication'))
    await userEvent.click(screen.getByRole('button', { name: 'Attach report' }))

    await waitFor(() => expect(api.createLabReport).toHaveBeenCalledWith({
      batch: 2, lab_name: 'Envirocare', report_date: '2026-08-21',
      sulphur_detected: false, moisture_pct: '4.1', best_before: null,
      fssai_licence: '10021003000456', is_cleared: true,
    }))
    expect(await screen.findByText('AJ-2')).toBeInTheDocument()
  })
})

describe('<Batches>', () => {
  it('creates and renders a product-neutral lot', async () => {
    const lot: api.Batch = {
      id: 1, batch_code: 'AJ-1', manufactured_on: '2026-08-20', expires_on: '2027-08-20',
      purity_note: '', pressed_kg: '100', remaining_kg: '100', status: 'OPEN', is_expired: false,
    }
    vi.mocked(api.fetchBatches).mockResolvedValueOnce([]).mockResolvedValueOnce([lot])
    vi.mocked(api.createBatch).mockResolvedValue(lot)
    render(<MemoryRouter><Batches onAuthLost={vi.fn()} /></MemoryRouter>)

    await userEvent.type(await screen.findByLabelText('Batch code'), 'AJ-1')
    await userEvent.type(screen.getByLabelText('Manufactured on'), '2026-08-20')
    await userEvent.type(screen.getByLabelText('Expires on'), '2027-08-20')
    await userEvent.type(screen.getByLabelText('Pressed kilograms'), '100')
    await userEvent.click(screen.getByRole('button', { name: 'Add batch' }))

    await waitFor(() => expect(api.createBatch).toHaveBeenCalledWith({
      batch_code: 'AJ-1', manufactured_on: '2026-08-20', expires_on: '2027-08-20',
      pressed_kg: '100', remaining_kg: '100', status: 'OPEN',
    }))
    expect(await screen.findByText('AJ-1')).toBeInTheDocument()
    expect(screen.queryByLabelText('Product')).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Product' })).not.toBeInTheDocument()
  })
})

describe('<OrderDetail>', () => {
  it('renders the order code, items, and total', async () => {
    vi.mocked(api.fetchOrder).mockResolvedValue({
      id: 1, code: 'VAJ-24119', status: 'PENDING', status_display: 'To pack',
      payment_method: 'UPI', ship_name: 'Asha', ship_city: 'Visakhapatnam', ship_state: 'AP',
      subtotal: '500', discount: '0', shipping: '49', total: '549',
      items: [{ id: 1, product_name: 'Jaggery', variant_sku: 'AJ-1', quantity: 2, unit_price: '250', line_total: '500' }],
      created_at: '2026-08-20T10:00:00Z',
    })

    render(
      <MemoryRouter initialEntries={['/orders/1']}>
        <Routes>
          <Route path="/orders/:id" element={<OrderDetail onAuthLost={vi.fn()} />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'VAJ-24119' })).toBeInTheDocument()
    expect(screen.getByText('₹549')).toBeInTheDocument()
    await waitFor(() => expect(api.fetchOrder).toHaveBeenCalledWith(1))
  })

  describe('GST row', () => {
    const order: api.Order = {
      id: 1, code: 'VAJ-24119', status: 'PENDING', status_display: 'To pack',
      payment_method: 'UPI', ship_name: 'Asha', ship_city: 'Visakhapatnam', ship_state: 'AP',
      subtotal: '360.00', discount: '0.00', shipping: '49.00', total: '427.00',
      items: [{ id: 1, product_name: 'Jaggery', variant_sku: 'AJ-1', quantity: 2, unit_price: '180.00', line_total: '360.00' }],
      created_at: '2026-08-20T10:00:00Z',
    }

    function renderDetail() {
      render(
        <MemoryRouter initialEntries={['/orders/1']}>
          <Routes>
            <Route path="/orders/:id" element={<OrderDetail onAuthLost={vi.fn()} />} />
          </Routes>
        </MemoryRouter>,
      )
    }

    it('shows the server GST between Shipping and Total', async () => {
      vi.mocked(api.fetchOrder).mockResolvedValue({ ...order, tax: '18.00' })
      renderDetail()

      const gstRow = (await screen.findByText('GST')).parentElement as HTMLElement
      expect(gstRow).toHaveTextContent('₹18.00')
      const labels = Array.from(gstRow.parentElement!.children).map((row) => row.firstElementChild?.textContent)
      expect(labels).toEqual(['Subtotal', 'Discount', 'Shipping', 'GST', 'Total'])
    })

    it('shows ₹0.00 when the order has no tax field', async () => {
      vi.mocked(api.fetchOrder).mockResolvedValue(order)
      renderDetail()

      expect((await screen.findByText('GST')).parentElement).toHaveTextContent('₹0.00')
    })
  })
})
