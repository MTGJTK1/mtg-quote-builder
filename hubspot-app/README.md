# HubSpot app for the quote builder

The quote builder reads HubSpot (deals, contacts, companies) with a token. As
of late 2026 HubSpot no longer lets you create "legacy private apps", so the
token comes from this small app definition, uploaded once with HubSpot's
command-line tool and installed into portal 7423331.

The app is **read-only**: `crm.objects.deals.read`, `crm.objects.contacts.read`,
`crm.objects.companies.read`, `crm.schemas.deals.read`. Change scopes in
`src/app/app-hsmeta.json`; after a scope change, upload again and use
**Reinstall** on the Distribution tab.

These files were written by hand (HubSpot's template download was not
reachable from the build environment) and checked with HubSpot's own parser,
but HubSpot validates them fully only on upload. If `hs project upload`
reports an error, the message says which field to fix.

## Steps (one time, a HubSpot super admin)

1. Install Node.js 20 or newer from nodejs.org (the "LTS" download).
2. Open Terminal (Mac) or PowerShell (Windows) and run:
   `npm install -g @hubspot/cli`
3. Run `hs account auth`. It opens HubSpot in the browser to create a
   personal access key; copy it back into the terminal when asked.
4. Download this repository (GitHub → Code → Download ZIP), unzip it, and in
   the terminal go into the `hubspot-app` folder (`cd` to it).
5. Run `hs project upload`. Answer **yes** if asked to create the project.
6. In HubSpot: **Development → Projects → mtg-quote-builder → MTG Quote
   Builder → Distribution** tab → **Install now**.
7. On the same tab, reveal and copy the **access token**. It goes into the
   server's settings file as `HUBSPOT_PRIVATE_APP_TOKEN` — not into email,
   chat or the repository.
