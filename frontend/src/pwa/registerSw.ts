import { features } from '../features'

/** Optional install: register SW only when PWA feature is enabled. */
export function registerServiceWorker(): void {
  if (!features.pwa) return
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  // Local Vite HTTP: SW works but install prompts usually need HTTPS (or localhost).
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // Silent — app works without SW.
    })
  })
}
