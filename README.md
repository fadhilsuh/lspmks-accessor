# Skeleton

A starting point for fast prototypes: a Next.js web app and a FastAPI API on PostgreSQL. It is multi-tenant: one company is one tenant, signup creates it, and members join by invitation. It ships with auth, team management, an audit log and one example CRUD domain (`items`) to copy. The architecture comes from Teamku; the decisions are in [`docs/adr/`](docs/adr/).

| Part | Stack |
|---|---|
| `apps/web` | Next.js 16, React 19, TanStack Query, Tailwind v4, shadcn/ui, Orval, Biome, Vitest |
| `apps/api` | Python 3.14, FastAPI (async), SQLAlchemy 2, Alembic, psycopg 3, uv |
| Database | PostgreSQL (compose runs 18; any version ≥ 15 works) |

## Start

Needs Docker, [uv](https://docs.astral.sh/uv/), Node 24 and [just](https://github.com/casey/just). With [mise](https://mise.jdx.dev/), `mise install` sets up the pinned versions from `mise.toml` (run `mise trust` once). uv installs Python 3.14 on its own. On macOS, see [`docs/getting-started.md`](docs/getting-started.md#1-run-it) for OrbStack and Homebrew.

```bash
just setup   # .env, Postgres, dependencies, migrations, demo data
just dev     # API on :8000 (reload), web on :3000
```

Open http://localhost:3000. Demo accounts: `owner@demo.test`, `admin@demo.test` and `member@demo.test`, all with the password `Demo@123!`; the login page lists them in development.

Email is printed to the API log by default, including invite and password-reset links. API docs are at http://localhost:8000/docs.

If port 5432 is taken, change `POSTGRES_PORT` and the port in `APP_DATABASE_URL` in `.env`.

## Commands

| Command | Does |
|---|---|
| `just setup` | First run: `.env`, Postgres, `uv sync`, `npm ci`, migrations, seed |
| `just dev` | API and web dev servers |
| `just check` | Everything CI runs: ruff, pyrefly, import-linter, pytest, Orval, Biome, file sizes, tsc, Vitest |
| `just gen` | After an API change: dump `openapi.json` and regenerate the web client |
| `just migrate` / `just revision "<message>"` | Apply migrations / autogenerate one |
| `just seed` | Demo company into an empty database (refused in production) |
| `just new-module <name>` | Copy the `items` example into a new domain, API and web |
| `docker compose --profile full up --build` | The whole stack from the production images |

## Start a prototype from this template

**[`docs/getting-started.md`](docs/getting-started.md) walks through all of this step by step:** setup, a first domain from scaffold to screen, removing the example, and troubleshooting. The short version:

1. On GitHub choose **Use this template**, clone the new repo, then run `just setup`.
2. Fill in `PRODUCT.md` (who, which flows, tone) and `GLOSSARY.md`.
3. Give the prototype its look: change the tokens in `apps/web/src/app/globals.css` and the font in `layout.tsx`, then record the rules in `DESIGN.md`.
4. Rename what users see: `metadata.title` in `apps/web/src/app/layout.tsx`, the brand in the shell, `title` in `apps/api/src/app/main.py`, and the seed company.
5. Run `just new-module <domain>` for each real domain, then delete `items` from both apps once nothing needs the example. Deleting `items` also means a migration that drops its table.

## Conventions

- Code, comments, docs and commits are in English. User-facing text (UI, API errors, emails) is in Indonesian.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and always have a body.
- Rules for agents and humans: [`AGENTS.md`](AGENTS.md), [`apps/api/AGENTS.md`](apps/api/AGENTS.md), [`apps/web/AGENTS.md`](apps/web/AGENTS.md).

## Deploy

Deploy two containers and one Postgres; any platform that runs Docker images works.

| Service | Image | Needs |
|---|---|---|
| API | `apps/api/Dockerfile` | `APP_ENV=production`, `APP_DATABASE_URL`, `APP_BASE_URL` (the public web URL, used in email links), and optionally `APP_MAIL_PROVIDER=resend` + `APP_RESEND_API_KEY` + `APP_MAIL_FROM` |
| Web | `apps/web/Dockerfile` | build arg `API_ORIGIN`: the API's address as the web server sees it (an internal URL is fine). It is baked into the build, so each backend needs its own build |
| Postgres | managed or self-hosted | backups |

- **One public domain.** Only the web is exposed to browsers. The browser calls `/api/*` on the web's domain, so the session cookie stays first-party and the API needs no CORS.
  - Out of the box, the `rewrites()` in `apps/web/next.config.ts` forwards `/api/*` to `API_ORIGIN`. This covers dev and compose, and serves as the fallback everywhere else. The API may stay private.
  - In production, route `/api` to the API at the platform when it can, so requests skip Next. Next caps a proxied request body at 10MB (`experimental.proxyClientMaxBodySize`), so uploads above that need platform routing.
- **Migrations** run when the API container starts (`alembic upgrade head`). This is fine for one replica; with several, run the migration once as a release step instead.
- **Health checks:** `GET /health/live` (process up) and `GET /health/ready` (database reachable) on the API.
- **Scheduled job:** run `python -m app.jobs cleanup` daily in the API image (it deletes expired sessions and tokens). Use the platform's cron, a Dokploy Schedule, a Kubernetes CronJob, or a GitHub Actions `schedule` that runs the image.
- **Demo data:** never seeded in production. The seed refuses `APP_ENV=production`.

Examples:

- **Dokploy:**
  - Create two Applications from this repo, with build path `apps/api` and `apps/web` (Dockerfile build type), plus a Postgres service.
  - Give the web app a domain. Set the web's build arg `API_ORIGIN` to the API's internal name and port (`http://<api-app-name>:8000`).
  - Route `/api` at Traefik: on the API application, add a domain with the web's host, path `/api`, **Strip Path off** and container port 8000. Traefik prefers the longer path, so `/api/*` goes straight to the API and everything else to the web.
  - Add a Schedule on the API application for `python -m app.jobs cleanup`.
- **Vercel (web) + any container host (API):**
  - Import `apps/web` as the project root and set the environment variable `API_ORIGIN` to the API's public URL. It is available at build, and Vercel serves the rewrite from its edge with no function call.
  - Host the API image wherever you like, with its own domain.
