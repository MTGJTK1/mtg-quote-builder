# Port notes — §04 Timepoints, §07 Clinical data, §08 Reports, §09 Timeline, §10 Shipping, §12 Conditions, extension track, §06 name/summary

Condensed on 2026-12-08 from the live mockup artifact (slug
`81f72293-cc5b-457a-a280-cdb92a1dc849`, 6,635 lines, last changed 2026-09-10;
line refs below are to it) and spec §2, §8, §11–§16, §21–§22, §27–§40.
`DECISIONS_2026-12-08_feedback_and_pricing.md` overrides both — each section
ends with what it changes. Companion to `PORT_NOTES_sections_03-05.md`.

Conventions: "→ doc" is what the sponsor document prints, quoted verbatim, with
its row label. `sentence(x)` = trim, append "." unless it ends in `. ! ? : ;`.
`specimenProse(t)` = specimen name lowercased unless it matches `^[A-Z0-9]{3,}$`
(so "FFPE" stays; note "PBMCs"/"BMMCs" fail that test and print "pbmcs").
Document rows print only when non-empty.

## Form order and what each track shows (`renderBody`, ~L4009)

**Full quote:** 01 Quote header → 02 Quote approach (hidden if
retrospective-only) → 03 Population & cohorts → 04 Collection timepoints
(hidden if retrospective-only) → 05 Biospecimens → 07 Clinical data →
08 Reports → 09 Timeline & logistics → 10 Shipping → 11 Pricing → 06 Study
summary → 12 Additional quote details → (unnumbered) Quote number.

**Extension, design unchanged ("minimal"):** 01 Quote header → 02 Additional
subjects → 03 Biospecimens → 04 Pricing → 05 Shipping → 06 Study summary →
07 Additional quote details → Quote number. `secNum()` renumbers via
`MINIMAL_ORDER = ['03','05','11','10','06','12']` → `'0' + (i+2)`. Pricing
comes *before* shipping on this track only.

## §04 Collection timepoints (`sectionTimepoints`, L4403)

Unchanged from `PORT_NOTES_sections_03-05.md`; restated for completeness.

- Shown only when the quote is not retrospective-only, and never on the minimal
  extension track.
- Radios (name `tps`): **"Single collection"** (default; `multipleTimepoints
  !== true`) / **"Multiple timepoints"**.
- Multiple → rows seeded with two blank labels if none exist. Each row: text
  input, aria-label "Timepoint N", placeholder row 1 **"e.g. Baseline,
  pre-treatment"**, rows 2+ **"e.g. 1st trimester, weeks 11-13"**; × removes;
  **"+ Add timepoint"**. Hint: **"Labels are free text on purpose — reps write
  dates and windows directly rather than picking an anchor and an offset."**
- `timepointNames()`: blank label → "Timepoint N". Feeds §05 "Collected at" and
  `collectionCount()` (pricing multiplier).
- Conditions: `conditionsFor('04')` — returns null; no clause lives here now.
- **→ doc: nothing.** No timepoint wording reaches the sponsor document. (The
  "Population conditions" row reads `condText(q,'03')` + `condText(q,'04')` but
  no clause has those sections any more — dead, don't port.)

**DECISIONS:** timepoints ("single draw vs longitudinal, and how many") become a
line-detail on each price line, auto-filled from this section. Callbacks case 2
("longitudinal specimen") reuses it. Still no structured anchor/offset (spec §4).

## §07 Clinical data (`sectionClinicalData`, L4470)

Hidden on the minimal extension track.

**Data grid.** One row per category, three radios per row (columns: blank |
"Not needed" | "Required" | "If available"); the radios carry screen-reader text
`"{category} — {option}"`. Picking one removes the item from the other list.
Categories, in order (`CLINICAL_DATA_CATEGORIES`):
1. Demographics 2. Diagnosis 3. Medical history 4. Therapeutic history
5. Family history 6. Lifestyle factors (smoking, alcohol)
7. Disease scoring (EASI, PASI, IHS4…) 8. Biomarkers 9. Other

**Fields, in order:**
| Label | Type | Placeholder / hint | Shown when |
|---|---|---|---|
| Other data — what exactly | text | — | "Other" is Required or If available |
| Where this differs by cohort | textarea (2) | ph "e.g. Cohort 1 only: stage, grade, TNM, date of colonoscopy, date of surgery."; hint "Leave blank when every cohort provides the same data." | >1 cohort |
| Additional data detail | textarea (2) | ph "e.g. EASI score collected on day of biopsy" | always |
| Delivery method | select | options **Excel spreadsheet, Paper CRF, EMR entry, Sponsor's EDC, Other** (default first); hint "EDC entry is real site burden — some sites decline over it, and it gets priced." | always |
| Delivery detail | text | ph "e.g. Example AA data needed_21Jul2026.xls" | always |
| Outcome / follow-up data required | checkbox | — (toggling refreshes §11, which shows the outcome fee) | always |
| Outcome / follow-up description | textarea (2) | — | box ticked |

**→ doc, row "Clinical Data:"** (lines joined by newline):
```
dataList(cd.required)
'If available: ' + dataList(cd.ifAvailable)      // only if any
sentence(cd.detail)
```
`dataList` joins with ", ", keeps the first item's case and lowercases the rest
unless they start with 2+ capitals → e.g. "Demographics, diagnosis, medical
history". Note: no full stop after the lists; "Other" prints as the word
"other".

**Not printed (internal by omission):** Other detail, "Where this differs by
cohort", delivery method, delivery detail, outcome description. The outcome flag
only reaches the doc as the §11 price row `"$X / subject"` under label
**"Outcome Data:"** (desc "Outcome data"), counted on subjects.

**DECISIONS:**
- Bullets and sub-bullets (10-28): the detail text becomes a bullet list where
  indentation = nesting (`lib/document/bullets.ts`, already built for I/E).
- Generated text + rep override (`lib/document/blocks.ts`) for the whole block.
- The unprinted fields above should print (or at least be considered): the
  "Other" item should print its detail, not "other".
- Per-cohort clinical data follows per-cohort biospecimens (replaces "Where this
  differs by cohort").
- "Clinical data package (standard, outcome data, pathology report, …)" is a
  price-line detail auto-filled from §07 + §08.
- Callbacks case 4 ("additional clinical data") reuses this component.

## §08 Reports (`sectionReports`, L4567)

Hidden on the minimal extension track.

- One checkbox per type, in order (`REPORT_TYPES`): **Pathology, Radiology
  report, Biomarkers, Other**.
- A ticked type opens an indented box with:
  - Pathology only: **"Format"** select — **Report or summary** (default),
    **Full report only**, **Summary only**.
  - Other only: **"Which report"** (text, no placeholder).
  - **"Timepoint(s) covered"** — ph "e.g. at diagnosis, at surgery".
  - **"Notes"** (text, no placeholder).
- Section-level **"General report notes"** textarea (2) — ph "Delivery timing,
  required vs. optional…".
- Stored `draft.reports = { types: { [type]: {format, other, timepoints,
  notes} }, notes }`.

**→ doc: nothing.** `renderInternalDraft` has no Reports row; reports never
reach either document. Real quotes phrase it "de-identified path report or
summary" (spec §2) — a generated row is unbuilt, not deliberately absent.

**DECISIONS:** add **IRB and ICF documentation** as a report option (10-20).
Reports feed the price-line "clinical data package" detail. Build the missing
document row as a generated block with override.

## §09 Timeline & logistics (`sectionTimeline`, L4616)

Hidden on the minimal extension track (but see the quirk under → doc).

**Fields, in order:**
| Label | Type | Default / placeholder / hint | Shown when |
|---|---|---|---|
| Kickoff call required | checkbox | off by default | always |
| Kickoff call trigger | text | prefilled **"Scheduled ~1 week after receipt of PO"** (while null) | box ticked |
| Site initiation | text, `auto` badge | prefilled `SITE_INITIATION_DEFAULT` = **"3-4 weeks after the kick off call and alignment on all study parameters"** (while null; clearing it to "" suppresses the sentence) | always |
| Enrollment completion | text | ph "e.g. 6-9 months"; hint "Free text so ranges work. This range guides the batching plan below." | always |
| Biospecimen delivery | text | ph "e.g. within 30 days of collection, or leave blank" | always |
| Clinical data delivery | text | ph "e.g. 2-3 weeks after the biospecimens, or leave blank" | always |
| Maximum subjects delivered per day | text, numeric | ph "e.g. 4, or leave blank for no cap" | `collectsFresh`: not retro-only AND Fresh tissue / Whole blood / Urine selected |
| Maximum subjects delivered per week | text, numeric | ph "e.g. 75, or leave blank for no cap" | same |
| Days fresh cases can be received | text | ph "e.g. Mon-Fri, or any day incl. weekends" | same |
| Blackout delivery days | text | ph "e.g. no subjects in January; lab closed 20 Dec – 2 Jan, or leave blank" | always |
| Delivery batching | select | hint varies (below) | a selected specimen name matches `/frozen\|flash/i` |

Batching: months = leading integer of Enrollment completion. ≥3 → options
**"1 batch (end of study)"**, **"2 batches (midpoint + end)"**, hint
`"Enrollment runs {months} months or more, so a midpoint batch is available."`;
else only the first, hint "Under three months of enrollment, so a single
end-of-study batch is the only option." Choice sets §10's sponsor-leg count
(1 or 2) — only once chosen (spec §27 item 6). Note the regex only catches
"Flash frozen tissue", "Frozen tissue in media", "Frozen bone marrow aspirate";
plasma/serum (also dry ice) do not trigger it. Batching is never printed.

Conditions: `conditionsFor('09')` → null (all §09 clauses retired, spec §34).

**→ doc, row "Study Timeline:"** — parts joined with a **space** (one
paragraph), each a sentence:
```
'A study kick off call will be scheduled' + ' ' + trigger-with-leading-"Scheduled "-stripped   // if ticked
whenClause('Site initiation', initiation ?? SITE_INITIATION_DEFAULT)
'MT Group expects to complete enrollment ' + durationIn(enrollmentCompletion)
whenClause('Biospecimen delivery', delivery)
whenClause('Clinical data delivery', dataDelivery)
'No more than ' + maxPerDay + ' subjects will be collected and shipped per day'
'No more than ' + maxPerWeek + ' subjects will be collected and shipped per week'
'Fresh cases can be received ' + receivingDays
blackouts                                   // as typed, sentence()
condText(q, '09')                           // always empty now
```
- `whenClause(lead, v)` = `lead + ' will occur ' + v`, unless v starts with
  `will|is|are|begin(s)|occur(s)|start(s)|take(s)|happen(s)` → `lead + ' ' + v`.
- `durationIn(v)` prefixes "in " when v starts with `~ < >` or a digit.
- Examples: "A study kick off call will be scheduled ~1 week after receipt of
  PO." / "Site initiation will occur 3-4 weeks after the kick off call and
  alignment on all study parameters." / "MT Group expects to complete enrollment
  in 6-9 months."
- Caps/receiving days print from stored values even if `collectsFresh` later
  turns false (not cleared).
- **Quirk:** the site-initiation default prints whenever `timeline.initiation`
  is null — including on minimal extensions, where §09 is hidden. Don't port.

**DECISIONS:**
- **Timeline per cohort** (10-20: healthy subjects enroll faster).
- **Whole block blankable** (12-03) — via the block override's "clear" state;
  no default sentence should survive a cleared block. Rep override replaces the
  recomputed text (spec §3 pattern behind a third of the feedback).
- Row label: the mockup prints "Study Timeline"; real quotes vary ("Timeline" vs
  "Study Timeline", spec §29) — confirm with John.
- No numeric fields, no live composed-summary box (spec §4).

## §10 Shipping (`sectionShipping`, L5596)

**Form, in order (full track):**
1. Checkbox **"The sponsor’s destination is US-based"** (`usDestination`,
   unticked on a new quote). Ticking writes the sentence into an *empty*
   ship-to box; unticking clears the box only if it still holds exactly that
   sentence. It also forces the sponsor leg to the US rate.
2. **"Ship-to address(es)"** textarea (2), placeholder `"To a US location
   designated by " + (client || "the sponsor")` — follows §01 as typed.
3. *Internal block* (red, `internal-only`), subhead **"Shipping pricing — MT
   Group’s internal shipping cost estimates"**, note **"Internal only — never
   reaches the sponsor quote."**; on an all-fresh collection (every specimen
   `direct`: Fresh tissue, Fresh bone marrow aspirate, Synovial tissue) also the
   hint "Fresh specimens go from the site straight to the sponsor overnight —
   one leg, at courier rates."
   - Legs table, columns **Shipping leg | Going where | Shipments | $ each |
     Our cost**. Defaults: "Site(s) to MTG leg" and "MTG to sponsor leg"
     (`toSponsor`); all-fresh starts with the sponsor leg only. Placeholders:
     leg "e.g. Sites to MT Group", destination "e.g. Boston, MA or Cambridge,
     UK", shipments "0" (sponsor leg: the batch count), $ each = the standard
     rate. **"+ Add leg"**, × per row.
   - Standard rates `usRate '300'`, `intlRate '3000'`, `markup '2'` — not
     shown or editable; no per-leg international toggle any more (spec §34),
     so `intlRate` only applies to legacy `leg.intl` data.
   - Blank count = 0, except the sponsor leg = 1/2 once §09 batching is chosen.
   - Calc line **"MT Group internal cost"** = Σ count × rate (markup not shown).
4. Subhead **"How is shipping quoted"**, radios **"Quote as a lump sum"**
   (default) / **"Quote per biospecimen"** (switching clears the override).
   - Lump: **"Lump sum shipping price"**, pre-filled with cost × markup as a
     proposal; typing sets `override`. Then **"Shipping price for sponsor"**.
   - Per biospecimen: table **Biospecimen | Biospecimens | $ each | Subtotal**,
     one row per `quoteSpecimenTypes` (case-list types on a sponsor-selected
     quote); "Biospecimens" = `specimenUnitCount` (Σ rows × units/subject, plus
     shipped screenfails). Empty: "Tick the biospecimens above and each one
     gets its own shipping rate here." Then "Shipping price for sponsor".
5. **"Additional shipping detail"** textarea (2), placeholder **"Courier,
   service level, TempTale…"**.
6. `conditionsFor('10')` — the one surviving study condition (see §12 below).

**Minimal extension:** items 1, 2, 4 (without the subhead), 5, 6 only — no legs,
no internal cost (spec §32 settled this after two reversals).

**→ doc, row "Shipping & Handling:"** (lines joined by newline):
```
saysText          // specimens grouped by SPECIMEN_SPEC.says, '{List} shipped {at}.'
usLine            // 'Shipped to a US-based destination designated by ' + (client || 'the sponsor') + '.'
addresses         // as typed
sentence(detail)
condText(q,'10')  // freight clause if ticked
```
- `saysText`: strip "Shipped " and final "."; group equal temperatures; list
  "a and b" / "a, b and c", first letter capitalised → "Whole blood shipped
  ambient on gel packs. Plasma and serum shipped on dry ice." (joined by space
  on one line). Built from the **collected** specimen types.
- `usLine` printed only if ticked **and** the address text does not already
  contain `"US-based destination designated by"` (dedupe, spec §37 item 5).

**→ doc, cost rows (`draftCostLines`):** label **"Shipping and Handling:"**.
Lump → `docMoney(total)` with breakdown descriptor "(Shipping)";
`mode === 'perSubject'` (legacy) → `"$X / subject"`; per biospecimen → one rate
per type `"$r / {specimenProse}"`, breakdown "(Shipping — plasma)". Bug: per-
biospecimen row amounts use subjects × rate but the total adds
`specimenShippingTotal` (units × rate) — they disagree when units/subject > 1.
Bug: saved-quote `quoteShippingTotal` zeroes leg cost on all-fresh, the form
does not. Neither should be ported.

**Internal-only:** legs, destinations, counts, rates, our cost, MT Group
internal cost, markup, standard rates, batching link.

**DECISIONS:**
- **Shipping is a price line, not a calculator.** No lump/per-biospecimen mode;
  a line with label (e.g. "Shipping and Handling"), rate, unit (`shipment`,
  `flat fee`, per specimen…) and optional quantity. Rate-only lines allowed.
  The legs table does not port as pricing (if John wants the internal estimate
  back, it is guidance beside the line, internal-only — open).
- Total can display **per shipment** (Part 1 "Display of the total").
- **FedEx service type** as its own field (10-20) — e.g. Priority Overnight —
  rather than buried in "Courier, service level, TempTale…".
- **Shipping follows the delivered form** (10-20): Streck whole blood processed
  to plasma + buffy coat ships "on dry ice", not "ambient on gel packs".
  `saysText` must group by the delivered derivative.
- Shipping & Handling block = generated + override; Heather's deleted text must
  stay deleted (10-20 ×2). The US sentence and "shipped on dry ice" are
  generated parts, not re-inserted on every render.

## §12 Study conditions / additional terms

**Study conditions (`STUDY_CONDITIONS`, L1174).** Only one remains (spec §38):
```
{ id: 'freight', sec: '10', label: 'Shipping costs may rise with freight charges',
  text: 'It is understood that if freight charges increase dramatically during the
         study execution, shipping & handling costs may also be increased.' }
```
UI (`conditionsFor(sec)`, ~L3648): subhead **"Conditions to state in the
quote"**; checkbox with the label; ticking stores the text (`{S}` → client or
"the sponsor") and opens an editable textarea (2), aria-label `"{label} —
wording"`. Unticking deletes the stored text. Supports `prospectiveOnly` /
`bloodOnly` filters (no live clause uses them). `conditionsFor` is called in
§04, §05, §09, §10, §11 — only §10 has a clause.
→ doc: `condText(q, sec)` joins that section's ticked texts with a space, folded
into the section's row (freight → last line of "Shipping & Handling:").

Retired clauses (spec §22 → §31/§33/§34/§38) — do not rebuild as tickboxes:
no early termination, sponsor may halt, enrollment updates, invoiced on actual
samples, cross-enrollment, previously collected, repeat draws, mutually agreed
changes, site draw limit, diagnosis confirmed after enrollment.

**Reviewer checklist (internal-only, top of internal draft, `CHECK_BEFORE_SENDING`):**
heading "Before you send this — does the quote need to say?", items:
"Whether subjects already enrolled in another study for this sponsor can be
included in this one." / "Whether the sponsor asked for a specific biospecimen
collection protocol, and which document it is." / "Whether subjects may be
drawn more than once to meet the volume." / "What the sponsor is providing —
tubes, kits, shippers, labels." / "Anything agreed on a call that is not
written down anywhere above." Footer: "Anything that applies goes in §12’s notes
box, and prints under Notes below." Never on the sponsor document.

**§12 Additional quote details (`sectionNotes`, L6522):** subhead "Anything
else"; checkbox **"Break the total down by cost line"** (default on when >2 cost
rows) with hint `On: "$471,900 (Cancer) / $28,600 (Shipping) / $500,500
(Total)". Off: just the total. Both appear in real quotes.`; **"Notes"**
textarea (4), placeholder **"Delivery expectations, sponsor-specific terms,
anything the sections above did not cover."** → doc row **"Notes:"** =
`sentence(notes)`, after "Total Study Cost:", before TERMS AND CONDITIONS.
Payment terms are not asked (always "Net 30 days", spec §40).

**DECISIONS:** add a free-text **"Additional terms / Credit usage"** section
(12-03) for anything that fits nowhere else. Breakdown toggle becomes the
"Display of the total" choice (line totals / per subject / per shipment).
Sponsor-view preview must show exactly what the sponsor gets — checklist and
red internal figures excluded (12-03 "site $650" confusion).

## Extension track

**§01 fields (`buildExtFields`, ~L3866).** Checkbox **"This is a study
extension"** (ticking sets `designChanged = true` the first time) reveals:
| Label | Placeholder | Notes |
|---|---|---|
| Original study quote | "QTE NTA20260826 Pan-cancer - blood" | full width; lookup key tried first |
| Original study PO # | "PO-88214" | |
| Parent MT number | "MT2291" | uppercased |
| Extension # | "1" | auto = next after register/HubSpot max |
| The study design has changed | checkbox, **default checked** | |
Hint: checked → "Uncheck this when the study design is unchanged and only the
subject count grows."; unchecked → "Design unchanged — the form collapses to
what actually differs, and the quote generates in the short extension format."
Lookup (400 ms debounce + blur) fills client, acronym, contacts, deal name,
specimens, parent MT, quote/PO, cohorts (names + parent counts, additional
blank), carried rates; never the author. Banners: "Found via {via}" + Study /
Client / Specimens list, then either "From the HubSpot deal, which holds the
sponsor and the deal name and nothing else — cohorts, specimens and pricing are
not stored there, so those are yours to fill in." or "Everything it filled in
stays editable below."; umbrella "{MT} is an umbrella number. It covers N deals
in HubSpot, so it cannot identify one study. Enter the original quote reference
or the PO number instead, or fill the details in by hand."; ambiguous, no-match
and idle messages (L3940–3975).

**What hides when design is unchanged:** §02 approach, full §03 cohort cards
(criteria, allocation note, sponsor-selected), §04, §07, §08, §09, service type,
shipping legs + internal cost, "what the total assumes". Minimal header keeps:
HubSpot deal name (ph "NTA: Multi-cancer - blood (MT2291 extension #1)"),
Client / sponsor, Sponsor acronym, contact name/email, Validity, Quote date.
§05 Biospecimens stays (spec §27).

**02 Additional subjects (`sectionExtensionCohorts`, L4177).** Columns
**Cohort | Up to | Additional subjects**. Cohort name ph "Colorectal cancer"
(Cohort-N prefix stripped on blur); additional ph "0" (disabled + summed when
subcohorts exist); "Up to" checkbox per cohort. Subcohort rows `1a…`:
description ph "What distinguishes this subcohort", additional ph "0", plus
"Inclusion criteria — subcohort 1a" / "Exclusion criteria — subcohort 1a"
(ph "Only what differs from the cohort above", hint `CRITERIA_HINT`). "+ Add
subcohort", "+ Add cohort", footer "Total additional subjects". Hint: "Filled
from the original study when the lookup finds it — otherwise type them in. Just
the description; the numbering is added for you."

**→ doc on a minimal extension:**
- Row **"Additional Subjects:"** — only cohorts with additional > 0;
  `[Cohort N. ]name (up to N additional subjects)` ("Cohort N. " only when >1
  shown); subcohorts indented `1a. note (N additional subject[s])`.
- No I/E rows (and subcohort criteria print on neither track — they are
  collected and dropped).
- "Total Study Cost:" never carries the assumption bracket.
- Summary — see below. Biospecimens, Clinical Data, Shipping & Handling still
  print from whatever data the quote holds.

**DECISIONS:** extension pricing modes ("Same/Different biospecimen pricing…")
become ordinary price lines with a cohort/subcohort `applies to`; the AbbVie
blanket PO (rate-only lines + flat allocation + negative credit) is the worked
example. Callbacks are started from a parent study the same way (same
mechanism, not a third track). "(up to X …)" droppable via override when the
description carries the count (10-20). Additional subjects can count cases /
tissues / blocks, not only subjects; fix "1 … subjects" plurals.

## §06 Quote number and study summary auto-draft

**Fields.** §06 **"Study summary"** — textarea (4), `auto` badge, no
placeholder; typing sets `summaryEdited`. Last section, heading "Quote number":
**"Quote number"** — required, `auto`, ph "QTE NTA20260901 CRC - plasma &
buffy", hint "Builds itself from the sponsor, the date and the cohorts and
biospecimens above. Editing it stops the rewriting." Typing sets
`quoteNumberEdited` and `nameEdited`, and re-derives `quoteName` via
`quoteDescription()` (strips `^QTE\s+[A-Z0-9]+\s+`). Button **"↻ Redraft the
number and summary"** clears all three flags, redrafts both, toast "Redrafted
from your entries". Opening a saved quote sets both edited flags (no silent
rewrite). `refreshDrafts()` only writes a non-empty draft.

**Quote number** = `('QTE ' + PREFIX + YYYYMMDD + ' ' + quoteName).trim()`,
PREFIX = acronym (else client) uppercased, non-alphanumerics removed, max 6.
→ doc header row **"Quote Number:"**.

**`draftQuoteName`** = `indication - specimens`:
- indication: cohort names (trimmed, non-empty) — 1 → itself; 2–3 → "a & b",
  "a, b & c"; >3 → "N cohorts".
- specimens: `specimenProse` in §05 order; ≤2 → "a & b", >2 → "a, b & c". An
  "Other" uses its name, else the first clause (≤40 chars) of its description.
- either half may be empty (no " - " then); both empty → no draft.
- extension (either track) with a parent MT: append `" (MT#### extension #N)"`
  (`#?` if no number).

**`draftSummary`**:
- Minimal extension: `'This study is an extension to ' + (mt ? 'the ' + mt +
  ' study' : 'the original study') + ' that was quoted under "' + (quote ||
  'the original quote') + '"' + (po ? ' and ordered under "' + po + '"' : '') +
  '. All study design elements remain the same except as noted below (pricing
  repeated for clarity).'`
- Otherwise: `'The goal of this study is to collect and evaluate ' + (specs ||
  'biospecimens') + ' from ' + (pop || 'study') + ' subjects.'` — specs "a and
  b" / "a, b and c"; pop = cohort names joined ", " (no "and"). Empty if both
  empty. Then, if any §05 specimen has processing text: `' Processing is not
  standard: ' + '{specimen} requires {text-without-final-period}' joined '; ' +
  '.'`.
- → doc row **"Summary:"** = `sentence(summary)`.

**DECISIONS:** the quote **name is a free field** (12-03), not built from
specimen types — drop `draftQuoteName` as the source (the QTE prefix + date stem
can stay generated). The summary is a generated block with rep override;
"Processing is not standard…" should read the delivered-form processing.
