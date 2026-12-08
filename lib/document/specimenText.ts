/**
 * The §05 rows of the sponsor quote, as plain lines: Minimum Weight,
 * Biospecimens, Processing, Shipping & Handling. Each becomes an overridable
 * block in sponsorQuote.ts.
 */
import type { Cohort } from '@/lib/quotes'
import {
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
  processing: string[]
  shipping: string[]
}

export function specimenRows(
  data: SpecimensData | undefined,
  cohorts: Cohort[],
  client: string,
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

  // ---- Biospecimens: blood derivatives first, as one draw (Heather's wording)
  const derivatives = printed.filter((s) => s.bloodDerivative)
  if (derivatives.length) {
    const draw = data.bloodDraw ?? {}
    const tubes = tubePhrase(draw.tubeCount, draw.tubeSize, draw.tubeType)
    const names = derivatives.map((s) => specimenProse(s, detail(s)))
    rows.biospecimens.push(
      sentence(
        `Whole blood collected${tubes ? ` in ${tubes}` : ''} and processed to ${joinAnd(names)}` +
          (draw.processingWindow?.trim() ? ` ${draw.processingWindow.trim()}` : ''),
      ),
    )
    const tubeWord = draw.tubeType?.trim() ? `${draw.tubeType.trim().split(/\s+/)[0]} tube` : 'tube'
    const delivered = derivatives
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
    if (delivered.length) rows.biospecimens.push(sentence(joinAnd(delivered)))
  }

  for (const s of printed.filter((x) => !x.bloodDerivative)) {
    const d = detail(s)
    const prefix = cohortPrefix(d, named) ?? ''
    const name = s.named && d.otherName?.trim() ? d.otherName.trim() : s.name
    const parts: string[] = []
    if (s.tubes) {
      const tubes = tubePhrase(d.tubeCount, d.tubeSize, d.tubeType)
      rows.biospecimens.push(sentence(`${prefix}${name} will be collected${tubes ? ` in ${tubes}` : ''}`))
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
    rows.biospecimens.push(sentence(`${prefix}${name}${parts.length ? ` — ${parts.join(', ')}` : ''}`))
  }

  if (data.providedBySponsor?.trim() && client.trim()) {
    const what = data.providedBySponsor.trim()
    // Printed as typed: lower-casing would mangle "Streck tubes".
    rows.biospecimens.push(sentence(`${client.trim()} will provide ${what}`))
  }

  // ---- Processing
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
