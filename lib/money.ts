import Decimal from 'decimal.js'

/** US dollars from a Decimal, without going through a JS float. */
export function formatMoney(d: Decimal): string {
  const neg = d.isNegative()
  const [whole, cents] = d.abs().toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '−' : ''}$${grouped}.${cents}`
}
