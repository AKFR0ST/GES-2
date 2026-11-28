# VPS deployment (GES-2 prototype)

Hackathon prototype packaging for a single VPS. This is **not** production certification. Do **not** put secrets in git, docs, frontend, or logs.

**Honesty:** packaging and CI workflow files in the repo do **not** mean the VPS is live. A live claim requires SSH verification after secrets/DNS are configured by a human.

Target host referenced in ops notes: bare IP `95.56.251.100`. Live HTTPS name (configured on the VPS): `ges2.95-56-251-100.sslip.io` (DNS A → that IP; not invented in docs before it existed).

## Architecture

```text
Internet
   │
   ▼
Host Nginx (:80 / later :443)     ← only public listener
   │  / → 302 /app
   │  /app /canvas /dashboard /api/*  (+ static/PWA)
   ▼
127.0.0.1:8090  frontend container (Nginx SPA + /api proxy)
   │
   ▼
backend:8080 (compose network only)
   │
   ▼
db:5432 Postgres (compose network only; volume ges2_pgdata)
```

- Compose file: [`docker-compose.vps.yml`](../docker-compose.vps.yml)
- Env template: [`.env.vps.example`](../.env.vps.example) → copy to **`.env.vps`** on the server
- Host Nginx example: [`deploy/nginx/ges2.conf`](../deploy/nginx/ges2.conf)
- Local defense still uses [`docker-compose.yml`](../docker-compose.yml) (published ports)

Postgres and Spring Boot publish **no** host ports. Do not open `5432` / `8080` in the firewall.

## First boot (manual) — `/opt/ges2`

Exact sequence when SSH from an agent is unavailable (run as a user that can use Docker):

```bash
# 1) SSH in (from your laptop)
ssh -p 22 <user>@95.56.251.100

# 2) Prerequisites once: Docker Engine + Compose plugin, git, curl, Nginx
#    (install per your distro; not duplicated here)

# 3) Clone into the fixed path
sudo mkdir -p /opt/ges2
sudo chown "$USER":"$USER" /opt/ges2
git clone https://github.com/AKFR0ST/GES-2.git /opt/ges2
cd /opt/ges2

# 4) Env (secrets stay on the server only)
cp .env.vps.example .env.vps
chmod 600 .env.vps
nano .env.vps   # set POSTGRES_PASSWORD, GES2_ADMIN_PASSWORD; leave FORCE_RESEED=false

# 5) Start stack (creates volume ges2_pgdata; keeps it on later rebuilds)
docker compose -f docker-compose.vps.yml --env-file .env.vps up -d --build

# 6) Host Nginx site
sudo cp deploy/nginx/ges2.conf /etc/nginx/sites-available/ges2
sudo ln -sf /etc/nginx/sites-available/ges2 /etc/nginx/sites-enabled/ges2
# disable conflicting default site if it also binds :80
sudo nginx -t && sudo systemctl reload nginx

# 7) Smoke (loopback + public HTTP)
curl -fsS http://127.0.0.1:8090/api/health
curl -fsS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8090/app
curl -fsSI http://95.56.251.100/ | head -n 5
```

Expected: `/` redirects to `/app`; `/api/health` returns JSON status via the proxy.

**Do not** run `docker compose down -v` or `GES2_DEMO_FORCE_RESEED=true` on this host unless you intentionally wipe demo data.

## Environment

| Variable | VPS expectation |
|----------|-----------------|
| `POSTGRES_*` | Strong password; DB not published |
| `SPRING_PROFILES_ACTIVE` | `demo` (ARTIFICIAL scenario) |
| `FRONTEND_PORT` | `8090` (loopback bind in compose) |
| `GES2_ADMIN_*` | Non-default password; Basic for marketer APIs |
| `GES2_COOKIE_SECURE` | `true` only behind HTTPS; see HTTP mode below |
| `GES2_DEMO_SCENARIO_DAYS` | `14` (7–30) |
| `GES2_DEMO_FORCE_RESEED` | **`false`** on redeploy |
| `GES2_DEMO_CHECKIN_ENABLED` | `true` only for jury off-site demo; needs `demo` profile; records `DEMO_SIMULATED` |
| `GES2_IMPORT_*` | Inbox paths mounted from `./demo-data` |
| `GES2_GIGACHAT_*` | Optional; leave disabled without a real key |

Frontend Vite flags (`VITE_FEATURE_*`) are **build-time** — change them only with a frontend image rebuild.

## Nginx and HTTPS

### Temporary HTTP (bare IP)

Trusted TLS certificates for a **bare IP** such as `95.56.251.100` are typically **unavailable via Let’s Encrypt** (LE expects a DNS name you control). Until a domain exists:

1. Keep host Nginx on port 80 (example config as shipped).
2. Keep `GES2_COOKIE_SECURE=false` so the visitor cookie can be set over HTTP.
3. Treat this as a **demo-only** mode:

| Caveat | Why |
|--------|-----|
| No real PII / no real admin work over HTTP | Credentials and cookies travel in clear text |
| Prefer admin (dashboard Basic) via **SSH tunnel** | e.g. `ssh -L 8090:127.0.0.1:8090 user@95.56.251.100` then open `http://127.0.0.1:8090/dashboard` |
| Geolocation / some PWA features limited | Browsers often require secure context (HTTPS) |
| Do not claim production security | Prototype packaging only |

### Live HTTPS (sslip.io on this VPS)

Configured on the host (not baked into git secrets):

| Item | Value |
|------|-------|
| DNS | `ges2.95-56-251-100.sslip.io` → `95.56.251.100` |
| Cert | Let’s Encrypt via Certbot (`certbot --nginx`), HTTP→HTTPS redirect |
| Cookie | `GES2_COOKIE_SECURE=true` in server `.env.vps`; recreate backend after flip |
| Proto | Host Nginx sets `X-Forwarded-Proto`; frontend container Nginx must **preserve** it (not overwrite with `$scheme`) |

Public URLs:

- https://ges2.95-56-251-100.sslip.io/app
- https://ges2.95-56-251-100.sslip.io/canvas
- https://ges2.95-56-251-100.sslip.io/dashboard
- https://ges2.95-56-251-100.sslip.io/api/health

Bare IP `http://95.56.251.100/` may still hit the same host site; prefer the HTTPS name. Geolocation / some PWA features still need a real mobile check on jury Wi‑Fi.

### Domain + DNS path (generic)

This repo **does not invent a domain**. When you point another DNS name at the host:

1. Create an **A** (or AAAA) record pointing to `95.56.251.100`.
2. Wait for DNS propagation; confirm with `dig` / `nslookup`.
3. Change `server_name` in the host Nginx site to that name (keep or drop the IP).
4. Obtain a certificate (e.g. Certbot) for that name; enable `listen 443 ssl` and redirect HTTP→HTTPS.
5. Set `GES2_COOKIE_SECURE=true` in `.env.vps` and recreate the backend container:

```bash
cd /opt/ges2
# edit .env.vps → GES2_COOKIE_SECURE=true
docker compose -f docker-compose.vps.yml --env-file .env.vps up -d --no-deps backend
```

## GitHub Actions secrets and deploy key

Workflow: [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)

Triggers: `push` to `main`, `workflow_dispatch`. Jobs run backend tests + frontend test/build; **deploy runs only after both are green** and only if secrets are set. Concurrency group `ges2-vps-deploy` prevents parallel deploys (`cancel-in-progress: false`).

| Secret | Purpose |
|--------|---------|
| `VPS_HOST` | Host name or IP (e.g. `95.56.251.100`) |
| `VPS_USER` | SSH user that can `git pull` and `docker compose` in `/opt/ges2` |
| `VPS_SSH_KEY` | Private key (PEM); **never** commit it |
| `VPS_PORT` | SSH port (default `22` if unset in the script) |
| `VPS_KNOWN_HOSTS` | Output of `ssh-keyscan -p <port> <host>` (or equivalent); enables `StrictHostKeyChecking=yes` |

### Deploy key / SSH setup (human steps)

1. On a secure machine: `ssh-keygen -t ed25519 -f ges2-vps-deploy -N ""` (store private key only in GitHub Actions secrets).
2. On the VPS: append the **public** key to that user’s `~/.ssh/authorized_keys`.
3. Ensure `/opt/ges2` is a git checkout the deploy user can pull (HTTPS, or a read-only deploy key on the GitHub repo).
4. Capture host keys: `ssh-keyscan -p 22 95.56.251.100` → paste into `VPS_KNOWN_HOSTS`.
5. Add all `VPS_*` secrets in the GitHub repo settings.
6. **Activation waits on user permission** — do not treat a green “test” workflow without secrets as a live VPS deploy.

Remote deploy script: `git pull --ff-only`, then `docker compose … up -d --build` — **no** volume delete, **no** force-reseed.

## Updates, logs, restart

```bash
cd /opt/ges2
git pull --ff-only origin main
docker compose -f docker-compose.vps.yml --env-file .env.vps up -d --build --remove-orphans

# Logs
docker compose -f docker-compose.vps.yml --env-file .env.vps logs -f --tail=200 backend
docker compose -f docker-compose.vps.yml --env-file .env.vps logs -f --tail=200 frontend

# Restart one service
docker compose -f docker-compose.vps.yml --env-file .env.vps restart backend
```

## Postgres backup / restore

Volume name: `ges2_pgdata` (declared in `docker-compose.vps.yml`).

```bash
# Backup (custom format)
docker compose -f docker-compose.vps.yml --env-file .env.vps exec -T db \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "ges2-$(date -u +%Y%m%dT%H%M%SZ).dump"

# Restore (destructive to current DB contents — stop backend first)
docker compose -f docker-compose.vps.yml --env-file .env.vps stop backend
docker compose -f docker-compose.vps.yml --env-file .env.vps exec -T db \
  pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < ges2-YYYYMMDD.dump
docker compose -f docker-compose.vps.yml --env-file .env.vps start backend
```

Load `POSTGRES_USER` / `POSTGRES_DB` from `.env.vps` (e.g. `set -a; source .env.vps; set +a`) before substituting.

## Rollback

```bash
cd /opt/ges2
git fetch origin
git checkout <known-good-sha>
docker compose -f docker-compose.vps.yml --env-file .env.vps up -d --build
# If schema migrations are not backward-compatible, restore a matching DB dump first.
git checkout main   # when ready to return to tracking branch tip
```

Prefer restoring a DB dump taken before a bad migration over deleting the volume.

## Common failures

| Symptom | Likely cause | What to check |
|---------|--------------|---------------|
| `connection refused` on :80 | Host Nginx missing/disabled | `systemctl status nginx`, `nginx -t` |
| UI up, `/api/*` 502 | Backend unhealthy or still starting | `docker compose … ps`, backend logs, `curl 127.0.0.1:8090/api/health` |
| Deploy wiped scenario data | `down -v` or `GES2_DEMO_FORCE_RESEED=true` | Keep reseed false; never `-v` on VPS |
| Visitor cookie missing | `GES2_COOKIE_SECURE=true` over HTTP | Set false until HTTPS, or finish domain TLS |
| Dashboard 401 | Wrong Basic password | Value only in `.env.vps`; recreate backend |
| Actions deploy skipped | Secrets empty | Expected until user configures `VPS_*` |
| SSH host key failure | Stale/missing `VPS_KNOWN_HOSTS` | Re-run `ssh-keyscan`; update secret |
| Same-origin 403 on POSTs | Host/X-Forwarded mismatch | Ensure Nginx passes `Host` and `X-Forwarded-*` as in example |

## Related

- [README.md](../README.md) — quick start and VPS notes
- [docs/progress.md](progress.md) — stage status
- [docs/e2e-checklist.md](e2e-checklist.md) — defense scenarios
