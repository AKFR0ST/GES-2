/**
 * Independently disableable Stage 7 add-ons.
 * Set VITE_FEATURE_POSTER=false or VITE_FEATURE_PWA=false at build time to turn one off.
 * GigaChat is server-side (no API key / GES2_GIGACHAT_ENABLED=false).
 */
export const features = {
  poster: import.meta.env.VITE_FEATURE_POSTER !== 'false',
  pwa: import.meta.env.VITE_FEATURE_PWA !== 'false',
} as const
