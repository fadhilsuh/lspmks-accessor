# LSP MKS · Certification Intelligence

Screens certification candidates, recommends assessors, and turns eligible profiles into marketing conversations that a person approves before anything is sent. Multi-tenant: one company is one tenant. Product context is in [`PRODUCT.md`](PRODUCT.md), terms in [`GLOSSARY.md`](GLOSSARY.md).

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

Open http://localhost:3000. Demo accounts: `owner@demo.test`, `admin@demo.test`, `certification@demo.test` and `marketing@demo.test`; the login page lists them in development. The demo company has 20 fictitious candidates, 8 assessors and 10 leads.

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
| `just admin` | Default admin from `APP_ADMIN_EMAIL` / `APP_ADMIN_PASSWORD` (once) |
| `docker compose --profile full up --build` | The whole stack from the production images |

## Behaviour worth knowing

- **Screening and lead scores are deterministic** (`modules/candidates/rules.py`). With the optional `APP_OPENAI_API_KEY`, OpenAI scores assessor fit (availability and capacity stay rule-based), rewrites the screening explanation, and compares assessor and candidate CVs. Without a key, or if a call fails, the rules answer. Owners and admins can edit the prompt instructions in Settings; the output shape is always validated.
- **CV files** (PDF, DOCX, TXT, max 5 MB) can be uploaded for assessors and candidates. Text is extracted and stored with the file. A candidate or assessor can also be created from a CV alone: profile fields are read with OpenAI when `APP_OPENAI_API_KEY` is set, otherwise with a deterministic parser, and a new candidate is screened and matched automatically. Next proxies cap request bodies at 10 MB.
- **Delivery is simulated.** No WhatsApp or email message leaves the app (`modules/messaging/provider.py`). A real provider needs an outbox, idempotency keys, consent controls and delivery receipts first.
- **Demo tools** (reset data, simulated candidate replies) are on unless `APP_DEMO_MODE=false`, and always off when `APP_ENV=production`.

## Conventions

- Code, comments, docs and commits are in English. User-facing text (UI, API errors, emails) is in Indonesian.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and always have a body.
- Rules for agents and humans: [`AGENTS.md`](AGENTS.md), [`apps/api/AGENTS.md`](apps/api/AGENTS.md), [`apps/web/AGENTS.md`](apps/web/AGENTS.md).

## Deploy

Deploy two containers and one Postgres; any platform that runs Docker images works.

| Service | Image | Needs |
|---|---|---|
| API | `apps/api/Dockerfile` | `APP_ENV=production`, `APP_DATABASE_URL`, `APP_BASE_URL` (the public web URL, used in email links), and optionally `APP_OPENAI_API_KEY`, `APP_ADMIN_EMAIL` + `APP_ADMIN_PASSWORD`, `APP_MAIL_PROVIDER=resend` + `APP_RESEND_API_KEY` + `APP_MAIL_FROM` |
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
