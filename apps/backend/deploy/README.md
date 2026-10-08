# Backend deployment

The API runs as a [Bun](https://bun.sh) service behind Caddy at
**https://api.neuroshield.in**, and is redeployed automatically by
`.github/workflows/deploy-backend.yml`.

```
GitHub Actions ──rsync──▶ /srv/neuroshield-api ──systemd──▶ bun run src/index.ts (:3001)
                                    │
                              Caddy :443 ──▶ 127.0.0.1:3001
```

## Server layout

```
/srv/neuroshield-api/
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

Assumes Debian/Ubuntu, Caddy already installed, and `api.neuroshield.in`'s
A/AAAA record pointing at the VPS.

**1. Install Bun system-wide**

```sh
BUN_INSTALL=/usr/local bash -c 'curl -fsSL https://bun.sh/install | bash'
/usr/local/bin/bun --version
```

**2. Create the service user and deploy directory**

```sh
sudo useradd --system --create-home --shell /usr/sbin/nologin neuroshield
sudo mkdir -p /srv/neuroshield-api
sudo chown -R neuroshield:neuroshield /srv/neuroshield-api
```

**3. Create the secrets file** (owned by the service user, mode 600)

```sh
cat | sudo tee /srv/neuroshield-api/apps/backend/.env.local >/dev/null <<'EOF'
JWT_SECRET=change-me-to-a-long-random-string
GEMINI_API_KEY=
SARVAM_API_KEY=
BT_HFP_URL=http://localhost:8000
ZIPKIN_ENDPOINT=http://localhost:9411
EOF
```

Create the parent dirs first if the workflow has not run yet:

```sh
sudo mkdir -p /srv/neuroshield-api/apps/backend
sudo chown -R neuroshield:neuroshield /srv/neuroshield-api
```

> `apps/backend/.env.local` is read by the app relative to its working
> directory. Only variables that are not already set are applied.

**4. Install the systemd unit**

```sh
sudo cp apps/backend/deploy/neuroshield-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now neuroshield-api
```

Adjust `ExecStart=` in the unit if Bun lives elsewhere than `/usr/local/bin/bun`.

**5. Allow the deploy user to restart the service** (skip if `SSH_USER` is root)

```sh
echo 'neuroshield ALL=(root) NOPASSWD: /usr/bin/systemctl restart neuroshield-api, /usr/bin/systemctl is-active neuroshield-api' \
  | sudo tee /etc/sudoers.d/neuroshield
sudo chmod 440 /etc/sudoers.d/neuroshield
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
curl -fsS https://api.neuroshield.in/health   # {"status":"ok"}
```

## GitHub repository secrets

The deploy job reuses the landing-page secrets and adds one:

| Secret | Purpose |
|---|---|
| `SSH_HOST` | VPS hostname / IP |
| `SSH_USER` | SSH user (must be `neuroshield`, or root, or have the sudoers rule) |
| `SSH_PORT` | SSH port (defaults to 22) |
| `SSH_DEPLOY_KEY` | Private key for the deploy user |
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

## Operations

```sh
systemctl status neuroshield-api
journalctl -u neuroshield-api -f
curl -fsS https://api.neuroshield.in/health
```
