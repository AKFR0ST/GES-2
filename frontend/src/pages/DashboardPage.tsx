import { useState, type FormEvent } from 'react'
import { pingAnalytics } from '../api/client'

export function DashboardPage() {
  const [username, setUsername] = useState('marketer')
  const [password, setPassword] = useState('')
  const [authed, setAuthed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await pingAnalytics(username, password)
      setAuthed(true)
    } catch (err) {
      setAuthed(false)
      setError(err instanceof Error ? err.message : 'Auth failed')
    } finally {
      setBusy(false)
    }
  }

  if (!authed) {
    return (
      <section className="page">
        <h1>/dashboard</h1>
        <p>
          Доступ маркетолога обязателен до показа данных. Basic auth к{' '}
          <code>/api/analytics/**</code> (пароль только на сервере, не в git).
        </p>
        <form className="panel auth-form" onSubmit={(e) => void onSubmit(e)}>
          <label>
            Пользователь
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <button type="submit" className="btn" disabled={busy}>
            Войти
          </button>
          {error ? <p className="flash">{error}</p> : null}
        </form>
      </section>
    )
  }

  return (
    <section className="page">
      <h1>/dashboard</h1>
      <p>
        Доступ подтверждён. Агрегированная аналитика появится в следующих стадиях — сейчас это
        только gate, без метрик.
      </p>
    </section>
  )
}
