# Photocard Shop Manager

Private, single-owner management app for an official photocard resale business.

**Status:** Phases 0 to 2: catalog, market research, sourcing, purchases, inventory with images, sales orders, expenses, profit figures, dashboard, CSV export and backups. Market analytics is not built yet. See [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Requirements

Node.js 24, Docker with Compose.

## Development

```sh
cp .env.example .env      # set a password (openssl rand -hex 24) in all three places
npm install
npm run dev:db            # PostgreSQL on 127.0.0.1:5450, Redis on 6390
npm run db:generate
npm run db:deploy
npm run owner:create      # optional locally: the login page offers account creation while none exists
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

## Using it

1. **Catalog → Members, units and eras:** add these first.
2. **Catalog:** add card designs; open one to record market observations.
3. **Sourcing Research:** evaluate a seller's offer, then "Record purchase".
4. **Purchases:** mark as ordered, then receive cards as they arrive.
5. **Inventory:** inspect each card, add photos, set a listing price.

## Backup and restore (production)

Run on the server, from the project folder:

```sh
scripts/backup.sh                                  # writes backups/<timestamp>/
scripts/restore.sh backups/<timestamp> --yes       # REPLACES current data
```

The API is offline for a few seconds during a backup. A restore loads into a side database first, so an unreadable backup leaves current data alone. Schedule the backup (for example with cron) and copy the folder to another machine; it contains all business records.

To remove image files left behind by a crash:

```sh
docker compose exec api node apps/api/src/cli/sweep-images.js
```
