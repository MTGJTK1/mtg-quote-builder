# Quote builder: today's update and automatic updates

**For:** Marius  **From:** John  **Date:** December 20, 2026

## Summary

The quote builder has a batch of new features on GitHub's `main` branch
(details at the end). They are not on the live site yet.

This is also a chance to set the server up to **update itself** from `main`,
so future improvements go live without you logging in each time. It's a
one-time setup of about 15 minutes. The last step installs today's update,
database change included.

Full reference: `docs/AUTO_UPDATE.md` in the repository.

## How it works

1. Whenever `main` changes, GitHub runs the tests. If they pass, it builds the
   app's two Docker images and stores them privately in GitHub's container
   registry (`ghcr.io/mtgjtk1/mtg-quote-builder` and `…-tools`). The first
   build has already run and passed. If a test fails, nothing is published.
2. A systemd timer on the server checks every 5 minutes
   (`deploy/auto-update.sh`). When a new image exists, it applies the
   database migrations first, then restarts the app. If a migration fails,
   the old version keeps running and the next check tries again.

## Before you start: two questions

- **Is the site running in Docker?** This setup assumes the Docker setup in
  `docs/DOCKER.md`, with the repository at `/srv/studybuilder` and secrets in
  `/etc/studybuilder.env`. If you installed it as a plain Node/systemd service
  (`docs/DEPLOYMENT.md`), switch to Docker first: stop and disable that
  service, then follow `docs/DOCKER.md` (same env file, same nginx).
- **Did you add a password prompt in nginx?** From outside, every page of
  quotes.mtgroupbio.com, including `/api/health`, answers
  "401 Authorization Required" from nginx. If that's deliberate, fine. If
  not, please remove it; the app already requires a Microsoft sign-in.

## One-time setup

### 1. Create a read-only token for the images

The images are private. On GitHub, under your own account, go to **Settings →
Developer settings → Personal access tokens → Tokens (classic) → Generate new
token**.

- Tick only **`read:packages`**.
- Set an expiry and note the date. Automatic updates stop when it expires,
  until it's renewed; the site keeps running.

On the server, sign Docker in to the registry. Enter your GitHub username,
and paste the token as the password:

```
sudo docker login ghcr.io
```

Keep the token only on the server. Don't email it or put it in the
repository or the env file.

### 2. Get the new files and check a pull works

```
cd /srv/studybuilder
sudo git checkout main
sudo git pull
sudo docker compose --profile tools pull
```

If the pull says **denied**, tell John. He'll give your GitHub account read
access to the two packages, under the repository's **Packages → Package
settings → Manage access**.

### 3. Install today's update

```
sudo /srv/studybuilder/deploy/auto-update.sh
```

It should print "New version found", the migration output, and "Updated."
Today's update adds columns to one database table.

### 4. Turn on the 5-minute check

```
sudo cp /srv/studybuilder/deploy/studybuilder-update.service /srv/studybuilder/deploy/studybuilder-update.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now studybuilder-update.timer
```

### 5. Check it

```
systemctl list-timers studybuilder-update.timer
journalctl -u studybuilder-update -n 50
curl http://127.0.0.1:3000/api/health
```

The health check should return `"status":"ok"`.

## Afterwards

- **Nothing to do for normal updates.** They arrive within about 10 minutes
  of a change reaching `main`.
- **Still needs you:** changes to `compose.yaml`, the `deploy/` files, nginx,
  or `/etc/studybuilder.env` (a new secret, a renewed token). John will flag
  these when they come up.
- **Pause updates:**
  `sudo systemctl stop studybuilder-update.timer` (`start` to resume).
- **Roll back:** every image is also tagged with its commit. See
  "Going back to an earlier version" in `docs/AUTO_UPDATE.md`.
- **Logs:** `journalctl -u studybuilder-update` for updates;
  `docker compose logs -f app` for the app.

## What's in today's update

- Biospecimens can differ per timepoint, and the quote prints one bullet per
  timepoint.
- Price lines can price one timepoint, and there's a "timepoint" unit for
  shipping per subject per timepoint.
- Internal costs per price line: site cost, shipping as $ per aliquot ×
  aliquots, and a note. These never appear on the sponsor quote.
- Two downloads: the sponsor quote, and an internal draft with the costs and
  notes in red. Both can be downloaded from the form without saving.
- An MSA reference. When it's filled in, the quote cites the agreement and
  the Terms & Conditions page is left off.
- The pricing block in the Word file no longer splits across pages.
