'use client'

/**
 * §04 Collection timepoints, §07 Clinical data, §08 Reports, §09 Timeline &
 * logistics (with shipping detail) and §12 Callbacks. Port notes:
 * docs/PORT_NOTES_sections_04_06-12.md. What each prints: lib/studyDesign.ts.
 */
import { useId, type ReactNode } from 'react'

import { BulletListField } from '@/components/ui/BulletListField'
import type { Cohort } from '@/lib/quotes'
import {
  CALLBACK_KINDS,
  CLINICAL_DATA_CATEGORIES,
  CLINICAL_DELIVERY_METHODS,
  FEDEX_SERVICES,
  FREIGHT_CLAUSE,
  KICKOFF_DEFAULT,
  PATHOLOGY_FORMATS,
  REPORT_TYPES,
  SITE_INITIATION_DEFAULT,
  usDestinationLine,
  type Callbacks,
  type ClinicalData,
  type ReportDetail,
  type Reports,
  type Timeline,
  type Timepoints,
  withTimepointIds,
} from '@/lib/studyDesign'
import { newId } from '@/lib/quoteFormValues'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 disabled:opacity-60 dark:border-white/20 dark:focus:border-white/50'

function Text({
  label,
  value,
  onChange,
  placeholder,
  hint,
  rows,
  internal,
}: {
  label: string
  value: string | undefined
  onChange: (v: string) => void
  placeholder?: string
  hint?: ReactNode
  rows?: number
  internal?: boolean
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label} {internal && <span className="text-xs font-normal opacity-50">(internal)</span>}
      </label>
      {rows ? (
        <textarea id={id} rows={rows} className={field} value={value ?? ''} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />
      ) : (
        <input id={id} className={field} value={value ?? ''} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />
      )}
      {hint && <p id={`${id}-h`} className="mt-1 text-xs opacity-50">{hint}</p>}
    </div>
  )
}

function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" className="size-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

// ---------------------------------------------------------------- §04

export function TimepointsSection({ value, onChange }: { value: Timepoints; onChange: (v: Timepoints) => void }) {
  const name = useId()
  const labels = value.labels ?? []
  const ids = withTimepointIds(value).ids ?? []
  // Every change stores ids beside the labels, so specimens and price lines
  // tied to a timepoint stay tied to it when another is removed.
  const set = (nextLabels: string[], nextIds: string[]) => onChange({ ...value, labels: nextLabels, ids: nextIds })
  return (
    <div className="grid gap-3">
      <div role="radiogroup" aria-label="Collections per subject" className="flex gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name={name} checked={!value.multiple} onChange={() => onChange({ ...value, multiple: false })} />
          Single collection
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name={name} checked={!!value.multiple}
            onChange={() =>
              labels.length
                ? onChange({ ...value, multiple: true, ids })
                : onChange({ ...value, multiple: true, labels: ['', ''], ids: [newId(), newId()] })
            } />
          Multiple timepoints
        </label>
      </div>
      {value.multiple && (
        <>
          {labels.map((l, i) => (
            <div key={ids[i]} className="flex items-center gap-2">
              <span className="w-24 shrink-0 text-sm opacity-70">Timepoint {i + 1}</span>
              <input aria-label={`Timepoint ${i + 1}`} className={field} value={l}
                placeholder={i === 0 ? 'e.g. collected pre-therapy' : `e.g. 3-6 weeks after Timepoint ${i}`}
                onChange={(e) => set(labels.map((x, j) => (j === i ? e.target.value : x)), ids)} />
              <button type="button" className="text-xs text-red-600 underline dark:text-red-400" aria-label={`Remove timepoint ${i + 1}`}
                onClick={() => set(labels.filter((_, j) => j !== i), ids.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="self-start rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
            onClick={() => set([...labels, ''], [...ids, newId()])}>
            Add a timepoint
          </button>
          <p className="text-xs opacity-50">
            Labels are free text on purpose — write windows directly. They print as
            &ldquo;Timepoint 1 (your label)&rdquo;. In §05, choose which biospecimens are collected at each
            timepoint; in §10, a price line can price one timepoint.
          </p>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- §07

export function ClinicalDataSection({ value, onChange }: { value: ClinicalData; onChange: (v: ClinicalData) => void }) {
  const set = (patch: Partial<ClinicalData>) => onChange({ ...value, ...patch })
  const req = value.required ?? []
  const avail = value.ifAvailable ?? []
  const choose = (cat: string, to: 'none' | 'req' | 'avail') =>
    set({
      required: to === 'req' ? [...req.filter((c) => c !== cat), cat] : req.filter((c) => c !== cat),
      ifAvailable: to === 'avail' ? [...avail.filter((c) => c !== cat), cat] : avail.filter((c) => c !== cat),
    })
  const methodId = useId()
  const otherOn = req.includes('Other') || avail.includes('Other')

  return (
    <div className="grid gap-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs opacity-60">
            <th className="py-1 font-medium">Data</th>
            <th className="w-28 font-medium">Not needed</th>
            <th className="w-24 font-medium">Required</th>
            <th className="w-24 font-medium">If available</th>
          </tr>
        </thead>
        <tbody>
          {CLINICAL_DATA_CATEGORIES.map((cat) => {
            const state = req.includes(cat) ? 'req' : avail.includes(cat) ? 'avail' : 'none'
            return (
              <tr key={cat} className="border-t border-black/5 dark:border-white/10">
                <td className="py-1.5">{cat}</td>
                {(['none', 'req', 'avail'] as const).map((opt) => (
                  <td key={opt}>
                    <input type="radio" name={`cd-${cat}`} checked={state === opt} onChange={() => choose(cat, opt)}
                      aria-label={`${cat} — ${opt === 'none' ? 'Not needed' : opt === 'req' ? 'Required' : 'If available'}`} />
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {otherOn && <Text label="Other data — what exactly" value={value.otherDetail} onChange={(otherDetail) => set({ otherDetail })} />}
      <BulletListField label="Additional data detail" rows={3} value={value.detail ?? ''} onChange={(detail) => set({ detail })}
        placeholder={'e.g. EASI score collected on day of biopsy\nCohort 1 only: stage, grade, TNM\n  date of colonoscopy and date of surgery'} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={methodId} className="mb-1.5 block text-sm font-medium">
            Delivery method <span className="text-xs font-normal opacity-50">(internal)</span>
          </label>
          <select id={methodId} className={field} value={value.deliveryMethod ?? CLINICAL_DELIVERY_METHODS[0]}
            onChange={(e) => set({ deliveryMethod: e.target.value })} aria-describedby={`${methodId}-h`}>
            {CLINICAL_DELIVERY_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <p id={`${methodId}-h`} className="mt-1 text-xs opacity-50">
            EDC entry is real site burden — some sites decline over it, and it gets priced.
          </p>
        </div>
        <Text label="Delivery detail" internal value={value.deliveryDetail} onChange={(deliveryDetail) => set({ deliveryDetail })}
          placeholder="e.g. Example AA data needed_21Jul2026.xls" />
      </div>
      <Check label="Outcome / follow-up data required" checked={!!value.outcome} onChange={(outcome) => set({ outcome })} />
      {value.outcome && (
        <Text label="Outcome / follow-up description" rows={2} value={value.outcomeDescription}
          onChange={(outcomeDescription) => set({ outcomeDescription })} placeholder="e.g. 12-month progression status" />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- §08

export function ReportsSection({ value, onChange }: { value: Reports; onChange: (v: Reports) => void }) {
  const types = value.types ?? {}
  const setType = (t: string, d: ReportDetail | null) => {
    const next = { ...types }
    if (d) next[t] = d
    else delete next[t]
    onChange({ ...value, types: next })
  }
  return (
    <div className="grid gap-3">
      {REPORT_TYPES.map((t) => {
        const d = types[t]
        return (
          <div key={t}>
            <Check label={t} checked={!!d} onChange={(on) => setType(t, on ? {} : null)} />
            {d && (
              <div className="mt-2 ml-6 grid gap-3 sm:grid-cols-2">
                {t === 'Pathology' && (
                  <Select label="Format" value={d.format ?? PATHOLOGY_FORMATS[0]} options={PATHOLOGY_FORMATS}
                    onChange={(format) => setType(t, { ...d, format })} />
                )}
                {t === 'Other' && <Text label="Which report" value={d.other} onChange={(other) => setType(t, { ...d, other })} />}
                <Text label={`Timepoint(s) covered — ${t}`} value={d.timepoints} placeholder="e.g. at diagnosis, at surgery"
                  onChange={(timepoints) => setType(t, { ...d, timepoints })} />
                <Text label={`Notes — ${t}`} value={d.notes} onChange={(notes) => setType(t, { ...d, notes })} />
              </div>
            )}
          </div>
        )
      })}
      <Text label="General report notes" rows={2} value={value.notes} placeholder="Delivery timing, required vs. optional…"
        onChange={(notes) => onChange({ ...value, notes })} />
    </div>
  )
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <select id={id} className={field} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  )
}

// ---------------------------------------------------------------- §09

export function TimelineSection({
  value,
  onChange,
  cohorts,
  client,
  collectsFresh,
}: {
  value: Timeline
  onChange: (v: Timeline) => void
  cohorts: Cohort[]
  client: string
  collectsFresh: boolean
}) {
  const set = (patch: Partial<Timeline>) => onChange({ ...value, ...patch })
  const named = cohorts.filter((c) => c.name.trim())
  const courierId = useId()
  const usLine = usDestinationLine(client)

  return (
    <div className="grid gap-4">
      <Check label="Kickoff call required" checked={!!value.kickoff} onChange={(kickoff) => set({ kickoff })} />
      {value.kickoff && (
        <Text label="Kickoff call trigger" value={value.kickoffTrigger ?? KICKOFF_DEFAULT} onChange={(kickoffTrigger) => set({ kickoffTrigger })} />
      )}
      <Text label="Site initiation" value={value.initiation ?? SITE_INITIATION_DEFAULT} onChange={(initiation) => set({ initiation })}
        hint="Clear it to leave site initiation out of the quote." />
      {named.length > 1 && (
        <Check label="Enrollment time differs by cohort" checked={!!value.perCohort} onChange={(perCohort) => set({ perCohort })} />
      )}
      {value.perCohort && named.length > 1 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {named.map((c) => (
            <Text key={c.id} label={`Enrollment completion — Cohort ${cohorts.indexOf(c) + 1}: ${c.name.trim()}`}
              value={value.enrollmentByCohort?.[c.id]} placeholder="e.g. 6-9 months"
              onChange={(v) => set({ enrollmentByCohort: { ...value.enrollmentByCohort, [c.id]: v } })} />
          ))}
        </div>
      ) : (
        <Text label="Enrollment completion" value={value.enrollment} placeholder="e.g. 6-9 months"
          onChange={(enrollment) => set({ enrollment })} hint="Free text so ranges work." />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Text label="Biospecimen delivery" value={value.delivery} placeholder="e.g. within 30 days of collection, or leave blank"
          onChange={(delivery) => set({ delivery })} />
        <Text label="Clinical data delivery" value={value.dataDelivery} placeholder="e.g. 2-3 weeks after the biospecimens, or leave blank"
          onChange={(dataDelivery) => set({ dataDelivery })} />
      </div>
      {collectsFresh && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Text label="Maximum subjects delivered per day" value={value.maxPerDay} placeholder="e.g. 4, or blank for no cap"
            onChange={(maxPerDay) => set({ maxPerDay })} />
          <Text label="Maximum subjects delivered per week" value={value.maxPerWeek} placeholder="e.g. 75, or blank for no cap"
            onChange={(maxPerWeek) => set({ maxPerWeek })} />
          <Text label="Days fresh cases can be received" value={value.receivingDays} placeholder="e.g. Mon-Fri"
            onChange={(receivingDays) => set({ receivingDays })} />
        </div>
      )}
      <Text label="Blackout delivery days" value={value.blackouts}
        placeholder="e.g. no subjects in January; lab closed 20 Dec – 2 Jan, or leave blank" onChange={(blackouts) => set({ blackouts })} />
      <p className="text-xs opacity-60">
        To leave the whole timeline off the quote, choose &ldquo;Don&apos;t print&rdquo; for Timeline under Quote wording.
      </p>

      <h3 className="mt-2 text-sm font-semibold">Shipping</h3>
      <p className="-mt-3 text-xs opacity-60">
        What each biospecimen ships as is written for you from §05. Shipping is priced as a line in §10.
      </p>
      <div>
        <Check label="The sponsor’s destination is US-based" checked={!!value.usDestination} onChange={(usDestination) => set({ usDestination })} />
        {value.usDestination && <p className="mt-1 ml-6 text-xs opacity-60">Prints: &ldquo;{usLine}&rdquo;</p>}
      </div>
      <Text label="Ship-to address(es)" rows={2} value={value.shipTo} onChange={(shipTo) => set({ shipTo })}
        placeholder={`Only if known — e.g. ${client.trim() || 'the sponsor'}, 1 Main St, Boston, MA`} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={courierId} className="mb-1.5 block text-sm font-medium">Courier service</label>
          <input id={courierId} list={`${courierId}-list`} className={field} value={value.courierService ?? ''}
            placeholder="e.g. FedEx Priority Overnight" onChange={(e) => set({ courierService: e.target.value })} />
          <datalist id={`${courierId}-list`}>
            {FEDEX_SERVICES.map((s) => <option key={s} value={s} />)}
          </datalist>
        </div>
        <Text label="Additional shipping detail" value={value.shippingDetail} placeholder="TempTale, kits, labels…"
          onChange={(shippingDetail) => set({ shippingDetail })} />
      </div>
      <div>
        <Check label="Shipping costs may rise with freight charges" checked={!!value.freightClause} onChange={(freightClause) => set({ freightClause })} />
        {value.freightClause && <p className="mt-1 ml-6 text-xs opacity-60">Prints: &ldquo;{FREIGHT_CLAUSE}&rdquo;</p>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- §12

export function CallbacksSection({ value, onChange }: { value: Callbacks; onChange: (v: Callbacks) => void }) {
  const set = (patch: Partial<Callbacks>) => onChange({ ...value, ...patch })
  const kinds = value.kinds ?? []
  return (
    <div className="grid gap-4">
      <Check label="This quote includes callbacks" checked={!!value.enabled} onChange={(enabled) => set({ enabled })} />
      <p className="-mt-2 text-xs opacity-60">
        Going back to an enrolled subject for something more. Price them in §10 with a line per{' '}
        <strong>callback</strong>.
      </p>
      {value.enabled && (
        <>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">What for</legend>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {CALLBACK_KINDS.map((k) => (
                <Check key={k} label={k} checked={kinds.includes(k)}
                  onChange={(on) => set({ kinds: on ? [...kinds, k] : kinds.filter((x) => x !== k) })} />
              ))}
            </div>
          </fieldset>
          <BulletListField label="What is collected" rows={3} value={value.what ?? ''} onChange={(what) => set({ what })}
            placeholder={'e.g. 2 x 10 mL Streck tubes per callback\nUpdated treatment history'} />
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <Text label="How many callbacks" value={value.howMany} placeholder="e.g. 20" onChange={(howMany) => set({ howMany })} />
            <Text label="Conditions" value={value.conditions} onChange={(conditions) => set({ conditions })}
              placeholder="e.g. Subjects must re-consent; not every subject will be reachable." />
          </div>
        </>
      )}
    </div>
  )
}
