import { Outlet } from 'react-router-dom'
import { AppNav } from '../../components/AppNav'
import { LinkProfileModal } from '../../components/LinkProfileModal'
import { SoftLinkPrompt } from '../../components/SoftLinkPrompt'
import { StatusBanner } from '../../components/StatusBanner'
import { VisitorProvider, useVisitor } from '../../visitor/VisitorContext'

function AppShell() {
  const {
    loading,
    error,
    clearError,
    demoCheckInEnabled,
    saving,
    linkModalOpen,
    openLinkModal,
    closeLinkModal,
    linkProfile,
    softPromptVisible,
    dismissSoftPrompt,
  } = useVisitor()
  return (
    <div className="app-shell">
      {demoCheckInEnabled ? (
        <div className="demo-mode-bar" role="status" data-testid="demo-mode-banner">
          Демонстрационный режим
        </div>
      ) : null}
      <StatusBanner loading={loading} error={error} onDismissError={clearError} />
      <SoftLinkPrompt
        visible={softPromptVisible}
        onSave={openLinkModal}
        onLater={dismissSoftPrompt}
      />
      <div className="app-content">
        <Outlet />
      </div>
      <AppNav />
      <LinkProfileModal
        open={linkModalOpen}
        saving={saving}
        onClose={closeLinkModal}
        onSubmit={linkProfile}
      />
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
