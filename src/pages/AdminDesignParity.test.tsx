import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OverviewRevamp } from './OverviewRevamp'
import { LotRecord } from './LotRecord'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, fetchDashboard: vi.fn(), fetchLotRecord: vi.fn() }
})

describe('mill-console design read models', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders live queue, open-lot burn down, and needs-you alerts', async () => {
    vi.mocked(api.fetchDashboard).mockResolvedValue({
      orders_today: { total: 14, paid: 9, cod: 5 }, revenue_today: '9480.00',
      open_lot: { id: 1, code: 'AJ-114', product_names: ['Bellam Block'], pressed_kg: '1240.00', remaining_kg: '310.00', percent_left: 25 },
      low_stock_skus: 2, near_expiry_lots: 1, unallocated_lots: 1,
      queue: [{ id: 1, code: 'VAJ-24119', customer_name: 'Ananya Rao', items: 2, items_summary: '2× Bellam Block', value: '549.00', status: 'PENDING', status_display: 'To pack' }],
      alerts: [
        { kind: 'LOW_STOCK', message: 'VAJ-SUG-PWD-500 has 9 packs left', resource_id: 1 },
        { kind: 'LAB_PENDING', message: '1 lot report needs clearance' },
        { kind: 'NEAR_EXPIRY', message: 'Lot AJ-113 expires soon', resource_id: 3 },
        { kind: 'UNALLOCATED_LOT', message: 'Lot AJ-115 has no SKU allocation', resource_id: 4 },
        { kind: 'PAYMENT', message: 'VAJ-24125 needs a refund of ₹427.00', resource_id: 9 },
      ],
    })
    render(<MemoryRouter><OverviewRevamp onAuthLost={vi.fn()} /></MemoryRouter>)
    expect(await screen.findByText('14')).toBeInTheDocument()
    expect(screen.getByText('VAJ-24119')).toBeInTheDocument()
    expect(screen.getByText('25% left')).toBeInTheDocument()
    expect(screen.getByText(/has 9 packs left/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /has 9 packs left/ })).toHaveAttribute('href', '/inventory')
    expect(screen.getByRole('link', { name: /needs clearance/ })).toHaveAttribute('href', '/compliance')
    expect(screen.getByRole('link', { name: /AJ-113 expires soon/ })).toHaveAttribute('href', '/batches/3')
    expect(screen.getByRole('link', { name: /AJ-115 has no SKU allocation/ })).toHaveAttribute('href', '/batches/4')
    expect(screen.getByRole('link', { name: /needs a refund/ })).toHaveAttribute('href', '/orders/9')
  })

  it('renders the lab, production timeline, origin and SKU allocation for a lot', async () => {
    vi.mocked(api.fetchLotRecord).mockResolvedValue({
      id: 1, code: 'AJ-114', status: 'OPEN', pressed_on: '2026-01-12', best_before: '2026-10-12', pressed_kg: '1240.00', remaining_kg: '310.00', percent_left: 25, purity_note: 'No bleach',
      lab: { id: 1, batch: 1, batch_code: 'AJ-114', lab_name: 'Envirocare Labs', report_date: '2026-01-13', sulphur_detected: false, sulphur_label: 'Not detected', moisture_pct: '4.1', best_before: '2026-10-12', fssai_licence: '10021003000456', is_cleared: true },
      origin: { id: 1, batch: 1, mill: 'Anakapalli, Andhra Pradesh', farms: 'Sattiraju Cooperative' },
      production_log: [{ id: 1, batch: 1, label: 'Cane crushed', detail: 'Within four hours', happened_on: '2026-01-12' }],
      allocations: [{ sku: 'VAJ-SUG-BLK-500', product_name: 'Bellam Block', form: 'BLOCK', pack_size_grams: 500, packs: 620, allocated_kg: '310.0' }],
    })
    render(<MemoryRouter initialEntries={['/batches/1']}><Routes><Route path="/batches/:id" element={<LotRecord onAuthLost={vi.fn()} />} /></Routes></MemoryRouter>)
    expect(await screen.findByText('AJ-114')).toBeInTheDocument()
    expect(screen.getByText('Cane crushed')).toBeInTheDocument()
    expect(screen.getByText('Not detected')).toBeInTheDocument()
    expect(screen.getByText('VAJ-SUG-BLK-500')).toBeInTheDocument()
  })

  it('explains that missing optional lot evidence does not block sales', async () => {
    vi.mocked(api.fetchLotRecord).mockResolvedValue({
      id: 2, code: 'AJ-115', status: 'OPEN', pressed_on: '2026-08-20', best_before: '2027-02-20',
      pressed_kg: '100.00', remaining_kg: '100.00', percent_left: 100, purity_note: '',
      lab: null, origin: null, production_log: [], allocations: [],
    })
    render(<MemoryRouter initialEntries={['/batches/2']}><Routes><Route path="/batches/:id" element={<LotRecord onAuthLost={vi.fn()} />} /></Routes></MemoryRouter>)
    expect(await screen.findByText(/optional evidence does not block sales/i)).toBeInTheDocument()
    expect(screen.queryByText(/allocated stock remains blocked/i)).not.toBeInTheDocument()
  })
})
