# Automatic updates

Once this is set up, a change merged to `main` reaches the live site in about
ten minutes, without anyone logging in to the server:

1. **GitHub** (`.github/workflows/images.yml`) runs the tests and lint on every
   change to `main`. If they pass, it builds the two Docker images and stores
   them, private, in GitHub's container registry (`ghcr.io`). If anything
   fails, no image is published and the server keeps the last good version.
2. **The server** checks every 5 minutes (`deploy/auto-update.sh`, run by a
   systemd timer). When there is a new image it applies the database
   migrations first, then restarts the app on the new version. If a migration
   fails, the old version keeps running and the next check tries again.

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

Each update logs "New version found", the migration output, and "Updated."
A quiet log means nothing has changed.

## Afterwards

- **What still needs the server:** changes to `compose.yaml`, the `deploy/`
  files, nginx or `/etc/studybuilder.env` (a new secret, a renewed token).
  The release notes will say so when it happens; then run `git pull` in
  `/srv/studybuilder` and follow them.
- **Pausing updates:** `sudo systemctl stop studybuilder-update.timer`
  (`start` to resume).
- **Going back to an earlier version:** each image is also tagged with the
  commit it was built from. Stop the timer, set `image:` in `compose.yaml` to
  `ghcr.io/mtgjtk1/mtg-quote-builder:<commit>`, and run
  `sudo docker compose up -d app`. Database migrations are not undone by this;
  ask before rolling back across one.
