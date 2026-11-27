import { Navigate, Route, Routes } from 'react-router-dom'
import { VisitorNav } from './components/VisitorNav'
import { AppPage } from './pages/AppPage'
import { CanvasPage } from './pages/CanvasPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'

export default function App() {
  return (
    <div className="shell">
      <header className="site-header">
        <p className="brand">GES-2</p>
        <VisitorNav />
      </header>
      <main className="site-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/app" element={<AppPage />} />
          <Route path="/canvas" element={<CanvasPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}
