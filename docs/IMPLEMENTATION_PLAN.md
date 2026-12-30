# Implementation Plan

Each step ends with lint, relevant tests, updated docs and a list of changed files, then a review before the next. No Git write operations.

## Phase 0 — Foundation (done 2026-12-29)

| Step | Work | Done when |
|---|---|---|
| 0.1 | Workspaces, lint, `.gitignore`, `.env.example`, `prisma.config.ts` | install and lint pass |
| 0.2 | Compose for development (PostgreSQL, Redis), first migration with raw constraints | migration applies to an empty database; constraint tests pass |
| 0.3 | API skeleton: errors, logging, validation, health | API tests pass |
| 0.4 | Auth: owner script, sessions, CSRF, rate limit, login page, route protection | auth tests and login e2e pass |
| 0.5 | Production Dockerfiles, Compose, Caddy | stack starts healthy locally; only Caddy is exposed |

Deployment is built early so problems show up before there is much to debug.

## Phase 1 — Operations (done 2026-12-30)

| Step | Work |
|---|---|
| 1.1 | Financial calculator and allocation, tests first |
| 1.2 | UI foundation: theme, layout, navigation, table, form, currency, badge, empty state |
| 1.3 | Catalog (members, units, eras, variants) |
| 1.4 | Settings (fee presets moved to phase 2), market observations, sourcing with calculator |
| 1.5 | Purchases and receiving |
| 1.6 | Inventory, inspection, image upload |
| 1.7 | Dashboard (inventory and purchasing figures), CSV export |
| 1.8 | Backup and restore scripts, restore tested |

Backup moves up from phase 3: it should exist before real data is entered.

## Phase 2 — Sales and finance (done 2026-12-30)

Orders and state transitions; completion snapshots; refunds; payout status; fee presets; expenses; finance dashboard; aging. Ends with the full end-to-end flow from the specification.

## Phase 3 — Analytics and refinement

Market history chart, member and era performance, sell-through, sourcing conversion, UX and mobile pass.

## Needed before phase 1.1

The six defaults in [BUSINESS_RULES.md](BUSINESS_RULES.md) were approved on 2026-12-30.
