# AGENTS.md

Prototyping skeleton: a Next.js web app (`apps/web`) and a FastAPI API (`apps/api`) on PostgreSQL, multi-tenant (one company = one tenant). Commands live in the root `justfile` (`just` lists them).

## Conventions

- **Language:** code, comments, config, tests, commit messages and every doc (README, AGENTS.md, ADRs, `docs/`) are in English. User-facing text (UI copy, API error messages, emails) is in Indonesian.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, scope `api`, `web`, `infra`, `docs` or none for cross-cutting work. Every commit has a body: what changed, decisions taken, anything left temporary.
- **Gate:** `just check` before pushing; CI runs the same commands.

## Where things are

- API code rules: `apps/api/AGENTS.md`. Read it before changing `apps/api`.
- Web code rules: `apps/web/AGENTS.md`. Read it before changing `apps/web`.
- Architecture decisions: `docs/adr/`. Where the skeleton came from, what was left out and what was deferred: `docs/plans/2026-10-25-001-skeleton-from-teamku-plan.md` (read it before reshaping the skeleton itself). Domain terms: `GLOSSARY.md`. Product context: `PRODUCT.md`. Visual rules: `DESIGN.md`.
- New domain: `just new-module <name>` copies the `items` example on both sides; delete `items` once your prototype has its own module. The full walkthrough (scaffold to screen, removing `items`, troubleshooting) is `docs/getting-started.md`.

## Claude Code plugins

`.claude/settings.json` registers the team plugins; accept the install prompt on first open (or run `/plugin`).
