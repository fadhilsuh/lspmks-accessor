# Getting started

The first day on a prototype made from this template: get it running, find your way around, build your first domain, then remove the example. Every step below was run end to end on a fresh copy, finishing with `just check` green.

## 1. Run it

Needs Docker. With [mise](https://mise.jdx.dev/):

```bash
mise trust && mise install   # node 24, uv 0.13.3, just 1 (pinned in mise.toml)
just setup                   # .env, Postgres, dependencies, migrations, demo data
just dev                     # API on :8000 (reload), web on :3000
```

Without mise, install Docker, [uv](https://docs.astral.sh/uv/), Node 24 and [just](https://github.com/casey/just) yourself. uv installs Python 3.14 on its own.

**On macOS**, with [Homebrew](https://brew.sh/):

- **Docker:** use [OrbStack](https://orbstack.dev/) (`brew install --cask orbstack`). It is lighter and faster than Docker Desktop, and it provides the same `docker` and `docker compose` commands. Open it once so the engine starts.
- **mise (recommended):**

  ```bash
  brew install mise
  echo 'eval "$(mise activate zsh)"' >> ~/.zshrc   # then open a new terminal
  ```

  Then run `mise trust && mise install` in the repo as above.
- **Without mise:** `brew install uv just node@24`.
  - `node@24` is keg-only, so put it on your `PATH`: `echo 'export PATH="$(brew --prefix node@24)/bin:$PATH"' >> ~/.zshrc`.
  - Brew installs whatever uv version is current rather than the pin in `mise.toml`. That is fine for local work; CI and the Docker image keep the pinned one.

- Open http://localhost:3000 and sign in with one of the demo accounts the login page lists: `owner@demo.test`, `admin@demo.test`, `certification@demo.test` or `marketing@demo.test`, password `Demo@123!`.
- Invite and password-reset emails are printed in the `just dev` output (the API log), links included.
- API docs are at http://localhost:8000/docs.

## 2. Find your way around

| You want to… | Look at |
|---|---|
| Know the rules before changing the API | `apps/api/AGENTS.md` |
| Know the rules before changing the web app | `apps/web/AGENTS.md` |
| Know why things are the way they are | `docs/adr/` |
| Know what came from Teamku, what was left out, what was deferred | `docs/plans/2026-10-25-001-skeleton-from-teamku-plan.md` |
| Copy a working domain | `apps/api/src/app/modules/assessors/` and `apps/web/src/features/assessors/` |
| Change the look | tokens in `apps/web/src/app/globals.css`, rules in `DESIGN.md`, every component at `/design-system` |
| Describe the product and its words | `PRODUCT.md`, `GLOSSARY.md` |

One domain spans both apps:

```
apps/api/src/app/modules/<plural>/      models, schemas, service, router, rules (+ tests/test_<plural>.py)
apps/api/openapi.json                   the contract, dumped from the API
apps/web/src/shared/api/generated/      the client Orval generates from it (never edited by hand)
apps/web/src/features/<plural>/         wrapper hooks, pure logic + tests, components
apps/web/src/app/(dashboard)/<plural>/  the route: page.tsx only renders the feature's page component
```

## 3. Add a domain

Follow "Adding a module" in `apps/api/AGENTS.md` and the reference pattern in `apps/web/AGENTS.md`. Add the page under `apps/web/src/app/(dashboard)/` and its entry, with the roles that may see it, in `apps/web/src/features/shell/nav.ts`.

## The everyday loop

- API change (route or schema): run `just gen`, fix every `tsc` error it surfaces, and commit `openapi.json` with `apps/web/src/shared/api/generated/`. CI fails when either is stale.
- Before pushing: `just check`, the same commands CI runs.
- Commits: [Conventional Commits](https://www.conventionalcommits.org/), English, always with a body. UI text and API error messages are Indonesian.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `just setup` fails: port 5432 already in use | Another Postgres holds it. Set `POSTGRES_PORT` and the port in `APP_DATABASE_URL` in `.env` (e.g. 5433), then rerun. |
| `mise` ignores `mise.toml` | The repo is not trusted yet: `mise trust`. |
| Demo password rejected on an old local database | The seed only runs on an empty database, so older demo data keeps its old hash. Start over: `docker compose down -v && just setup`. |
| `tsc` errors inside `apps/web/.next/types/` after moving or deleting pages | Stale types from an earlier `next dev`/`build`: `rm -rf apps/web/.next` and restart `just dev`. |
| `tsc`: `Cannot find module 'cn'` after `npx shadcn add` | shadcn writes `import { cn } from "cn"`. Change it to `@/shared/lib/cn` and run `npm uninstall cn` in `apps/web`. |
| A new public page always redirects to `/login` | Every page needs a session unless it is listed in `PUBLIC_PAGES` (`apps/web/src/shared/lib/routes.ts`). |
| `test_openapi` fails: `openapi.json is stale` | Run `just gen` and commit both the spec and the generated client. |
| Tests fail to connect to `app_test` | That database is created by `docker/initdb` only on a new volume. Create it once: `docker compose exec postgres createdb -U app app_test`. |
| Every API call from the web fails | The API is not running, or `API_ORIGIN` points elsewhere. `just dev` starts both; check `curl localhost:8000/health/ready`. `API_ORIGIN` is read when Next starts (dev) or builds (image): restart or rebuild after changing it. |
