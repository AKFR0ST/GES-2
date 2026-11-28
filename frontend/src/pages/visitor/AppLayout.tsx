import { Outlet } from 'react-router-dom'
import { AppNav } from '../../components/AppNav'
import { StatusBanner } from '../../components/StatusBanner'
import { VisitorProvider, useVisitor } from '../../visitor/VisitorContext'

function AppShell() {
  const { loading, error, clearError, demoCheckInEnabled } = useVisitor()
  return (
    <div className="app-shell">
      {demoCheckInEnabled ? (
        <div className="demo-mode-bar" role="status" data-testid="demo-mode-banner">
          Демонстрационный режим
        </div>
      ) : null}
      <StatusBanner loading={loading} error={error} onDismissError={clearError} />
      <div className="app-content">
        <Outlet />
      </div>
      <AppNav />
    </div>
  )
}

export function AppLayout() {
  return (
    <VisitorProvider>
      <AppShell />
    </VisitorProvider>
  )
}
