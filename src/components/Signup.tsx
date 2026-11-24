import { type FormEvent, useState } from 'react'
import { setToken, signup, type StaffUser } from '../staffApi'

interface SignupProps {
  onAuthed: (user: StaffUser) => void
  onBack: () => void
}

const RESULT_UNKNOWN =
  'Signup could not confirm the result. If the account was created, return to sign in and use these credentials.'
const SESSION_SAVE_FAILED =
  'Account created, but this browser could not save the session. Return to sign in and use your new credentials.'

export function Signup({ onAuthed, onBack }: SignupProps) {
  const [firstName, setFirstName] = useState('')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { token, user } = await signup({
        first_name: firstName,
        email,
        username,
        password,
        password_confirm: passwordConfirm,
      })
      try {
        setToken(token)
      } catch {
        setError(SESSION_SAVE_FAILED)
        setPassword('')
        setPasswordConfirm('')
        return
      }
      onAuthed(user)
    } catch (err) {
      if (err instanceof TypeError) {
        setError(RESULT_UNKNOWN)
      } else if (err instanceof Error && err.message === 'Staff registration is closed.') {
        setError(`${err.message} Return to sign in if you already created the account.`)
      } else {
        setError(err instanceof Error ? err.message : 'Signup failed.')
      }
      setPassword('')
      setPasswordConfirm('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card signup-card" onSubmit={submit}>
        <div className="brand">VERIFIED ANAKAPALLI</div>
        <h1>Set up the mill console.</h1>
        <p className="sub">
          Create the first administrator. Registration closes automatically afterward.
        </p>

        {error && <div className="error" role="alert">{error}</div>}

        <label>
          Name
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            autoComplete="name"
            autoFocus
            required
          />
        </label>
        <label>
          Work email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>

        <p className="password-hint">
          Use at least 8 characters and avoid common or entirely numeric passwords.
        </p>
        <button type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create admin account'}
        </button>
        <button type="button" className="auth-switch" onClick={onBack} disabled={busy}>
          Back to sign in
        </button>
      </form>
    </div>
  )
}
