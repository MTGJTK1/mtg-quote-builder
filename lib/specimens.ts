/**
 * §05 biospecimen catalogue. Source: docs/PORT_NOTES_sections_03-05.md (the
 * mockup's SPECIMEN_GROUPS / SPECIMEN_SPEC as of spec §40) plus the
 * 2026-12-08 decisions: core needle biopsy added; blood derivatives read as
 * "whole blood collected … and processed to …", shipping by delivered form.
 *
 * Order is load-bearing: it is the order specimens print and price in.
 */

export type AmountKind = 'mass' | 'volume' | 'count' | 'freeform' | 'none'

export type SpecimenSpec = {
  name: string
  /** What the amount question asks, if any. */
  amount: AmountKind
  amountLabel?: string
  amountPlaceholder?: string
  /** How a count reads after the number: "block" → "1 block per subject". */
  countNoun?: string
  /** Collected in blood tubes. */
  tubes?: boolean
  /**
   * A product processed from a blood draw. Derivatives ticked together share
   * one draw and print as one "whole blood collected … processed to …"
   * sentence (Heather, 2026-10-20).
   */
  bloodDerivative?: boolean
  aliquoted?: boolean
  media?: boolean
  process?: boolean
  /** Needs "What is it" (Other*). */
  named?: boolean
  namePlaceholder?: string
  /** Free description box. */
  describe?: boolean
  /** Not offered on a retrospective-only quote. */
  noRetro?: boolean
  /** Shipping line, by the delivered form. Undefined = the rep says. */
  ships?: string
  /** CNB: shipping depends on how the cores are preserved. */
  preservation?: boolean
}

const MASS = { amount: 'mass', amountLabel: 'Minimum weight', amountPlaceholder: 'e.g. 100 mg' } as const
const VOLUME = { amount: 'volume', amountLabel: 'Volume per subject', amountPlaceholder: 'e.g. 10 mL' } as const

export const SHIP = {
  ambient: 'ambient',
  gelPacks: 'ambient on gel packs',
  cold: 'at 2-8 °C',
  dryIce: 'on dry ice',
  ln2: 'in an LN2 dry shipper',
} as const

export const CNB_PRESERVATION = [
  { value: 'FFPE', ships: SHIP.ambient },
  { value: 'Fresh', ships: SHIP.cold },
  { value: 'Frozen', ships: SHIP.dryIce },
] as const

export const SPECIMEN_GROUPS: readonly (readonly SpecimenSpec[])[] = [
  [
    { name: 'Fresh tissue', ...MASS, noRetro: true, ships: SHIP.cold },
    { name: 'Flash frozen tissue', ...MASS, process: true, ships: SHIP.dryIce },
    { name: 'Frozen tissue in media', ...MASS, media: true, process: true, ships: SHIP.dryIce },
    { name: 'FFPE', amount: 'count', amountLabel: 'Blocks per subject', amountPlaceholder: 'e.g. 1', countNoun: 'block', ships: SHIP.ambient },
    { name: 'Core needle biopsy (CNB)', amount: 'count', amountLabel: 'Cores per subject', amountPlaceholder: 'e.g. 2', countNoun: 'core', preservation: true, process: true },
    { name: 'Other tissue', amount: 'freeform', named: true, namePlaceholder: 'e.g. skin tape strips, aqueous humor, tonsil', describe: true },
  ],
  [
    { name: 'Whole blood', amount: 'none', tubes: true, noRetro: true, ships: SHIP.gelPacks },
    { name: 'Plasma', amount: 'none', bloodDerivative: true, aliquoted: true, ships: SHIP.dryIce },
    { name: 'Serum', amount: 'none', bloodDerivative: true, aliquoted: true, ships: SHIP.dryIce },
    { name: 'Buffy coat', amount: 'none', bloodDerivative: true, aliquoted: true, ships: SHIP.dryIce },
    { name: 'PBMCs', amount: 'none', bloodDerivative: true, aliquoted: true, ships: SHIP.ln2 },
    { name: 'Other blood product', amount: 'none', named: true, namePlaceholder: 'e.g. leukopak, PAXgene RNA, dried blood spot', tubes: true, aliquoted: true, ships: SHIP.dryIce },
  ],
  [
    { name: 'Fresh bone marrow aspirate', amount: 'none', tubes: true, noRetro: true, ships: SHIP.cold },
    { name: 'Frozen bone marrow aspirate', amount: 'none', tubes: true, aliquoted: true, ships: SHIP.dryIce },
    { name: 'BMMCs', amount: 'none', tubes: true, aliquoted: true, ships: SHIP.ln2 },
    { name: 'Urine', ...VOLUME, aliquoted: true, process: true, ships: SHIP.dryIce },
    { name: 'Saliva', ...VOLUME, process: true, ships: SHIP.dryIce },
    { name: 'Buccal swab', amount: 'count', amountLabel: 'Swabs per subject', amountPlaceholder: 'e.g. 2', countNoun: 'swab', process: true, ships: SHIP.ambient },
    { name: 'Nasal swab', amount: 'count', amountLabel: 'Swabs per subject', amountPlaceholder: 'e.g. 2', countNoun: 'swab', process: true, ships: SHIP.dryIce },
    { name: 'Stool', amount: 'freeform', amountLabel: 'Amount per subject', amountPlaceholder: 'e.g. 2 g', process: true, ships: SHIP.dryIce },
    { name: 'Synovial fluid', ...VOLUME, aliquoted: true, process: true, ships: SHIP.dryIce },
    { name: 'Synovial tissue', ...MASS, process: true, noRetro: true, ships: SHIP.cold },
    { name: 'Other', amount: 'freeform', named: true, namePlaceholder: 'e.g. ascites, CSF', describe: true },
    { name: 'Other (2)', amount: 'freeform', named: true, namePlaceholder: 'e.g. unstained slides, vaginal swab', describe: true },
  ],
]

export const SPECIMENS: readonly SpecimenSpec[] = SPECIMEN_GROUPS.flat()
export const SPECIMEN_BY_NAME = new Map(SPECIMENS.map((s) => [s.name, s]))

export const TUBE_TYPES = [
  'Streck Cell-Free DNA', 'K2EDTA', 'EDTA', 'PaxGene DNA', 'PaxGene RNA', 'Sodium heparin',
  'Lithium heparin', 'ACD', 'SST / serum separator', 'CPT',
] as const
export const TUBE_SIZES = ['2.5 mL', '3 mL', '4 mL', '5 mL', '6 mL', '8.5 mL', '10 mL'] as const
export const CRYOVIAL_SIZES = ['0.5 mL', '1 mL', '1.8 mL', '2 mL', '5 mL'] as const

/** Per-specimen answers, keyed by specimen name in formData.specimens.detail. */
export type SpecimenDetail = {
  amount?: string
  /** Minimum weight per cohort id, when a mass type has more than one cohort. */
  amountByCohort?: Record<string, string>
  otherName?: string
  describe?: string
  media?: string
  processing?: string
  preservedAs?: string
  tubeCount?: string
  tubeSize?: string
  tubeType?: string
  aliquots?: string
  cryovial?: string
  /** Cohort ids this specimen is collected from; absent = every cohort. */
  cohortIds?: string[]
  /**
   * Timepoint ids this specimen is collected at; absent = every timepoint
   * (John, 2026-12-19: FFPE at timepoint 1 only, plasma at all three).
   */
  timepointIds?: string[]
  /**
   * A blood derivative drawn in its own tubes rather than the shared draw
   * (QTE NTA20261219: plasma from three Streck tubes, buffy coat from one
   * EDTA tube). Uses this detail's tubeCount / tubeSize / tubeType.
   */
  ownDraw?: boolean
}

/** The draw shared by every blood derivative ticked (plasma, buffy coat …). */
export type BloodDraw = {
  tubeCount?: string
  tubeSize?: string
  tubeType?: string
  /** e.g. "within 7 days of collection" */
  processingWindow?: string
  processingNotes?: string
}

export type SpecimensData = {
  types: string[]
  detail: Record<string, SpecimenDetail>
  bloodDraw?: BloodDraw
  providedBySponsor?: string
  protocolDocument?: string
}

/** Ticked types in catalogue order — the order that prints and prices. */
export function orderedSpecimens(types: readonly string[]): SpecimenSpec[] {
  const set = new Set(types)
  return SPECIMENS.filter((s) => set.has(s.name))
}

/** How a specimen reads in prose: lower case, except acronyms (PBMCs, CNB). */
export function specimenProse(spec: SpecimenSpec, detail?: SpecimenDetail): string {
  const name = spec.named && detail?.otherName?.trim() ? detail.otherName.trim() : spec.name
  return name
    .split(' ')
    .map((w) => (/^[A-Z0-9()]{3,}s?$/.test(w) || /^\(.*\)$/.test(w) ? w : w.toLowerCase()))
    .join(' ')
}

/** Whether a specimen is collected at a timepoint (no timepoints = always). */
export function collectedAt(detail: SpecimenDetail | undefined, timepointId: string | null): boolean {
  if (!timepointId || !detail?.timepointIds) return true
  return detail.timepointIds.includes(timepointId)
}

/** Where a specimen ships, by its delivered form. */
export function shipsAs(spec: SpecimenSpec, detail?: SpecimenDetail): string | undefined {
  if (spec.preservation) {
    return CNB_PRESERVATION.find((p) => p.value === detail?.preservedAs)?.ships
  }
  return spec.ships
}
