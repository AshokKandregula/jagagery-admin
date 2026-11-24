import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Products } from './Products'
import * as api from '../staffApi'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, fetchProducts: vi.fn(), publishProduct: vi.fn(), unpublishProduct: vi.fn() }
})

const draft: api.StaffProduct = {
  id: 1, name: 'Sugarcane Jaggery', jaggery_type: 'SUGARCANE',
  jaggery_type_display: 'Sugarcane', description: '', is_published: false, variants: [],
}

describe('<Products>', () => {
  beforeEach(() => vi.clearAllMocks())

  it('publishes a draft and reflects the new state', async () => {
    vi.mocked(api.fetchProducts).mockResolvedValue([draft])
    vi.mocked(api.publishProduct).mockResolvedValue({ ...draft, is_published: true })

    render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))

    await waitFor(() => expect(api.publishProduct).toHaveBeenCalledWith(1))
    expect(await screen.findByText('PUBLISHED')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unpublish' })).toBeInTheDocument()
  })

  it('shows ordinary publication errors without referring to lot compliance', async () => {
    vi.mocked(api.fetchProducts).mockResolvedValue([draft])
    vi.mocked(api.publishProduct).mockRejectedValue(
      new Error('Product requires at least one active variant.'),
    )

    render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('active variant')
    expect(screen.getByText('DRAFT')).toBeInTheDocument()   // still a draft
  })

  it('explains that publication and stock availability are independent', async () => {
    vi.mocked(api.fetchProducts).mockResolvedValue([draft])
    render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)

    expect(await screen.findByText(/publication controls catalog visibility/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /inventory/i })).toHaveAttribute('href', '/inventory')
    expect(screen.queryByText(/cleared lab report/i)).not.toBeInTheDocument()
  })

  it('signs out when publication reports an invalid staff session', async () => {
    const onAuthLost = vi.fn()
    vi.mocked(api.fetchProducts).mockResolvedValue([draft])
    vi.mocked(api.publishProduct).mockRejectedValue(new api.AuthError('Session expired'))
    render(<MemoryRouter><Products onAuthLost={onAuthLost} /></MemoryRouter>)

    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))

    await waitFor(() => expect(onAuthLost).toHaveBeenCalledOnce())
  })

  it('offers product creation from both the header and empty state', async () => {
    vi.mocked(api.fetchProducts).mockResolvedValue([])
    render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)

    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Add product' })).toHaveLength(2))
    const links = screen.getAllByRole('link', { name: 'Add product' })
    expect(links).toHaveLength(2)
    expect(links.every((link) => link.getAttribute('href') === '/products/new')).toBe(true)
  })
})
