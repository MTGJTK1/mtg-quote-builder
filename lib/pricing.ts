/**
 * Price-line arithmetic. Decisions 2026-12-08, Part 1.
 *
 * Pure functions, no database access, so they run the same in the form, the
 * document generator and the server. Money is a Decimal throughout — never a
 * JS number (AGENTS.md). decimal.js rather than Prisma's re-export so this
 * module is safe to import from client components; Prisma accepts these
 * values (or their toFixed strings) for Decimal columns.
 */
import Decimal from 'decimal.js'

type DecimalInput = Decimal | string | number

export const FLAT_FEE = 'flat fee'

/** Units a line can be priced in. Free text is allowed; these are the list. */
export const PRICE_UNITS = [
  'subject',
  'case',
  'tissue',
  'block',
  'tube',
  'shipment',
  // Shipping per subject per timepoint (QTE NTA20261219: "$150 / Timepoint").
  'timepoint',
  'callback',
  FLAT_FEE,
] as const

export type PriceLineInput = {
  rate: DecimalInput
  unit: string
  /** null/undefined = a printed rate only, contributing nothing to the total. */
  quantity?: number | null
}

function dec(v: DecimalInput): Decimal {
  return v instanceof Decimal ? v : new Decimal(v)
}

export function isFlatFee(unit: string): boolean {
  return unit.trim().toLowerCase() === FLAT_FEE
}

/**
 * What a line adds to the total, or null when it is a rate only.
 *
 * - flat fee: the rate (a setup fee, a blanket PO allocation, a credit)
 * - quantity given: rate × quantity
 * - no quantity: null — printed in the rate block, not counted
 */
export function lineAmount(line: PriceLineInput): Decimal | null {
  const rate = dec(line.rate)
  if (isFlatFee(line.unit)) return rate
  if (line.quantity == null) return null
  if (!Number.isInteger(line.quantity) || line.quantity < 0) {
    throw new RangeError(`Quantity must be a whole number ≥ 0, got ${line.quantity}`)
  }
  return rate.times(line.quantity)
}

/** The quote total: always exactly the sum of the line amounts. */
export function quoteTotal(lines: readonly PriceLineInput[]): Decimal {
  return lines.reduce<Decimal>((sum, l) => {
    const a = lineAmount(l)
    return a ? sum.plus(a) : sum
  }, new Decimal(0))
}

export type BundleSpecimen = {
  type: string
  amount?: string | number | null
  amountUnit?: string | null
  deliveredForm?: string | null
}

export type BundleKeyInput = {
  indication?: string | null
  specimens?: readonly BundleSpecimen[] | null
  collectionType?: 'PROSPECTIVE' | 'RETROSPECTIVE' | null
  unit: string
}

function norm(s: string | null | undefined): string {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * A stable key for "the same product", used to match price lines across
 * quotes for price guidance. Indication + delivered specimen forms (order-
 * independent) + collection type + unit. Amounts are left out on purpose: a
 * 4-tube and a 3-tube CRC blood draw are the same product for comparison.
 */
export function bundleKey(input: BundleKeyInput): string {
  const forms = (input.specimens ?? [])
    .map((s) => norm(s.deliveredForm || s.type))
    .filter(Boolean)
  const uniqueForms = [...new Set(forms)].sort()
  return [
    norm(input.indication) || '-',
    uniqueForms.join('+') || '-',
    norm(input.collectionType) || '-',
    norm(input.unit) || '-',
  ].join('|')
}
