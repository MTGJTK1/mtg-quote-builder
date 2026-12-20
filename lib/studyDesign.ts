/**
 * §04 timepoints, §07 clinical data, §08 reports, §09 timeline & logistics
 * (incl. shipping detail) and §12 callbacks: their stored shape and the
 * sponsor-document lines each generates. Port notes:
 * docs/PORT_NOTES_sections_04_06-12.md; overrides from
 * docs/DECISIONS_2026-12-08_feedback_and_pricing.md.
 *
 * Pure and client-safe. Internal-only fields (clinical data delivery method,
 * report notes marked internal) are kept out of the generated lines.
 */
import type { RichPart } from './document/blocks'
import { parseBullets } from './document/bullets'
import type { Cohort } from './quotes'

// ---------------------------------------------------------------- §04

export type Timepoints = {
  multiple?: boolean
  /** Free text on purpose (spec §4: no anchor/offset). */
  labels?: string[]
  /**
   * Stable ids, parallel to labels: specimens and price lines that belong to
   * one timepoint key on them, so removing an earlier timepoint does not
   * shift them onto the wrong one. Quotes saved before ids existed fall back
   * to positional ids ("tp1"…), which the form replaces on the next edit.
   */
  ids?: string[]
}

export type TimepointItem = {
  id: string
  /** 1-based, as printed: "Timepoint 2". */
  n: number
  /** The rep's label, trimmed; may be blank. */
  label: string
  /** "Timepoint 1 (collected pre-therapy)", or the label if it names itself. */
  printed: string
}

/** The quote's timepoints, or [] for a single collection. */
export function timepointList(t: Timepoints | undefined): TimepointItem[] {
  if (!t?.multiple) return []
  return (t.labels ?? []).map((raw, i) => {
    const label = raw.trim()
    const printed = !label
      ? `Timepoint ${i + 1}`
      : /^timepoint\b/i.test(label)
        ? label
        : `Timepoint ${i + 1} (${label})`
    return { id: t.ids?.[i] || `tp${i + 1}`, n: i + 1, label, printed }
  })
}

/** Ensures every timepoint has a stored id (positional ids become real ones). */
export function withTimepointIds(t: Timepoints): Timepoints {
  const labels = t.labels ?? []
  const ids = labels.map((_, i) => t.ids?.[i] || `tp${i + 1}`)
  return { ...t, ids }
}

/** How many collections per subject: 1 unless multiple timepoints are set. */
export function timepointCount(t: Timepoints | undefined): number {
  if (!t?.multiple) return 1
  return Math.max(1, (t.labels ?? []).length)
}

export function timepointNames(t: Timepoints | undefined): string[] {
  return timepointList(t).map((tp) => tp.label || `Timepoint ${tp.n}`)
}

// ---------------------------------------------------------------- §07

export const CLINICAL_DATA_CATEGORIES = [
  'Demographics',
  'Diagnosis',
  'Medical history',
  'Therapeutic history',
  'Family history',
  'Lifestyle factors (smoking, alcohol)',
  'Disease scoring (EASI, PASI, IHS4…)',
  'Biomarkers',
  'Other',
] as const

export const CLINICAL_DELIVERY_METHODS = [
  'Excel spreadsheet',
  'Paper CRF',
  'EMR entry',
  "Sponsor's EDC",
  'Other',
] as const

export type ClinicalData = {
  required?: string[]
  ifAvailable?: string[]
  otherDetail?: string
  /** Bullets; indentation = sub-bullet (Heather, 10-28). */
  detail?: string
  /** Internal: how the data reaches the sponsor. */
  deliveryMethod?: string
  deliveryDetail?: string
  outcome?: boolean
  outcomeDescription?: string
}

/** "Demographics, diagnosis and medical history" — keeps acronyms. */
function dataList(items: string[], otherDetail?: string): string {
  const words = items.map((it, i) => {
    // The rep's own words for Other print as typed ("Hurley stage").
    if (it === 'Other' && otherDetail?.trim()) return otherDetail.trim()
    // The examples in a category's name are form hints, not quote text.
    const t = it === 'Other' ? 'other data' : it.replace(/\s*\([^)]*…\)$/, '')
    if (i === 0 || /^[A-Z]{2,}/.test(t)) return t
    return t.charAt(0).toLowerCase() + t.slice(1)
  })
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

export function clinicalDataParts(cd: ClinicalData | undefined): RichPart[] {
  if (!cd) return []
  const parts: RichPart[] = []
  const order = (xs: string[] | undefined) =>
    CLINICAL_DATA_CATEGORIES.filter((c) => (xs ?? []).includes(c)) as string[]
  const req = order(cd.required)
  const avail = order(cd.ifAvailable)
  if (req.length) parts.push({ kind: 'heading', text: `${dataList(req, cd.otherDetail)}.` })
  if (avail.length) parts.push({ kind: 'heading', text: `If available: ${dataList(avail, cd.otherDetail)}.` })
  const bullets = parseBullets(cd.detail ?? '')
  if (bullets.length) parts.push({ kind: 'bullets', items: bullets })
  if (cd.outcome) {
    const d = cd.outcomeDescription?.trim()
    parts.push({ kind: 'heading', text: d ? `Outcome / follow-up data: ${sentenceEnd(d)}` : 'Outcome / follow-up data will be provided.' })
  }
  return parts
}

// ---------------------------------------------------------------- §08

export const REPORT_TYPES = [
  'Pathology',
  'Radiology report',
  'Biomarkers',
  'IRB and ICF documentation',
  'Other',
] as const

export const PATHOLOGY_FORMATS = ['Report or summary', 'Full report only', 'Summary only'] as const

export type ReportDetail = { format?: string; other?: string; timepoints?: string; notes?: string }
export type Reports = { types?: Record<string, ReportDetail>; notes?: string }

function reportWhat(type: string, d: ReportDetail): string {
  switch (type) {
    case 'Pathology':
      return d.format === 'Full report only'
        ? 'De-identified pathology report'
        : d.format === 'Summary only'
          ? 'De-identified pathology summary'
          : 'De-identified pathology report or summary'
    case 'Radiology report':
      return 'De-identified radiology report'
    case 'Biomarkers':
      return 'Biomarker results'
    case 'IRB and ICF documentation':
      // Heather, 10-20: sponsors ask for proof of approval and consent.
      return 'IRB approval and informed consent (ICF) documentation'
    default:
      return d.other?.trim() || 'Other report'
  }
}

export function reportLines(r: Reports | undefined): string[] {
  if (!r?.types) return []
  const lines = REPORT_TYPES.filter((t) => r.types![t]).map((t) => {
    const d = r.types![t]
    const tp = d.timepoints?.trim()
    const notes = d.notes?.trim()
    return sentence(`${reportWhat(t, d)}${tp ? ` (${tp})` : ''}${notes ? ` — ${notes}` : ''}`)
  })
  if (r.notes?.trim()) lines.push(sentence(r.notes))
  return lines
}

// ---------------------------------------------------------------- §09

export const SITE_INITIATION_DEFAULT =
  '3-4 weeks after the kick off call and alignment on all study parameters'
export const KICKOFF_DEFAULT = 'Scheduled ~1 week after receipt of PO'

export const FEDEX_SERVICES = [
  'FedEx Priority Overnight',
  'FedEx First Overnight',
  'FedEx Standard Overnight',
  'FedEx 2Day',
  'FedEx International Priority',
  'FedEx International First',
] as const

export const FREIGHT_CLAUSE =
  'It is understood that if freight charges increase dramatically during the study execution, shipping & handling costs may also be increased.'

export type Timeline = {
  kickoff?: boolean
  kickoffTrigger?: string
  /** Undefined = the default sentence; '' = print none. */
  initiation?: string
  enrollment?: string
  /** Per cohort id, when enrollment differs by cohort (10-20). */
  enrollmentByCohort?: Record<string, string>
  perCohort?: boolean
  delivery?: string
  dataDelivery?: string
  maxPerDay?: string
  maxPerWeek?: string
  receivingDays?: string
  blackouts?: string
  // Shipping, printed in Shipping & Handling.
  usDestination?: boolean
  shipTo?: string
  courierService?: string
  shippingDetail?: string
  freightClause?: boolean
}

export function sentence(text: string): string {
  const t = text.trim()
  if (!t) return ''
  const s = t.charAt(0).toUpperCase() + t.slice(1)
  return /[.!?:;]$/.test(s) ? s : `${s}.`
}

function sentenceEnd(text: string): string {
  const t = text.trim()
  return /[.!?]$/.test(t) ? t : `${t}.`
}

const VERB = /^(will|is|are|begins?|occurs?|starts?|takes?|happens?)\b/i
const when = (lead: string, v: string) => sentence(VERB.test(v.trim()) ? `${lead} ${v.trim()}` : `${lead} will occur ${v.trim()}`)
const inDuration = (v: string) => (/^[~<>\d]/.test(v.trim()) ? `in ${v.trim()}` : v.trim())

function joinAnd(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** One paragraph, as the real quotes write it. */
export function timelineText(t: Timeline | undefined, cohorts: Cohort[]): string {
  if (!t) t = {}
  const parts: string[] = []
  if (t.kickoff) {
    const trig = (t.kickoffTrigger ?? KICKOFF_DEFAULT).trim().replace(/^scheduled\s+/i, '')
    parts.push(sentence(`A study kick off call will be scheduled${trig ? ` ${trig}` : ''}`))
  }
  const init = t.initiation === undefined ? SITE_INITIATION_DEFAULT : t.initiation
  if (init.trim()) parts.push(when('Site initiation', init))

  const named = cohorts.filter((c) => c.name.trim())
  if (t.perCohort && named.length > 1) {
    const each = named
      .map((c) => {
        const v = t.enrollmentByCohort?.[c.id]?.trim()
        const n = cohorts.indexOf(c) + 1
        return v ? `Cohort ${n} (${c.name.trim()}) ${inDuration(v)}` : ''
      })
      .filter(Boolean)
    if (each.length) parts.push(sentence(`MT Group expects to complete enrollment of ${joinAnd(each)}`))
  } else if (t.enrollment?.trim()) {
    parts.push(sentence(`MT Group expects to complete enrollment ${inDuration(t.enrollment)}`))
  }
  if (t.delivery?.trim()) parts.push(when('Biospecimen delivery', t.delivery))
  if (t.dataDelivery?.trim()) parts.push(when('Clinical data delivery', t.dataDelivery))
  if (t.maxPerDay?.trim()) parts.push(`No more than ${t.maxPerDay.trim()} subjects will be collected and shipped per day.`)
  if (t.maxPerWeek?.trim()) parts.push(`No more than ${t.maxPerWeek.trim()} subjects will be collected and shipped per week.`)
  if (t.receivingDays?.trim()) parts.push(sentence(`Fresh cases can be received ${t.receivingDays.trim()}`))
  if (t.blackouts?.trim()) parts.push(sentence(t.blackouts))
  return parts.join(' ')
}

export function usDestinationLine(client: string): string {
  return `Shipped to a US-based destination designated by ${client.trim() || 'the sponsor'}.`
}

/** Shipping lines that follow the specimen lines in Shipping & Handling. */
export function shippingExtraLines(t: Timeline | undefined, client: string): string[] {
  if (!t) return []
  const out: string[] = []
  const shipTo = t.shipTo?.trim() ?? ''
  if (t.usDestination && !shipTo.includes('US-based destination designated by')) out.push(usDestinationLine(client))
  if (shipTo) out.push(...shipTo.split('\n').map((l) => l.trim()).filter(Boolean))
  if (t.courierService?.trim()) out.push(sentence(`Shipped via ${t.courierService.trim()}`))
  if (t.shippingDetail?.trim()) out.push(sentence(t.shippingDetail))
  if (t.freightClause) out.push(FREIGHT_CLAUSE)
  return out
}

// ---------------------------------------------------------------- §12

/** John, 2026-12-08: going back to an enrolled subject for something more. */
export const CALLBACK_KINDS = [
  'Additional specimen',
  'Longitudinal specimen',
  'Sponsor-selected subject',
  'Additional clinical data',
] as const

export type Callbacks = {
  enabled?: boolean
  kinds?: string[]
  /** What is collected; bullets. */
  what?: string
  howMany?: string
  conditions?: string
}

const KIND_PROSE: Record<string, string> = {
  'Additional specimen': 'additional biospecimens',
  'Longitudinal specimen': 'a later (longitudinal) collection',
  'Sponsor-selected subject': 'subjects selected by the sponsor',
  'Additional clinical data': 'additional clinical data',
}

export function callbackParts(cb: Callbacks | undefined, client: string): RichPart[] {
  if (!cb?.enabled) return []
  const parts: RichPart[] = []
  const kinds = CALLBACK_KINDS.filter((k) => cb.kinds?.includes(k)).map((k) => KIND_PROSE[k])
  const n = cb.howMany?.trim()
  const lead = `At ${client.trim() || "the sponsor"}'s request, MT Group will contact enrolled subjects again`
  parts.push({
    kind: 'heading',
    text: sentence(`${lead}${kinds.length ? ` for ${joinAnd(kinds)}` : ''}${n ? `, for up to ${n} ${/^1$/.test(n) ? 'callback' : 'callbacks'}` : ''}`),
  })
  const items = parseBullets(cb.what ?? '')
  if (items.length) parts.push({ kind: 'bullets', items })
  if (cb.conditions?.trim()) parts.push({ kind: 'heading', text: sentence(cb.conditions) })
  return parts
}
