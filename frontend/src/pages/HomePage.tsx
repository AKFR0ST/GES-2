import { Link } from 'react-router-dom'

export function HomePage() {
  return (
    <section className="page">
      <h1>Живой портрет ГЭС-2</h1>
      <p className="lead">
        Каждый визит оставляет след. Интересы и впечатления становятся произведением искусства.
      </p>
      <div className="actions">
        <Link className="btn btn-large" to="/app">
          Открыть приложение
        </Link>
        <Link className="btn btn-secondary" to="/canvas">
          Общий холст
        </Link>
      </div>
    </section>
  )
}
