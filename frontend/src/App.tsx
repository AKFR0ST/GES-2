import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { VisitorNav } from './components/VisitorNav'
import { CanvasLivePage } from './pages/CanvasLivePage'
import { CanvasPage } from './pages/CanvasPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { AppLayout } from './pages/visitor/AppLayout'
import { ArtworkPage } from './pages/visitor/ArtworkPage'
import { EventDetailPage } from './pages/visitor/EventDetailPage'
import { EventsPage } from './pages/visitor/EventsPage'
import { ProfilePage } from './pages/visitor/ProfilePage'
import { VisitorHomePage } from './pages/visitor/VisitorHomePage'

export default function App() {
  const location = useLocation()
  const canvasLive = location.pathname === '/canvas/live'
  const canvasMode = location.pathname === '/canvas' || canvasLive
  const dashboardMode = location.pathname === '/dashboard'
  const visitorApp = location.pathname === '/app' || location.pathname.startsWith('/app/')

  return (
    <div
      className={
        canvasLive
          ? 'shell canvas-mode canvas-live-mode'
          : canvasMode
            ? 'shell canvas-mode'
            : dashboardMode
              ? 'shell dashboard-shell'
              : visitorApp
                ? 'shell visitor-shell'
                : 'shell'
      }
    >
      {canvasMode ? null : visitorApp ? (
        <header className="site-header site-header-compact">
          <p className="brand">
            <span className="brand-mark" aria-hidden="true" />
            GES-2
          </p>
        </header>
      ) : (
        <header className="site-header">
          <p className="brand">GES-2</p>
          <VisitorNav />
        </header>
      )}
      <main className={dashboardMode ? 'site-main dashboard-main' : 'site-main'}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<VisitorHomePage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="events/:id" element={<EventDetailPage />} />
            <Route path="artworks/:id" element={<ArtworkPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="portrait" element={<Navigate to="/app/profile" replace />} />
            <Route
              path="favorites"
              element={<Navigate to="/app/profile?section=favorites" replace />}
            />
          </Route>
          <Route path="/canvas/live" element={<CanvasLivePage />} />
          <Route path="/canvas" element={<CanvasPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}
