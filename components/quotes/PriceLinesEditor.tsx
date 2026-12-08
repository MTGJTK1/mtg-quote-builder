'use client'

import Decimal from 'decimal.js'
import { useId } from 'react'

import { emptyPriceLine, type PriceLineValues } from '@/lib/quoteFormValues'
import { FLAT_FEE, PRICE_UNITS, isFlatFee, lineAmount, quoteTotal } from '@/lib/pricing'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50'

/** US dollars from a Decimal, without going through a JS float. */
export function formatMoney(d: Decimal): string {
  const neg = d.isNegative()
  const [whole, cents] = d.abs().toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '−' : ''}$${grouped}.${cents}`
}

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
}: {
  lines: PriceLineValues[]
  onChange: (lines: PriceLineValues[]) => void
}) {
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
