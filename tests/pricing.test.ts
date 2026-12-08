import assert from 'node:assert/strict'
import { test } from 'node:test'

import { lineAmount, quoteTotal, bundleKey } from '@/lib/pricing'

test('pricing: rate-only, flat fee, credits, exact decimals, bundle key', () => {
  // AbbVie blanket PO: rate-only lines + PO allocation + credit = $64,700
  const abbvie = [
    { rate: '3850', unit: 'subject' },
    { rate: '4100', unit: 'subject', quantity: null },
    { rate: '75000', unit: 'flat fee' },
    { rate: '-10300', unit: 'flat fee' },
  ]
  assert.equal(quoteTotal(abbvie).toFixed(2), '64700.00')
  assert.equal(lineAmount(abbvie[0]), null)

  // Setup fee + per-subject rates
  assert.equal(quoteTotal([
    { rate: '2500', unit: 'flat fee' },
    { rate: '1700', unit: 'subject', quantity: 150 },
    { rate: '0.10', unit: 'tube', quantity: 3 },
  ]).toFixed(2), '257500.30')

  // float trap: 0.1 * 3 must be exact
  assert.equal(lineAmount({ rate: '0.1', unit: 'tube', quantity: 3 })!.toString(), '0.3')
  assert.throws(() => lineAmount({ rate: '1', unit: 'subject', quantity: 1.5 }))

  assert.equal(
    bundleKey({ indication: ' CRC ', unit: 'Subject', collectionType: 'PROSPECTIVE',
      specimens: [{ type: 'Whole blood', deliveredForm: 'Buffy coat' }, { type: 'Whole blood', deliveredForm: 'Plasma' }] }),
    bundleKey({ indication: 'crc', unit: 'subject', collectionType: 'PROSPECTIVE',
      specimens: [{ type: 'Whole blood', deliveredForm: 'plasma' }, { type: 'Whole blood', deliveredForm: 'buffy  coat' }] }),
  )
})
