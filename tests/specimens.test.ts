import assert from 'node:assert/strict'
import { test } from 'node:test'

import { specimenRows } from '@/lib/document/specimenText'
import type { Cohort } from '@/lib/quotes'

const cohort = (id: string, name: string): Cohort => ({
  id, name, count: '', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [],
})

test("blood derivatives read as Heather's Streck sentence and ship as delivered", () => {
  const rows = specimenRows(
    {
      types: ['Buffy coat', 'Plasma'],
      detail: { Plasma: { aliquots: '1', cryovial: '5 mL' }, 'Buffy coat': { aliquots: '1', cryovial: '2 mL' } },
      bloodDraw: { tubeCount: '4', tubeSize: '10 mL', tubeType: 'Streck Cell-Free DNA', processingWindow: 'within 7 days of collection' },
    },
    [],
    'Exact Sciences',
  )
  assert.deepEqual(rows.biospecimens, [
    'Whole blood collected in 4 x 10 mL Streck Cell-Free DNA tubes and processed to plasma and buffy coat within 7 days of collection.',
    'Plasma will be delivered in 5 mL cryovials (1 aliquot per Streck tube) and buffy coat will be delivered in 2 mL cryovials (1 aliquot per Streck tube).',
  ])
  assert.deepEqual(rows.shipping, ['Plasma and buffy coat shipped on dry ice.'])
})

test('singular units, CNB preservation, per-cohort specimens and weights', () => {
  const cohorts = [cohort('a', 'HS'), cohort('b', 'Healthy')]
  const rows = specimenRows(
    {
      types: ['FFPE', 'Core needle biopsy (CNB)', 'Fresh tissue'],
      detail: {
        FFPE: { amount: '1' },
        'Core needle biopsy (CNB)': { amount: '2', preservedAs: 'Frozen', cohortIds: ['a'] },
        'Fresh tissue': { amountByCohort: { a: '200', b: '≤50 mg' } },
      },
      providedBySponsor: 'Streck tubes',
    },
    cohorts,
    'Acme',
  )
  assert.deepEqual(rows.biospecimens, [
    'Fresh tissue.',
    'FFPE — 1 block per subject.',
    'Cohort 1: Core needle biopsy (CNB) — 2 cores per subject, preserved as Frozen.',
    'Acme will provide Streck tubes.',
  ])
  assert.deepEqual(rows.minimumWeight, ['HS: ≥200 mg per tumor.', 'Healthy: ≤50 mg per tumor.'])
  assert.deepEqual(rows.shipping, [
    'Fresh tissue shipped at 2-8 °C.',
    'FFPE shipped ambient.',
    'Core needle biopsy (CNB) shipped on dry ice.',
  ])
})

test('a specimen restricted to no cohort does not print', () => {
  const rows = specimenRows(
    { types: ['Urine'], detail: { Urine: { amount: '10 mL', cohortIds: [] } } },
    [cohort('a', 'A'), cohort('b', 'B')],
    'Acme',
  )
  assert.deepEqual(rows.biospecimens, [])
  assert.deepEqual(rows.shipping, [])
})
