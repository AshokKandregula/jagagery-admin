import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Products } from './Products'
import * as api from '../staffApi'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return {
    ...actual, fetchProducts: vi.fn(), publishProduct: vi.fn(), unpublishProduct: vi.fn(),
    setProductGstRate: vi.fn(),
  }
})

const draft: api.StaffProduct = {
  id: 1, name: 'Sugarcane Jaggery', jaggery_type: 'SUGARCANE',
  jaggery_type_display: 'Sugarcane', description: '', is_published: false, variants: [], gst_rate: '5.00',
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

  describe('GST rate', () => {
    const inputName = 'GST rate for Sugarcane Jaggery'
    const saveName = 'Save GST rate for Sugarcane Jaggery'

    async function renderWithDraft(onAuthLost = vi.fn()) {
      vi.mocked(api.fetchProducts).mockResolvedValue([draft])
      render(<MemoryRouter><Products onAuthLost={onAuthLost} /></MemoryRouter>)
      const input = await screen.findByRole('spinbutton', { name: inputName })
      return { input, save: screen.getByRole('button', { name: saveName }), onAuthLost }
    }

    it('shows a GST % column with the saved rate and a disabled Save', async () => {
      const { input, save } = await renderWithDraft()

      expect(screen.getByRole('columnheader', { name: 'GST %' })).toBeInTheDocument()
      expect(input).toHaveValue(5)
      expect(input).toHaveAttribute('min', '0')
      expect(input).toHaveAttribute('max', '28')
      expect(input).toHaveAttribute('step', '0.01')
      expect(save).toHaveTextContent('Save')
      expect(save).toBeDisabled()
    })

    it('shows a fractional saved rate without trailing zeros', async () => {
      vi.mocked(api.fetchProducts).mockResolvedValue([{ ...draft, gst_rate: '2.50' }])
      render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)

      expect(await screen.findByRole('spinbutton', { name: inputName })).toHaveDisplayValue('2.5')
    })

    it('enables Save only while the value differs from the saved one', async () => {
      const { input, save } = await renderWithDraft()
      const user = userEvent.setup()

      await user.clear(input)
      await user.type(input, '12')
      expect(save).toBeEnabled()

      await user.clear(input)
      await user.type(input, '5')
      expect(save).toBeDisabled()
    })

    it('saves a valid rate and shows the saved value', async () => {
      vi.mocked(api.setProductGstRate).mockResolvedValue({ ...draft, gst_rate: '12.00' })
      const { input, save } = await renderWithDraft()
      const user = userEvent.setup()

      await user.clear(input)
      await user.type(input, '12')
      await user.click(save)

      await waitFor(() => expect(api.setProductGstRate).toHaveBeenCalledWith(1, '12'))
      await waitFor(() => expect(save).toBeDisabled())
      expect(input).toHaveValue(12)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it.each(['40', '-1', '5.555'])('rejects %s without sending anything', async (typed) => {
      const { input, save } = await renderWithDraft()
      const user = userEvent.setup()

      await user.clear(input)
      await user.type(input, typed)
      await user.click(save)

      expect(await screen.findByRole('alert')).toHaveTextContent('GST rate must be between 0 and 28.')
      expect(api.setProductGstRate).not.toHaveBeenCalled()
    })

    it('rejects an empty (not a number) rate without sending anything', async () => {
      const { input, save } = await renderWithDraft()
      const user = userEvent.setup()

      await user.clear(input)
      await user.click(save)

      expect(await screen.findByRole('alert')).toHaveTextContent('GST rate must be between 0 and 28.')
      expect(api.setProductGstRate).not.toHaveBeenCalled()
    })

    it('shows the failure message and restores the saved value when the server refuses', async () => {
      vi.mocked(api.setProductGstRate).mockRejectedValue(new Error('Request failed (500).'))
      const { input, save } = await renderWithDraft()
      const user = userEvent.setup()

      await user.clear(input)
      await user.type(input, '12')
      await user.click(save)

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the GST rate.')
      expect(input).toHaveValue(5)
      expect(save).toBeDisabled()
    })

    describe('with two products', () => {
      const other: api.StaffProduct = { ...draft, id: 2, name: 'Palm Jaggery', gst_rate: '12.00' }
      const controls = (name: string) => ({
        input: screen.getByRole('spinbutton', { name: `GST rate for ${name}` }),
        save: screen.getByRole('button', { name: `Save GST rate for ${name}` }),
      })

      async function renderTwo() {
        vi.mocked(api.fetchProducts).mockResolvedValue([draft, other])
        render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)
        await screen.findByRole('spinbutton', { name: inputName })
        return { a: controls('Sugarcane Jaggery'), b: controls('Palm Jaggery'), user: userEvent.setup() }
      }

      it('keeps an edit to one row out of the other row', async () => {
        const { a, b, user } = await renderTwo()

        await user.clear(a.input)
        await user.type(a.input, '18')

        expect(a.save).toBeEnabled()
        expect(b.input).toHaveValue(12)
        expect(b.save).toBeDisabled()
      })

      it('locks only the saving row, including its publish button, until the save settles', async () => {
        let resolve!: (value: api.StaffProduct) => void
        vi.mocked(api.setProductGstRate).mockReturnValue(new Promise((done) => { resolve = done }))
        const { a, b, user } = await renderTwo()
        const [publishA, publishB] = screen.getAllByRole('button', { name: 'Publish' })

        await user.clear(a.input)
        await user.type(a.input, '18')
        await user.click(a.save)

        expect(a.input).toBeDisabled()
        expect(a.save).toBeDisabled()
        expect(publishA).toBeDisabled()
        expect(b.input).toBeEnabled()
        expect(publishB).toBeEnabled()
        await user.clear(b.input)
        await user.type(b.input, '5')
        expect(b.save).toBeEnabled()

        resolve({ ...draft, gst_rate: '18.00' })

        await waitFor(() => expect(a.input).toBeEnabled())
        expect(a.input).toHaveValue(18)
        expect(a.save).toBeDisabled()   // nothing left to save
        expect(publishA).toBeEnabled()
        expect(b.input).toHaveValue(5)
        expect(b.save).toBeEnabled()
      })

      it('keeps the first row locked when a second save starts and finishes first', async () => {
        let resolveA!: (value: api.StaffProduct) => void
        vi.mocked(api.setProductGstRate)
          .mockReturnValueOnce(new Promise((done) => { resolveA = done }))
          .mockResolvedValueOnce({ ...other, gst_rate: '5.00' })
        const { a, b, user } = await renderTwo()

        await user.clear(a.input)
        await user.type(a.input, '18')
        await user.click(a.save)
        await user.clear(b.input)
        await user.type(b.input, '5')
        await user.click(b.save)

        await waitFor(() => expect(b.input).toBeEnabled())
        expect(b.input).toHaveValue(5)
        expect(a.input).toBeDisabled()

        resolveA({ ...draft, gst_rate: '18.00' })
        await waitFor(() => expect(a.input).toBeEnabled())
      })

      it('keeps each row locked until its own publication settles', async () => {
        let resolveA!: (value: api.StaffProduct) => void
        let resolveB!: (value: api.StaffProduct) => void
        vi.mocked(api.publishProduct)
          .mockReturnValueOnce(new Promise((done) => { resolveA = done }))
          .mockReturnValueOnce(new Promise((done) => { resolveB = done }))
        const { a, b, user } = await renderTwo()
        const [publishA, publishB] = screen.getAllByRole('button', { name: 'Publish' })
        // Unsaved edits on both rows, so Save is only held back by the lock.
        await user.clear(a.input)
        await user.type(a.input, '18')
        await user.clear(b.input)
        await user.type(b.input, '5')

        await user.click(publishA)
        await user.click(publishB)

        for (const control of [publishA, a.input, a.save, publishB, b.input, b.save]) {
          expect(control).toBeDisabled()
        }

        resolveA({ ...draft, is_published: true })
        await waitFor(() => expect(a.input).toBeEnabled())
        expect(a.save).toBeEnabled()
        expect(screen.getByRole('button', { name: 'Unpublish' })).toBeEnabled()
        for (const control of [publishB, b.input, b.save]) expect(control).toBeDisabled()

        resolveB({ ...other, is_published: true })
        await waitFor(() => expect(b.input).toBeEnabled())
        expect(b.save).toBeEnabled()
        expect(screen.getAllByRole('button', { name: 'Unpublish' })).toHaveLength(2)
        for (const button of screen.getAllByRole('button', { name: 'Unpublish' })) expect(button).toBeEnabled()
      })

      it('locks the GST controls of a row while its publication is in flight', async () => {
        let resolve!: (value: api.StaffProduct) => void
        vi.mocked(api.publishProduct).mockReturnValue(new Promise((done) => { resolve = done }))
        const { a, b, user } = await renderTwo()

        await user.clear(a.input)
        await user.type(a.input, '18')
        await user.click(screen.getAllByRole('button', { name: 'Publish' })[0])

        expect(a.input).toBeDisabled()
        expect(a.save).toBeDisabled()
        expect(b.input).toBeEnabled()

        resolve({ ...draft, is_published: true })
        await waitFor(() => expect(a.input).toBeEnabled())
        expect(a.save).toBeEnabled()    // the unsaved edit is still there
      })
    })

    it('shows a blank input and a disabled Save for a product with no rate', async () => {
      const { gst_rate: _omitted, ...withoutRate } = draft
      vi.mocked(api.fetchProducts).mockResolvedValue([withoutRate])
      render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)

      expect(await screen.findByRole('spinbutton', { name: inputName })).toHaveDisplayValue('')
      expect(screen.getByRole('button', { name: saveName })).toBeDisabled()
    })

    it('signs out when saving reports an invalid staff session', async () => {
      vi.mocked(api.setProductGstRate).mockRejectedValue(new api.AuthError('Session expired'))
      const { input, save, onAuthLost } = await renderWithDraft()
      const user = userEvent.setup()

      await user.clear(input)
      await user.type(input, '12')
      await user.click(save)

      await waitFor(() => expect(onAuthLost).toHaveBeenCalledOnce())
    })
  })

  it('links to the label facts and says when a published product is kept out of the shop', async () => {
    vi.mocked(api.fetchProducts).mockResolvedValue([
      { ...draft, is_published: true, is_in_shop: false },
      { ...draft, id: 2, name: 'Palm Jaggery', is_published: true, is_in_shop: true },
    ])
    render(<MemoryRouter><Products onAuthLost={vi.fn()} /></MemoryRouter>)

    expect(await screen.findAllByText('Not in the shop: see its label facts')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Label facts of Sugarcane Jaggery' }))
      .toHaveAttribute('href', '/products/1/label')
  })
})
