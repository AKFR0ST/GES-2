import { Link } from 'react-router-dom'

export function HomePage() {
  return (
    <section className="page">
      <h1>Живой портрет ГЭС-2</h1>
      <p>
        Stage 4: персональный портрет в <Link to="/app">/app</Link> и коллективный холст в{' '}
        <Link to="/canvas">/canvas</Link> (агрегаты без персональных данных).
      </p>
    </section>
  )
}
