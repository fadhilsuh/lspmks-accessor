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

- Open http://localhost:3000 and sign in with one of the demo accounts the login page lists: `owner@demo.test`, `admin@demo.test` or `member@demo.test`, password `Demo@123!`.
- Invite and password-reset emails are printed in the `just dev` output (the API log), links included.
- API docs are at http://localhost:8000/docs.

## 2. Find your way around

| You want to… | Look at |
|---|---|
| Know the rules before changing the API | `apps/api/AGENTS.md` |
| Know the rules before changing the web app | `apps/web/AGENTS.md` |
| Know why things are the way they are | `docs/adr/` |
| Know what came from Teamku, what was left out, what was deferred | `docs/plans/2026-10-25-001-skeleton-from-teamku-plan.md` |
| Copy a working domain | `apps/api/src/app/modules/items/` and `apps/web/src/features/items/` |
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

## 3. Build your first domain

The example below builds `projects` with an extra due date. Swap in your own names.

**Scaffold.** `just new-module` copies the `items` example into a new domain, on both sides:

```bash
just new-module project            # plural defaults to singular + "s"; pass it when it doesn't: just new-module category categories
```

Names are one lowercase word. Rename by hand for compound names like `work_order`.

**Shape the model.** Edit `apps/api/src/app/modules/projects/models.py`, then mirror each field in `schemas.py`: `ProjectIn` (create), `ProjectUpdateIn` (partial update, every field optional) and `ProjectOut` (response).

```python
# models.py
from datetime import date, datetime
...
due_on: Mapped[date | None]

# schemas.py
from datetime import date, datetime
...
class ProjectIn(BaseModel):
    ...
    due_on: date | None = None

class ProjectUpdateIn(BaseModel):
    ...
    due_on: date | None = None

class ProjectOut(BaseModel):
    ...
    due_on: date | None
```

`update_project` in `service.py` skips `null` values, so a PATCH can never empty a required field. A nullable field the user may clear needs its `null` let through:

```python
for field, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
    setattr(project, field, value)
if "due_on" in payload.model_fields_set:  # an explicit null clears it
    project.due_on = payload.due_on
```

Business rules that need no database (permissions, calculations) go in `rules.py`, with unit tests.

**Register the router** in `apps/api/src/app/main.py`, one import and one entry in the router tuple:

```python
from app.modules.projects.router import router as projects_router
...
for router in (audit_router, auth_router, items_router, members_router, projects_router):
```

**Migrate.** Alembic finds the new model by itself:

```bash
just migrate                 # bring the database to the current head first
just revision "projects"     # autogenerate; review the file in apps/api/alembic/versions/
just migrate
```

Read the revision before applying it. Autogenerate does not see CHECK changes on existing tables (see "Schema and migrations" in `apps/api/AGENTS.md`).

**Regenerate the client:**

```bash
just gen                     # openapi.json + apps/web/src/shared/api/generated/
```

**Fix what TypeScript points at.** Run `just check` (or `npx tsc --noEmit` in `apps/web`) and follow every error. A new required response field shows up first in the feature's test fixture (`projects.test.ts` builds a full `ProjectOut`): add `due_on: null` there.

**Use the field in the UI.** In `components/project-dialog.tsx`, add the state, send it with the save, and render a labelled input:

```tsx
const [dueOn, setDueOn] = useState(project?.due_on ?? "");
const data = { title: trimmed, notes: notes.trim(), status, due_on: dueOn || null };

<Field>
  <FieldLabel htmlFor="project-due-on">Tenggat</FieldLabel>
  <Input id="project-due-on" type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} />
</Field>
```

**Rewrite the user-facing text.** The copy replaced the word "Item" everywhere, Indonesian copy included. "Project ditambahkan" has to become "Proyek ditambahkan". Check `types.ts` (status labels), the page header, the dialogs and the toasts.

**Add it to the navigation** in `apps/web/src/features/shell/nav.ts`:

```ts
{ href: "/projects", label: "Proyek", icon: FolderKanban },
```

Icons come from [lucide](https://lucide.dev/icons/).

**Check, then commit:**

```bash
just check
git add -A && git commit    # Conventional Commit with a body, e.g. "feat: add projects"
```

## 4. Remove the `items` example

Do this after your last `just new-module`: the scaffold copies `items`, so it stops working once `items` is gone. To scaffold again later, copy one of your own modules by hand.

1. Delete the four `items` paths:

   ```bash
   rm -r apps/api/src/app/modules/items apps/api/tests/test_items.py \
     apps/web/src/features/items "apps/web/src/app/(dashboard)/items"
   ```

2. Remove `items_router` from `apps/api/src/app/main.py`.
3. Point the demo data at your domain in `apps/api/src/app/seed.py`, replacing `Item` and `ITEMS`.
4. In the web app:
   - set `HOME` in `apps/web/src/shared/lib/routes.ts` to your page (where `/` and login land);
   - remove the `Item` entry from `nav.ts`.
5. Drop the table, then regenerate the client:

   ```bash
   just revision "drop items" && just migrate
   just gen
   ```

6. Run `just check`.
7. Update the docs that name `items` as the reference pattern (`apps/*/AGENTS.md`, `GLOSSARY.md`, `docs/getting-started.md`) to name your module instead.

A database that already has demo data keeps the old rows: the seed only runs on an empty database. To start over, run `docker compose down -v` and then `just setup`.

## 5. Make it yours

- Fill in `PRODUCT.md` (who, which flows, tone) and `GLOSSARY.md`.
- Give it a look: change the tokens in `apps/web/src/app/globals.css` and the font in `apps/web/src/app/layout.tsx`, then write the rules in `DESIGN.md` and check `/design-system`.
- Rename what users see:
  - `metadata.title` in `apps/web/src/app/layout.tsx`;
  - `title` in `apps/api/src/app/main.py`;
  - the demo company in `seed.py`.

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
