'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useMemo, useState } from 'react'

import { CohortsSection } from '@/components/sections/03-Cohorts'
import { BiospecimensSection, emptySpecimens } from '@/components/sections/05-Biospecimens'
import { DocumentTextEditor } from '@/components/quotes/DocumentTextEditor'
import { DealLookup } from '@/components/quotes/DealLookup'
import { PriceLinesEditor } from '@/components/quotes/PriceLinesEditor'
import type { DealDetail } from '@/lib/hubspot'
import {
  CallbacksSection,
  ClinicalDataSection,
  ReportsSection,
  TimelineSection,
  TimepointsSection,
} from '@/components/sections/StudySections'
import { timepointList } from '@/lib/studyDesign'
import { TOTAL_DISPLAYS, draftSummary } from '@/lib/document/sponsorQuote'
import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import { orderedSpecimens } from '@/lib/specimens'
import type { QuoteFormValues, Rep } from '@/lib/quoteFormValues'
import {
  QUOTE_STATUSES,
  SERVICE_TYPES,
  VALIDITY_OPTIONS,
} from '@/lib/quotes'

const label = 'block text-sm font-medium mb-1.5'
const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50'

/**
 * Pairs a <label> with its control via a generated id, so screen readers
 * announce the field and clicking the label focuses the input. Sibling
 * label/input markup without this association reads as an unlabelled box.
 */
function Field({
  label: text,
  required,
  hint,
  className = '',
  children,
}: {
  label: string
  required?: boolean
  hint?: string
  className?: string
  children: (id: string) => React.ReactNode
}) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className={label}>
        {text} {required && <Required />}
      </label>
      {children(id)}
      {hint && <p className="mt-1.5 text-xs opacity-50">{hint}</p>}
    </div>
  )
}

export function QuoteForm({
  reps,
  initial,
  quoteId,
  hubspot = false,
}: {
  reps: Rep[]
  initial: QuoteFormValues
  quoteId?: string
  /** Whether the server has a HubSpot token (lib/hubspot.ts). */
  hubspot?: boolean
}) {
  const router = useRouter()
  const [values, setValues] = useState<QuoteFormValues>(initial)
  const [errors, setErrors] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [downloading, setDownloading] = useState<'' | 'internal' | 'sponsor'>('')

  function set<K extends keyof QuoteFormValues>(key: K, value: QuoteFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
  }

  function setHeader(key: string, value: unknown) {
    setValues((v) => ({
      ...v,
      formData: { ...v.formData, header: { ...v.formData.header, [key]: value } },
    }))
  }

  /** Fills from the HubSpot deal, but only what the rep has left blank. */
  function fillFromDeal(deal: DealDetail) {
    setValues((v) => {
      const h = v.formData.header ?? {}
      const blank = (s: string | undefined) => !s?.trim()
      return {
        ...v,
        hubspotDealName: deal.name,
        client: blank(v.client) && deal.company ? deal.company.name : v.client,
        sponsorAcronym: blank(v.sponsorAcronym) && deal.acronym ? deal.acronym : v.sponsorAcronym,
        formData: {
          ...v.formData,
          header: {
            ...h,
            hubspotDealId: deal.id,
            hubspotCompanyId: deal.company?.id,
            hubspotContactId: deal.contact?.id,
            sponsorContactName:
              blank(h.sponsorContactName) && deal.contact ? deal.contact.name : h.sponsorContactName,
            sponsorContactEmail:
              blank(h.sponsorContactEmail) && deal.contact ? deal.contact.email : h.sponsorContactEmail,
          },
        },
      }
    })
  }

  function setFormData<K extends string>(key: K, value: unknown) {
    setValues((v) => ({ ...v, formData: { ...v.formData, [key]: value } }))
  }

  const blocks = useMemo(() => composeSponsorQuote(values), [values])
  const additional = values.formData.additional ?? []

  const header = values.formData.header ?? {}
  const serviceTypes = header.serviceTypes ?? []
  const retrospectiveOnly = serviceTypes.length === 1 && serviceTypes[0] === 'Retrospective'
  // A design-unchanged extension or callback quote asks only what differs.
  const minimal = values.isExtension && header.designChanged === false
  const specimenTypesTicked = values.formData.specimens?.types ?? []
  // Daily/weekly caps and receiving days only matter for fresh collections.
  const collectsFresh =
    !retrospectiveOnly && ['Fresh tissue', 'Whole blood', 'Urine'].some((t) => specimenTypesTicked.includes(t))

  function toggleServiceType(type: string) {
    setHeader(
      'serviceTypes',
      serviceTypes.includes(type)
        ? serviceTypes.filter((t) => t !== type)
        : [...serviceTypes, type],
    )
  }

  /** The Word file from the form as it stands: unsaved, even incomplete. */
  async function downloadDraft(kind: 'internal' | 'sponsor') {
    setDownloading(kind)
    try {
      const response = await fetch(`/api/quotes/draft-docx${kind === 'internal' ? '?internal=1' : ''}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (!response.ok) {
        setErrors(['Could not build the Word file. Try again, or save and use the download buttons at the top of the page.'])
        return
      }
      const blob = await response.blob()
      const disposition = response.headers.get('Content-Disposition') ?? ''
      const name = decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(disposition)?.[1] ?? 'quote (draft).docx')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } finally {
      setDownloading('')
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setErrors([])

    const response = await fetch(
      quoteId ? `/api/quotes/${quoteId}` : '/api/quotes',
      {
        method: quoteId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          formData: {
            ...values.formData,
            summary: { ...values.formData.summary, quoteName: values.quoteName },
          },
        }),
      },
    )

    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      setErrors(body.errors ?? [body.error ?? 'Could not save this quote.'])
      setSaving(false)
      return
    }

    const { id } = await response.json()
    router.push(`/quotes/${quoteId ?? id}`)
    router.refresh()
  }

  async function remove() {
    if (!quoteId) return
    if (!confirm('Delete this quote? This cannot be undone.')) return
    setDeleting(true)
    await fetch(`/api/quotes/${quoteId}`, { method: 'DELETE' })
    router.push('/quotes')
    router.refresh()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-8">
      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-md border border-red-500/40 bg-red-500/5 px-4 py-3 text-sm"
        >
          <p className="mb-1.5 font-medium">This quote can&apos;t be saved yet:</p>
          <ul className="list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <Section number="01" title="Quote header">
        {hubspot && <DealLookup onPick={fillFromDeal} />}
        <label className="mb-5 flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={values.isExtension}
            onChange={(e) => set('isExtension', e.target.checked)}
            className="size-4"
          />
          This is a study extension
        </label>

        {values.isExtension && (
          <div className="mb-5 grid gap-4 rounded-md border border-black/10 p-4 sm:grid-cols-2 dark:border-white/15">
            <Field label="Original study quote">
              {(id) => (
                <input
                  id={id}
                  className={field}
                  value={header.originalStudyQuote ?? ''}
                  onChange={(e) => setHeader('originalStudyQuote', e.target.value)}
                />
              )}
            </Field>
            <Field label="Original study PO #">
              {(id) => (
                <input
                  id={id}
                  className={field}
                  value={header.originalStudyPo ?? ''}
                  onChange={(e) => setHeader('originalStudyPo', e.target.value)}
                />
              )}
            </Field>
            <Field label="Parent MT number">
              {(id) => (
                <input
                  id={id}
                  className={field}
                  value={header.parentMtNumber ?? ''}
                  onChange={(e) => setHeader('parentMtNumber', e.target.value)}
                />
              )}
            </Field>
            <Field label="Extension #">
              {(id) => (
                <input
                  id={id}
                  className={field}
                  value={header.extensionNumber ?? ''}
                  onChange={(e) => setHeader('extensionNumber', e.target.value)}
                />
              )}
            </Field>
            <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={header.designChanged ?? true}
                onChange={(e) => setHeader('designChanged', e.target.checked)}
                className="size-4"
              />
              The study design has changed
            </label>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client / sponsor" required>
            {(id) => (
              <input
                id={id}
                className={field}
                value={values.client}
                onChange={(e) => set('client', e.target.value)}
                placeholder="Natera"
              />
            )}
          </Field>
          <Field label="Sponsor acronym">
            {(id) => (
              <input
                id={id}
                className={field}
                value={values.sponsorAcronym}
                onChange={(e) => set('sponsorAcronym', e.target.value.toUpperCase())}
                placeholder="NTA"
              />
            )}
          </Field>
          <Field label="Prepared by" required>
            {(id) => (
              <select
                id={id}
                className={field}
                value={values.preparedById}
                onChange={(e) => set('preparedById', e.target.value)}
              >
                {reps.map((rep) => (
                  <option key={rep.id} value={rep.id}>
                    {rep.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Quote date" required>
            {(id) => (
              <input
                id={id}
                type="date"
                className={field}
                value={values.quoteDate}
                onChange={(e) => set('quoteDate', e.target.value)}
              />
            )}
          </Field>
          <Field label="Validity">
            {(id) => (
              <select
                id={id}
                className={field}
                value={header.validity ?? VALIDITY_OPTIONS[0]}
                onChange={(e) => setHeader('validity', e.target.value)}
              >
                {VALIDITY_OPTIONS.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
          </Field>
          <div className="sm:col-span-2">
            <Field label="Governed by an MSA or other agreement">
              {(id) => (
                <input
                  id={id}
                  className={field}
                  value={header.governingAgreement ?? ''}
                  onChange={(e) => setHeader('governingAgreement', e.target.value)}
                  placeholder="the Biological Materials Supply Agreement by and between Natera and MT Group dated January 23, 2024"
                />
              )}
            </Field>
            <p className="mt-1 text-xs opacity-60">
              Leave blank for the standard Terms &amp; Conditions. If filled in, the quote says
              &ldquo;This quote and any order against this quote are governed by …&rdquo; and the
              Terms &amp; Conditions page is left off.
            </p>
          </div>
          <Field label="HubSpot deal name">
            {(id) => (
              <input
                id={id}
                className={field}
                value={values.hubspotDealName}
                onChange={(e) => set('hubspotDealName', e.target.value)}
                placeholder="NTA: 500 healthies - blood"
              />
            )}
          </Field>
          <Field label="Sponsor contact name">
            {(id) => (
              <input
                id={id}
                className={field}
                value={header.sponsorContactName ?? ''}
                onChange={(e) => setHeader('sponsorContactName', e.target.value)}
              />
            )}
          </Field>
          <Field label="Sponsor contact email">
            {(id) => (
              <input
                id={id}
                type="email"
                className={field}
                value={header.sponsorContactEmail ?? ''}
                onChange={(e) => setHeader('sponsorContactEmail', e.target.value)}
              />
            )}
          </Field>
        </div>

        <fieldset className="mt-5">
          <legend className={label}>Service type</legend>
          <div className="flex flex-wrap gap-4">
            {SERVICE_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={serviceTypes.includes(type)}
                  onChange={() => toggleServiceType(type)}
                  className="size-4"
                />
                {type}
              </label>
            ))}
          </div>
        </fieldset>

        {serviceTypes.includes('Retrospective') && (
          <Field label="Sponsor-selected cases" className="mt-4">
            {(id) => (
              <textarea
                id={id}
                className={field}
                rows={2}
                value={header.sponsorSelectedCases ?? ''}
                onChange={(e) => setHeader('sponsorSelectedCases', e.target.value)}
                placeholder="Document name, or case / biospecimen numbers"
              />
            )}
          </Field>
        )}
      </Section>

      <Section number="03" title="Population & cohorts">
        <CohortsSection
          cohorts={values.formData.cohorts ?? []}
          allocationNote={values.formData.allocationNote ?? ''}
          onChange={(cohorts) => setFormData('cohorts', cohorts)}
          onAllocationNote={(text) => setFormData('allocationNote', text)}
          additionalOnly={minimal}
        />
      </Section>

      {!retrospectiveOnly && !minimal && (
        <Section number="04" title="Collection timepoints">
          <TimepointsSection
            value={values.formData.timepoints ?? {}}
            onChange={(t) => setFormData('timepoints', t)}
          />
        </Section>
      )}

      <Section number="05" title="Biospecimens">
        <BiospecimensSection
          data={values.formData.specimens ?? emptySpecimens()}
          cohorts={values.formData.cohorts ?? []}
          timepoints={retrospectiveOnly || minimal ? [] : timepointList(values.formData.timepoints)}
          retrospectiveOnly={retrospectiveOnly}
          onChange={(specimens) =>
            setValues((v) => ({
              ...v,
              // The register filters on specimenTypes; keep it in step.
              specimenTypes: orderedSpecimens(specimens.types).map((x) => x.name),
              formData: { ...v.formData, specimens },
            }))
          }
        />
      </Section>

      {!minimal && (
        <>
      <Section number="07" title="Clinical data">
        <ClinicalDataSection
          value={values.formData.clinicalData ?? {}}
          onChange={(cd) => setFormData('clinicalData', cd)}
        />
      </Section>

      <Section number="08" title="Reports">
        <ReportsSection value={values.formData.reports ?? {}} onChange={(r) => setFormData('reports', r)} />
      </Section>

      <Section number="09" title="Timeline & logistics">
        <TimelineSection
          value={values.formData.timeline ?? {}}
          onChange={(t) => setFormData('timeline', t)}
          cohorts={values.formData.cohorts ?? []}
          client={values.client}
          collectsFresh={collectsFresh}
        />
      </Section>

        </>
      )}

      <Section number="12" title="Callbacks">
        <CallbacksSection value={values.formData.callbacks ?? {}} onChange={(c) => setFormData('callbacks', c)} />
      </Section>

      <Section number="06" title="Quote name">
        <Field
          label="Quote name"
          required
          hint="Free text — name it the way the team would say it. It ends the quote number."
        >
          {(id) => (
            <input
              id={id}
              className={field}
              value={values.quoteName}
              onChange={(e) => set('quoteName', e.target.value)}
              placeholder="CRC - plasma &amp; buffy"
            />
          )}
        </Field>
        <Field
          label="Summary"
          className="mt-4"
          hint="Prints as the quote's opening paragraph. Leave it blank to print the draft shown."
        >
          {(id) => (
            <textarea
              id={id}
              className={field}
              rows={3}
              value={values.formData.summary?.summaryText ?? ''}
              onChange={(e) =>
                setFormData('summary', {
                  ...values.formData.summary,
                  summaryText: e.target.value,
                })
              }
              placeholder={draftSummary(values) || 'Fills in once cohorts and biospecimens are entered.'}
            />
          )}
        </Field>
      </Section>

      <Section number="10" title="Pricing">
        <PriceLinesEditor
          lines={values.priceLines}
          onChange={(lines) => set('priceLines', lines)}
          formData={values.formData}
          client={values.client}
          quoteId={quoteId}
        />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="How the total prints" hint="The sum is the same either way.">
            {(id) => (
              <select
                id={id}
                className={field}
                value={values.formData.totalDisplay ?? 'lines'}
                onChange={(e) => setFormData('totalDisplay', e.target.value)}
              >
                {TOTAL_DISPLAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Status">
            {(id) => (
              <select
                id={id}
                className={field}
                value={values.status}
                onChange={(e) => set('status', e.target.value)}
              >
                {QUOTE_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </Section>

      <Section number="11" title="Quote wording">
        <h3 className="mb-2 text-sm font-semibold">Anything else to print</h3>
        <p className="mb-3 text-xs opacity-60">
          For details that belong on the quote but nowhere above — credit
          usage, a special term. Each prints as its own labelled row.
        </p>
        <div className="mb-6 flex flex-col gap-3">
          {additional.map((row, i) => (
            <div
              key={i}
              className="grid gap-3 rounded-md border border-black/10 p-3 sm:grid-cols-[12rem_1fr] dark:border-white/15"
            >
              <Field label="Label">
                {(id) => (
                  <input
                    id={id}
                    className={field}
                    value={row.label}
                    placeholder="Credit Usage"
                    onChange={(e) =>
                      setFormData(
                        'additional',
                        additional.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)),
                      )
                    }
                  />
                )}
              </Field>
              <Field label="Text">
                {(id) => (
                  <textarea
                    id={id}
                    className={field}
                    rows={2}
                    value={row.text}
                    placeholder="Payment for subjects collected under this study will be covered by an existing $10,300 credit."
                    onChange={(e) =>
                      setFormData(
                        'additional',
                        additional.map((r, j) => (j === i ? { ...r, text: e.target.value } : r)),
                      )
                    }
                  />
                )}
              </Field>
              <button
                type="button"
                className="justify-self-start text-xs text-red-600 underline underline-offset-4 sm:col-span-2 dark:text-red-400"
                onClick={() => setFormData('additional', additional.filter((_, j) => j !== i))}
              >
                Remove this row
              </button>
            </div>
          ))}
          <button
            type="button"
            className="self-start rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
            onClick={() => setFormData('additional', [...additional, { label: '', text: '' }])}
          >
            Add a row
          </button>
        </div>

        <h3 className="mb-2 text-sm font-semibold">Review the wording</h3>
        <DocumentTextEditor
          blocks={blocks}
          overrides={values.formData.documentText}
          onChange={(next) => setFormData('documentText', next)}
        />
      </Section>

      <div className="flex flex-wrap items-center gap-3 border-t border-black/10 pt-6 dark:border-white/15">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {saving ? 'Saving…' : quoteId ? 'Save changes' : 'Create quote'}
        </button>
        <button
          type="button"
          onClick={() => downloadDraft('internal')}
          disabled={!!downloading}
          className="rounded-md border border-black/15 px-4 py-2 text-sm disabled:opacity-50 dark:border-white/20"
          title="The quote as it is on screen, with internal costs and notes in red. Not saved first."
        >
          {downloading === 'internal' ? 'Building…' : 'Download internal draft'}
        </button>
        <button
          type="button"
          onClick={() => downloadDraft('sponsor')}
          disabled={!!downloading}
          className="rounded-md border border-black/15 px-4 py-2 text-sm disabled:opacity-50 dark:border-white/20"
          title="The quote as the sponsor receives it, as it is on screen. Not saved first."
        >
          {downloading === 'sponsor' ? 'Building…' : 'Download sponsor quote'}
        </button>
        <Link
          href={quoteId ? `/quotes/${quoteId}` : '/quotes'}
          className="rounded-md border border-black/15 px-4 py-2 text-sm dark:border-white/20"
        >
          Cancel
        </Link>
        {quoteId && (
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className="ml-auto text-sm text-red-600 underline underline-offset-4 disabled:opacity-50 dark:text-red-400"
          >
            {deleting ? 'Deleting…' : 'Delete quote'}
          </button>
        )}
      </div>
    </form>
  )
}

function Required() {
  return (
    <span className="text-red-600 dark:text-red-400" aria-hidden>
      *
    </span>
  )
}

function Section({
  number,
  title,
  children,
}: {
  number: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section>
      <h2 className="mb-4 flex items-baseline gap-2.5 border-b border-black/10 pb-2 dark:border-white/15">
        <span className="font-mono text-xs opacity-40">{number}</span>
        <span className="text-base font-semibold">{title}</span>
      </h2>
      {children}
    </section>
  )
}
