import { type FormEvent, useState } from 'react'
import { login, setToken, type StaffUser } from '../staffApi'
import { Signup } from './Signup'

// The sign-in gate. Mill staff enter username + password; on success we store the token
// and hand the user up to App, which then shows the console.
export function Login({ onAuthed }: { onAuthed: (user: StaffUser) => void }) {
  const [showSignup, setShowSignup] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { token, user } = await login(username, password)
      setToken(token)
      onAuthed(user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  if (showSignup) {
    return <Signup onAuthed={onAuthed} onBack={() => setShowSignup(false)} />
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">VERIFIED ANAKAPALLI</div>
        <h1>Good work starts at the lot.</h1>
        <p className="sub">Sign in to today’s mill queue, records and compliance proof.</p>

        {error && <div className="error" role="alert">{error}</div>}

        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>

        <button type="submit" disabled={busy || !username || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="auth-alternate">
          Setting up a fresh mill console?
          <button
            type="button"
            className="auth-switch"
            onClick={() => setShowSignup(true)}
            disabled={busy}
          >
            Create first admin account
          </button>
        </p>
      </form>
    </div>
  )
}
