/**
 * Price guidance: picking the comparable earlier lines for a price line.
 * Decisions 2026-12-08, Part 2. Pure functions so the tiering rules are
 * testable without a database; lib/priceGuidanceQuery.ts feeds them rows.
 *
 * Internal only. Nothing here may reach the sponsor document.
 */
import Decimal from 'decimal.js'

export type HistoryLine = {
  quoteId: string
  quoteNumber: string
  quoteDate: string // ISO date
  status: string // sent | won | lost
  client: string
  contactEmail: string | null
  label: string
  rate: string
  unit: string
  bundleKey: string
}

export type GuidanceHit = HistoryLine & { exact: boolean; matchNote: string | null }

export type Guidance = {
  contact: GuidanceHit | null
  sponsor: GuidanceHit | null
  all: {
    hits: GuidanceHit[]
    exact: boolean
    min: string | null
    median: string | null
    max: string | null
    windowMonths: number
  }
}

/** Statuses that mean the price was actually put in front of a sponsor. */
export const QUOTED_STATUSES = ['sent', 'won', 'lost'] as const

type KeyParts = { indication: string; forms: string[]; collection: string; unit: string }

export function splitKey(key: string): KeyParts {
  const [indication = '-', forms = '-', collection = '-', unit = '-'] = key.split('|')
  return {
    indication,
    forms: forms === '-' ? [] : forms.split('+'),
    collection,
    unit,
  }
}

/**
 * How alike two bundles are, 0 when not comparable at all. The unit must
 * agree — a per-subject and a per-block rate are not the same kind of number
 * — and at least the indication or one delivered form must be shared.
 */
export function similarity(a: string, b: string): number {
  if (a === b) return 100
  const x = splitKey(a)
  const y = splitKey(b)
  if (x.unit !== y.unit) return 0
  const sameIndication = x.indication !== '-' && x.indication === y.indication
  const shared = x.forms.filter((f) => y.forms.includes(f)).length
  const union = new Set([...x.forms, ...y.forms]).size
  if (!sameIndication && shared === 0) return 0
  return (sameIndication ? 50 : 0) + (union ? (30 * shared) / union : 0) + (x.collection === y.collection ? 10 : 0)
}

/** "CRC · plasma + buffy coat · prospective" — for the "Nearest:" note. */
export function describeKey(key: string): string {
  const k = splitKey(key)
  return [
    k.indication === '-' ? 'no indication' : k.indication,
    k.forms.join(' + ') || 'no specimens',
    k.collection === '-' ? null : k.collection,
  ]
    .filter(Boolean)
    .join(' · ')
}

const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

function monthsBetween(from: string, to: string): number {
  const a = new Date(from)
  const b = new Date(to)
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth())
}

function median(sorted: Decimal[]): Decimal {
  const n = sorted.length
  return n % 2 ? sorted[(n - 1) / 2] : sorted[n / 2 - 1].plus(sorted[n / 2]).div(2)
}

/**
 * The three tiers. `history` must be newest first.
 *
 * - contact: the latest line to this person *at this sponsor* (a contact who
 *   moves company starts fresh), exact bundle else nearest, however old.
 * - sponsor: the latest line to anyone at this sponsor, same rule.
 * - all: the last 6 exact matches across sponsors within the window; if
 *   there are none, the 6 nearest within the window, flagged as such.
 */
export function pickGuidance(
  key: string,
  ctx: { client: string; contactEmail?: string | null; today: string; windowMonths?: number },
  history: readonly HistoryLine[],
): Guidance {
  const windowMonths = ctx.windowMonths ?? 24
  const scored = history
    .map((h) => ({ h, score: similarity(key, h.bundleKey) }))
    .filter((s) => s.score > 0)

  const best = (rows: typeof scored): GuidanceHit | null => {
    if (!rows.length) return null
    const exact = rows.find((r) => r.score === 100)
    if (exact) return { ...exact.h, exact: true, matchNote: null }
    // Most similar first; among equals the newest (rows are newest first).
    const top = rows.reduce((a, b) => (b.score > a.score ? b : a))
    return { ...top.h, exact: false, matchNote: `Nearest: ${describeKey(top.h.bundleKey)}` }
  }

  const client = lc(ctx.client)
  const contact = lc(ctx.contactEmail)
  const atSponsor = scored.filter((s) => lc(s.h.client) === client)
  const contactHit = contact ? best(atSponsor.filter((s) => lc(s.h.contactEmail) === contact)) : null
  const sponsorHit = best(atSponsor)

  const inWindow = scored.filter((s) => monthsBetween(s.h.quoteDate, ctx.today) < windowMonths)
  const exactRows = inWindow.filter((s) => s.score === 100)
  const exact = exactRows.length > 0
  const chosen = (exact ? exactRows : [...inWindow].sort((a, b) => b.score - a.score)).slice(0, 6)
  const hits = chosen.map((s) => ({
    ...s.h,
    exact: s.score === 100,
    matchNote: s.score === 100 ? null : `Nearest: ${describeKey(s.h.bundleKey)}`,
  }))
  const rates = hits.map((h) => new Decimal(h.rate)).sort((a, b) => a.comparedTo(b))

  return {
    contact: contactHit,
    sponsor: sponsorHit,
    all: {
      hits,
      exact,
      min: rates.length ? rates[0].toFixed(2) : null,
      median: rates.length ? median(rates).toFixed(2) : null,
      max: rates.length ? rates[rates.length - 1].toFixed(2) : null,
      windowMonths,
    },
  }
}
