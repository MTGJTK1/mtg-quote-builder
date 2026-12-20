/**
 * Line details: what a price line actually priced, filled in from the
 * quote's own sections so nobody has to tag it by hand. Decisions
 * 2026-12-08, Part 2. Internal only; never printed.
 *
 * Client-safe (no database access): the form shows these details under each
 * line, and the server stores the same values on save.
 */
import Decimal from 'decimal.js'

import { bundleKey, isFlatFee, type BundleSpecimen } from './pricing'
import type { PriceLineValues } from './quoteFormValues'
import { cohortCount, wholeNumber, type Cohort, type QuoteFormData } from './quotes'
import { collectedAt, orderedSpecimens, specimenProse } from './specimens'
import { timepointCount, timepointList, type TimepointItem } from './studyDesign'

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
  /** The one timepoint the line prices, if the rep picked one. */
  timepoint: TimepointItem | null
  /** Collections the line covers per subject: 1 for a one-timepoint line. */
  timepoints: number
}

/** The timepoint a line prices, if the rep chose one that still exists. */
export function lineTimepoint(line: PriceLineValues, data: QuoteFormData): TimepointItem | null {
  if (!line.timepoint) return null
  return timepointList(data.timepoints).find((t) => t.id === line.timepoint) ?? null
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
export function bundleFor(
  data: QuoteFormData,
  cohort: Cohort | null,
  timepointId: string | null = null,
): BundleSpecimen[] {
  const sp = data.specimens
  if (!sp) return []
  return orderedSpecimens(sp.types)
    .filter((s) => {
      const ids = sp.detail[s.name]?.cohortIds
      return (!cohort || !ids || ids.includes(cohort.id)) && collectedAt(sp.detail[s.name], timepointId)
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
  const timepoint = lineTimepoint(line, data)
  const indication = line.indication?.trim() || cohort?.name.trim() || null
  const specimens = bundleFor(data, cohort, timepoint?.id ?? null)
  const collectionType = collectionTypeOf(data)
  const priced = !isFlatFee(line.unit) && (indication || specimens.length > 0)
  return {
    appliesToKind: cohort ? 'cohort' : null,
    appliesToRef: cohort?.id ?? null,
    indication,
    specimens,
    collectionType,
    bundleKey: priced ? bundleKey({ indication, specimens, collectionType, unit: line.unit }) : null,
    timepoint,
    timepoints: timepoint ? 1 : timepointCount(data.timepoints),
  }
}

/**
 * The quantity a per-subject or per-timepoint line most likely needs:
 * subjects (of the line's cohort, or all), times timepoints for a
 * per-timepoint line covering every timepoint. Null when it can't tell.
 */
export function suggestedQuantity(
  line: PriceLineValues,
  data: QuoteFormData,
): { quantity: number; why: string } | null {
  const unit = line.unit.trim().toLowerCase()
  if (unit !== 'subject' && unit !== 'timepoint') return null
  const cohort = lineCohort(line, data.cohorts ?? [])
  const subjects = cohort
    ? cohortCount(cohort)
    : (data.cohorts ?? []).reduce((n, c) => n + cohortCount(c), 0)
  if (!subjects) return null
  const s = `${subjects} ${subjects === 1 ? 'subject' : 'subjects'}`
  if (unit === 'subject' || lineTimepoint(line, data)) return { quantity: subjects, why: s }
  const tps = timepointCount(data.timepoints)
  return tps > 1 ? { quantity: subjects * tps, why: `${s} × ${tps} timepoints` } : { quantity: subjects, why: s }
}

/**
 * Aliquots per subject in a line's bundle, from §05: blood products are
 * aliquots per tube × tubes; other aliquoted specimens their aliquot count.
 * A starting point for the internal shipping calculation; null if unknown.
 */
export function aliquotsPerSubject(line: PriceLineValues, data: QuoteFormData): number | null {
  const sp = data.specimens
  if (!sp) return null
  const cohort = lineCohort(line, data.cohorts ?? [])
  const tp = lineTimepoint(line, data)
  let n = 0
  for (const s of orderedSpecimens(sp.types)) {
    const d = sp.detail[s.name] ?? {}
    if (cohort && d.cohortIds && !d.cohortIds.includes(cohort.id)) continue
    if (!collectedAt(d, tp?.id ?? null)) continue
    const aliquots = wholeNumber(d.aliquots ?? '')
    if (!aliquots) continue
    const tubes = s.bloodDerivative ? wholeNumber((d.ownDraw ? d.tubeCount : sp.bloodDraw?.tubeCount) ?? '') : 1
    n += aliquots * (tubes || 1)
  }
  return n || null
}

function money(v: string | undefined): Decimal | null {
  const t = (v ?? '').replace(/[$,\s]/g, '')
  if (!t) return null
  try {
    const d = new Decimal(t)
    return d.isFinite() ? d : null
  } catch {
    return null
  }
}

export type InternalCost = {
  site: Decimal | null
  shipping: Decimal | null
  /** Site + shipping, per unit of the line. */
  perUnit: Decimal | null
  /** perUnit × quantity, when the line has one. */
  total: Decimal | null
  /** Rate − perUnit. */
  marginPerUnit: Decimal | null
}

/** A line's internal cost (John, 2026-12-19). Never printed. */
export function lineInternalCost(line: PriceLineValues): InternalCost {
  const site = money(line.siteCost)
  const perAliquot = money(line.shipPerAliquot)
  const aliquots = wholeNumber(line.shipAliquots ?? '')
  const shipping = perAliquot && aliquots ? perAliquot.times(aliquots) : null
  const perUnit = site || shipping ? (site ?? new Decimal(0)).plus(shipping ?? 0) : null
  const qty = wholeNumber(line.quantity)
  const rate = money(line.rate)
  return {
    site,
    shipping,
    perUnit,
    total: perUnit && line.quantity.trim() ? perUnit.times(qty) : null,
    marginPerUnit: perUnit && rate ? rate.minus(perUnit) : null,
  }
}

/** One line of plain English for the form: "CRC · plasma + buffy coat · prospective · per subject". */
export function describeDetails(d: LineDetails, unit: string, timepoints = d.timepoints): string {
  return [
    d.indication ?? 'No indication',
    d.timepoint ? `Timepoint ${d.timepoint.n}` : null,
    d.specimens.map((s) => s.deliveredForm || s.type).join(' + ') || 'no specimens',
    d.collectionType ? d.collectionType.toLowerCase() : 'prospective/retrospective not set',
    timepoints > 1 ? `${timepoints} timepoints` : null,
    `per ${unit}`,
  ]
    .filter(Boolean)
    .join(' · ')
}
