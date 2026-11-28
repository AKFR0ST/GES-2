import { Outlet } from 'react-router-dom'
import { AppNav } from '../../components/AppNav'
import { StatusBanner } from '../../components/StatusBanner'
import { VisitorProvider, useVisitor } from '../../visitor/VisitorContext'

function AppShell() {
  const { loading, saving, error, flash, clearError } = useVisitor()
  return (
    <div className="app-shell">
      <StatusBanner
        loading={loading}
        saving={saving}
        error={error}
        flash={flash}
        onDismissError={clearError}
      />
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
