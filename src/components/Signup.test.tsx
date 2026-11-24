import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Signup } from './Signup'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, signup: vi.fn(), setToken: vi.fn() }
})

const staffUser: api.StaffUser = {
  id: 1,
  username: 'mill-lead',
  email: 'ashok@example.com',
  first_name: 'Ashok',
  is_staff: true,
}

async function completeForm() {
  await userEvent.type(screen.getByLabelText('Name'), 'Ashok')
  await userEvent.type(screen.getByLabelText('Work email'), 'ashok@example.com')
  await userEvent.type(screen.getByLabelText('Username'), 'mill-lead')
  await userEvent.type(screen.getByLabelText('Password'), 'Cane-River-2026!')
  await userEvent.type(screen.getByLabelText('Confirm password'), 'Cane-River-2026!')
}

describe('<Signup>', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates the first staff account, stores its token, and reports the user up', async () => {
    vi.mocked(api.signup).mockResolvedValue({ token: 'new-token', user: staffUser })
    const onAuthed = vi.fn()

    render(<Signup onAuthed={onAuthed} onBack={vi.fn()} />)
    await completeForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    await waitFor(() => expect(api.signup).toHaveBeenCalledWith({
      first_name: 'Ashok',
      email: 'ashok@example.com',
      username: 'mill-lead',
      password: 'Cane-River-2026!',
      password_confirm: 'Cane-River-2026!',
    }))
    expect(api.setToken).toHaveBeenCalledWith('new-token')
    expect(onAuthed).toHaveBeenCalledWith(staffUser)
  })

  it('shows closed registration, keeps identity fields, clears passwords, and enables retry', async () => {
    vi.mocked(api.signup).mockRejectedValue(new Error('Staff registration is closed.'))

    render(<Signup onAuthed={vi.fn()} onBack={vi.fn()} />)
    await completeForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Staff registration is closed.')
    expect(screen.getByRole('alert')).toHaveTextContent('Return to sign in')
    expect(screen.getByLabelText('Username')).toHaveValue('mill-lead')
    expect(screen.getByLabelText('Password')).toHaveValue('')
    expect(screen.getByLabelText('Confirm password')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Create admin account' })).toBeEnabled()
  })

  it('shows field-labelled validation feedback', async () => {
    vi.mocked(api.signup).mockRejectedValue(new Error('Password: This password is too common.'))

    render(<Signup onAuthed={vi.fn()} onBack={vi.fn()} />)
    await completeForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Password: This password is too common.',
    )
  })

  it('explains recovery when the network cannot confirm whether signup committed', async () => {
    vi.mocked(api.signup).mockRejectedValue(new TypeError('Failed to fetch'))

    render(<Signup onAuthed={vi.fn()} onBack={vi.fn()} />)
    await completeForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'If the account was created, return to sign in',
    )
  })

  it('explains login recovery when browser token storage fails after account creation', async () => {
    vi.mocked(api.signup).mockResolvedValue({ token: 'new-token', user: staffUser })
    vi.mocked(api.setToken).mockImplementation(() => { throw new Error('storage blocked') })
    const onAuthed = vi.fn()

    render(<Signup onAuthed={onAuthed} onBack={vi.fn()} />)
    await completeForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Account created, but this browser could not save the session',
    )
    expect(onAuthed).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })

  it('disables submission and back navigation while the request is in flight', async () => {
    vi.mocked(api.signup).mockImplementation(() => new Promise(() => undefined))

    render(<Signup onAuthed={vi.fn()} onBack={vi.fn()} />)
    await completeForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Back to sign in' })).toBeDisabled()
  })
})
