'use client'

import Decimal from 'decimal.js'
import { useId } from 'react'

import { formatMoney } from '@/lib/money'
import { describeDetails, lineCohort, lineDetails } from '@/lib/priceLineDetails'
import { emptyPriceLine, type PriceLineValues } from '@/lib/quoteFormValues'
import { FLAT_FEE, PRICE_UNITS, isFlatFee, lineAmount, quoteTotal } from '@/lib/pricing'
import type { QuoteFormData } from '@/lib/quotes'
import { timepointCount } from '@/lib/studyDesign'

import { PriceGuidance } from './PriceGuidance'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50'

export { formatMoney }

/** A line as pricing.ts sees it, or null while the rep is still typing. */
function toInput(l: PriceLineValues) {
  const rateRaw = l.rate.replace(/[$,\s]/g, '')
  const qtyRaw = l.quantity.replace(/[,\s]/g, '')
  if (!rateRaw) return null
  try {
    const rate = new Decimal(rateRaw)
    if (!rate.isFinite()) return null
    if (qtyRaw && !/^\d+$/.test(qtyRaw)) return null
    return { rate, unit: l.unit, quantity: qtyRaw ? Number(qtyRaw) : null }
  } catch {
    return null
  }
}

/**
 * §10 price lines. Decisions 2026-12-08, Part 1: a quote's pricing is a list
 * of lines, mixed freely. Blank quantity = a printed rate only; "flat fee"
 * lines count their rate; credits are negative. The total is the sum.
 */
export function PriceLinesEditor({
  lines,
  onChange,
  formData,
  client,
  quoteId,
}: {
  lines: PriceLineValues[]
  onChange: (lines: PriceLineValues[]) => void
  formData: QuoteFormData
  client: string
  quoteId?: string
}) {
  const cohorts = (formData.cohorts ?? []).filter((c) => c.name.trim())
  const contactEmail = formData.header?.sponsorContactEmail ?? ''
  const baseId = useId()

  function update(i: number, patch: Partial<PriceLineValues>) {
    onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  }
  function remove(i: number) {
    const next = lines.filter((_, j) => j !== i)
    onChange(next.length ? next : [emptyPriceLine()])
  }
  function move(i: number, by: -1 | 1) {
    const j = i + by
    if (j < 0 || j >= lines.length) return
    const next = [...lines]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  const parsed = lines.map(toInput)
  const total = quoteTotal(parsed.filter((p) => p !== null))
  const anyUnparsed = lines.some(
    (l, i) => parsed[i] === null && (l.rate.trim() || l.quantity.trim()),
  )

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs opacity-60">
        Mix any kinds of line: per-subject rates, a setup fee, shipping per
        shipment, a credit. Leave <strong>quantity</strong> blank to print a
        rate without adding it to the total. Use <strong>flat fee</strong> for
        one-off amounts such as a setup fee or a blanket PO allocation, and a
        negative rate for a credit.
      </p>

      {lines.map((line, i) => {
        const id = `${baseId}-${i}`
        const p = parsed[i]
        const amount = p ? lineAmount(p) : null
        const flat = isFlatFee(line.unit)
        return (
          <fieldset
            key={i}
            className="grid gap-3 rounded-md border border-black/10 p-3 sm:grid-cols-[1fr_8rem_8rem_6rem] dark:border-white/15"
          >
            <legend className="px-1 text-xs opacity-50">Line {i + 1}</legend>
            <div>
              <label htmlFor={`${id}-label`} className="mb-1 block text-xs font-medium">
                Label (prints on the quote)
              </label>
              <input
                id={`${id}-label`}
                className={field}
                value={line.label}
                onChange={(e) => update(i, { label: e.target.value })}
                placeholder="CRC — plasma and buffy coat"
              />
            </div>
            <div>
              <label htmlFor={`${id}-rate`} className="mb-1 block text-xs font-medium">
                Rate ($)
              </label>
              <input
                id={`${id}-rate`}
                className={field}
                inputMode="decimal"
                value={line.rate}
                onChange={(e) => update(i, { rate: e.target.value })}
                placeholder="1700.00"
              />
            </div>
            <div>
              <label htmlFor={`${id}-unit`} className="mb-1 block text-xs font-medium">
                Per
              </label>
              <select
                id={`${id}-unit`}
                className={field}
                value={line.unit}
                onChange={(e) =>
                  update(i, {
                    unit: e.target.value,
                    ...(e.target.value === FLAT_FEE ? { quantity: '' } : {}),
                  })
                }
              >
                {PRICE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-qty`} className="mb-1 block text-xs font-medium">
                Quantity
              </label>
              <input
                id={`${id}-qty`}
                className={field}
                inputMode="numeric"
                value={flat ? '' : line.quantity}
                disabled={flat}
                onChange={(e) => update(i, { quantity: e.target.value })}
                placeholder={flat ? '—' : 'optional'}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:col-span-4">
              <span className="font-medium">
                {amount
                  ? `Adds ${formatMoney(amount)}`
                  : p
                    ? 'Rate only — not added to the total'
                    : line.rate.trim()
                      ? 'Check the rate and quantity'
                      : ''}
              </span>
              <span className="ml-auto flex gap-3">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0}
                  className="underline underline-offset-4 disabled:opacity-30"
                  aria-label={`Move line ${i + 1} up`}>Up</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === lines.length - 1}
                  className="underline underline-offset-4 disabled:opacity-30"
                  aria-label={`Move line ${i + 1} down`}>Down</button>
                <button type="button" onClick={() => remove(i)}
                  className="text-red-600 underline underline-offset-4 dark:text-red-400"
                  aria-label={`Remove line ${i + 1}`}>Remove</button>
              </span>
            </div>
            {!flat && (
              <LineDetailsBox
                id={id}
                line={line}
                formData={formData}
                cohorts={cohorts}
                client={client}
                contactEmail={contactEmail}
                quoteId={quoteId}
                onChange={(patch) => update(i, patch)}
              />
            )}
          </fieldset>
        )
      })}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChange([...lines, emptyPriceLine()])}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
        >
          Add a line
        </button>
        <p className="text-sm" aria-live="polite">
          Total study cost: <strong>{formatMoney(total)}</strong>
          {anyUnparsed && <span className="ml-2 text-xs opacity-60">(some lines not yet counted)</span>}
        </p>
      </div>
    </div>
  )
}

/**
 * Internal line details (decisions 2026-12-08, Part 2): filled in from §03
 * and §05, shown so the rep can correct an unusual line, and the price
 * history for the same bundle. Never printed.
 */
function LineDetailsBox({
  id,
  line,
  formData,
  cohorts,
  client,
  contactEmail,
  quoteId,
  onChange,
}: {
  id: string
  line: PriceLineValues
  formData: QuoteFormData
  cohorts: { id: string; name: string }[]
  client: string
  contactEmail: string
  quoteId?: string
  onChange: (patch: Partial<PriceLineValues>) => void
}) {
  const d = lineDetails(line, formData)
  const auto = lineCohort({ ...line, appliesTo: '' }, formData.cohorts ?? [])
  return (
    <div className="grid gap-3 border-t border-black/10 pt-3 sm:col-span-4 dark:border-white/15">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-applies`} className="mb-1 block text-xs font-medium">
            Prices <span className="font-normal opacity-50">(internal)</span>
          </label>
          <select
            id={`${id}-applies`}
            className={field}
            value={line.appliesTo ?? ''}
            onChange={(e) => onChange({ appliesTo: e.target.value })}
          >
            <option value="">
              {auto ? `Worked out from the label: ${auto.name}` : 'Worked out from the label (no cohort matched)'}
            </option>
            {cohorts.map((c, n) => (
              <option key={c.id} value={c.id}>
                Cohort {n + 1}: {c.name}
              </option>
            ))}
            <option value="quote">The whole quote, not one cohort</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-indication`} className="mb-1 block text-xs font-medium">
            Indication for price history <span className="font-normal opacity-50">(internal)</span>
          </label>
          <input
            id={`${id}-indication`}
            className={field}
            value={line.indication ?? ''}
            onChange={(e) => onChange({ indication: e.target.value })}
            placeholder={lineCohort(line, formData.cohorts ?? [])?.name || 'e.g. CRC'}
          />
        </div>
      </div>
      <p className="text-xs opacity-70">
        <span className="font-medium">Tracked as:</span> {describeDetails(d, line.unit, timepointCount(formData.timepoints))}
      </p>
      <PriceGuidance bundleKey={d.bundleKey} client={client} contactEmail={contactEmail} quoteId={quoteId} />
    </div>
  )
}
