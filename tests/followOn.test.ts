import assert from 'node:assert/strict'
import { test } from 'node:test'

import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import { followOnFrom } from '@/lib/followOn'
import { emptyQuote, type QuoteFormValues } from '@/lib/quoteFormValues'

function parent(): QuoteFormValues {
  return {
    ...emptyQuote([{ id: 'u', name: 'R' }]),
    client: 'Natera',
    quoteName: 'Pan-cancer – blood',
    priceLines: [{ label: 'CRC', rate: '1500', unit: 'subject', quantity: '100' }],
    formData: {
      header: { sponsorContactEmail: 'k@natera.com', parentMtNumber: 'MT2234', originalStudyPo: 'PO-1' },
      cohorts: [
        { id: 'a', name: 'CRC', count: '100', upTo: false, unit: 'subject', inclusion: 'Stage I-IV', exclusion: '', subcohorts: [] },
        { id: 'b', name: 'Lung', count: '50', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [] },
      ],
      documentText: { 'body.summary': { mode: 'hidden' } },
    },
  }
}

test('extension: copies design, clears counts and quantities, keeps rates, drops overrides', () => {
  const ext = followOnFrom(parent(), 'QTE NTA20260825 Pan-cancer – blood', 'extension', {
    preparedById: 'me', extensionNumber: 2, today: '2026-12-08',
  })
  assert.equal(ext.isExtension, true)
  assert.equal(ext.formData.header?.designChanged, false)
  assert.equal(ext.formData.header?.parentMtNumber, 'MT2234')
  assert.equal(ext.formData.cohorts?.[0].count, '')
  assert.deepEqual(ext.priceLines, [{ label: 'CRC', rate: '1500', unit: 'subject', quantity: '' }])
  assert.equal(ext.formData.documentText, undefined)

  ext.formData.cohorts![1].count = '20'
  const b = Object.fromEntries(composeSponsorQuote(ext).map((x) => [x.id, x]))
  assert.equal(b['body.size'].label, 'Additional Subjects')
  // Only the cohort gaining subjects prints; with one shown there is no
  // "Cohort N." prefix, as on the real extension quotes.
  assert.deepEqual(b['body.size'].lines, ['Lung (20 additional subjects)'])
  assert.ok(!Object.keys(b).some((id) => id.startsWith('body.ie.')), 'no criteria on a design-unchanged extension')
  assert.match(b['body.summary'].lines[0], /^This study is an extension to the MT2234 study that was quoted under "QTE NTA20260825/)
})

test('callback quote: one callback line and the callbacks section on', () => {
  const cb = followOnFrom(parent(), 'QTE X', 'callback', { preparedById: 'me', extensionNumber: 1, today: '2026-12-08' })
  assert.deepEqual(cb.priceLines, [{ label: 'Callback', rate: '', unit: 'callback', quantity: '' }])
  assert.equal(cb.formData.callbacks?.enabled, true)
  assert.equal(cb.formData.header?.followOnKind, 'callback')
  assert.match(cb.quoteName, /call backs$/)
})
