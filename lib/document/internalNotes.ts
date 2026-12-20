/**
 * The internal draft's extra rows (John, 2026-12-20: "download both the draft
 * quote with internal comments and the final version without"). Everything
 * here is internal-only and goes ONLY into the internal draft — never into
 * composeSponsorQuote, the preview or the sponsor .docx.
 */
import Decimal from 'decimal.js'

import { formatMoney } from '@/lib/money'
import { lineInternalCost, lineTimepoint } from '@/lib/priceLineDetails'
import { lineAmount } from '@/lib/pricing'
import type { QuoteFormValues } from '@/lib/quoteFormValues'
import { CLINICAL_DELIVERY_METHODS } from '@/lib/studyDesign'

import { parsedPriceLines } from './sponsorQuote'

export type InternalRow = { label: string; lines: string[] }

export function internalRows(v: QuoteFormValues): InternalRow[] {
  const rows: InternalRow[] = []
  const parsed = new Map(parsedPriceLines(v.priceLines).map((p) => [p.values, p]))

  let costTotal = new Decimal(0)
  let pricedTotal = new Decimal(0)
  let costed = 0
  const lineRows: string[] = []
  v.priceLines.forEach((l, i) => {
    const label = l.label.trim() || `Line ${i + 1}`
    const c = lineInternalCost(l)
    const note = l.internalNote?.trim()
    const p = parsed.get(l)
    if (!c.perUnit && !note) return
    const unit = l.unit.trim() || 'unit'
    const tp = lineTimepoint(l, v.formData)
    const parts: string[] = []
    if (c.perUnit) {
      const pieces = [
        c.site && `site ${formatMoney(c.site)}`,
        c.shipping &&
          `shipping ${formatMoney(c.shipping)} (${formatMoney(new Decimal(l.shipPerAliquot!.replace(/[$,\s]/g, '')))} / aliquot × ${l.shipAliquots?.trim()})`,
      ].filter(Boolean)
      parts.push(`Cost ${formatMoney(c.perUnit)} / ${unit}: ${pieces.join(' + ')}.`)
      if (c.marginPerUnit) parts.push(`Margin ${formatMoney(c.marginPerUnit)} / ${unit}.`)
      if (c.total) {
        parts.push(`Line cost ${formatMoney(c.total)}.`)
        costTotal = costTotal.plus(c.total)
        const amount = p ? lineAmount(p.input) : null
        if (amount) pricedTotal = pricedTotal.plus(amount)
        costed++
      }
    }
    if (note) parts.push(`Note: ${note}`)
    // Name the timepoint unless the label already does.
    const tag = tp && !new RegExp(`timepoint\\s*${tp.n}\\b`, 'i').test(label) ? ` [Timepoint ${tp.n}]` : ''
    lineRows.push(`${label}${tag} — ${parts.join(' ')}`)
  })
  if (lineRows.length) rows.push({ label: 'Line Costs', lines: lineRows })
  if (costed) {
    const margin = pricedTotal.minus(costTotal)
    const pct = pricedTotal.isZero() ? '' : ` (${margin.div(pricedTotal).times(100).toFixed(0)}%)`
    rows.push({
      label: 'Cost Summary',
      lines: [
        `Price of costed lines ${formatMoney(pricedTotal)}; internal cost ${formatMoney(costTotal)}; margin ${formatMoney(margin)}${pct}.`,
      ],
    })
  }

  if (v.formData.allocationNote?.trim()) {
    rows.push({ label: 'Allocation Note', lines: [v.formData.allocationNote.trim()] })
  }
  const cd = v.formData.clinicalData
  if (cd && (cd.required?.length || cd.ifAvailable?.length)) {
    const method = cd.deliveryMethod || CLINICAL_DELIVERY_METHODS[0]
    rows.push({
      label: 'Clinical Data Delivery',
      lines: [`${method}${cd.deliveryDetail?.trim() ? ` — ${cd.deliveryDetail.trim()}` : ''}`],
    })
  }
  return rows
}
