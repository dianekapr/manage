# Photocard Shop Manager

Private, single-owner management app for an official photocard resale business.

**Status:** Phase 0 (foundation): login, database schema and deployment. Business modules are not built yet. See [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Requirements

Node.js 24, Docker with Compose.

## Development

```sh
cp .env.example .env      # set a password (openssl rand -hex 24) in all three places
npm install
npm run dev:db            # PostgreSQL on 127.0.0.1:5450, Redis on 6390
npm run db:generate
npm run db:deploy
npm run owner:create      # once; password of at least 12 characters
npm run dev:api           # terminal 1
npm run dev:web           # terminal 2, then open http://localhost:3200
```

To change the schema: `npm run db:migrate`, then `npm run db:generate`.

## Checks

```sh
npm run lint
npm test                  # needs the development database running
npx playwright install chromium   # once
npm run test:e2e          # needs ports 3201 and 4201
```

Tests use `TEST_DATABASE_URL`, which they wipe. Its database name must end in `_test`.

## Production

In `.env` on the server set `POSTGRES_PASSWORD` (hex, so it is safe inside a URL), `SITE_ADDRESS` (your domain) and `APP_ORIGIN` (`https://` plus that domain). Point the domain's DNS at the server and open ports 80 and 443; Caddy obtains the certificate.

```sh
docker compose up -d --build --wait
docker compose run --rm api node apps/api/src/cli/create-owner.js
```

Migrations run automatically before the API starts. With `SITE_ADDRESS=localhost`, Caddy uses a self-signed certificate and the browser will warn.

**Backup and restore are not implemented yet** (planned in step 1.8). Do not enter data you cannot afford to lose before then.
