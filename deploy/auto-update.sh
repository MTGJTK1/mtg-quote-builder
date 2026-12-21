#!/bin/sh
# Pulls the newest image GitHub built from main and, if the app is not
# already running it, restarts the app on it. Run every few minutes by
# deploy/studybuilder-update.timer — or use Arcane instead. See
# docs/AUTO_UPDATE.md.
#
# The app container applies database migrations itself when it starts
# (docker-entrypoint.sh), so this script has no migration step.
set -eu

cd "$(dirname "$0")/.."
APP=ghcr.io/mtgjtk1/mtg-quote-builder:latest

docker compose pull --quiet app
latest=$(docker image inspect -f '{{.Id}}' "$APP")
# Compare with what the app is actually running, not with what was pulled
# last time, so an update that failed to start is tried again.
container=$(docker compose ps -q app || true)
running=$(if [ -n "$container" ]; then docker inspect -f '{{.Image}}' "$container"; fi)

if [ "$latest" = "$running" ]; then
  exit 0
fi

echo "New version found; restarting the app on it (migrations run at start)."
docker compose up -d app
docker image prune -f >/dev/null
echo "Updated."
