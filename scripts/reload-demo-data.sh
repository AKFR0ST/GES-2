#!/usr/bin/env bash
# Local/demo only: wipe Postgres volume and restart so ArtificialScenarioSeeder runs clean.
# There is NO public HTTP reset endpoint — do not expose this script on a VPS.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ "${1:-}" != "--yes" ]]; then
  echo "Usage: $0 --yes"
  echo "Stops compose, deletes the Postgres volume, starts with SPRING_PROFILES_ACTIVE=demo."
  echo "This destroys local DB data. Not for shared/production hosts."
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "BLOCKER: docker not found. Offline alternative:"
  echo "  1) Drop and recreate the local Postgres database used by the backend."
  echo "  2) Start backend with SPRING_PROFILES_ACTIVE=demo (and optional GES2_DEMO_FORCE_RESEED=true)."
  echo "  3) Catalog + ARTIFICIAL scenario seed on empty DB / force-reseed."
  exit 2
fi

export SPRING_PROFILES_ACTIVE="${SPRING_PROFILES_ACTIVE:-demo}"
export GES2_DEMO_FORCE_RESEED="${GES2_DEMO_FORCE_RESEED:-false}"

docker compose down -v
docker compose up --build -d
echo "Demo stack rebuilding. UI: http://localhost/  profile=${SPRING_PROFILES_ACTIVE}"
echo "Scenario reseed: automatic on empty DB; set GES2_DEMO_FORCE_RESEED=true to purge+rewrite without volume wipe."
