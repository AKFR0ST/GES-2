/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FEATURE_POSTER?: string
  readonly VITE_FEATURE_PWA?: string
  /** Public HTTPS origin for live-canvas QR links (no trailing slash). */
  readonly VITE_PUBLIC_APP_ORIGIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
