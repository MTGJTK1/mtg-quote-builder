import assert from 'node:assert/strict'
import { test } from 'node:test'

import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import { emptyQuote } from '@/lib/quoteFormValues'
import type { Cohort } from '@/lib/quotes'
import {
  FREIGHT_CLAUSE,
  callbackParts,
  clinicalDataParts,
  reportLines,
  shippingExtraLines,
  timelineText,
  timepointCount,
} from '@/lib/studyDesign'

const cohort = (id: string, name: string): Cohort => ({
  id, name, count: '', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [],
})

test('clinical data: required and if-available lists, Other named, bullets, outcome', () => {
  const parts = clinicalDataParts({
    required: ['Medical history', 'Demographics', 'Other'],
    ifAvailable: ['Biomarkers'],
    otherDetail: 'Hurley stage',
    detail: 'EASI on day of biopsy\n  by the treating physician',
    outcome: true,
    outcomeDescription: '12-month progression',
  })
  assert.deepEqual(parts[0], { kind: 'heading', text: 'Demographics, medical history and Hurley stage.' })
  assert.deepEqual(parts[1], { kind: 'heading', text: 'If available: Biomarkers.' })
  assert.equal(parts[2].kind, 'bullets')
  assert.deepEqual(parts[3], { kind: 'heading', text: 'Outcome / follow-up data: 12-month progression.' })
})

test('reports: pathology format, IRB/ICF, timepoints', () => {
  assert.deepEqual(
    reportLines({
      types: {
        Pathology: { timepoints: 'at diagnosis' },
        'IRB and ICF documentation': {},
        Other: { other: 'Operative note' },
      },
      notes: 'delivered with the clinical data',
    }),
    [
      'De-identified pathology report or summary (at diagnosis).',
      'IRB approval and informed consent (ICF) documentation.',
      'Operative note.',
      'Delivered with the clinical data.',
    ],
  )
})

test('timeline: defaults, clearing, per-cohort enrollment', () => {
  const cohorts = [cohort('a', 'HS'), cohort('b', 'Healthy')]
  assert.equal(
    timelineText({ kickoff: true, enrollment: '6-9 months' }, cohorts),
    'A study kick off call will be scheduled ~1 week after receipt of PO. ' +
      'Site initiation will occur 3-4 weeks after the kick off call and alignment on all study parameters. ' +
      'MT Group expects to complete enrollment in 6-9 months.',
  )
  assert.equal(timelineText({ initiation: '' }, cohorts), '', 'cleared initiation prints nothing')
  assert.equal(
    timelineText({ initiation: '', perCohort: true, enrollmentByCohort: { a: '9 months', b: '3 months' } }, cohorts),
    'MT Group expects to complete enrollment of Cohort 1 (HS) in 9 months and Cohort 2 (Healthy) in 3 months.',
  )
})

test('shipping: US destination once, courier service, freight clause', () => {
  assert.deepEqual(
    shippingExtraLines({ usDestination: true, courierService: 'FedEx Priority Overnight', freightClause: true }, 'Merck'),
    ['Shipped to a US-based destination designated by Merck.', 'Shipped via FedEx Priority Overnight.', FREIGHT_CLAUSE],
  )
  // Not twice when the rep already typed it into the address box.
  assert.deepEqual(
    shippingExtraLines({ usDestination: true, shipTo: 'Shipped to a US-based destination designated by Merck.' }, 'Merck'),
    ['Shipped to a US-based destination designated by Merck.'],
  )
})

test('callbacks and timepoints', () => {
  const parts = callbackParts(
    { enabled: true, kinds: ['Longitudinal specimen', 'Additional specimen'], howMany: '20', what: '2 x 10 mL Streck' },
    'BMS',
  )
  assert.deepEqual(parts[0], {
    kind: 'heading',
    text: "At BMS's request, MT Group will contact enrolled subjects again for additional biospecimens and a later (longitudinal) collection, for up to 20 callbacks.",
  })
  assert.equal(callbackParts({ enabled: false, kinds: ['Additional specimen'] }, 'BMS').length, 0)
  assert.equal(timepointCount({ multiple: true, labels: ['Baseline', '', 'Week 12'] }), 3)
  assert.equal(timepointCount({ multiple: false, labels: ['x', 'y'] }), 1)
})

test('composer: summary drafts itself; timeline off on a design-unchanged extension', () => {
  const v = { ...emptyQuote([{ id: 'u', name: 'R' }]), client: 'Natera' }
  v.formData = {
    cohorts: [cohort('a', 'CRC')],
    specimens: { types: ['Plasma', 'Buffy coat'], detail: {} },
  }
  const b = Object.fromEntries(composeSponsorQuote(v).map((x) => [x.id, x.lines]))
  assert.deepEqual(b['body.summary'], ['The goal of this study is to collect and evaluate plasma and buffy coat from CRC subjects.'])
  assert.ok(b['body.timeline'][0].startsWith('Site initiation'))

  const ext = { ...v, isExtension: true, formData: { ...v.formData, header: { designChanged: false, parentMtNumber: 'MT2291' } } }
  const e = Object.fromEntries(composeSponsorQuote(ext).map((x) => [x.id, x.lines]))
  assert.deepEqual(e['body.timeline'], [])
  assert.match(e['body.summary'][0], /^This study is an extension to the MT2291 study/)
})
