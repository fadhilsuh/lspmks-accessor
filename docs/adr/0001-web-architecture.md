# 0001 — Web architecture: feature folders, generated client, same-origin API

- Status: accepted
- Date: 2026-10-25

## Context

This skeleton exists for fast prototypes. It inherits the web architecture that Teamku (a Movon HRIS) settled on after its own migration, minus Teamku's brand, legacy CSS and deploy assumptions. Two goals pull against each other: start a new screen in minutes, and keep the code a second engineer (or an agent) can extend without guessing.

## Decision

- **Feature folders.**
  - `app/` is routing only. `features/<domain>/` holds UI labels (`types.ts`), wrapper hooks (`api.ts`), pure logic with tests, and components. `shared/` holds what is generic.
  - Imports go `app → features → shared`; between features, only `types.ts`.
- **Generated client.**
  - The client comes from `apps/api/openapi.json`: Orval writes fetch functions, TanStack Query hooks and models to `shared/api/generated/`, with `shared/api/client.ts` as the mutator.
  - The generated folder is committed, and CI fails when it drifts from the spec.
  - API data types are never hand-written.
- **Server state in TanStack Query.** Every successful mutation invalidates every query (`MutationCache` in `app/providers.tsx`) instead of per-domain query keys. Client state is `useState` first; no global store is installed.
- **Same-origin API through Next `rewrites()`, routed at the platform in production.**
  - Auth is an HttpOnly session cookie, so the browser must see the web and the API as one origin.
  - `next.config.ts` rewrites `/api/*` to `API_ORIGIN`. This is Next's default way to proxy a backend, and it works on every host. Rewrites are baked in at build, so the Docker image takes `API_ORIGIN` as a build arg, and a production build fails without it on any host.
  - In production, the platform routes `/api` straight to the API (a Traefik path on Dokploy) when it can. The rewrite stays as the fallback, and covers dev, compose and Vercel.
- **Page guard in `src/proxy.ts`.** The proxy redirects every page except `PUBLIC_PAGES` (`shared/lib/routes.ts`) to `/login` when the cookie is missing. This fails closed: a forgotten public page redirects rather than leaks. The API still decides whether the session is valid. Its matcher excludes `/api`.
- **Unprefixed routes in route groups.**
  - Signed-in pages live in `app/(dashboard)/` (`/items`, `/members`) and auth pages in `app/(auth)/`.
  - Teamku put the signed-in area under `/app/*` so a positive matcher could guard it. Without a public landing page at `/`, that prefix only lengthened URLs.
  - A public landing page, if a prototype needs one, joins `PUBLIC_PAGES` or ships as its own site.
- **UI.**
  - shadcn/ui primitives live in `shared/ui/` with shadcn's default tokens and Tailwind v4 (preflight on), plus sonner for toasts.
  - A prototype changes its look by editing the tokens in `app/globals.css` and recording the rules in `DESIGN.md`.
- **Quality.** Biome replaces ESLint and Prettier. Vitest tests the pure logic. Files are kebab-case and at most 600 lines (`scripts/check-file-lines.mjs`).

## Rejected alternatives

- **Runtime `/api` rewrite in `proxy.ts`** (`API_ORIGIN` read per request, so one image serves any backend):
  - Next copies the upstream URL into an `x-middleware-rewrite` response header, which sends the internal API address to every browser. Nothing in Next strips it.
  - On Vercel, every `/api` call would invoke the proxy function, where a `rewrites()` rule is served from the edge.
  - One image for many environments is rarely needed: compose, Dokploy and Vercel all build per environment.
  - It would not avoid the 10MB body cap or the hop through Next: both apply to `rewrites()` too.
- **Platform routing only** (Traefik, `vercel.json`) with no Next proxy: dev and compose would need a reverse proxy of their own, and the skeleton would be tied to one host.
- **Cross-origin API with CORS:** the session cookie would need `SameSite=None` and becomes third-party (blocked by Safari, and broken on preview domains).
- **RSC + server fetches:** the cookie would have to be forwarded to FastAPI from every server component, and the generated hooks are client-side.
- **Teamku's design tokens, custom text scale and `cn` package:** they are Teamku's identity, not a starting point.

## Consequences

- An API change is `just gen`, then fix every `tsc` error it surfaces.
- When `/api` is not routed at the platform, each request takes one extra hop through Next, and Next caps its body at 10MB (`experimental.proxyClientMaxBodySize`). Uploads above that need platform routing.
- Pointing a built image at another backend means a rebuild.
- On Vercel, `proxy.ts` runs per page request (page loads, navigations, prefetches), but not per `/api` call. Exclude prefetches from its matcher (`missing` on the `next-router-prefetch` header) if that cost ever shows up.
- `npx shadcn add` writes `import { cn } from "cn"`; point it back to `@/shared/lib/cn` after each add (`tsc` fails until you do).
