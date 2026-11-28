/**
 * Live-site credentials from process env only.
 * Never log password values.
 */
export function e2eBaseUrl(): string {
  return process.env.E2E_BASE_URL ?? 'https://ges2.95-56-251-100.sslip.io'
}

export function e2eAdminUser(): string {
  return process.env.E2E_ADMIN_USER ?? 'marketer'
}

export function e2eAdminPassword(): string {
  const pwd = process.env.E2E_ADMIN_PASSWORD
  if (!pwd) {
    throw new Error(
      'E2E_ADMIN_PASSWORD is not set. Load from VPS /opt/ges2/.env.vps (GES2_ADMIN_PASSWORD) into process env only.',
    )
  }
  return pwd
}

/** Demo geofence from .env.vps.example / docs (not a legal boundary). */
export const GEOFENCE = {
  lat: 55.7427,
  lon: 37.6114,
  radiusM: 180,
} as const

/** ~500 m north of center — outside radius even with modest accuracy. */
export const OUTSIDE_GEOFENCE = {
  lat: 55.7475,
  lon: 37.6114,
} as const
