# Automatic updates

Once this is set up, a change merged to `main` reaches the live site in about
ten minutes, without anyone logging in to the server:

1. **GitHub** (`.github/workflows/images.yml`) runs the tests and lint on every
   change to `main`. If they pass, it builds the two Docker images and stores
   them, private, in GitHub's container registry (`ghcr.io`). If anything
   fails, no image is published and the server keeps the last good version.
2. **The server** pulls the new image and redeploys the app: with Arcane, or
   with the timer below that checks every 5 minutes (`deploy/auto-update.sh`).
   Either way works, because the app container applies any database
   migrations itself as it starts (since 1.2.0). If a migration fails, the
   container stops with the error in its log (`docker compose logs app`)
   rather than running new code against an old database.

**Which version is running:** the footer of every page and `/api/health`
show it, e.g. `v1.2.0 · build 14 · 22fbf29`. What each version contains, and
anything the deployer must do, is in `CHANGELOG.md`. Images are tagged
`latest`, with the version (`:1.2.0`) and with the commit.

**Using Arcane instead of the timer:** point Arcane at
`ghcr.io/mtgjtk1/mtg-quote-builder:latest` (or the compose project in
`/srv/studybuilder`) with the registry login from step 1, and let it pull and
redeploy. Skip step 3's timer in that case — don't run both.

Builds use GitHub Actions minutes from the account that owns the repository
(free plans include a monthly allowance for private repositories; one build
takes several minutes).

Assumes the Docker setup in `docs/DOCKER.md`, with the repository cloned at
`/srv/studybuilder` and the secrets in `/etc/studybuilder.env`. If the site
runs as a plain Node service instead (`docs/DEPLOYMENT.md`), switch it to
Docker first: stop and disable that service, then follow `docs/DOCKER.md`.

## One-time setup (Marius)

### 1. A token so the server can pull the images

The images are private. On GitHub, under your own account: **Settings →
Developer settings → Personal access tokens → Tokens (classic) → Generate new
token**. Tick only **`read:packages`**. Set an expiry and note the date:
updates stop when it expires, until it's renewed (the site keeps running).

On the server, sign Docker in to the registry with it. Enter your GitHub
username, and paste the token when asked for the password:

```bash
sudo docker login ghcr.io
```

Keep the token only there (Docker stores it in root's config). Don't put it
in the repository, the env file, email or chat.

### 2. Check that a pull works

The first image appears after the first change to `main` that includes this
setup; its progress shows on the repository's **Actions** tab.

```bash
cd /srv/studybuilder && sudo git pull && sudo docker compose --profile tools pull
```

If this says **denied**, John opens the package on GitHub (repository page →
**Packages** → `mtg-quote-builder`) → **Package settings → Manage access**
and adds your account with read access. Same for `mtg-quote-builder-tools`.

### 3. Switch the app to the pulled image and turn on the timer

```bash
sudo /srv/studybuilder/deploy/auto-update.sh
```

```bash
sudo cp /srv/studybuilder/deploy/studybuilder-update.service /srv/studybuilder/deploy/studybuilder-update.timer /etc/systemd/system/
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now studybuilder-update.timer
```

### 4. Check it

```bash
systemctl list-timers studybuilder-update.timer
```

```bash
journalctl -u studybuilder-update -n 50
```

Each update logs "New version found" and "Updated."; the migrations show in
`docker compose logs app`. A quiet log means nothing has changed. Then check
the version in the page footer.

## Afterwards

- **What still needs the server:** changes to `compose.yaml`, the `deploy/`
  files, nginx or `/etc/studybuilder.env` (a new secret, a renewed token).
  The release notes will say so when it happens; then run `git pull` in
  `/srv/studybuilder` and follow them.
- **Pausing updates:** `sudo systemctl stop studybuilder-update.timer`
  (`start` to resume).
- **Going back to an earlier version:** each image is also tagged with its
  version and its commit. Stop the timer (or Arcane's updates), set `image:`
  in `compose.yaml` to `ghcr.io/mtgjtk1/mtg-quote-builder:<version>`, and run
  `sudo docker compose up -d app`. Database migrations are not undone by this;
  ask before rolling back across one.
