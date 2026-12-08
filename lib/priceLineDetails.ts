/**
 * Line details: what a price line actually priced, filled in from the
 * quote's own sections so nobody has to tag it by hand. Decisions
 * 2026-12-08, Part 2. Internal only; never printed.
 *
 * Client-safe (no database access): the form shows these details under each
 * line, and the server stores the same values on save.
 */
import { bundleKey, isFlatFee, type BundleSpecimen } from './pricing'
import type { PriceLineValues } from './quoteFormValues'
import type { Cohort, QuoteFormData } from './quotes'
import { orderedSpecimens, specimenProse } from './specimens'

export type CollectionTypeValue = 'PROSPECTIVE' | 'RETROSPECTIVE'

export type LineDetails = {
  /** "cohort" when the line prices one cohort, null for the whole quote. */
  appliesToKind: 'cohort' | null
  appliesToRef: string | null
  indication: string | null
  specimens: BundleSpecimen[]
  collectionType: CollectionTypeValue | null
  /** Null for flat fees and other lines that are not a priced product. */
  bundleKey: string | null
}

const norm = (s: string) => s.trim().toLowerCase()

/**
 * Which cohort a line prices. The rep's explicit pick wins; otherwise a sole
 * cohort, or a cohort whose description appears in the line's label
 * ("CRC — plasma" → cohort "CRC").
 */
export function lineCohort(line: PriceLineValues, cohorts: Cohort[]): Cohort | null {
  const named = cohorts.filter((c) => c.name.trim())
  if (line.appliesTo === 'quote') return null
  if (line.appliesTo) return named.find((c) => c.id === line.appliesTo) ?? null
  if (named.length === 1) return named[0]
  const label = norm(line.label)
  if (!label) return null
  const hits = named.filter((c) => label.includes(norm(c.name)))
  // The longest name wins, so "Stage IV CRC" beats "CRC" when both match.
  hits.sort((a, b) => b.name.length - a.name.length)
  return hits[0] ?? null
}

export function collectionTypeOf(data: QuoteFormData): CollectionTypeValue | null {
  const types = data.header?.serviceTypes ?? []
  const pro = types.includes('Prospective')
  const retro = types.includes('Retrospective')
  if (pro && !retro) return 'PROSPECTIVE'
  if (retro && !pro) return 'RETROSPECTIVE'
  return null
}

/** The specimens collected from a cohort (or from anyone, for a whole-quote line). */
export function bundleFor(data: QuoteFormData, cohort: Cohort | null): BundleSpecimen[] {
  const sp = data.specimens
  if (!sp) return []
  return orderedSpecimens(sp.types)
    .filter((s) => {
      const ids = sp.detail[s.name]?.cohortIds
      return !cohort || !ids || ids.includes(cohort.id)
    })
    .map((s) => {
      const d = sp.detail[s.name] ?? {}
      const amount = (cohort ? d.amountByCohort?.[cohort.id] : undefined) ?? d.amount ?? null
      return {
        type: s.name,
        amount: amount?.trim() || null,
        amountUnit: s.amount === 'mass' ? 'mg' : s.amount === 'count' ? (s.countNoun ?? null) : null,
        // Derivatives are delivered as themselves; "Other" as what the rep named it.
        deliveredForm: specimenProse(s, d),
      }
    })
}

export function lineDetails(line: PriceLineValues, data: QuoteFormData): LineDetails {
  const cohort = lineCohort(line, data.cohorts ?? [])
  const indication = line.indication?.trim() || cohort?.name.trim() || null
  const specimens = bundleFor(data, cohort)
  const collectionType = collectionTypeOf(data)
  const priced = !isFlatFee(line.unit) && (indication || specimens.length > 0)
  return {
    appliesToKind: cohort ? 'cohort' : null,
    appliesToRef: cohort?.id ?? null,
    indication,
    specimens,
    collectionType,
    bundleKey: priced ? bundleKey({ indication, specimens, collectionType, unit: line.unit }) : null,
  }
}

/** One line of plain English for the form: "CRC · plasma + buffy coat · prospective · per subject". */
export function describeDetails(d: LineDetails, unit: string, timepoints = 1): string {
  return [
    d.indication ?? 'No indication',
    d.specimens.map((s) => s.deliveredForm || s.type).join(' + ') || 'no specimens',
    d.collectionType ? d.collectionType.toLowerCase() : 'prospective/retrospective not set',
    timepoints > 1 ? `${timepoints} timepoints` : null,
    `per ${unit}`,
  ]
    .filter(Boolean)
    .join(' · ')
}
