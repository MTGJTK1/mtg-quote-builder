import assert from 'node:assert/strict'
import { test } from 'node:test'

import { pickGuidance, similarity, type HistoryLine } from '@/lib/guidance'
import { lineDetails } from '@/lib/priceLineDetails'
import { bundleKey } from '@/lib/pricing'
import type { QuoteFormData } from '@/lib/quotes'

const KEY_BLOOD = 'crc|buffy coat+plasma|prospective|subject'
const KEY_TISSUE_BLOOD = 'crc|buffy coat+fresh tissue+plasma|prospective|subject'

let n = 0
function h(p: Partial<HistoryLine>): HistoryLine {
  n += 1
  return {
    quoteId: `q${n}`, quoteNumber: `QTE ${n}`, quoteDate: '2026-11-01', status: 'sent',
    client: 'Exact Sciences', contactEmail: 'pat@exact.com', label: 'CRC', rate: '1800.00',
    unit: 'subject', bundleKey: KEY_BLOOD, ...p,
  }
}

test('similarity: exact, nearest, and never across units', () => {
  assert.equal(similarity(KEY_BLOOD, KEY_BLOOD), 100)
  assert.ok(similarity(KEY_TISSUE_BLOOD, KEY_BLOOD) > 50)
  assert.equal(similarity(KEY_BLOOD, 'crc|buffy coat+plasma|prospective|block'), 0)
  assert.equal(similarity(KEY_BLOOD, 'healthy|urine|prospective|subject'), 0)
})

test('contact history resets when the contact moves sponsor', () => {
  const history = [
    h({ client: 'Exact Sciences', contactEmail: 'pat@exact.com', rate: '1800.00' }),
  ]
  const atNatera = pickGuidance(KEY_BLOOD, { client: 'Natera', contactEmail: 'pat@exact.com', today: '2026-12-08' }, history)
  assert.equal(atNatera.contact, null)
  assert.equal(atNatera.sponsor, null)
  assert.equal(atNatera.all.hits.length, 1, 'still counts across sponsors')
  const atExact = pickGuidance(KEY_BLOOD, { client: 'exact sciences', contactEmail: 'PAT@exact.com', today: '2026-12-08' }, history)
  assert.equal(atExact.contact?.rate, '1800.00')
})

test('nearest match is flagged; window limits only the all-sponsor tier', () => {
  const history = [
    h({ bundleKey: KEY_BLOOD, rate: '1800.00', quoteDate: '2026-03-10' }),
    h({ bundleKey: KEY_BLOOD, rate: '1500.00', quoteDate: '2023-01-10', client: 'Other' }),
  ]
  const g = pickGuidance(KEY_TISSUE_BLOOD, { client: 'Exact Sciences', contactEmail: 'pat@exact.com', today: '2026-12-08' }, history)
  assert.equal(g.contact?.exact, false)
  assert.equal(g.contact?.matchNote, 'Nearest: crc · buffy coat + plasma · prospective')
  assert.equal(g.all.exact, false)
  assert.deepEqual(g.all.hits.map((x) => x.rate), ['1800.00'], 'the 2023 quote is outside 24 months')

  const old = pickGuidance(KEY_BLOOD, { client: 'Other', today: '2026-12-08' }, history)
  assert.equal(old.sponsor?.rate, '1500.00', 'sponsor tier shows however old')
})

test('all-sponsor tier: last 6 exact, with range and median', () => {
  const rates = ['1000', '1200', '1400', '1600', '1800', '2000', '9999']
  const history = rates.map((r, i) => h({ rate: `${r}.00`, client: `S${i}`, quoteDate: `2026-${String(11 - i).padStart(2, '0')}-01` }))
  const g = pickGuidance(KEY_BLOOD, { client: 'New', today: '2026-12-08' }, history)
  assert.equal(g.all.hits.length, 6)
  assert.equal(g.all.min, '1000.00')
  assert.equal(g.all.max, '2000.00')
  assert.equal(g.all.median, '1500.00')
})

test('line details fill from cohorts and specimens; flat fees are not bundles', () => {
  const data: QuoteFormData = {
    header: { serviceTypes: ['Prospective'] },
    cohorts: [
      { id: 'a', name: 'CRC', count: '10', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [] },
      { id: 'b', name: 'Healthy', count: '5', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [] },
    ],
    specimens: {
      types: ['Plasma', 'Buffy coat', 'Fresh tissue'],
      detail: { 'Fresh tissue': { cohortIds: ['a'] } },
    },
  }
  const crc = lineDetails({ label: 'CRC — tissue and blood', rate: '3850', unit: 'subject', quantity: '' }, data)
  assert.equal(crc.indication, 'CRC')
  assert.equal(crc.bundleKey, 'crc|buffy coat+fresh tissue+plasma|prospective|subject')
  const healthy = lineDetails({ label: 'Healthy donors', rate: '900', unit: 'subject', quantity: '' }, data)
  assert.equal(healthy.bundleKey, 'healthy|buffy coat+plasma|prospective|subject')
  const picked = lineDetails({ label: 'Controls', rate: '900', unit: 'subject', quantity: '', appliesTo: 'b', indication: 'Benign' }, data)
  assert.equal(picked.indication, 'Benign')
  assert.equal(picked.appliesToRef, 'b')
  const fee = lineDetails({ label: 'Setup fee', rate: '2500', unit: 'flat fee', quantity: '' }, data)
  assert.equal(fee.bundleKey, null)
  assert.equal(bundleKey({ indication: 'CRC', specimens: [], unit: 'subject' }), 'crc|-|-|subject')
})
