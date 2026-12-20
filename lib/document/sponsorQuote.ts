/**
 * Composes the sponsor quote as labelled blocks, from the form's own values.
 *
 * Pure and client-safe: the form runs it live to show each block's generated
 * text next to its override controls, the preview page runs it on the server,
 * and the Word generator will consume the same blocks. One composition, so the
 * three can never disagree.
 *
 * Internal-only material must never print. Price guidance has no path into
 * this module's input. The price lines do carry internal costs (site cost,
 * shipping per aliquot, internal note): this module reads only their label,
 * rate, unit and quantity — keep it that way (tests/timepoints.test.ts).
 */
import Decimal from 'decimal.js'

import { isFlatFee, lineAmount, quoteTotal, type PriceLineInput } from '@/lib/pricing'
import type { PriceLineValues, QuoteFormValues } from '@/lib/quoteFormValues'
import { VALIDITY_OPTIONS, buildQuoteNumber, cohortCount, unitWord, wholeNumber } from '@/lib/quotes'

import type { DocBlock, RichPart } from './blocks'
import { flattenBullets, parseBullets } from './bullets'
import { specimenRows } from './specimenText'
import { agreementSentence } from './terms'
import { orderedSpecimens, specimenProse } from '@/lib/specimens'
import {
  callbackParts,
  clinicalDataParts,
  reportLines,
  shippingExtraLines,
  timelineText,
} from '@/lib/studyDesign'

/** The plain-text form of rich content, used for overrides and .docx fallbacks. */
function richLines(rich: RichPart[]): string[] {
  return rich.flatMap((r) =>
    r.kind === 'bullets'
      ? flattenBullets(r.items).map((b) => `${'  '.repeat(b.depth)}• ${b.text}`)
      : [r.text],
  )
}

/** "$1,650" for whole dollars, "$1,650.50" otherwise — as the real quotes print. */
export function docMoney(d: Decimal): string {
  const neg = d.isNegative()
  const [whole, cents] = d.abs().toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '−' : ''}$${grouped}${cents === '00' ? '' : `.${cents}`}`
}

export function docDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

type ParsedLine = { values: PriceLineValues; input: PriceLineInput & { rate: Decimal } }

/** Lines with a usable rate. Half-typed lines are skipped; the form flags them. */
export function parsedPriceLines(lines: readonly PriceLineValues[]): ParsedLine[] {
  const out: ParsedLine[] = []
  for (const v of lines) {
    const rateRaw = v.rate.replace(/[$,\s]/g, '')
    const qtyRaw = v.quantity.replace(/[,\s]/g, '')
    if (!rateRaw) continue
    if (qtyRaw && !/^\d+$/.test(qtyRaw)) continue
    let rate: Decimal
    try {
      rate = new Decimal(rateRaw)
    } catch {
      continue
    }
    if (!rate.isFinite()) continue
    out.push({
      values: v,
      input: { rate, unit: v.unit, quantity: qtyRaw && !isFlatFee(v.unit) ? Number(qtyRaw) : null },
    })
  }
  return out
}

/** "$3,850 / subject (CRC)" or, for a flat fee, "$2,500 (Setup fee)". */
function rateLine(p: ParsedLine): string {
  const label = p.values.label.trim()
  const unit = isFlatFee(p.values.unit) ? '' : ` / ${p.values.unit.trim()}`
  return `${docMoney(p.input.rate)}${unit}${label ? ` (${label})` : ''}`
}

/**
 * The summary the builder drafts when the rep leaves §06 blank — real-quote
 * phrasing (port notes §06). Extensions get the extension paragraph.
 */
export function draftSummary(v: QuoteFormValues): string {
  const h = v.formData.header ?? {}
  if (v.isExtension) {
    const mt = h.parentMtNumber?.trim()
    const quote = h.originalStudyQuote?.trim()
    const po = h.originalStudyPo?.trim()
    if (h.followOnKind === 'callback') {
      return (
        `This quote covers callbacks to subjects enrolled in ${mt ? `the ${mt} study` : 'the original study'}, ` +
        `quoted under "${quote || 'the original quote'}"${po ? ` and ordered under "${po}"` : ''}. ` +
        'All other study design elements remain the same.'
      )
    }
    return (
      `This study is an extension to ${mt ? `the ${mt} study` : 'the original study'} that was quoted under ` +
      `"${quote || 'the original quote'}"${po ? ` and ordered under "${po}"` : ''}. ` +
      'All study design elements remain the same except as noted below (pricing repeated for clarity).'
    )
  }
  const sp = v.formData.specimens
  const specs = sp ? orderedSpecimens(sp.types).map((s) => specimenProse(s, sp.detail[s.name])) : []
  const pop = (v.formData.cohorts ?? []).map((c) => c.name.trim()).filter(Boolean)
  if (!specs.length && !pop.length) return ''
  const and = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
  return `The goal of this study is to collect and evaluate ${and(specs) || 'biospecimens'} from ${and(pop) || 'study'} subjects.`
}

export const TOTAL_DISPLAYS = [
  { value: 'lines', label: 'Each line, then the total' },
  { value: 'total', label: 'Just the total' },
  { value: 'perSubject', label: 'Per subject, then the total' },
  { value: 'perShipment', label: 'Per shipment, then the total' },
] as const
export type TotalDisplay = (typeof TOTAL_DISPLAYS)[number]['value']

/**
 * The Total Study Costs block, as the rep chose it shown (decisions
 * 2026-12-08, Part 1, "Display of the total"). The arithmetic underneath is
 * always the sum of the lines; only the presentation changes. Per subject
 * divides by the cohorts' subjects, per shipment by the shipment lines'
 * quantities — and falls back to each line when there is nothing to divide by.
 */
function totalLines(
  v: QuoteFormValues,
  counted: { p: ParsedLine; amount: Decimal }[],
  total: Decimal,
): string[] {
  const display = (v.formData.totalDisplay as TotalDisplay | undefined) ?? 'lines'
  const totalLine = `${docMoney(total)} (Total)`
  const per = (n: number, unit: string) => `${docMoney(total.div(n).toDecimalPlaces(2))} / ${unit}`
  if (display === 'total') return [totalLine]
  if (display === 'perSubject') {
    const subjects = (v.formData.cohorts ?? []).reduce((n, c) => n + cohortCount(c), 0)
    if (subjects > 0) return [per(subjects, 'subject'), totalLine]
  }
  if (display === 'perShipment') {
    const shipments = counted
      .filter(({ p }) => p.values.unit.trim().toLowerCase() === 'shipment')
      .reduce((n, { p }) => n + (p.input.quantity ?? 0), 0)
    if (shipments > 0) return [per(shipments, 'shipment'), totalLine]
  }
  // The real quotes list each addend, then the total (spec §3).
  return [
    ...(counted.length > 1
      ? counted.map(({ p, amount }) => {
          const label = p.values.label.trim()
          return `${docMoney(amount)}${label ? ` (${label})` : ''}`
        })
      : []),
    totalLine,
  ]
}

type Draft = Omit<DocBlock, 'lines'> & { lines: (string | undefined | null | false)[] }

export function composeSponsorQuote(v: QuoteFormValues): DocBlock[] {
  const header = v.formData.header ?? {}
  const blocks: DocBlock[] = []
  const add = (b: Draft) =>
    blocks.push({
      ...b,
      lines: b.lines.filter((l): l is string => typeof l === 'string' && l.trim() !== ''),
    })

  // ---- header: facts, not prose. Edited in §01, not overridden here.
  add({
    id: 'header.requestor', label: 'Requestor', part: 'header', editable: false,
    lines: [header.sponsorContactName, header.sponsorContactEmail],
  })
  add({ id: 'header.client', label: 'Client', part: 'header', editable: false, lines: [v.client] })
  const date = docDate(v.quoteDate)
  add({
    id: 'header.date', label: 'Quote Date', part: 'header', editable: false,
    // The form shows the first option until the rep changes it, so the
    // document must assume the same rather than print no validity at all.
    lines: [date && `${date} (${header.validity || VALIDITY_OPTIONS[0]})`],
  })
  const qDate = new Date(`${v.quoteDate}T00:00:00Z`)
  add({
    id: 'header.number', label: 'Quote Number', part: 'header', editable: false,
    lines: [
      v.client.trim() && v.quoteName.trim() && !Number.isNaN(qDate.getTime())
        ? buildQuoteNumber({
            sponsorAcronym: v.sponsorAcronym,
            client: v.client,
            quoteDate: qDate,
            quoteName: v.quoteName,
          })
        : '',
    ],
  })

  // ---- body
  add({
    id: 'body.summary', label: 'Summary', part: 'body', editable: true,
    lines: [(v.formData.summary?.summaryText ?? '').trim() || draftSummary(v)],
  })
  // An MSA reference replaces the T&Cs page, so it is a fact from §01, not
  // wording a rep can hide here (hiding it would leave the quote with no terms).
  if (header.governingAgreement?.trim()) {
    add({
      id: 'body.agreement', label: 'Governing Agreement', part: 'body', editable: false,
      lines: [agreementSentence(header.governingAgreement)],
    })
  }
  const services = header.serviceTypes ?? []
  add({
    id: 'body.serviceType', label: 'Service Type', part: 'body', editable: true,
    lines: [services.length ? `${services.join(' and ')} collection` : ''],
  })

  // ---- §03 cohorts
  // A design-unchanged extension prints only what differs (spec §2, §01):
  // the cohorts gaining subjects, without their (unchanged) criteria.
  const minimalExtension = v.isExtension && header.designChanged === false
  const cohorts = (v.formData.cohorts ?? []).filter((c) =>
    minimalExtension
      ? cohortCount(c) > 0
      : c.name.trim() || cohortCount(c) || c.inclusion.trim() || c.exclusion.trim(),
  )
  const many = cohorts.length > 1
  // Cohort numbers are the form's (and the parent study's), even when some
  // cohorts are not printed.
  const all = v.formData.cohorts ?? []
  const num = (c: (typeof all)[number]) => all.indexOf(c) + 1
  const more = minimalExtension ? 'additional ' : ''
  add({
    id: 'body.size', label: minimalExtension ? 'Additional Subjects' : 'Size', part: 'body', editable: true,
    lines: cohorts.flatMap((c) => {
      const n = cohortCount(c)
      const name = c.name.trim() || `Cohort ${num(c)}`
      const head = many ? `Cohort ${num(c)}. ` : ''
      const count = n ? ` (${c.upTo ? 'up to ' : ''}${n} ${more}${unitWord(c.unit, n)})` : ''
      return [
        `${head}${name}${count}`,
        ...c.subcohorts.map((s, j) => {
          const sn = wholeNumber(s.count)
          const label = s.note.trim() || `Subcohort ${j + 1}`
          return `    ${num(c)}${String.fromCharCode(97 + j)}. ${label}${sn ? ` (${sn} ${more}${unitWord(c.unit, sn)})` : ''}`
        }),
      ]
    }),
  })

  // I/E per cohort, as on the multi-cohort quotes. Not overridable: the
  // criteria are already free text, edited in §03.
  cohorts.forEach((c) => {
    if (minimalExtension) return // criteria are the parent's, unchanged
    const inc = parseBullets(c.inclusion)
    const exc = parseBullets(c.exclusion)
    if (!inc.length && !exc.length) return
    const rich: RichPart[] = []
    if (inc.length) rich.push({ kind: 'heading', text: 'Inclusions' }, { kind: 'bullets', items: inc })
    if (exc.length) rich.push({ kind: 'heading', text: 'Exclusions' }, { kind: 'bullets', items: exc })
    // Closes the cohort's criteria so a site can't read an omission as an
    // unstated allowance (spec §3).
    rich.push({ kind: 'closing', text: 'No additional inclusions or exclusions.' })
    blocks.push({
      id: `body.ie.${c.id}`,
      label: many ? `Cohort ${num(c)} I/E Criteria` : 'Inclusions / Exclusions',
      part: 'body',
      editable: false,
      rich,
      lines: richLines(rich),
    })
  })

  // ---- §05 biospecimens
  // §04 is not asked on a retrospective-only or design-unchanged quote, so
  // timepoints left over from an earlier answer must not print.
  const retroOnly = services.length === 1 && services[0] === 'Retrospective'
  const sp = specimenRows(
    v.formData.specimens,
    v.formData.cohorts ?? [],
    v.client,
    retroOnly || minimalExtension ? undefined : v.formData.timepoints,
  )
  add({ id: 'body.minimumWeight', label: 'Minimum Weight', part: 'body', editable: true, lines: sp.minimumWeight })
  if (sp.biospecimensRich) {
    blocks.push({
      id: 'body.biospecimens', label: 'Biospecimens', part: 'body', editable: true,
      rich: sp.biospecimensRich, lines: richLines(sp.biospecimensRich),
    })
  } else {
    add({ id: 'body.biospecimens', label: 'Biospecimens', part: 'body', editable: true, lines: sp.biospecimens })
  }
  add({ id: 'body.processing', label: 'Processing', part: 'body', editable: true, lines: sp.processing })

  // ---- §07 clinical data, §08 reports, §12 callbacks, §09 timeline
  const cd = clinicalDataParts(v.formData.clinicalData)
  if (cd.length) {
    blocks.push({ id: 'body.clinicalData', label: 'Clinical Data', part: 'body', editable: true, rich: cd, lines: richLines(cd) })
  }
  add({ id: 'body.reports', label: 'Reports', part: 'body', editable: true, lines: reportLines(v.formData.reports) })
  const cb = callbackParts(v.formData.callbacks, v.client)
  if (cb.length) {
    blocks.push({ id: 'body.callbacks', label: 'Callbacks', part: 'body', editable: true, rich: cb, lines: richLines(cb) })
  }
  // Blankable as a whole by the block's "Don't print" (12-03); never on a
  // design-unchanged extension, where the section is not asked.
  add({
    id: 'body.timeline', label: 'Timeline', part: 'body', editable: true,
    lines: [minimalExtension ? '' : timelineText(v.formData.timeline, v.formData.cohorts ?? [])],
  })
  add({
    id: 'body.shipping', label: 'Shipping & Handling', part: 'body', editable: true,
    lines: [...sp.shipping, ...shippingExtraLines(v.formData.timeline, v.client)],
  })

  // Free-text rows for anything that fits nowhere else — credit usage, special
  // terms (Heather, 2026-12-03). Typed directly, so nothing to override.
  ;(v.formData.additional ?? []).forEach((row, i) => {
    add({
      id: `additional.${i}`, label: row.label.trim(), part: 'body', editable: false,
      lines: row.text.split('\n'),
    })
  })

  // ---- pricing
  const lines = parsedPriceLines(v.priceLines)
  add({
    id: 'pricing.rates', label: 'Biospecimen & Data Costs', part: 'pricing', editable: true,
    // Rates only. One-off amounts (setup fee, PO allocation, credit) are not
    // rates; they appear in the Total Study Cost breakdown below.
    lines: lines.filter((p) => !isFlatFee(p.values.unit)).map(rateLine),
  })

  const counted = lines.flatMap((p) => {
    const amount = lineAmount(p.input)
    return amount ? [{ p, amount }] : []
  })
  const total = quoteTotal(lines.map((p) => p.input))
  add({
    id: 'pricing.total', label: 'Total Study Costs', part: 'pricing', editable: true,
    lines: counted.length ? totalLines(v, counted, total) : [],
  })

  return blocks
}
