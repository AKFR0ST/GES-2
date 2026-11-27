/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FEATURE_POSTER?: string
  readonly VITE_FEATURE_PWA?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
