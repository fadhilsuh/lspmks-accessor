# Skeleton from Teamku

- Status: implemented (2026-10-25)
- Decisions that still hold live in `docs/adr/`; this file records where the skeleton came from, what was left out on purpose, and what was deferred. Read it before reshaping the skeleton.

## Goal

A sibling repo of Teamku (Movon's HRIS) for fast prototyping, used as a GitHub template. It keeps Teamku's architecture and tooling, and drops everything that is Teamku's product, look, locale or deploy target.

Defaults agreed:
- multi-tenant B2B (signup creates a company, members join by invitation);
- UI copy in Indonesian, no i18n;
- code, docs and commits in English, with Conventional Commits that always have a body.

## Carried over from Teamku

- API:
  - modular monolith (`core/` + `modules/<domain>/{router,schemas,service,models,rules}`), guarded by import-linter;
  - one transaction per request, email through `BackgroundTasks`;
  - fail-closed tenancy through session events;
  - cookie sessions, argon2 behind a limiter, per-email login lockout;
  - enum `text` + CHECK `one_of()`, naming conventions;
  - real-Postgres tests with a rolled-back transaction per test and a `time-machine` clock.
- Contract: `openapi.json` committed → Orval → TanStack Query hooks; operationId naming rules enforced by tests; `ErrorOut` for every 4xx.
- Web:
  - `app → features → shared`;
  - invalidate-all `MutationCache`;
  - `client.ts` (ApiError, timeout, 401 redirect);
  - Biome, Vitest, 600-line file limit, kebab-case.
- Agents: `AGENTS.md` per app, team plugins in `.claude/settings.json`.

## Flaws found in Teamku and fixed here

| Area | Teamku | Skeleton |
|---|---|---|
| Security | Session, invite and reset tokens stored in plaintext | SHA-256 stored, raw token only in cookie or link; previews are POST |
| Security | Demo seed (`Demo123!` accounts) ran on every container start, production included | Seed refuses `APP_ENV=production` and is not in `CMD` |
| Security | Demo credentials baked into the public bundle via `NEXT_PUBLIC_DEMO_ACCOUNTS` | Demo picker only when `NODE_ENV=development` |
| Ops | `/health/ready` never touched the database | `SELECT 1` with a 3-second timeout (an unreachable host hung the probe for minutes) |
| Architecture | HR fields (`salary`, `work_location_id`) and AI code in `core/` | `core/identity.py` holds only Tenant, User, AuthSession |
| Architecture | Every module registered by hand in `alembic/env.py` | Models discovered automatically |
| Architecture | `/api` proxy baked at build (`MOVON_API_ORIGIN` build arg + guard script) | Kept `rewrites()` with an `API_ORIGIN` build arg, checked in `next.config.ts` instead of a guard script; production routes `/api` at the platform. The first release read `API_ORIGIN` per request in `src/proxy.ts`; reverted 2026-10-26 (see Revisions) |
| Architecture | CORS configured although browsers are same-origin | No CORS |
| Architecture | Signed-in pages under a `/app/*` prefix, guarded by a positive matcher: a page placed outside `/app` was public by default | Unprefixed routes in the `(dashboard)` and `(auth)` route groups; `proxy.ts` guards every page except `PUBLIC_PAGES` (fail closed) |
| Security | `client.ts` matched public pages by prefix (`/loginx` counted as `/login`) | One `isPublicPage` in `shared/lib/routes.ts`, shared by proxy and client, exact page or sub-path |
| Architecture | `uuidv7()` server default required Postgres 18 | `uuid.uuid7` in the app (Python 3.14); Postgres ≥ 15 |
| Naming | Product `teamku`, package `movon_hr`, prefix `MOVON_`, alias `MOVON_ENV` vs `environment` | Package `app`, prefix `APP_`, one `APP_ENV` Literal |
| DX | Commands scattered across compose paths, `uv run`, `npm run` | Root `justfile` |
| DX | Tool versions only in docs, CI and the Dockerfile; each developer installed Node, uv and just by hand | `mise.toml` pins node, uv and just (`mise install`) |
| DX | API change = dump spec + commit + `npm run api:gen` by hand | `just gen` |
| DX | Test database created by hand (`createdb`) | Compose initdb creates `app_test`; test URL derived from `APP_DATABASE_URL` |
| DX | Migration leftovers (legacy CSS, preflight off, Biome legacy overrides, `LEGACY_CAPS`, Vercel branches) | None |
| Docs | `AGENTS.md` pointed at a missing `GLOSSARY.md` | `GLOSSARY.md` exists |

## Left out on purpose

- The HR domain: attendance, leave, payroll, policies, Google Calendar/Maps, the AI policy assistant.
- Teamku's identity: `DESIGN.md` palette, Plus Jakarta Sans / Newsreader, the custom text scale with the `cn` package, `sync-design-tokens.mjs`, `text-sizes.ts`, brand assets, `PRODUCT.md`. The skeleton uses shadcn's default tokens, `DESIGN.md`/`PRODUCT.md` are templates, and `globals.css` is the only source of token values.
- Locale assumptions: `core/time.py` (Asia/Jakarta, working days) and IDR money formatting. Times are stored in UTC and shown in browser-local time; `format.ts` has one `LOCALE` constant.
- Platform assumptions: Dokploy appears only as an example. Jobs are a CLI any scheduler can run.
- Team workflow tooling: the `slice-screen` skill (tied to Teamku's mockups and screen codes), the issue-ticket cycle, `issue-status.sh`, `pr-evidence.sh`, the `review-pr` skill. Bring them back when prototypes run through the same workflow.
- Teamku's zustand notification store: replaced by sonner.

## Deferred (ideas for improving the skeleton)

Each item is a known ceiling, not a bug. Pick one up when a prototype hits it.

- **Users in several tenants:** a `memberships` table instead of a tenant-scoped `User` with a globally unique email.
- **Row-level security** as a second tenancy layer under the ORM filter.
- **Migrations as a release step** once an app runs more than one API replica (`CMD` migrates on start today).
- **Pagination:** audit log returns the newest 200; items return all rows.
- **i18n:** UI copy is Indonesian literals.
- **Commit message enforcement** (commitlint or a PR-title check); only documented today.
- **Compound module names in `just new-module`** (`work_order`); single lowercase words only today.
- **Email provider:** Resend only, besides console. SMTP would cover more hosts.
- **Dark mode switch:** the tokens exist, there is no toggle.
- **Narrower cache invalidation** (`meta.invalidates` per mutation) if invalidate-all ever costs too much.

## Backport to Teamku

Tracked as issues in `Movon-Product-House/teamku`:
1. hash session tokens;
2. no demo seed in production;
3. readiness checks the database;
4. demo accounts out of the production bundle;
5. ~~runtime `/api` proxy in `proxy.ts` when Teamku moves to Next 16~~: not backported (Teamku #63). The skeleton reverted it too (see Revisions).

Not proposed for backport: dropping Teamku's `/app` prefix. It changes every bookmarked and emailed URL in a live product, and Teamku's positive matcher is sound as long as signed-in pages stay under `/app`.

## Revisions after the first release

- **2026-10-25, demo password** (`521c383`): `Demo1234` became `Demo@123!`, because Chrome flagged the old one as a breached password on the login page.
- **2026-10-25, route groups** (`8498cc7`):
  - The `/app` prefix was carried over from Teamku without a reason to keep it: the skeleton has no public landing page at `/` for it to separate from.
  - Pages now live in `app/(dashboard)/` (signed in, shell layout) and `app/(auth)/`. The group is named `(dashboard)` rather than `(app)`, which read as `app/(app)/` next to Next's own `app/` folder.
  - `proxy.ts` sends `/` to `HOME` with a real 307; a page at `/` would redirect client-side with a 200 once prerendered.
  - Reasoning in ADR 0001.
- **2026-10-26, mise** (`0f26e84`):
  - `mise.toml` pins `node = "24"`, `uv = "0.13.3"` and `just = "1"`, so `mise install` gives the versions CI and the Docker image use.
  - Python is deliberately not in it: uv installs 3.14 from `apps/api/.python-version`, and two sources for one version would drift.
  - A repo created from the template needs `mise trust` once.
  - The uv version is now pinned in four places: `mise.toml`, `apps/api/Dockerfile`, `.github/workflows/api.yml` and the `uv_build` range in `pyproject.toml`. Comments next to each pin list the others.
- **2026-10-26, `/api` back to `rewrites()`**:
  - Teamku closed backport 5 as not planned (Teamku #63). The reasons: `rewrites()` is Next's default, Teamku's production routes `/api/v1` at Traefik so the Next proxy is skipped there, and the runtime proxy has costs.
  - Checked in Next 16.4.3:
    - the runtime proxy sends the internal API URL to the browser in `x-middleware-rewrite`;
    - on Vercel, every `/api` call invokes a function.
    - The 10MB body cap and the hop through Next apply to `rewrites()` as well, so they were not reasons.
  - `next.config.ts` now rewrites `/api/*` to `API_ORIGIN`. A production build fails without `API_ORIGIN` on any host; the check lives in `next.config.ts`, not in a guard script. The value is normalised with `new URL().origin`. The web Dockerfile takes it as a build arg, compose passes it under `build.args`, and CI builds with a dummy value.
  - `proxy.ts` keeps only the page guard, and its matcher excludes `api/`.
  - README documents routing `/api` at Traefik on Dokploy.
  - Reasoning in ADR 0001.

## Build log

Phases, each ending green on `just check` with one Conventional Commit:
1. bootstrap;
2. API core;
3. API modules;
4. API tests and tooling;
5. web foundation;
6. web features;
7. images and CI;
8. docs and `just new-module`;
9. end-to-end verification and template.

`git log` holds the details: each commit body states its decisions.
