import assert from 'node:assert/strict'
import { test } from 'node:test'

import { printedBlocks, resolveBlocks } from '@/lib/document/blocks'
import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import { emptyQuote, type QuoteFormValues } from '@/lib/quoteFormValues'

function abbvie(): QuoteFormValues {
  return {
    ...emptyQuote([{ id: 'u1', name: 'John Kibler' }]),
    client: 'AbbVie',
    sponsorAcronym: 'ABV',
    quoteName: 'Pan-cancer',
    quoteDate: '2026-12-03',
    priceLines: [
      { label: 'CRC', rate: '3850', unit: 'subject', quantity: '' },
      { label: 'Setup fee', rate: '2500', unit: 'flat fee', quantity: '' },
      { label: 'NSCLC', rate: '4100.50', unit: 'subject', quantity: '10' },
      { label: 'AbbVie credit', rate: '-10300', unit: 'flat fee', quantity: '' },
    ],
  }
}

const byId = (v: QuoteFormValues) =>
  Object.fromEntries(composeSponsorQuote(v).map((b) => [b.id, b.lines]))

test('composer: rates exclude flat fees; total lists addends then total', () => {
  const b = byId(abbvie())
  assert.deepEqual(b['pricing.rates'], ['$3,850 / subject (CRC)', '$4,100.50 / subject (NSCLC)'])
  assert.deepEqual(b['pricing.total'], [
    '$2,500 (Setup fee)',
    '$41,005 (NSCLC)',
    '−$10,300 (AbbVie credit)',
    '$33,205 (Total)',
  ])
  assert.deepEqual(b['header.date'], ['December 3, 2026 (30 Day Quote)'])
  assert.deepEqual(b['header.number'], ['QTE ABV20261203 Pan-cancer'])
})

test('overrides: custom text prints, hidden and empty blocks drop out', () => {
  const v = abbvie()
  v.formData = {
    header: { serviceTypes: ['Prospective'] },
    documentText: {
      'pricing.total': { mode: 'custom', text: '$75,000\n$10,300 credit', generatedWhenEdited: 'x' },
      'body.serviceType': { mode: 'hidden' },
    },
  }
  const resolved = resolveBlocks(composeSponsorQuote(v), v.formData.documentText)
  const total = resolved.find((b) => b.id === 'pricing.total')!
  assert.deepEqual(total.printed, ['$75,000', '$10,300 credit'])
  assert.equal(total.stale, true)
  const ids = printedBlocks(resolved).map((b) => b.id)
  assert.ok(!ids.includes('body.serviceType'), 'hidden block must not print')
  assert.ok(!ids.includes('body.summary'), 'empty summary must not print its label')
})

test('overrides: header facts cannot be overridden', () => {
  const v = abbvie()
  v.formData = { documentText: { 'header.client': { mode: 'hidden' } } }
  const ids = printedBlocks(resolveBlocks(composeSponsorQuote(v), v.formData.documentText)).map((b) => b.id)
  assert.ok(ids.includes('header.client'))
})

test('cohorts: units, up to, singular, subcohort sum, I/E with sub-bullets', () => {
  const v = abbvie()
  v.formData = {
    cohorts: [
      { id: 'a', name: 'Breast cancer', count: '40', upTo: true, unit: 'tissue',
        inclusion: 'Primary or mets\n  CNB only', exclusion: '', subcohorts: [] },
      { id: 'b', name: 'HS', count: '', upTo: false, unit: 'subject', inclusion: '', exclusion: '',
        subcohorts: [
          { id: 's1', note: 'Lesional', count: '1', inclusion: '', exclusion: '' },
          { id: 's2', note: 'Non-lesional', count: '5', inclusion: '', exclusion: '' },
        ] },
    ],
  }
  const blocks = composeSponsorQuote(v)
  const size = blocks.find((b) => b.id === 'body.size')!
  assert.deepEqual(size.lines, [
    'Cohort 1. Breast cancer (up to 40 tissues)',
    'Cohort 2. HS (6 subjects)',
    '    2a. Lesional (1 subject)',
    '    2b. Non-lesional (5 subjects)',
  ])
  const ie = blocks.filter((b) => b.id.startsWith('body.ie.'))
  assert.equal(ie.length, 1, 'only cohorts with criteria print I/E')
  assert.equal(ie[0].label, 'Cohort 1 I/E Criteria')
  assert.deepEqual(ie[0].lines, ['Inclusions', '• Primary or mets', '  • CNB only', 'No additional inclusions or exclusions.'])
})

test('total display: per subject, just the total, fallback to lines', () => {
  const v = abbvie()
  v.formData = {
    totalDisplay: 'perSubject',
    cohorts: [{ id: 'a', name: 'NSCLC', count: '10', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [] }],
  }
  assert.deepEqual(byId(v)['pricing.total'], ['$3,320.50 / subject', '$33,205 (Total)'])
  v.formData.totalDisplay = 'total'
  assert.deepEqual(byId(v)['pricing.total'], ['$33,205 (Total)'])
  // Nothing to divide by: shows each line rather than a wrong number.
  v.formData.totalDisplay = 'perShipment'
  assert.equal(byId(v)['pricing.total'].length, 4)
})
