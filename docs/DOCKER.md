# Running in Docker

An alternative to the systemd setup in `DEPLOYMENT.md`. Everything else there
(the database, Microsoft sign-in, the HubSpot token, nginx and HTTPS) is
unchanged.

## Secrets

Same file as the systemd setup: `/etc/studybuilder.env`, owned by root, mode
600. It holds `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_URL`, the
`AUTH_MICROSOFT_ENTRA_ID_*` values and `HUBSPOT_PRIVATE_APP_TOKEN`. None of
them goes into the image; `.dockerignore` keeps `.env` files out of the build.

## First start

```bash
docker compose pull
```

```bash
docker compose up -d
```

The app creates and updates the database tables itself as it starts. Then,
once, create the allowed users:

```bash
docker compose run --rm migrate npm run db:seed
```

## Updating

Updates can run by themselves: see `docs/AUTO_UPDATE.md`. By hand:

```bash
git pull
```

```bash
docker compose pull
```

```bash
docker compose up -d
```

Then check the version in the page footer against `CHANGELOG.md`.

## Notes

- The app listens on `127.0.0.1:3000` only; nginx proxies to it as in
  `DEPLOYMENT.md`. Don't change the port mapping to `3000:3000`, which would
  expose it without HTTPS.
- The container runs as the unprivileged `node` user and has a health check
  on `/api/health` (it reports unhealthy if Postgres is unreachable).
- Two images: `mtg-quote-builder` (the app, about 430 MB) and
  `mtg-quote-builder-tools` (Prisma CLI for migrations and the seed).
- Logs: `docker compose logs -f app`.
