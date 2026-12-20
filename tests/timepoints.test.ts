import assert from 'node:assert/strict'
import { test } from 'node:test'

import { sponsorQuoteDocx } from '@/lib/docx/sponsorQuote'
import { printedBlocks, resolveBlocks } from '@/lib/document/blocks'
import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import { printsTerms } from '@/lib/document/terms'
import {
  aliquotsPerSubject,
  lineDetails,
  lineInternalCost,
  suggestedQuantity,
} from '@/lib/priceLineDetails'
import { emptyQuote, type PriceLineValues, type QuoteFormValues } from '@/lib/quoteFormValues'

const MSA =
  'the Biological Materials Supply Agreement by and between Natera and MT Group dated January 23, 2024'

const line = (p: Partial<PriceLineValues>): PriceLineValues => ({
  label: '', rate: '', unit: 'subject', quantity: '', ...p,
})

/** QTE NTA20261219 Longitudinal LBCL - FFPE & plasma, as John entered it. */
function natera(): QuoteFormValues {
  return {
    ...emptyQuote([{ id: 'u1', name: 'John Kibler' }]),
    client: 'Natera',
    sponsorAcronym: 'NTA',
    quoteName: 'Longitudinal LBCL - FFPE & plasma',
    quoteDate: '2026-12-19',
    priceLines: [
      line({ label: 'Timepoint 1', rate: '2850', quantity: '50', timepoint: 't1', siteCost: '650', shipPerAliquot: '35', shipAliquots: '4' }),
      line({ label: 'Timepoint 2', rate: '1850', quantity: '50', timepoint: 't2', siteCost: '450' }),
      line({ label: 'Timepoint 3, if available', rate: '1850', quantity: '50', timepoint: 't3', siteCost: '450' }),
      line({ label: 'Shipping', rate: '150', unit: 'timepoint', quantity: '150' }),
    ],
    formData: {
      header: { validity: '60 Day Quote', serviceTypes: ['Prospective'], governingAgreement: MSA },
      cohorts: [{ id: 'c1', name: 'LBCL', count: '50', upTo: false, unit: 'subject', inclusion: '', exclusion: '', subcohorts: [] }],
      timepoints: {
        multiple: true,
        labels: ['collected pre-therapy', '3-6 weeks after Timepoint 1', '3-6 weeks after Timepoint 2, optional'],
        ids: ['t1', 't2', 't3'],
      },
      specimens: {
        types: ['FFPE', 'Plasma', 'Buffy coat'],
        bloodDraw: { tubeCount: '3', tubeType: 'Streck' },
        detail: {
          FFPE: { amount: '1', timepointIds: ['t1'] },
          Plasma: { aliquots: '1' },
          'Buffy coat': { aliquots: '1', ownDraw: true, tubeCount: '1', tubeType: 'EDTA', timepointIds: ['t1'] },
        },
      },
    },
  }
}

const byId = (v: QuoteFormValues) =>
  Object.fromEntries(composeSponsorQuote(v).map((b) => [b.id, b]))

test('biospecimens print per timepoint when they differ', () => {
  const b = byId(natera())['body.biospecimens']
  assert.deepEqual(b.lines, [
    'Biospecimens will be collected from each subject at the following three timepoints:',
    '• Timepoint 1 (collected pre-therapy) - Whole blood collected in 3 x Streck tubes and processed to plasma. ' +
      'Plasma will be delivered (1 aliquot per Streck tube). ' +
      'Whole blood collected in 1 x EDTA tube and processed to buffy coat. ' +
      'Buffy coat will be delivered (1 aliquot per EDTA tube). FFPE — 1 block per subject.',
    '• Timepoint 2 (3-6 weeks after Timepoint 1) - Whole blood collected in 3 x Streck tubes and processed to plasma. ' +
      'Plasma will be delivered (1 aliquot per Streck tube).',
    '• Timepoint 3 (3-6 weeks after Timepoint 2, optional) - Whole blood collected in 3 x Streck tubes and processed to plasma. ' +
      'Plasma will be delivered (1 aliquot per Streck tube).',
  ])
})

test('identical timepoints print the specimens once, then the timepoints', () => {
  const v = natera()
  v.formData.specimens!.detail = { FFPE: { amount: '1' }, Plasma: {}, 'Buffy coat': {} }
  const lines = byId(v)['body.biospecimens'].lines
  assert.equal(lines.at(-4), 'Collected from each subject at the following three timepoints:')
  assert.equal(lines.at(-1), '• Timepoint 3 (3-6 weeks after Timepoint 2, optional)')
})

test('a single collection prints as before, with no timepoint wording', () => {
  const v = natera()
  v.formData.timepoints = { multiple: false }
  const lines = byId(v)['body.biospecimens'].lines
  assert.ok(lines.every((l) => !/timepoint/i.test(l)))
  assert.ok(lines.some((l) => l.includes('1 x EDTA tube')))
})

test('per-timepoint price lines and shipping per timepoint add up to the quote', () => {
  const b = byId(natera())
  assert.deepEqual(b['pricing.rates'].lines, [
    '$2,850 / subject (Timepoint 1)',
    '$1,850 / subject (Timepoint 2)',
    '$1,850 / subject (Timepoint 3, if available)',
    '$150 / timepoint (Shipping)',
  ])
  assert.equal(b['pricing.total'].lines.at(-1), '$350,000 (Total)')
})

test('quantity suggestions: subjects, or subjects × timepoints', () => {
  const v = natera()
  assert.deepEqual(suggestedQuantity(v.priceLines[3], v.formData), { quantity: 150, why: '50 subjects × 3 timepoints' })
  assert.deepEqual(suggestedQuantity(v.priceLines[0], v.formData), { quantity: 50, why: '50 subjects' })
  // A per-timepoint line pinned to one timepoint counts it once.
  assert.equal(suggestedQuantity({ ...v.priceLines[3], timepoint: 't2' }, v.formData)?.quantity, 50)
})

test('a timepoint line tracks only that timepoint’s specimens', () => {
  const v = natera()
  const t1 = lineDetails(v.priceLines[0], v.formData)
  const t2 = lineDetails(v.priceLines[1], v.formData)
  assert.deepEqual(t1.specimens.map((s) => s.type), ['FFPE', 'Plasma', 'Buffy coat'])
  assert.deepEqual(t2.specimens.map((s) => s.type), ['Plasma'])
  assert.equal(t1.timepoints, 1)
  assert.notEqual(t1.bundleKey, t2.bundleKey)
  // Aliquots per subject from §05: 3 plasma + 1 buffy coat at TP1, 3 at TP2.
  assert.equal(aliquotsPerSubject(v.priceLines[0], v.formData), 4)
  assert.equal(aliquotsPerSubject(v.priceLines[1], v.formData), 3)
})

test('internal costs: site + $/aliquot × aliquots, never in the document', async () => {
  const v = natera()
  const c = lineInternalCost(v.priceLines[0])
  assert.equal(c.perUnit?.toFixed(2), '790.00') // 650 + 35 × 4
  assert.equal(c.total?.toFixed(2), '39500.00')
  assert.equal(c.marginPerUnit?.toFixed(2), '2060.00')
  const text = composeSponsorQuote(v).flatMap((b) => b.lines).join('\n')
  for (const leak of [/\$650\b/, /\$790\b/, /\$35\b/, /\b650\b/, /internal/i]) assert.ok(!leak.test(text), String(leak))
})

test('an MSA reference prints and drops the T&Cs page', async () => {
  const v = natera()
  const b = byId(v)
  assert.deepEqual(b['body.agreement'].lines, [
    `This quote and any order against this quote are governed by ${MSA}.`,
  ])
  assert.equal(printsTerms(v.formData.header?.governingAgreement), false)
  assert.equal(printsTerms(''), true)

  const blocks = printedBlocks(resolveBlocks(composeSponsorQuote(v), v.formData.documentText))
  const docxText = async (agreement?: string) => {
    const buf = await sponsorQuoteDocx({ blocks, preparedBy: { name: 'J', email: 'j@x' }, governingAgreement: agreement })
    return buf.toString('latin1')
  }
  // Word stores text compressed; compare sizes and absence via a re-render.
  const withTerms = await docxText()
  const withoutTerms = await docxText(MSA)
  assert.ok(withoutTerms.length < withTerms.length)
})

test('internal draft rows: costs, margin and notes — only for the internal draft', async () => {
  const { internalRows } = await import('@/lib/document/internalNotes')
  const v = natera()
  v.priceLines[1].internalNote = 'site quoted $450 for TP2-3'
  const rows = internalRows(v)
  const costs = rows.find((r) => r.label === 'Line Costs')!.lines
  assert.equal(
    costs[0],
    'Timepoint 1 — Cost $790.00 / subject: site $650.00 + shipping $140.00 ($35.00 / aliquot × 4). ' +
      'Margin $2,060.00 / subject. Line cost $39,500.00.',
  )
  assert.match(costs[1], /Note: site quoted \$450 for TP2-3$/)
  // Costed lines: 142,500 + 92,500 + 92,500 priced; 39,500 + 22,500 + 22,500 cost.
  assert.deepEqual(rows.find((r) => r.label === 'Cost Summary')!.lines, [
    'Price of costed lines $327,500.00; internal cost $84,500.00; margin $243,000.00 (74%).',
  ])
  // The sponsor composition still carries none of it.
  const sponsor = composeSponsorQuote(v).flatMap((b) => b.lines).join('\n')
  assert.ok(!sponsor.includes('site quoted'))
})
