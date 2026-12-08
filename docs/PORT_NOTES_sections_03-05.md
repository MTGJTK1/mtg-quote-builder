# Port notes — §03 Cohorts, §04 Timepoints, §05 Biospecimens

Condensed on 2026-12-08 from spec §2 + §8–§41 and the mockup
(`docs/mockups/phase-2-clickable-mockup.html`, newest as of spec §40), for
building these sections in the real app. `DECISIONS_2026-12-08_feedback_and_pricing.md`
overrides this where they differ — the "DECISIONS changes" list at the end
says how.

## §03 Population & Cohorts (mockup `sectionPopulation`, ~L4722)

**Removed (§14) — do not rebuild:** population group, subpopulation(s),
stage/severity, "additional detail", clinical-gate scales. Stage/severity go in
the I/E criteria. Also removed: "estimate" count state (§36), collection
protocol document (§38), §03 study conditions.

**Sponsor-selected cases** (top of §03, only when §01 Retrospective is ticked):
checkbox "The sponsor has selected the cases" → radios "List the biospecimens
here" (hint "List them in §05, with an ID and what each one is.") / "Name the
document that lists them" (field "Document name", placeholder "e.g. Case list
GHI-2026-08 (142 cases)"). Picked applies only on a retrospective-only quote;
then cohort cards and "+ Add cohort" disappear and §05 becomes a specimen-ID
table.

**Per cohort card**
- Header: cohort number + name or "Untitled cohort"; × when >1 cohort.
- "Cohort description": placeholder "e.g. Colorectal cancer"; hint `Just the
  description — "Cohort 1" is added for you.` On blur strip
  `^\s*cohort\s*\d+\s*[:.\-–]?\s*` then `^\s*cohort\s*[:.\-–]\s*`.
- "# subjects": hint "Or add subcohorts below and this adds itself up."; with
  subcohorts it is disabled, shows the sum, hint "Summed from the subcohorts
  below — edit them instead."
- "Up to" checkbox inline beside the count (per cohort).
- "Inclusion criteria" placeholder: "Where you are collecting, any lab-value
  gate (which assay, how recent a result counts), treatment status."
- "Exclusion criteria" placeholder: "Name excluded therapies individually, and
  say whether any become acceptable after a washout — and how long."
- Both: hint "Put each criterion on its own line — every line becomes a bullet
  in the quote." Criteria are per cohort.
- Subcohorts ("+ Add subcohort"), labelled `{n}{a,b,c…}`; columns Subcohort |
  # subjects | Description (placeholder "What distinguishes this subcohort");
  each with own "Inclusion criteria — subcohort 1a" / "Exclusion criteria —
  subcohort 1a" (placeholder "Only what differs from the cohort above").
- Allocation note (section level, only when >1 cohort): placeholder "e.g. MT
  Group and the sponsor will mutually agree in writing on enrollment
  allocations per cancer type". Not printed.

Counts: cohort = subcohort sum when subcohorts exist, else its own count.
Pricing rows = each cohort, or each subcohort (`name::1a`).

**Extension track:** per cohort name, "Up to", additional subjects; subcohorts
carry additional subjects. No criteria.

## §04 Collection timepoints (~L4403)

Not shown on a retrospective-only quote. Radios "Single collection" (default) /
"Multiple timepoints"; multiple starts with two free-text rows (placeholders
"e.g. Baseline, pre-treatment", "e.g. 1st trimester, weeks 11-13"), × and
"+ Add timepoint". Hint: "Labels are free text on purpose — reps write dates and
windows directly rather than picking an anchor and an offset." Unlabelled row =
"Timepoint N". **Nothing about timepoints prints on the sponsor document.**

## §05 Biospecimens (~L5025)

**List, in order** (three unlabelled columns; this order drives pricing, name
and summary):
1. Fresh tissue, Flash frozen tissue, Frozen tissue in media, FFPE, Other tissue
2. Whole blood, Plasma, Serum, Buffy coat, PBMCs, Other blood product
3. Fresh bone marrow aspirate, Frozen bone marrow aspirate, BMMCs, Urine,
   Saliva, Buccal swab, Nasal swab, Stool, Synovial fluid, Synovial tissue,
   Other, Other (2)

Removed: Slides (§32), Nasopharyngeal swab (§9), storage media / shipping state
/ tube checklist / FFPE specs box (§19). No CNB yet (DECISIONS adds it).

Retrospective-only hides and unticks: Fresh tissue, Whole blood, Fresh bone
marrow aspirate, Synovial tissue.

MASS = "Minimum weight" / "e.g. 100 mg". VOLUME = "Volume per subject" /
"e.g. 10 mL".

| Type | Asks | Shipping line |
|---|---|---|
| Fresh tissue | MASS | Shipped at 2-8 °C. |
| Flash frozen tissue | MASS, processing | Shipped on dry ice. |
| Frozen tissue in media | MASS, Media ("e.g. OCT, RNAlater, Hypothermosol"), processing | Shipped on dry ice. |
| FFPE | "Blocks per subject" ("e.g. 1"); unit block | Shipped ambient. |
| Other tissue | "What is it" ("e.g. skin tape strips, aqueous humor, tonsil") + "Describe what is needed" | — |
| Whole blood | tubes, no aliquots | Shipped ambient on gel packs. |
| Plasma / Serum / Buffy coat | tubes, aliquoted, MTG standard processing | Shipped on dry ice. |
| PBMCs | tubes, aliquoted, MTG standard processing | Shipped in an LN2 dry shipper. |
| Other blood product | "What is it" ("e.g. leukopak, PAXgene RNA, dried blood spot"), tubes, aliquoted | Shipped on dry ice. |
| Fresh bone marrow aspirate | tubes | Shipped at 2-8 °C. |
| Frozen bone marrow aspirate | tubes, aliquoted | Shipped on dry ice. |
| BMMCs | tubes, aliquoted | Shipped in an LN2 dry shipper. |
| Urine | VOLUME, aliquots per subject, processing | Shipped on dry ice. |
| Saliva | VOLUME, processing; holder "Saliva collection kit" | Shipped on dry ice. |
| Buccal swab | "Swabs per subject" ("e.g. 2"), processing | Shipped ambient. |
| Nasal swab | "Swabs per subject" ("e.g. 2"), processing | Shipped on dry ice. |
| Stool | "Amount per subject" ("e.g. 2 g"), processing | Shipped on dry ice. |
| Synovial fluid | VOLUME, aliquots, processing | Shipped on dry ice. |
| Synovial tissue | MASS, processing | Shipped at 2-8 °C. |
| Other / Other (2) | "What is it" ("e.g. ascites, CSF" / "e.g. unstained slides, vaginal swab") + "Describe what is needed" ("Everything about it — amount, handling, storage, shipping") | — |

"Additional processing requirements" placeholder: "e.g. sterile collection,
time-to-ship limit, on-site aliquoting".

**Tubes:** checkbox "Describe by tube count rather than volume" (default on).
On: "Tubes per subject" (max 12), each tube: type (pick-or-type from Streck
Cell-Free DNA, K2EDTA, EDTA, PaxGene DNA, PaxGene RNA, Sodium heparin, Lithium
heparin, ACD, SST / serum separator, CPT, Other), size (2.5, 3, 4, 5, 6, 8.5,
10 mL, Other), "If available", "MTG standard processing" (Plasma, Serum, Buffy
coat, PBMCs only), "Processing instructions". Off: "Volume per subject" (e.g.
8-10 mL, "A range is fine — tubes do not always fill.") + "Aliquots per
subject". No cryovial size field exists yet.

**Minimum weight per cohort (§38):** with >1 cohort, a MASS type asks one box
per cohort ("Cohort N: name").

**By timepoint:** with ≥2 timepoints, each specimen has "Collected at" (all
ticked by default). Not used in pricing.

**Section-level:** "Where this differs by cohort" (>1 cohort, not printed —
replaced by per-cohort biospecimens under DECISIONS); "Provided by the sponsor"
(when a tube/holder type is ticked, e.g. "Streck tubes, collection kits,
shipping boxes and labels"); "Processing protocol document".

**Sponsor-selected path:** table Specimen ID ("e.g. NTA-4471-B2") | What it is
(FFPE, Plasma aliquot, Buffy coat aliquot, PBMC aliquot, Other → "What kind") |
Detail ("e.g. 1 mL"); "Total biospecimens" counts rows.

## How they print (mockup `renderInternalDraft`, L2300–2520)

- **Size** (label "Size", or "Additional Subjects" on an extension), per cohort:
  `[Cohort N. ]name (up to N subjects)`; subcohort lines indented
  `1a. note (N subject[s])`. Fixed-dollar: "This purchase order covers L to H
  subjects, depending on the mix of cohorts enrolled."
- **Minimum Weight**: per MASS specimen, per cohort `name: ≥100 mg per tumor.`
  (bare number gets " mg"; "≥" unless it already starts with ≥ ≤ < > ~; "per
  tumor" for tissue types, else the specimen name).
- **I/E**: label "Cohort N I/E Criteria" (>1 cohort) or "Inclusions /
  Exclusions"; "Inclusions" + bullets, "Exclusions" + bullets, blank line, then
  underlined "No additional inclusions or exclusions."
- **Biospecimens**, one sentence per specimen: tubes grouped
  `n x size type tube[s] [if available]` → "Plasma will be collected in a, b and
  c and processed according to DOC." / "… processed as follows: …"; standard
  processing adds "Blood processed to plasma using MTG standard processes.";
  otherwise "Name — amount reads, freeform." Last line: "Client will provide
  …." Names lowercase unless all-caps acronyms.
- **Processing**: one sentence per specimen with processing text.
- **Shipping & Handling**: specimens grouped by shipping line → "Whole blood
  shipped ambient on gel packs. Plasma and serum shipped on dry ice." then the
  US-destination sentence, addresses, detail, freight clause.

## §06 dependencies

Quote name `indication - specimens` (now a free field under DECISIONS).
Summary: "The goal of this study is to collect and evaluate {specimens} from
{cohort names} subjects." (+ "Processing is not standard: …"). Extension
summary: "This study is an extension to the MTxxxx study that was quoted under
"Q" and ordered under "PO". All study design elements remain the same except as
noted below (pricing repeated for clarity)."

## DECISIONS changes

- Every printed block = generated text + rep override (built:
  `lib/document/blocks.ts`). Size, Minimum Weight, Timeline, Shipping all go
  through it.
- Units: count by case / tissue / block as well as subject; fix singular
  ("1 block").
- Biospecimens per cohort (replaces "Where this differs by cohort"); timeline
  per cohort.
- Collected vs delivered form: e.g. whole blood in Streck tubes processed to
  plasma + buffy coat, with processing window, aliquots per tube and cryovial
  size per derivative (cryovial size is new). Shipping follows the delivered
  form.
- Add core needle biopsy (CNB).
- I/E and clinical data: indentation → sub-bullets (built:
  `lib/document/bullets.ts`).
- Price-line details auto-fill from §03/§05.
- Callbacks section reuses the biospecimen and clinical-data components.
