#!/usr/bin/env bash
# Backs up the production database and images to backups/<timestamp>/.
# The API is stopped for a few seconds so both copies match.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

target="${BACKUP_DIR:-backups}/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$target"

docker compose stop api
trap 'docker compose start api' EXIT

docker compose exec -T postgres pg_dump -U photocard -d photocard --format=custom >"$target/database.dump"
docker compose run --rm -T --no-deps api tar -C /data/images -cf - . >"$target/images.tar"

# Fail now, not during a restore, if either file is unreadable.
docker compose exec -T postgres pg_restore --list <"$target/database.dump" >/dev/null
tar -tf "$target/images.tar" >/dev/null

echo "Backup written to $target"
