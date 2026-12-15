# MT Group Quote Builder — overview for Marius

*Written 2026-12-11 for the person hosting and maintaining it. No secrets in
this file. Questions about decisions go to John.*

## 1. What it is

An internal web app the sales reps (John, Heather, Josh, Karen) use to write
sponsor quotes. Until now these were hand-typed Word documents. The rep fills
in a structured form: sponsor, cohorts, biospecimens, clinical data, timeline,
shipping and price lines. The app then:

- produces the sponsor-facing quote as a **Word (.docx) download** in MT
  Group's existing format;
- keeps every quote in a **register** (a database), so earlier quotes can be
  searched and reused;
- shows reps **internal price history** while pricing: what this contact, this
  sponsor and other sponsors were quoted for the same kind of study. This
  history never appears in the sponsor's document.
- looks up the **HubSpot deal** to fill in sponsor and contact details. This is
  read-only; nothing is written back to HubSpot.

Expected load is tiny: 4–6 users, a few dozen quotes a month. No uploads, no
email sending, no background jobs.

## 2. Status

| | |
|---|---|
| Code | Built and tested on a development machine. Ready to install. |
| Database | Created on Neon (hosted Postgres). Empty; tables are created by the first migration. |
| Hosting | **Not started — this is where you come in.** |
| Microsoft sign-in | Code done. Needs an app registration in our Microsoft 365 (Entra ID). |
| HubSpot | Code done. Needs a read-only token; the lookup stays hidden until one is set. |
| Real users | None yet. John goes first, then the reps. |

## 3. Systems involved

| System | What it's for | Who holds the keys | What you do with it |
|---|---|---|---|
| **Our server** | Runs the app (Node.js) behind nginx at `studybuilderbd.mtgroupbio.com` | You | Install, run as a systemd service, TLS, DNS record |
| **GitHub** — `MTGJTK1/mtg-quote-builder` (private) | The source code | John (you've been invited) | Pull the code onto the server |
| **Neon** (neon.tech) | Postgres database: quotes, price lines, the user list | John | Nothing in the console; the two connection strings go in the env file |
| **Microsoft Entra ID** (our Microsoft 365) | Staff sign-in with work accounts | M365 admin | Create one app registration (checklist §3) |
| **HubSpot** (portal 7423331) | Read deals, contacts and companies to pre-fill quotes | John's HubSpot login | Upload a small app definition with John, then copy its token (checklist §2) |

Outbound HTTPS from the server: to Neon, to `login.microsoftonline.com`, and to
`api.hubapi.com`. Inbound: 443 via nginx only.

## 4. How it fits together

```
browser ──443──> nginx (TLS, studybuilderbd.mtgroupbio.com)
                   │
                   └──> 127.0.0.1:3000  Next.js (node, systemd "studybuilder")
                              │   ├── Postgres on Neon (TLS, verify-full)
                              │   ├── Microsoft Entra ID (sign-in, OAuth)
                              │   └── HubSpot API (read-only, server-side token)
```

**Stack.** Node.js 20+ (tested on 22). Next.js 16 (React, server-rendered).
Prisma 7 talks to Postgres. Auth.js v5 handles sign-in. The `docx` library
builds the Word files in Node, so nothing like LibreOffice is needed on the
server. Versions are pinned exactly in `package.json`.

**Where things live in the repo.**

| Path | What |
|---|---|
| `app/` | Pages and API routes (`app/api/…`) |
| `components/` | Form sections and UI |
| `lib/` | Business logic: pricing, document wording, Word generation, HubSpot |
| `prisma/schema.prisma`, `prisma/migrations/` | Database tables and their migrations |
| `prisma/seed.ts` | The list of people allowed to sign in |
| `auth.ts`, `proxy.ts` | Sign-in and the "must be signed in" gate on every page and API |
| `docs/DEPLOYMENT.md` | **Server setup: nginx, systemd, deploy steps** |
| `docs/DOCKER.md`, `Dockerfile`, `compose.yaml` | **The Docker alternative to the systemd setup** |
| `docs/handoff/LAUNCH_CHECKLIST_John_and_Marius.md` | **The launch, step by step** |

The working branch is `claude/elegant-thompson-qsvevp`. It hasn't been merged
to `main` yet, so deploy from that branch for now.

## 5. Security model

- **Every page and API needs a signed-in user.** The only exceptions are the
  sign-in pages and `GET /api/health`.
- **Sign-in is Microsoft work accounts only**, restricted to our tenant. A
  valid Microsoft login still isn't enough: the email must also be in the
  app's `User` table. Today that's John, Heather, Josh and Karen. Anyone else
  sees "That account doesn't have access". Sessions last 12 hours.
- **The development sign-in is off in production.** Developers have a
  password-less form, but it is only active when `NODE_ENV` isn't
  `production` and Microsoft isn't configured. `next start` runs in
  production mode, so it never appears on the server. If Microsoft isn't
  configured in production, nobody can sign in; it doesn't fall back to
  anything.
- **Secrets live only in `/etc/studybuilder.env`** (root-owned, mode 600).
  John will hand them over in person; they're never emailed and never
  committed.
- **The HubSpot token is read-only** and only ever used server-side; it never
  reaches the browser.
- **Internal data stays internal.** Price history and internal fields appear
  only in the app's own screens, never in the Word document or the "sponsor
  view".
- **The app listens on 127.0.0.1:3000 only** (`-H 127.0.0.1` in the systemd
  unit), so it can't be reached around nginx.
- **Add the DNS record last**, after a test sign-in works on the server.

## 6. What you need to do

The steps are in **`docs/handoff/LAUNCH_CHECKLIST_John_and_Marius.md`**, and
the server specifics (nginx block, systemd unit, deploy commands) are in
**`docs/DEPLOYMENT.md`**.

**Docker or not, your choice.** The app also comes as a Docker container
(`docs/DOCKER.md`). It replaces the Node install, the build and the systemd
unit in step 3 with four `docker compose` commands. The secrets file, nginx,
certbot and DNS stay the same. It was built and tested on the official
`node:22-bookworm-slim` image. Use one approach, not both.

In short:

1. **HubSpot token (§2), with John, about 15 minutes.** Install the HubSpot
   CLI on any machine. John logs in. You run `hs project upload` from the
   `hubspot-app/` folder, then copy the app's access token.
2. **Microsoft app registration (§3)**, if you're the M365 admin. Redirect URI:
   `https://studybuilderbd.mtgroupbio.com/api/auth/callback/microsoft-entra-id`.
   This gives you three values; also generate `AUTH_SECRET` on the server. Note
   when the client secret expires, because sign-in stops on that date unless
   it's renewed.
3. **Server (§4):**
   - create a `studybuilder` user and clone into `/srv/studybuilder`;
   - `npm ci --include=dev` (the build tools are dev dependencies);
   - `npm run db:deploy` creates the tables. It uses `DIRECT_URL`, the
     unpooled Neon string; migrations fail through the pooler.
   - `npm run db:seed` once creates the allowed users;
   - `npm run build`;
   - env file, systemd unit, nginx and certbot;
   - check `curl http://127.0.0.1:3000/api/health` → `{"status":"ok",…}`. It
     returns 503 if the database is unreachable.
4. **Test a sign-in through nginx** (a hosts-file entry works before DNS exists).
   Then add the DNS record.

Environment variables are listed with comments in `.env.example` and
`docs/DEPLOYMENT.md`.

## 7. Running it afterwards

- **Updating:** `git pull && npm ci --include=dev && npm run db:deploy && npm run build && sudo systemctl restart studybuilder`.
  With Docker: `git pull`, `docker compose build`, `docker compose run --rm migrate`, `docker compose up -d`.
  Expect updates fairly often in the first weeks while the reps give
  feedback.
- **Logs:** `journalctl -u studybuilder` (Docker: `docker compose logs -f app`). Errors from HubSpot or the database
  are logged there.
- **Adding or removing a person:** edit the list in `prisma/seed.ts` and run
  `npm run db:seed`. It's safe to re-run and never duplicates anyone. Removing
  someone currently needs a database delete; ask John.
- **Backups:** Neon holds the data. The free plan keeps only 6 hours of
  history, so John is moving to a paid plan before rollout. Nothing on the
  server needs backing up: the code is in GitHub, and Word files are
  regenerated on demand, never stored.
- **Renewals:** the TLS certificate (certbot renews it automatically), the
  Entra client secret (on its expiry date), and keeping Node patched.

## 8. What's been tested, and what hasn't

**Tested on the development machine:**
- 23 automated tests (pricing arithmetic, document wording, price history rules);
- type checks, lint and a production build;
- each part of the form exercised in a real browser;
- one of our real past quotes rebuilt in the app, with its Word download
  matching the original's structure and totals.

**Not yet tested** (it can't be until the server exists):
- real Microsoft sign-in;
- HubSpot against the live account (tested only against stand-in answers);
- running behind nginx.

## 9. What remains after launch

- **A round of rep feedback and fixes.** Expected and planned for.
- **A formatting check of the Word output against a real Word quote.** So far
  it has only been compared with a text copy.
- **Won/lost status from HubSpot deal stages.** Reps set it by hand for now.
- **Merging the branch to `main`.** Once merged, the server follows `main`.
- **The feasibility builder.** A separate tool, planned later, that reuses
  much of this.

Nothing on this list changes how the server is set up.
