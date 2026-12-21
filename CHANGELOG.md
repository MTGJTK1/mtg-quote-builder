# Changelog

What each release of the quote builder contains. The version shows in the
footer of every page and in `/api/health`; the Docker images are tagged with
it (`ghcr.io/mtgjtk1/mtg-quote-builder:1.2.0`). Every release gets an entry
here before it is merged to `main` — a test fails if the version in
`package.json` has none.

Notes for whoever deploys are marked **Deploy:**.

## 1.2.0 — 2026-12-21

- Version number in the footer of every page and in `/api/health`
  (version, build number, commit). Images are tagged with the version as
  well as `latest` and the commit.
- Database migrations now run when the app container starts, so any way of
  deploying the new image (Arcane, `docker compose up -d`, the update timer)
  applies them first. If a migration fails, the container stops with the
  error in its log instead of serving the app against an old schema.
- **Deploy:** pull and redeploy as usual. No server-side changes needed.

## 1.1.0 — 2026-12-20

- Biospecimens per timepoint, printed one bullet per timepoint; a blood
  product can have its own tubes.
- Price lines can price one timepoint; a "timepoint" unit for shipping per
  subject per timepoint, with a suggested quantity.
- Internal costs per price line (site cost, shipping $ per aliquot ×
  aliquots, note, margin). Never on the sponsor quote.
- Two downloads, from the saved quote or the unsaved form: the sponsor quote
  and an internal draft with costs and notes in red.
- MSA reference: cites the agreement and leaves off the Terms & Conditions.
- The Word pricing block no longer splits across pages.
- **Deploy:** adds columns to the PriceLine table (migration
  `20261220220611_line_timepoint_internal_costs`).

## 1.0.0 — 2026-12-15

- First release on MT Group's server: the quote form, price lines and price
  history, sponsor preview, Word download, HubSpot deal lookup, Microsoft
  sign-in, extensions and callback quotes.
