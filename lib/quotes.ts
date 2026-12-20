import type { Callbacks, ClinicalData, Reports, Timeline, Timepoints } from './studyDesign'
import type { TextOverrides } from './document/blocks'
import type { SpecimensData } from './specimens'

/**
 * Shared vocabulary for quotes.
 *
 * Values and ordering here come straight from the spec — the specimen list is
 * spec §05's dropdown order, and the status values match the Quote.status
 * column documented in build brief §2. Keep them in sync with the spec rather
 * than reordering for convenience: §10's pricing blocks are numbered to match
 * §05's specimen order.
 */

// The §05 specimen list lives in lib/specimens.ts (SPECIMEN_GROUPS).

/** Spec §01 — quote validity options. */
export const VALIDITY_OPTIONS = ['30 Day Quote', '60 Day Quote'] as const

/** Spec §01 — service type, either or both. */
export const SERVICE_TYPES = ['Retrospective', 'Prospective'] as const

export const QUOTE_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'internal_reviewed', label: 'Internally reviewed' },
  { value: 'sent', label: 'Sent to sponsor' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
] as const

export type QuoteStatus = (typeof QUOTE_STATUSES)[number]['value']

export const QUOTE_STATUS_VALUES: readonly string[] = QUOTE_STATUSES.map(
  (s) => s.value,
)

export function statusLabel(value: string): string {
  return QUOTE_STATUSES.find((s) => s.value === value)?.label ?? value
}

/**
 * The nested state blob stored in Quote.formData.
 *
 * Phase 2 fills in only the header and summary sections; the remaining
 * sections arrive in Phase 3. Every key is optional so a quote saved by an
 * earlier phase still loads once later phases add their sections — that
 * forward-compatibility is the reason this lives in a JSON column at all
 * (build brief §2).
 */
/**
 * What a cohort's count counts (DECISIONS 2026-12-08, Part 3 item 3): a
 * subject by default, but a quote can be "up to 40 tissues".
 */
export const COUNT_UNITS = ['subject', 'case', 'tissue', 'block'] as const
export type CountUnit = (typeof COUNT_UNITS)[number]

export function unitWord(unit: string, n: number): string {
  return n === 1 ? unit : `${unit}s`
}

export type Subcohort = {
  id: string
  note: string
  count: string
  inclusion: string
  exclusion: string
}

export type Cohort = {
  /** Stable id: document overrides and per-cohort settings key on it. */
  id: string
  name: string
  count: string
  upTo: boolean
  unit: CountUnit
  inclusion: string
  exclusion: string
  subcohorts: Subcohort[]
}

/** A cohort's count: the subcohort sum when it has subcohorts. */
export function cohortCount(c: Cohort): number {
  if (c.subcohorts.length) {
    return c.subcohorts.reduce((t, s) => t + wholeNumber(s.count), 0)
  }
  return wholeNumber(c.count)
}

export function wholeNumber(v: string): number {
  const t = String(v ?? '').replace(/[,\s]/g, '')
  return /^\d+$/.test(t) ? Number(t) : 0
}

/** Strips a typed "Cohort 1:" — the document numbers cohorts itself. */
export function cleanCohortName(name: string): string {
  return name
    .replace(/^\s*cohort\s*\d+\s*[:.\-–]?\s*/i, '')
    .replace(/^\s*cohort\s*[:.\-–]\s*/i, '')
}

export type QuoteFormData = {
  header?: {
    sponsorContactName?: string
    sponsorContactEmail?: string
    hubspotDealName?: string
    /** Filled by the §01 HubSpot lookup; copied to Quote columns on save. */
    hubspotDealId?: string
    hubspotCompanyId?: string
    hubspotContactId?: string
    validity?: string
    /**
     * The master agreement (MSA) this quote is governed by, e.g. "the
     * Biological Materials Supply Agreement by and between Natera and MT Group
     * dated January 23, 2024". When set, the quote cites it and the standard
     * Terms & Conditions page is left off (John, 2026-12-19).
     */
    governingAgreement?: string
    serviceTypes?: string[]
    sponsorSelectedCases?: string
    originalStudyPo?: string
    originalStudyQuote?: string
    parentMtNumber?: string
    extensionNumber?: string
    designChanged?: boolean
    /** Set when started from a parent quote (lib/followOn.ts). */
    followOnKind?: 'extension' | 'callback'
  }
  summary?: {
    quoteName?: string
    summaryText?: string
  }
  /** §05 — biospecimens. */
  specimens?: SpecimensData
  /** §03 — cohorts. */
  cohorts?: Cohort[]
  /** §03 — only meaningful with more than one cohort; internal, not printed. */
  allocationNote?: string
  /** §04 */
  timepoints?: Timepoints
  /** §07 */
  clinicalData?: ClinicalData
  /** §08 */
  reports?: Reports
  /** §09, including the shipping detail printed in Shipping & Handling. */
  timeline?: Timeline
  /** §12 */
  callbacks?: Callbacks
  /** How Total Study Costs reads: lines | total | perSubject | perShipment. */
  totalDisplay?: string
  /** Free-text rows printed in the body: credit usage, special terms. */
  additional?: { label: string; text: string }[]
  /** Rep overrides of generated document text, keyed by block id. */
  documentText?: TextOverrides
  // Sections 02–11 land here in later phases.
  [section: string]: unknown
}

/**
 * Quote number, per the format in build brief §2:
 *   "QTE NTA20260826 Pan-cancer - blood"
 * Falls back to the client name when no sponsor acronym is known yet.
 */
export function buildQuoteNumber(input: {
  sponsorAcronym?: string | null
  client: string
  quoteDate: Date
  quoteName: string
}): string {
  const prefix = (input.sponsorAcronym?.trim() || input.client.trim())
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)

  const y = input.quoteDate.getUTCFullYear()
  const m = String(input.quoteDate.getUTCMonth() + 1).padStart(2, '0')
  const d = String(input.quoteDate.getUTCDate()).padStart(2, '0')

  return `QTE ${prefix}${y}${m}${d} ${input.quoteName}`.trim()
}

/** Formats a Decimal/string/number as US currency without floating-point drift. */
export function formatCurrency(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const asString = typeof value === 'string' ? value : String(value)
  const n = Number(asString)
  if (Number.isNaN(n)) return '—'
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatQuoteDate(value: Date | string): string {
  const d = typeof value === 'string' ? new Date(value) : value
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
