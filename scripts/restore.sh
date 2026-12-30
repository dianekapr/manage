#!/usr/bin/env bash
# Replaces the production database and images with a backup.
# Usage: scripts/restore.sh backups/<timestamp> --yes
set -euo pipefail
source_dir="${1:-}"
if [[ ! -f "$source_dir/database.dump" || ! -f "$source_dir/images.tar" || "${2:-}" != "--yes" ]]; then
  echo "Usage: scripts/restore.sh <backup folder> --yes" >&2
  echo "This REPLACES the current database and images." >&2
  exit 1
fi
source_dir="$(cd "$source_dir" && pwd)"
cd "$(dirname "$0")/.."
tar -tf "$source_dir/images.tar" >/dev/null

pg() { docker compose exec -T postgres "$@"; }

docker compose up -d --wait postgres
# Load into a side database first; current data is untouched if this fails.
pg dropdb -U photocard --if-exists --force photocard_restore
pg createdb -U photocard photocard_restore
pg pg_restore -U photocard -d photocard_restore --no-owner --exit-on-error <"$source_dir/database.dump"

docker compose stop api
pg dropdb -U photocard --force photocard
pg psql -U photocard -d postgres -q -c 'ALTER DATABASE photocard_restore RENAME TO photocard'

docker compose run --rm -T --no-deps api \
  sh -c 'find /data/images -mindepth 1 -delete && tar -C /data/images -xf -' <"$source_dir/images.tar"

docker compose up -d --wait
echo "Restore complete"
