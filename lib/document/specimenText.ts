/**
 * The §05 rows of the sponsor quote, as plain lines: Minimum Weight,
 * Biospecimens, Processing, Shipping & Handling. Each becomes an overridable
 * block in sponsorQuote.ts.
 */
import type { RichPart } from './blocks'
import type { Cohort } from '@/lib/quotes'
import { timepointList, type Timepoints } from '@/lib/studyDesign'
import {
  collectedAt,
  orderedSpecimens,
  shipsAs,
  specimenProse,
  type SpecimenDetail,
  type SpecimenSpec,
  type SpecimensData,
} from '@/lib/specimens'

export function sentence(text: string): string {
  const t = text.trim()
  if (!t) return ''
  const s = t.charAt(0).toUpperCase() + t.slice(1)
  return /[.!?]$/.test(s) ? s : `${s}.`
}

export function joinAnd(items: string[]): string {
  if (items.length <= 1) return items.join('')
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function plural(noun: string, n: string): string {
  const num = Number(n.trim())
  return Number.isFinite(num) && num === 1 ? noun : `${noun}s`
}

/** "≥100 mg": a bare number gets mg; ≥ unless a comparator is already there. */
export function weightPhrase(v: string | undefined): string {
  let t = (v ?? '').trim()
  if (!t) return ''
  if (/^\d+(\.\d+)?$/.test(t)) t += ' mg'
  return /^[≥≤<>~]/.test(t) ? t : `≥${t}`
}

/** "Cohorts 1 and 3: " when a specimen is not collected from every cohort. */
function cohortPrefix(detail: SpecimenDetail | undefined, cohorts: Cohort[]): string | null {
  if (!detail?.cohortIds || cohorts.length < 2) return ''
  const nums = cohorts
    .map((c, i) => (detail.cohortIds!.includes(c.id) ? String(i + 1) : null))
    .filter((n): n is string => n !== null)
  if (!nums.length) return null
  return `${nums.length > 1 ? 'Cohorts' : 'Cohort'} ${joinAnd(nums)}: `
}

function tubePhrase(count?: string, size?: string, type?: string): string {
  const n = (count ?? '').trim()
  const what = [size?.trim(), type?.trim()].filter(Boolean).join(' ')
  if (!n && !what) return ''
  const tubes = n ? `${plural('tube', n)}` : 'tubes'
  return [n ? `${n} x` : '', what, tubes].filter(Boolean).join(' ')
}

export type SpecimenRows = {
  minimumWeight: string[]
  biospecimens: string[]
  /** Set when the quote has several timepoints: headings and bullets. */
  biospecimensRich?: RichPart[]
  processing: string[]
  shipping: string[]
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n)
}

function providedLine(data: SpecimensData, client: string): string {
  if (!data.providedBySponsor?.trim() || !client.trim()) return ''
  // Printed as typed: lower-casing would mangle "Streck tubes".
  return sentence(`${client.trim()} will provide ${data.providedBySponsor.trim()}`)
}

/**
 * The Biospecimens sentences for a set of specimens: blood derivatives first,
 * one sentence per draw (the shared draw, then any drawn in their own tubes),
 * then everything else in catalogue order.
 */
function biospecimenSentences(printed: SpecimenSpec[], data: SpecimensData, named: Cohort[]): string[] {
  const out: string[] = []
  const detail = (s: SpecimenSpec) => data.detail[s.name] ?? {}
  const derivatives = printed.filter((s) => s.bloodDerivative)
  const shared = derivatives.filter((s) => !detail(s).ownDraw)
  const own = derivatives.filter((s) => detail(s).ownDraw)

  const drawSentence = (
    names: SpecimenSpec[],
    draw: { tubeCount?: string; tubeSize?: string; tubeType?: string; processingWindow?: string },
  ) => {
    const tubes = tubePhrase(draw.tubeCount, draw.tubeSize, draw.tubeType)
    const tubeWord = draw.tubeType?.trim() ? `${draw.tubeType.trim().split(/\s+/)[0]} tube` : 'tube'
    const delivered = names
      .map((s) => {
        const d = detail(s)
        const vial = d.cryovial?.trim()
        const aliq = d.aliquots?.trim()
        if (!vial && !aliq) return ''
        const prefix = cohortPrefix(d, named) ?? ''
        return (
          `${prefix}${specimenProse(s, d)} will be delivered` +
          (vial ? ` in ${vial} cryovials` : '') +
          (aliq ? ` (${aliq} ${plural('aliquot', aliq)} per ${tubeWord})` : '')
        )
      })
      .filter(Boolean)
    out.push(
      sentence(
        `Whole blood collected${tubes ? ` in ${tubes}` : ''} and processed to ${joinAnd(names.map((s) => specimenProse(s, detail(s))))}` +
          (draw.processingWindow?.trim() ? ` ${draw.processingWindow.trim()}` : ''),
      ),
    )
    if (delivered.length) out.push(sentence(joinAnd(delivered)))
  }
  if (shared.length) drawSentence(shared, data.bloodDraw ?? {})
  for (const s of own) {
    const d = detail(s)
    drawSentence([s], { ...d, processingWindow: data.bloodDraw?.processingWindow })
  }

  for (const s of printed.filter((x) => !x.bloodDerivative)) {
    const d = detail(s)
    const prefix = cohortPrefix(d, named) ?? ''
    const name = s.named && d.otherName?.trim() ? d.otherName.trim() : s.name
    const parts: string[] = []
    if (s.tubes) {
      const tubes = tubePhrase(d.tubeCount, d.tubeSize, d.tubeType)
      out.push(sentence(`${prefix}${name} will be collected${tubes ? ` in ${tubes}` : ''}`))
      continue
    }
    if (s.amount === 'count' && d.amount?.trim()) {
      parts.push(`${d.amount.trim()} ${plural(s.countNoun ?? 'unit', d.amount)} per subject`)
    } else if ((s.amount === 'volume' || s.amount === 'freeform') && d.amount?.trim()) {
      parts.push(`${d.amount.trim()} per subject`)
    }
    if (s.preservation && d.preservedAs) parts.push(`preserved as ${d.preservedAs}`)
    if (s.media && d.media?.trim()) parts.push(`in ${d.media.trim()}`)
    if (s.aliquoted && d.aliquots?.trim()) parts.push(`in ${d.aliquots.trim()} ${plural('aliquot', d.aliquots)}`)
    if (s.describe && d.describe?.trim()) parts.push(d.describe.trim())
    out.push(sentence(`${prefix}${name}${parts.length ? ` — ${parts.join(', ')}` : ''}`))
  }
  return out
}

export function specimenRows(
  data: SpecimensData | undefined,
  cohorts: Cohort[],
  client: string,
  timepoints?: Timepoints,
): SpecimenRows {
  const rows: SpecimenRows = { minimumWeight: [], biospecimens: [], processing: [], shipping: [] }
  if (!data) return rows
  const named = cohorts.filter((c) => c.name.trim())
  const all = orderedSpecimens(data.types)
  const detail = (s: SpecimenSpec) => data.detail[s.name] ?? {}
  // A specimen restricted to no cohort at all does not print.
  const printed = all.filter((s) => cohortPrefix(detail(s), named) !== null)

  // ---- Minimum Weight
  for (const s of printed.filter((x) => x.amount === 'mass')) {
    const d = detail(s)
    const per = /tissue/i.test(s.name) ? 'tumor' : specimenProse(s, d)
    if (named.length > 1) {
      named.forEach((c) => {
        const w = weightPhrase(d.amountByCohort?.[c.id])
        if (w) rows.minimumWeight.push(sentence(`${c.name.trim()}: ${w} per ${per}`))
      })
    } else {
      const w = weightPhrase(d.amount)
      if (w) rows.minimumWeight.push(sentence(`${w} per ${per}`))
    }
  }

  // ---- Biospecimens
  const tps = timepointList(timepoints)
  if (tps.length > 1) {
    // Specimens per timepoint (QTE NTA20261219): a heading, then one bullet
    // per timepoint listing what is collected there.
    const at = tps.map((tp) => ({
      tp,
      lines: biospecimenSentences(printed.filter((s) => collectedAt(detail(s), tp.id)), data, named),
    }))
    const same = at.every((x) => x.lines.join(' ') === at[0].lines.join(' '))
    const count = `${numberWord(tps.length)} timepoints`
    const rich: RichPart[] = []
    if (same) {
      // Nothing differs: the specimens once, then when they are collected.
      at[0].lines.forEach((text) => rich.push({ kind: 'heading', text }))
      rich.push({ kind: 'heading', text: `Collected from each subject at the following ${count}:` })
      rich.push({ kind: 'bullets', items: tps.map((tp) => ({ text: tp.printed, children: [] })) })
    } else {
      rich.push({ kind: 'heading', text: `Biospecimens will be collected from each subject at the following ${count}:` })
      rich.push({
        kind: 'bullets',
        items: at.map(({ tp, lines }) => ({
          text: `${tp.printed} - ${lines.length ? lines.join(' ') : 'No biospecimens.'}`,
          children: [],
        })),
      })
    }
    const provided = providedLine(data, client)
    if (provided) rich.push({ kind: 'closing', text: provided })
    rows.biospecimensRich = rich
    rows.biospecimens = rich.flatMap((r) =>
      r.kind === 'bullets' ? r.items.map((it) => `• ${it.text}`) : [r.text],
    )
  } else {
    rows.biospecimens.push(...biospecimenSentences(printed, data, named))
    const provided = providedLine(data, client)
    if (provided) rows.biospecimens.push(provided)
  }

  // ---- Processing
  const derivatives = printed.filter((s) => s.bloodDerivative)
  if (data.protocolDocument?.trim()) {
    rows.processing.push(sentence(`Biospecimens will be processed according to ${data.protocolDocument.trim()}`))
  }
  if (derivatives.length && data.bloodDraw?.processingNotes?.trim()) {
    rows.processing.push(sentence(data.bloodDraw.processingNotes))
  }
  for (const s of printed) {
    const p = detail(s).processing?.trim()
    if (p) rows.processing.push(sentence(`${specimenProse(s, detail(s))}: ${p}`))
  }

  // ---- Shipping: grouped by how the delivered form travels.
  const groups = new Map<string, string[]>()
  for (const s of printed) {
    const how = shipsAs(s, detail(s))
    if (!how) continue
    groups.set(how, [...(groups.get(how) ?? []), specimenProse(s, detail(s))])
  }
  for (const [how, names] of groups) rows.shipping.push(sentence(`${joinAnd(names)} shipped ${how}`))

  return rows
}
