import Decimal from 'decimal.js'

import { Prisma } from '@/lib/generated/prisma/client'

import { isFlatFee, quoteTotal } from './pricing'
import { lineDetails } from './priceLineDetails'
import { QUOTE_STATUS_VALUES, buildQuoteNumber, type QuoteFormData } from './quotes'

export type QuoteInput = {
  client: string
  quoteName: string
  sponsorAcronym?: string | null
  preparedById: string
  quoteDate: Date
  status: string
  specimenTypes: string[]
  totalCost: Prisma.Decimal | null
  isExtension: boolean
  hubspotDealName?: string | null
  sponsorContactEmail: string | null
  hubspotDealId: string | null
  hubspotCompanyId: string | null
  hubspotContactId: string | null
  // Prisma types JSON columns as InputJsonValue, which no interface with an
  // index signature satisfies structurally. Cast at the boundary below.
  formData: Prisma.InputJsonValue
  quoteNumber: string
}

/** A validated price line, ready for PriceLine.create. */
export type PriceLineData = {
  position: number
  label: string
  rate: string
  unit: string
  quantity: number | null
  appliesToKind: string | null
  appliesToRef: string | null
  indicationOverride: string | null
  indication: string | null
  specimens: Prisma.InputJsonValue
  collectionType: 'PROSPECTIVE' | 'RETROSPECTIVE' | null
  bundleKey: string | null
  timepoints: number
  timepointRef: string | null
  siteCost: string | null
  shipPerAliquot: string | null
  shipAliquots: number | null
  internalNote: string | null
}

export type ParseResult =
  | { ok: true; value: QuoteInput; priceLines: PriceLineData[] }
  | { ok: false; errors: string[] }

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Validates and normalizes a quote payload from the intake form.
 *
 * This is deliberately the light structural check — "can we store this?" — not
 * the full pre-generation validation from spec §11, which checks pricing and
 * population completeness and arrives in Phase 4.
 */
export function parseQuoteInput(body: unknown): ParseResult {
  const errors: string[] = []
  const raw = (body ?? {}) as Record<string, unknown>

  const client = str(raw.client)
  if (!client) errors.push('Client / sponsor is required (§01).')

  const quoteName = str(raw.quoteName)
  if (!quoteName) errors.push('Quote name is required (§06).')

  const preparedById = str(raw.preparedById)
  if (!preparedById) errors.push('Prepared by is required (§01).')

  const quoteDateRaw = str(raw.quoteDate)
  const quoteDate = quoteDateRaw ? new Date(`${quoteDateRaw}T00:00:00Z`) : null
  if (!quoteDate || Number.isNaN(quoteDate.getTime())) {
    errors.push('Quote date is required and must be a real date (§01).')
  }

  const status = str(raw.status) || 'draft'
  if (!QUOTE_STATUS_VALUES.includes(status)) {
    errors.push(`Status must be one of: ${QUOTE_STATUS_VALUES.join(', ')}.`)
  }

  const specimenTypes = Array.isArray(raw.specimenTypes)
    ? raw.specimenTypes.filter((t): t is string => typeof t === 'string' && t.trim() !== '')
    : []

  // Money is Decimal, never a JS float — see AGENTS.md. The total is not an
  // input: it is always the sum of the price lines (decisions 2026-12-08).
  const formData = (raw.formData ?? {}) as QuoteFormData
  const priceLines = parsePriceLines(raw.priceLines, formData, errors)
  const totalCost = new Prisma.Decimal(quoteTotal(priceLines).toFixed(2))

  if (errors.length > 0) return { ok: false, errors }

  const sponsorAcronym = str(raw.sponsorAcronym) || null
  const hubspotDealName = str(raw.hubspotDealName) || null
  const sponsorContactEmail = str(formData.header?.sponsorContactEmail).toLowerCase() || null

  return {
    ok: true,
    priceLines,
    value: {
      client,
      quoteName,
      sponsorAcronym,
      preparedById,
      quoteDate: quoteDate!,
      status,
      specimenTypes,
      totalCost,
      isExtension: raw.isExtension === true,
      hubspotDealName,
      sponsorContactEmail,
      hubspotDealId: str(formData.header?.hubspotDealId) || null,
      hubspotCompanyId: str(formData.header?.hubspotCompanyId) || null,
      hubspotContactId: str(formData.header?.hubspotContactId) || null,
      formData: formData as Prisma.InputJsonValue,
      quoteNumber: buildQuoteNumber({
        sponsorAcronym,
        client,
        quoteDate: quoteDate!,
        quoteName,
      }),
    },
  }
}

/**
 * Price lines from the form. Lines left entirely blank are dropped, so the
 * empty starter row never blocks a save. Errors name the line by its number
 * on screen, in §10.
 */
function parsePriceLines(value: unknown, formData: QuoteFormData, errors: string[]): PriceLineData[] {
  if (!Array.isArray(value)) return []
  const out: PriceLineData[] = []
  value.forEach((row, i) => {
    const r = (row ?? {}) as Record<string, unknown>
    const label = str(r.label)
    const rateRaw = str(r.rate).replace(/[$,\s]/g, '')
    const unit = str(r.unit) || 'subject'
    const qtyRaw = str(r.quantity).replace(/[,\s]/g, '')
    if (!label && !rateRaw && !qtyRaw) return

    const where = `Price line ${i + 1} (§10)`
    if (!label) errors.push(`${where}: give it a label — that is what the sponsor reads.`)

    let rate: Decimal | null = null
    try {
      rate = new Decimal(rateRaw)
      if (!rate.isFinite()) throw new Error()
      if (rate.decimalPlaces() > 2) errors.push(`${where}: the rate has more than two decimal places.`)
    } catch {
      errors.push(`${where}: the rate must be a dollar amount.`)
      rate = null
    }

    let quantity: number | null = null
    if (qtyRaw && !isFlatFee(unit)) {
      if (!/^\d+$/.test(qtyRaw)) {
        errors.push(`${where}: quantity must be a whole number, or blank for a rate only.`)
      } else {
        quantity = Number(qtyRaw)
      }
    }

    // Internal costs: optional, but if typed they must be usable numbers.
    const costOf = (key: string, what: string): string | null => {
      const raw = str(r[key]).replace(/[$,\s]/g, '')
      if (!raw) return null
      try {
        const d = new Decimal(raw)
        if (!d.isFinite() || d.isNegative()) throw new Error()
        if (d.decimalPlaces() > 2) {
          errors.push(`${where}: the ${what} has more than two decimal places.`)
          return null
        }
        return d.toFixed(2)
      } catch {
        errors.push(`${where}: the ${what} must be a dollar amount.`)
        return null
      }
    }
    const siteCost = costOf('siteCost', 'site cost')
    const shipPerAliquot = costOf('shipPerAliquot', 'shipping cost per aliquot')
    const aliqRaw = str(r.shipAliquots).replace(/[,\s]/g, '')
    let shipAliquots: number | null = null
    if (aliqRaw) {
      if (/^\d+$/.test(aliqRaw)) shipAliquots = Number(aliqRaw)
      else errors.push(`${where}: aliquots shipped must be a whole number.`)
    }

    if (rate) {
      // Line details are derived here, on the server, from the same helper
      // the form shows them with — the rep never tags a line by hand.
      const appliesTo = str(r.appliesTo)
      const indicationOverride = str(r.indication) || null
      const d = lineDetails(
        {
          label, rate: rateRaw, unit, quantity: qtyRaw, appliesTo,
          indication: indicationOverride ?? '', timepoint: str(r.timepoint),
        },
        formData,
      )
      out.push({
        position: out.length,
        label,
        rate: rate.toFixed(2),
        unit,
        quantity,
        appliesToKind: appliesTo === 'quote' ? 'quote' : d.appliesToKind ? (appliesTo ? 'cohort' : 'cohort-auto') : null,
        appliesToRef: d.appliesToRef,
        indicationOverride,
        indication: d.indication,
        specimens: d.specimens as Prisma.InputJsonValue,
        collectionType: d.collectionType,
        bundleKey: d.bundleKey,
        timepoints: d.timepoints,
        timepointRef: d.timepoint?.id ?? null,
        siteCost,
        shipPerAliquot,
        shipAliquots,
        internalNote: str(r.internalNote) || null,
      })
    }
  })
  return out
}
