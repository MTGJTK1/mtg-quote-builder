/**
 * Composes the sponsor quote as labelled blocks, from the form's own values.
 *
 * Pure and client-safe: the form runs it live to show each block's generated
 * text next to its override controls, the preview page runs it on the server,
 * and the Word generator will consume the same blocks. One composition, so the
 * three can never disagree.
 *
 * Internal-only material (pricing notes, site costs, price guidance) has no
 * path into this module's input — keep it that way.
 */
import Decimal from 'decimal.js'

import { isFlatFee, lineAmount, quoteTotal, type PriceLineInput } from '@/lib/pricing'
import type { PriceLineValues, QuoteFormValues } from '@/lib/quoteFormValues'
import { VALIDITY_OPTIONS, buildQuoteNumber } from '@/lib/quotes'

import type { DocBlock } from './blocks'

/** "$1,650" for whole dollars, "$1,650.50" otherwise — as the real quotes print. */
export function docMoney(d: Decimal): string {
  const neg = d.isNegative()
  const [whole, cents] = d.abs().toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '−' : ''}$${grouped}${cents === '00' ? '' : `.${cents}`}`
}

export function docDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

type ParsedLine = { values: PriceLineValues; input: PriceLineInput & { rate: Decimal } }

/** Lines with a usable rate. Half-typed lines are skipped; the form flags them. */
export function parsedPriceLines(lines: readonly PriceLineValues[]): ParsedLine[] {
  const out: ParsedLine[] = []
  for (const v of lines) {
    const rateRaw = v.rate.replace(/[$,\s]/g, '')
    const qtyRaw = v.quantity.replace(/[,\s]/g, '')
    if (!rateRaw) continue
    if (qtyRaw && !/^\d+$/.test(qtyRaw)) continue
    let rate: Decimal
    try {
      rate = new Decimal(rateRaw)
    } catch {
      continue
    }
    if (!rate.isFinite()) continue
    out.push({
      values: v,
      input: { rate, unit: v.unit, quantity: qtyRaw && !isFlatFee(v.unit) ? Number(qtyRaw) : null },
    })
  }
  return out
}

/** "$3,850 / subject (CRC)" or, for a flat fee, "$2,500 (Setup fee)". */
function rateLine(p: ParsedLine): string {
  const label = p.values.label.trim()
  const unit = isFlatFee(p.values.unit) ? '' : ` / ${p.values.unit.trim()}`
  return `${docMoney(p.input.rate)}${unit}${label ? ` (${label})` : ''}`
}

type Draft = Omit<DocBlock, 'lines'> & { lines: (string | undefined | null | false)[] }

export function composeSponsorQuote(v: QuoteFormValues): DocBlock[] {
  const header = v.formData.header ?? {}
  const blocks: DocBlock[] = []
  const add = (b: Draft) =>
    blocks.push({
      ...b,
      lines: b.lines.filter((l): l is string => typeof l === 'string' && l.trim() !== ''),
    })

  // ---- header: facts, not prose. Edited in §01, not overridden here.
  add({
    id: 'header.requestor', label: 'Requestor', part: 'header', editable: false,
    lines: [header.sponsorContactName, header.sponsorContactEmail],
  })
  add({ id: 'header.client', label: 'Client', part: 'header', editable: false, lines: [v.client] })
  const date = docDate(v.quoteDate)
  add({
    id: 'header.date', label: 'Quote Date', part: 'header', editable: false,
    // The form shows the first option until the rep changes it, so the
    // document must assume the same rather than print no validity at all.
    lines: [date && `${date} (${header.validity || VALIDITY_OPTIONS[0]})`],
  })
  const qDate = new Date(`${v.quoteDate}T00:00:00Z`)
  add({
    id: 'header.number', label: 'Quote Number', part: 'header', editable: false,
    lines: [
      v.client.trim() && v.quoteName.trim() && !Number.isNaN(qDate.getTime())
        ? buildQuoteNumber({
            sponsorAcronym: v.sponsorAcronym,
            client: v.client,
            quoteDate: qDate,
            quoteName: v.quoteName,
          })
        : '',
    ],
  })

  // ---- body
  add({
    id: 'body.summary', label: 'Summary', part: 'body', editable: true,
    lines: [(v.formData.summary?.summaryText ?? '').trim()],
  })
  const services = header.serviceTypes ?? []
  add({
    id: 'body.serviceType', label: 'Service Type', part: 'body', editable: true,
    lines: [services.length ? `${services.join(' and ')} collection` : ''],
  })

  // Free-text rows for anything that fits nowhere else — credit usage, special
  // terms (Heather, 2026-12-03). Typed directly, so nothing to override.
  ;(v.formData.additional ?? []).forEach((row, i) => {
    add({
      id: `additional.${i}`, label: row.label.trim(), part: 'body', editable: false,
      lines: row.text.split('\n'),
    })
  })

  // ---- pricing
  const lines = parsedPriceLines(v.priceLines)
  add({
    id: 'pricing.rates', label: 'Biospecimens & Data', part: 'pricing', editable: true,
    // Rates only. One-off amounts (setup fee, PO allocation, credit) are not
    // rates; they appear in the Total Study Cost breakdown below.
    lines: lines.filter((p) => !isFlatFee(p.values.unit)).map(rateLine),
  })

  const counted = lines.flatMap((p) => {
    const amount = lineAmount(p.input)
    return amount ? [{ p, amount }] : []
  })
  const total = quoteTotal(lines.map((p) => p.input))
  add({
    id: 'pricing.total', label: 'Total Study Cost', part: 'pricing', editable: true,
    lines: counted.length
      ? [
          // The real quotes list each addend, then the total (spec §3).
          ...(counted.length > 1
            ? counted.map(({ p, amount }) => {
                const label = p.values.label.trim()
                return `${docMoney(amount)}${label ? ` (${label})` : ''}`
              })
            : []),
          `${docMoney(total)} (Total)`,
        ]
      : [],
  })

  return blocks
}
