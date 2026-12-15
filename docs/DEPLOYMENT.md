# Hosting the study builder on MT Group's own server

MT Group controls DNS for `mtgroupbio.com` and runs nginx with PHP. That is
enough — nginx sits in front of the quote builder, the PHP site is untouched,
and nothing moves to a third party.

Written for whoever administers the web server.

Prefer containers? `docs/DOCKER.md` runs the same app in Docker instead of
the Node install and systemd unit below; DNS, nginx, TLS and the env file are
unchanged.

## The shape of it

The quote builder is a Node application, not PHP, so it cannot be dropped into
a folder alongside the existing site. It runs as its own service on a local
port, and nginx forwards traffic to it:

    studybuilderbd.mtgroupbio.com  →  nginx (443, TLS)  →  127.0.0.1:3000  →  Next.js
    www.mtgroupbio.com     →  nginx (443, TLS)  →  PHP-FPM  (unchanged)

One nginx server block, one systemd service, one DNS record. The existing site's
configuration is not modified.

## What the server needs

| | |
|---|---|
| **Node.js** | 20 or newer (built and tested on 22). |
| **A process manager** | systemd is already there; no need for pm2. |
| **Outbound HTTPS** | to Neon (the database) and to HubSpot's API. |
| **Nothing else** | no PHP changes, no new database on the box — Neon is hosted. |

If Node is not installed, install from NodeSource or `nvm`; it does not conflict
with PHP.

## DNS

One record, pointing the subdomain at the same server that already serves the
site:

    studybuilderbd  A    <the server's public IP>

`www` and `studybuilderbd` can share one IP; nginx tells them apart by hostname.

## nginx

A separate server block, so the existing site's config is never edited:

```nginx
server {
    listen 443 ssl http2;
    server_name studybuilderbd.mtgroupbio.com;

    ssl_certificate     /etc/letsencrypt/live/studybuilderbd.mtgroupbio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/studybuilderbd.mtgroupbio.com/privkey.pem;

    # Word documents are generated on the fly and can take a moment.
    proxy_read_timeout 120s;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        'upgrade';
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

server {
    listen 80;
    server_name studybuilderbd.mtgroupbio.com;
    return 301 https://$host$request_uri;
}
```

Certificate: `certbot --nginx -d studybuilderbd.mtgroupbio.com`. It renews itself.

## Running the app

```ini
# /etc/systemd/system/studybuilder.service
[Unit]
Description=MT Group Study Builder
After=network.target

[Service]
Type=simple
User=studybuilder
WorkingDirectory=/srv/studybuilder
EnvironmentFile=/etc/studybuilder.env
ExecStart=/usr/bin/node node_modules/.bin/next start -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

`-H 127.0.0.1` matters: `next start` otherwise listens on every interface,
and port 3000 would be reachable without TLS, around nginx.

Deploying a new version:

```bash
cd /srv/studybuilder
git pull
npm ci --include=dev   # build tools are dev dependencies; runs prisma generate
npm run db:deploy      # applies any new migrations
npm run build
sudo systemctl restart studybuilder
```

## Secrets

`/etc/studybuilder.env`, owned by root, mode `600` — never in the repository:

    DATABASE_URL=postgresql://...-pooler...   # pooled, for the app
    DIRECT_URL=postgresql://...               # unpooled, for migrations only
    HUBSPOT_PRIVATE_APP_TOKEN=pat-na1-...     # read-only; the deal lookup is hidden without it
    AUTH_MICROSOFT_ENTRA_ID_ID=...            # Entra app registration (checklist §3)
    AUTH_MICROSOFT_ENTRA_ID_SECRET=...
    AUTH_MICROSOFT_ENTRA_ID_ISSUER=https://login.microsoftonline.com/<tenant-id>/v2.0
    AUTH_SECRET=...                           # openssl rand -base64 32
    AUTH_URL=https://studybuilderbd.mtgroupbio.com

The step-by-step for getting each value is
`docs/handoff/LAUNCH_CHECKLIST_John_and_Marius.md`.

Two database URLs is not a mistake. Migrations against a transaction-mode pooler
fail on lock acquisition, sometimes only under load, so `prisma7.config.ts`
prefers `DIRECT_URL`.

## Before it goes live

Sign-in is built: Microsoft 365 work accounts (Entra ID), and only people in
the `User` table get in — run `npm run db:seed` once on a fresh database. The
development sign-in form is disabled whenever `NODE_ENV=production` or Entra
is configured. Still add the DNS record **last**, after a test sign-in works
on the server: the internal views carry pricing history and price notes.

Nothing extra is needed on the server for Word downloads — the .docx is built
in Node. (LibreOffice is only for checking formatting during development.)

## The alternative, for the record

Vercel would host it with a DNS record and no server administration at all, and
is free at this scale. Self-hosting is still the better fit here: MT Group
already runs the infrastructure, the data is commercially sensitive, and there
is no third party to add to a security review. Worth revisiting only if keeping
Node patched on that box turns out to be a chore.
