# Launch checklist — John and Marius

One sitting, about an hour, on John's computer and the web server. Do this
when the code is ready to go on the server; Claude will say when.

Everything secret goes into **one private note** first, then into the server's
settings file. Never into email, chat, Teams or the repository.

The note ends up looking like this:

```
DATABASE_URL=postgresql://…-pooler…?sslmode=verify-full&channel_binding=require
DIRECT_URL=postgresql://…?sslmode=verify-full&channel_binding=require
HUBSPOT_PRIVATE_APP_TOKEN=…
AUTH_MICROSOFT_ENTRA_ID_ID=…
AUTH_MICROSOFT_ENTRA_ID_SECRET=…
AUTH_MICROSOFT_ENTRA_ID_ISSUER=https://login.microsoftonline.com/<tenant id>/v2.0
AUTH_SECRET=…
AUTH_URL=https://studybuilderbd.mtgroupbio.com
```

---

## 1. Database — done (John, 2026-12-08)

- [x] Neon project `mtg-quote-builder`, branch `production`.
- [x] `DATABASE_URL` and `DIRECT_URL` saved in John's private note.
- [ ] **Reset the `neondb_owner` password first** if not already done (the old
      one was exposed in chat): Neon → Roles → neondb_owner → ⋯ → Reset
      password, then copy both strings again.
- [ ] Share the Neon project with Marius: project page → **Share** → his email.
- [ ] Before rollout: upgrade off the free plan (history retention is 6 hours).

## 2. HubSpot token — John's login, Marius at the keyboard

Full steps: `hubspot-app/README.md`. Short version:

- [ ] Install Node.js LTS from nodejs.org.
- [ ] `npm install -g @hubspot/cli`
- [ ] `hs account auth` — John logs in to HubSpot, copies the personal access
      key into the terminal.
- [ ] Download the repo ZIP (branch `claude/elegant-thompson-qsvevp`), `cd`
      into `hubspot-app`.
- [ ] `hs project upload` — answer yes to create the project. If it errors,
      send the error text to Claude.
- [ ] HubSpot → **Development → Projects → mtg-quote-builder → MTG Quote
      Builder → Distribution → Install now**, approve the read-only scopes.
- [ ] Reveal and copy the access token → `HUBSPOT_PRIVATE_APP_TOKEN` in the note.

## 3. Microsoft sign-in — Microsoft 365 admin

Microsoft Entra admin center → **App registrations → New registration**:

- [ ] Name: `MTG Quote Builder`
- [ ] Supported account types: **Accounts in this organizational directory only**
- [ ] Redirect URI, platform **Web**:
      `https://studybuilderbd.mtgroupbio.com/api/auth/callback/microsoft-entra-id`
- [ ] After creating: copy **Application (client) ID** → `AUTH_MICROSOFT_ENTRA_ID_ID`
- [ ] Copy **Directory (tenant) ID** → put it into the `…_ISSUER` line
- [ ] **Certificates & secrets → New client secret**, copy the **Value**
      (shown once) → `AUTH_MICROSOFT_ENTRA_ID_SECRET`. Note its expiry date;
      it must be renewed before then.
- [ ] `AUTH_SECRET`: on the server run `openssl rand -base64 32` and paste
      the output.

## 4. Server — Marius

Full steps: `docs/DEPLOYMENT.md`.

- [ ] Node.js 20+ installed.
- [ ] Code in `/srv/studybuilder`, `npm ci --include=dev`, `npm run db:deploy`, `npm run build`.
- [ ] `npm run db:seed` once — creates the team's user rows. **Only people in
      that table can sign in**, even with a valid MT Group Microsoft account.
- [ ] `/etc/studybuilder.env` = the note's contents, owner root, mode 600.
- [ ] systemd service `studybuilder` running; `curl http://127.0.0.1:3000/api/health`
      reports the database as OK.
- [ ] nginx server block and certificate for `studybuilderbd.mtgroupbio.com`.
- [ ] **DNS record last**, only after sign-in is confirmed working.

## 5. First use

- [ ] John signs in with his Microsoft account and builds one real quote.
- [ ] Then Heather and Josh.
