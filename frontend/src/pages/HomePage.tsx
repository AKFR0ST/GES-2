import { Link } from 'react-router-dom'

export function HomePage() {
  return (
    <section className="page">
      <h1>Живой портрет ГЭС-2</h1>
      <p>
        Stage 3: мобильный visitor UI и персональный портрет. Откройте{' '}
        <Link to="/app">/app</Link>.
      </p>
    </section>
  )
}
