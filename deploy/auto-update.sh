#!/bin/sh
# Pulls the newest images GitHub built from main and, only if they changed,
# applies database migrations and restarts the app. Run every few minutes by
# deploy/studybuilder-update.timer. See docs/AUTO_UPDATE.md.
#
# Order matters: migrations run before the new app starts. If a migration
# fails, the script stops, the old app keeps running, and the next run
# tries again (the failure is in journalctl -u studybuilder-update).
set -eu

cd "$(dirname "$0")/.."
APP=ghcr.io/mtgjtk1/mtg-quote-builder:latest

docker compose --profile tools pull --quiet
latest=$(docker image inspect -f '{{.Id}}' "$APP")
# Compare with what the app is actually running, not with what was pulled
# last time: after a failed migration the next run must try again.
container=$(docker compose ps -q app || true)
running=$(if [ -n "$container" ]; then docker inspect -f '{{.Image}}' "$container"; fi)

if [ "$latest" = "$running" ]; then
  exit 0
fi

echo "New version found; applying database migrations."
docker compose run --rm migrate
echo "Restarting the app on the new version."
docker compose up -d app
docker image prune -f >/dev/null
echo "Updated."
