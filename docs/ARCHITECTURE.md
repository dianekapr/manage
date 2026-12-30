# Architecture

Status: Phases 0 and 1 built (2026-12-30). Sales, finance and analytics are still design only.

## Overview

A modular monolith in one npm workspaces repository, served on one domain.

```
Browser ─HTTPS─> Caddy ─┬─ /      ─> web  (Next.js, App Router)
                        └─ /api/* ─> api  (Express) ─> PostgreSQL
                                                  └─> image volume
                        redis: runs, but nothing depends on it
```

The API owns all business logic and database access. The web app never imports Prisma and contains no financial formulas.

## Layout

```
apps/web/          app/ components/ lib/ styles/
apps/api/src/      modules/<domain>/{routes,controller,service,validation}.js
                   middleware/ services/ utils/
prisma/            schema.prisma, migrations/
prisma.config.ts
storage/photocard-images/    (development only; a volume in production)
docs/  e2e/  scripts/ (backup, later)
docker-compose.yml  docker-compose.dev.yml  Dockerfile  Caddyfile  .env.example
```

Modules: auth, dashboard, catalog, sourcing, market, purchases, inventory, orders, finance, analytics, settings.

Deviations from the specified layout:

- `prisma.config.ts` sits at the repository root, where Prisma looks by default. Inside `prisma/` every command would need `--config`.
- It is the only TypeScript file; it is tool configuration and follows the Prisma 7 convention.
- `e2e/` and `scripts/` are added for Playwright and backup/restore. Owner setup lives in `apps/api/src/cli/` so it ships in the API image.

## Versions

Checked against the npm registry on 2026-12-29. Exact versions are pinned by the lockfile.

| Package | Version | Note |
|---|---|---|
| Node.js | 24 | installed locally; used in containers |
| Next.js / React | 16.5 / 19.3 | route protection uses `proxy.js` |
| Express | 5.3 | async errors reach the error handler |
| Prisma, @prisma/client, @prisma/adapter-pg | 7.10.1 | **pinned**: npm's latest `prisma` is now 8.x |
| PostgreSQL | 16 | matches the local install |
| Zod | 4 | |
| Tailwind CSS | 4 | |
| React Hook Form / Recharts | 7 / 3 | |
| Vitest / Playwright | 5 / 1.66 | |

Package manager: npm workspaces (pnpm is not installed).

**Prisma client generator:** `prisma-client-js`. Prisma 7's newer `prisma-client` generator emits TypeScript, which would break the JavaScript-only rule. `prisma-client-js` was checked to generate plain JavaScript on 7.10.1. It is the older generator, so a future major upgrade would need to revisit this.

**Audit overrides:** Prisma 7.10.1's CLI depended on vulnerable `effect` and `mysql2` releases (4 high findings). `overrides` in the root `package.json` raise both; `npm audit` then reported 0, and generate, migrate and tests still passed. Remove the overrides once Prisma ships fixed versions.

## API conventions

- Base path `/api`. Success: `{ "data": ..., "meta": { "page", "pageSize", "total" } }`. Error: `{ "error": { "code", "message", "fields" } }`.
- Zod validation on body, query and params. Sorting only on allow-listed fields.
- Services hold the logic and open transactions. State changes lock the affected rows (`SELECT ... FOR UPDATE`) and check the current status.
- Pino structured logs; passwords, cookies and tokens are redacted.
- Important changes write an `AuditLog` row in the same transaction.

## Security

- Argon2id password hashing. Owner is created by an interactive CLI script that refuses to run if a user exists. No default credentials, no registration route.
- Opaque random session token in an HttpOnly, Secure, SameSite=Lax cookie; only its hash is stored. Fixed expiry (default 7 days); logout deletes the session.
- CSRF: per-session token required in a header on every non-GET request, plus an Origin check.
- Login rate limit held in API memory, so Redis is not needed.
- Every route except login and health requires a session. The API check is authoritative; the Next.js redirect is convenience only.
- Helmet headers; PostgreSQL and Redis publish no ports in production.

## Images

1. Receive into memory with a size limit (default 8 MB, configurable); an interrupted upload writes nothing.
2. Decode with `sharp` to verify the real content. Accept JPEG, PNG, WebP.
3. Apply the camera orientation, shrink to at most 3000 px, and re-encode to a UUID filename. This removes EXIF data, including GPS location.
4. Update the database; on failure delete the new file. Delete the old file only after commit.
5. A maintenance script removes orphans left by a crash.

Files are served only through an authenticated route that resolves paths inside the storage root. User filenames are never used.

HEIC is not accepted.

## Deployment

Compose services: `caddy`, `web`, `api`, `postgres`, `redis`, plus a one-shot `migrate` (`prisma migrate deploy`) that must succeed before `api` starts. All long-running services have health checks and restart policies. Volumes: database, images, Caddy data.

Backup: `scripts/backup.sh` writes a `pg_dump` and an image archive with a shared timestamp; `scripts/restore.sh` restores both. Restore is tested into an empty stack. Copies on the same disk do not protect against disk loss, so keep one elsewhere.

## Known warnings

`pg` prints a deprecation warning about concurrent `client.query()` calls during tests. No application code runs queries concurrently inside a transaction; it appears to come from the Prisma adapter and should be rechecked before upgrading to `pg` 9.

The UI uses its own small components rather than shadcn/ui.

## Testing

- Vitest unit tests for the calculator and allocation.
- Vitest service and API tests against a real PostgreSQL test database, since constraints and transactions are part of the behaviour.
- Playwright for the end-to-end flows in the specification.
