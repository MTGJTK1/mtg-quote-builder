#!/bin/sh
# Applies pending database migrations, then starts the app (CHANGELOG 1.2.0).
#
# A failed migration stops the container with the error in its log, rather
# than serving new code against an old schema. MIGRATE_ON_START=0 skips the
# step (e.g. to start the app while investigating a migration by hand).
set -e

if [ "${MIGRATE_ON_START:-1}" != "0" ] && [ "$1" = "node" ]; then
  echo "[entrypoint] applying database migrations"
  (cd /migrator && node node_modules/prisma/build/index.js migrate deploy)
fi

exec "$@"
