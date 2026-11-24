import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Login } from './Login'
import * as api from '../staffApi'

vi.mock('../staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../staffApi')>()
  return { ...actual, login: vi.fn(), setToken: vi.fn() }
})

const staffUser: api.StaffUser = {
  id: 1, username: 'mill', email: '', first_name: '', is_staff: true,
}

describe('<Login>', () => {
  beforeEach(() => vi.clearAllMocks())

  it('signs in, stores the token, and reports the user up', async () => {
    vi.mocked(api.login).mockResolvedValue({ token: 'tok-abc', user: staffUser })
    const onAuthed = vi.fn()

    render(<Login onAuthed={onAuthed} />)
    await userEvent.type(screen.getByLabelText('Username'), 'mill')
    await userEvent.type(screen.getByLabelText('Password'), 'pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(api.login).toHaveBeenCalledWith('mill', 'pw'))
    expect(api.setToken).toHaveBeenCalledWith('tok-abc')
    expect(onAuthed).toHaveBeenCalledWith(staffUser)
  })

  it('shows the server error and does not report a user', async () => {
    vi.mocked(api.login).mockRejectedValue(new Error('Invalid username or password.'))
    const onAuthed = vi.fn()

    render(<Login onAuthed={onAuthed} />)
    await userEvent.type(screen.getByLabelText('Username'), 'mill')
    await userEvent.type(screen.getByLabelText('Password'), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password.')
    expect(onAuthed).not.toHaveBeenCalled()
  })

  it('moves to first-admin signup and back to sign in', async () => {
    render(<Login onAuthed={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Create first admin account' }))
    expect(screen.getByRole('heading', { name: 'Set up the mill console.' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Back to sign in' }))
    expect(screen.getByRole('heading', { name: 'Good work starts at the lot.' })).toBeInTheDocument()
  })

  it('does not allow switching auth flows while sign-in is pending', async () => {
    vi.mocked(api.login).mockImplementation(() => new Promise(() => undefined))
    render(<Login onAuthed={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Username'), 'mill')
    await userEvent.type(screen.getByLabelText('Password'), 'pw')

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByRole('button', { name: 'Create first admin account' })).toBeDisabled()
  })

})
