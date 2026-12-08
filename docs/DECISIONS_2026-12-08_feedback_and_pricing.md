# Decisions, 2026-12-08 — rep feedback and the pricing model

Two things happened between the last mockup change (2026-09-10) and today:

1. Heather and Josh entered real draft quotes into the mockup and left 24
   comment threads on it (Heather 23, Josh 1, 2026-10-20 to 2026-12-03).
2. Reviewing those comments with John settled how pricing is stored, and added
   a price-guidance feature.

This document records both. It is the source of truth for the real build where
it disagrees with earlier spec sections; each place it overrides one is called
out. Read it alongside `MTG_Quote_Builder_Spec.md`.

The drafts themselves are not available — the mockup keeps quotes in each
person's browser — so this is worked from the comments, the text they were
anchored to, and the mockup source.

---

## Part 1 — The pricing model (decided)

### Price lines

A quote's pricing is **a list of price lines**. There are no pricing *modes*.
The mockup's separate shapes — per-biospecimen lines, per-cohort rates, flat
extension rates, the sponsor-selected case list, the fixed-dollar total — are
all just different sets of lines. One quote can mix them (a setup fee plus
per-subject rates is common).

Each line has:

| Field | Notes |
|---|---|
| **Label** | Free text. This is what prints on the sponsor document. |
| **Rate** | `Decimal`. May be negative (credits). |
| **Unit** | subject, case, tissue, block, tube, shipment, flat fee, … |
| **Applies to** | Optional: a cohort, an indication, a specimen, or the whole quote. |
| **Quantity** | Optional. See below. |
| **Line details** | Structured, internal-only. See Part 2. |

The rules:

- **Quantity filled in** → amount = rate × quantity, and it counts toward the
  total.
- **Quantity blank** → the line is a **rate only**. It prints in the rate block
  ("CRC: $3,850 / subject") and contributes **nothing** to the total.
- **Flat fee** (setup fee, blanket PO allocation) → unit "flat fee"; the amount
  is the rate. *Overrides §40 item 2*, where a blank count meant "the rate is the
  whole line" — that is now expressed by the unit, so a blank quantity can mean
  rate-only without ambiguity.
- **Credits** are negative lines.
- **The total is always the sum of the line amounts.** No manually typed total,
  no total that disagrees with its lines.

Worked example — the AbbVie blanket PO (MT9920 extension #2):

| Line | Unit | Qty | Amount |
|---|---|---|---|
| CRC | subject | — | — *(rate only, $3,850)* |
| NSCLC | subject | — | — *(rate only)* |
| …other indications | subject | — | — |
| Blanket PO allocation | flat fee | | $75,000 |
| AbbVie credit | flat fee | | −$10,300 |
| **Total** | | | **$64,700** |

This replaces Heather's workaround (typing "up to 11 subjects" to force a total)
and gives her the three-line total she asked for.

**Relation to spec §4.** "Subcohort tumor-type tagging" stays reverted. Per-
indication prices are lines with an indication attached; nothing counts subjects
against tumor types.

**Storage.** Price lines are **relational rows** (a `PriceLine` table), not
inside `Quote.formData`, because price guidance has to query them across quotes.

### Display of the total

The rep chooses how the Total Study Cost block reads: line-item totals (today's
behaviour), per subject, or per shipment. The arithmetic underneath is the same.

---

## Part 2 — Line details and price guidance (decided)

### Line details

A label like "CRC $3,850 / subject" hides what was priced: CRC blood, CRC fresh
tissue and CRC tissue + blood are different products. Each line therefore
stores, internally:

- Indication / cohort type (CRC, healthy, benign, …)
- Stage or subtype
- Biospecimens in the bundle, with amounts (4 × 10 mL Streck + 1 FFPE block)
- Delivered form (plasma + buffy coat, not whole blood)
- Collection type — **prospective or retrospective only**. There is no
  "residual" category.
- Timepoints (single draw vs longitudinal, and how many)
- Clinical data package (standard, outcome data, pathology report, …)
- Unit

**These fill in automatically** from the cohort and biospecimen sections the
rep has already completed. The rep corrects them only when a line is unusual.
Manual tagging would not get done, and the history would be worthless.

### Price guidance panel

Shown beside each price line while pricing. **Internal only** — it sits with
the other internal fields and never reaches the sponsor document.

Three tiers, most specific first:

1. **This contact** — the last quote to this person, at this sponsor, for the
   same bundle: rate, date, won/lost, link to the quote.
2. **This sponsor** — the last quote to anyone at this sponsor for the same
   bundle.
3. **All sponsors** — range and median of the last 6 quotes for the same
   bundle, within the time window.

Rules:

- **Time window**: 24 months by default, adjustable. The window limits tier 3
  only. Contact and sponsor matches always show, dated, however old.
- **Contact history is keyed on contact + sponsor.** A person who moves from
  Exact Sciences to Natera starts fresh at Natera. Exact's prices are not
  Natera's prices and must not leak across.
- **Nearest match.** With no exact bundle match, show the closest one and say
  so: *"No CRC tissue + blood quotes for this contact. Nearest: CRC blood only,
  $1,800, Mar 2026."*
- **Won vs sent.** Both are stored and shown separately; won/lost comes from the
  HubSpot deal stage.
- Optional, not yet confirmed: an internal pricing note on the contact
  ("pushes hard on price").

---

## Part 3 — Rep feedback, consolidated

### The pattern behind a third of it

Document text is **generated from the form, and the rep cannot override it**.
Heather: *"Pre-populated text still shows up despite deleting and replacing it."*
That is not a one-off bug — the sentence is recomputed every render, so her edit
never persists.

**Rule for the build:** every document block is *generated default text + a rep
override*. The rep can edit, clear (block does not print) or reset to the
default; the override is saved with the quote. Build this into the section
components from the start rather than retrofitting it.

### Items

Ref = comment date. "Override" = solved by the rule above.

**1. Generated text the rep can't change** (all Override)

| Ref | Request |
|---|---|
| 10-20 | Shipping: "shipped on dry ice / US destination designated by…" keeps pre-populating; need FedEx service type (Priority Overnight etc.) as a field. |
| 10-20 | Shipping & Handling still shows generated text after it was deleted and replaced. |
| 10-20 | Cohort size: drop "(up to X subjects)" when the description already carries the count. |
| 10-20 | Cost section pulls text from the Cohort section; needs free text. |
| 12-03 | Timeline: allow the whole section to be blank when no timeline is specified. |
| 12-03 | Quote name should be a free field, not built from specimen type. |
| 10-20 | Minimum weight: option to remove it, or fold it into Biospecimens. |

**2. Pricing** — all solved by Part 1.

| Ref | Request |
|---|---|
| 10-20 | Quote per subject for a bundle, not split by biospecimen ($1,700 plasma / $0 buffy coat). |
| 12-03 | Different subject prices by indication / tumor type. |
| 12-03 | Blanket PO: a total without a subject count. |
| 10-20 | Show the total per subject or per shipment instead of line totals. |
| 12-03 | Free-text total: $75,000 / $10,300 credit / $64,700 new PO allocation. |

**3. Units other than subjects**

| Ref | Request |
|---|---|
| 12-03 | Count by case, tissue, block, not only subject ("up to 40 tissues"). |
| 12-03 | Plural bug: "1 blocks per subject" → "1 block". |

**4. Things that vary by cohort**

| Ref | Request |
|---|---|
| 10-20 | Biospecimens per cohort (HS cohort lesional + non-lesional; healthy non-lesional only). |
| 10-20 | Timeline per cohort (healthy subjects usually enroll faster). |

**5. Collected form vs delivered form**

| Ref | Request |
|---|---|
| 10-20 | Whole blood collected in Streck tubes, processed to plasma + buffy coat, must read as Heather wrote it (tube count/size, processing window, aliquots per tube, cryovial size per derivative). |
| 10-20 | Shipping must follow the **delivered** form (frozen plasma/BC on dry ice), not the collected form (ambient whole blood). |
| 12-03 | Add core needle biopsy (CNB) as a specimen type. |

**6. Formatting**

| Ref | Request |
|---|---|
| 10-28 | Bullets and sub-bullets in I/E criteria. |
| 10-28 | Bullets and sub-bullets in the Clinical Data section. |

Consistent with the architecture doc's "keep I/E as free text, one criterion
per line": indentation in the text becomes a nested bullet. Still free text.

**7. New sections and fields**

| Ref | Request |
|---|---|
| 12-03 | A free-text "Additional terms / Credit usage" section for anything that fits nowhere else. |
| 10-20 | IRB and ICF documentation as a report option. |
| 10-21 | MT Group logo and contact info on the quote document (Josh). |
| 10-28 | "Need a callback section." Defined by John — see **Callbacks** below. |

**8. Internal draft mistaken for the sponsor copy**

| Ref | Request |
|---|---|
| 12-03 | "site $650 — this text should not be showing up." It is the internal site cost, shown in the internal draft by design; it does not reach the sponsor. But the internal preview is close enough to the real document to be mistaken for it. Add a sponsor-view preview showing exactly what the sponsor receives. |

---

### Callbacks

A callback is going back to an already-enrolled subject for something more.
John's four cases:

1. **Additional specimen** — more blood, or another specimen type.
2. **Longitudinal specimen** — a later timepoint from the same subject.
3. **Sponsor-selected subject** — the sponsor picks a particular subject and
   wants more from them.
4. **Additional clinical data** — follow-up data on a subject, no specimen.

Build it as an **optional section** on the quote: which kind(s), what is
collected (reusing the biospecimen and clinical-data components), how many
callbacks, and any conditions (subject must re-consent; not every subject will
be reachable). Pricing is ordinary price lines with unit **callback**, so it
appears in price guidance like any other line.

Callbacks also appear as **their own deals** in HubSpot ("BMS: MT4095 & MT4087
call backs - blood"), much like extensions. A callback-only quote should
therefore be startable from the parent study, carrying its MT number, the way
the extension track is. Treat that as the same mechanism as extensions, not a
third track.

---

## Part 4 — Build decisions (decided)

- **Quote builder first; feasibility later.** John: "We're not ready with
  feasibility." This reverses the order in `ARCHITECTURE_feasibility_and_quotes.md`
  for scheduling only. The shared study-design sections are still built as
  reusable components so feasibility can use them later without a rewrite.
- **No backfill of past quotes.** Price guidance starts empty and fills as reps
  use the builder. The panel must read sensibly with no history ("No earlier
  quotes for this bundle yet").
- **Sign-in with MT Group Microsoft 365 accounts** (Microsoft Entra ID), not
  magic-link email. No email-sending service is needed. Allowlist by tenant;
  first user John Kibler.
- **Hosting on MT Group's own server, set up by Marius**, as in
  `DEPLOYMENT.md`. Login must be in place before the DNS record goes live.
- **Logo**: `public/brand/mtg-logo.jpg` (2000×700). Prints on the sponsor
  document with MT Group contact details.

## Open questions

- Whether to add the internal per-contact pricing note.
- The MT Group contact block for the document header/footer (address, phone,
  website) — needs the exact text.
