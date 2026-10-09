# Backend deployment

The API runs as a [Bun](https://bun.sh) service, as your existing VPS user
(`himanshu`), behind Caddy at **https://api.neuroshield.in**. It is redeployed
automatically by `.github/workflows/deploy-backend.yml`.

```
GitHub Actions ──rsync──▶ /srv/neuroshield-api ──systemd (himanshu)──▶ bun run src/index.ts (:3001)
                                          │
                                    Caddy :443 ──▶ 127.0.0.1:3001
```

Bun is the package manager **and** the runtime. No Node.js is required.

## Server layout

```
/srv/neuroshield-api/          # owned by himanshu
├── package.json          # workspace root (from repo)
├── bun.lock
├── node_modules/         # installed on the server
└── apps/backend/
    ├── src/
    ├── drizzle/          # migrations (applied on startup)
    ├── ml/checkpoints/   # ONNX model
    ├── .env.local        # secrets (server-managed, never overwritten)
    └── capstone.db       # SQLite DB (server-managed, never overwritten)
```

`capstone.db` and `.env.local` are excluded from `rsync --delete`, so deploys
never wipe the database or secrets.

## One-time VPS setup

Assumes Debian/Ubuntu, Caddy already installed, `himanshu` can `sudo`, and an
A/AAAA record for `api.neuroshield.in` points at the VPS.

**1. Install Bun system-wide** (`himanshu` needs write access to `/usr/local`):

```sh
sudo BUN_INSTALL=/usr/local bash -c 'curl -fsSL https://bun.sh/install | bash'
/usr/local/bin/bun --version
```

This puts the binary at `/usr/local/bin/bun`, which works with
`ProtectHome=true` in the systemd unit (Bun is not read from `/home`).

**2. Create the deploy directory, owned by `himanshu`:**

```sh
sudo mkdir -p /srv/neuroshield-api/apps/backend
sudo chown -R himanshu:himanshu /srv/neuroshield-api
```

**3. Create the secrets file** (mode 600, owned by `himanshu`):

```sh
cat > /srv/neuroshield-api/apps/backend/.env.local <<'EOF'
JWT_SECRET=change-me-to-a-long-random-string
GEMINI_API_KEY=
SARVAM_API_KEY=
BT_HFP_URL=http://localhost:8000
ZIPKIN_ENDPOINT=http://localhost:9411
EOF
chmod 600 /srv/neuroshield-api/apps/backend/.env.local
```

> The app reads `apps/backend/.env.local` relative to its working directory and
> only sets variables that are not already defined.

**4. Install and enable the systemd unit** (do not start yet — there is no code
on disk until the first deploy):

```sh
sudo cp apps/backend/deploy/neuroshield-api.service /etc/systemd/system/   # or write it inline, see below
sudo systemctl daemon-reload
sudo systemctl enable neuroshield-api
```

Adjust `ExecStart=` if Bun lives elsewhere than `/usr/local/bin/bun`.

**5. Allow the deploy to restart the service.**

The deploy job runs `sudo -n systemctl restart neuroshield-api`. If `himanshu`
already has passwordless sudo, nothing to do. Otherwise add a scoped rule:

```sh
echo 'himanshu ALL=(root) NOPASSWD: /usr/bin/systemctl restart neuroshield-api, /usr/bin/systemctl is-active neuroshield-api' \
  | sudo tee /etc/sudoers.d/neuroshield-api
sudo chmod 440 /etc/sudoers.d/neuroshield-api
```

**6. Add the Caddy block**

Append `apps/backend/deploy/Caddyfile.snippet` to `/etc/caddy/Caddyfile`:

```caddy
api.neuroshield.in {
	encode zstd gzip
	request_body {
		max_size 25MB
	}
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		-Server
	}
	reverse_proxy 127.0.0.1:3001 {
		flush_interval -1
	}
}
```

```sh
sudo systemctl reload caddy
```

`/health` will answer only after the first deploy (step 7).

**7. Trigger the first deploy** — push to `main`, or run the **Deploy backend**
workflow manually. Then verify:

```sh
systemctl status neuroshield-api
curl -fsS https://api.neuroshield.in/health   # {"status":"ok"}
```

## GitHub repository secrets

The deploy job reuses the landing-page secrets and adds one:

| Secret | Value |
|---|---|
| `SSH_HOST` | VPS hostname / IP |
| `SSH_USER` | `himanshu` |
| `SSH_PORT` | SSH port (defaults to 22) |
| `SSH_DEPLOY_KEY` | Private key for `himanshu` |
| `BACKEND_DEPLOY_PATH` | `/srv/neuroshield-api` |

## Deploying

Push to `main` (changes under `apps/backend/**`, `package.json`, or `bun.lock`),
or run the **Deploy backend** workflow manually. The job:

1. installs deps and runs `bun test` (the `verify` job),
2. rsyncs the backend + root manifest/lock to `BACKEND_DEPLOY_PATH`,
3. runs `bun install --frozen-lockfile --filter @capstone/backend --production`,
4. restarts `neuroshield-api` and checks it is active,
5. smoke-tests `https://api.neuroshield.in/health`.

Database migrations run automatically on every startup via
`src/db/migrate.ts`, so no separate migration step is needed.

## Why a separate user is not used

The service runs as the existing `himanshu` account to keep setup simple. The
systemd hardening (`NoNewPrivileges`, `ProtectSystem=full`, `ProtectHome`,
`PrivateTmp`) still applies, but a compromise of the API would run with access
to `himanshu`'s files. If you later want stricter isolation, create a dedicated
`neuroshield` user, `chown` the deploy directory to it, and set `User=`/`Group=`
in the unit.

## Operations

```sh
systemctl status neuroshield-api
journalctl -u neuroshield-api -f
curl -fsS https://api.neuroshield.in/health
```
