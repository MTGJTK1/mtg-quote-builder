'use client'

import { useId } from 'react'

import { BulletListField } from '@/components/ui/BulletListField'
import { newCohort, newSubcohort } from '@/lib/quoteFormValues'
import {
  COUNT_UNITS,
  cleanCohortName,
  cohortCount,
  type Cohort,
  type Subcohort,
} from '@/lib/quotes'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 disabled:opacity-60 dark:border-white/20 dark:focus:border-white/50'

/**
 * §03 Population & cohorts. Port notes: docs/PORT_NOTES_sections_03-05.md.
 * Population group / subpopulation / stage were removed in spec §14 — stage
 * and severity are written into the I/E criteria.
 */
export function CohortsSection({
  cohorts,
  allocationNote,
  onChange,
  onAllocationNote,
  additionalOnly = false,
}: {
  cohorts: Cohort[]
  allocationNote: string
  onChange: (cohorts: Cohort[]) => void
  onAllocationNote: (text: string) => void
  /** A design-unchanged extension: counts are additional; criteria unchanged. */
  additionalOnly?: boolean
}) {
  const list = cohorts
  const allocId = useId()

  function update(i: number, patch: Partial<Cohort>) {
    onChange(list.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  }

  return (
    <div className="flex flex-col gap-4">
      {list.map((c, i) => (
        <CohortCard
          key={c.id}
          index={i}
          cohort={c}
          canRemove={list.length > 1}
          additionalOnly={additionalOnly}
          onChange={(patch) => update(i, patch)}
          onRemove={() => onChange(list.filter((_, j) => j !== i))}
        />
      ))}
      {list.length === 0 && (
        <p className="text-xs opacity-60">No cohorts yet. Most quotes have one or more.</p>
      )}
      <button
        type="button"
        className="self-start rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
        onClick={() => onChange([...list, newCohort()])}
      >
        Add a cohort
      </button>

      {list.length > 1 && !additionalOnly && (
        <div>
          <label htmlFor={allocId} className="mb-1.5 block text-sm font-medium">
            Allocation note <span className="text-xs font-normal opacity-50">(internal)</span>
          </label>
          <textarea
            id={allocId}
            className={field}
            rows={2}
            value={allocationNote}
            onChange={(e) => onAllocationNote(e.target.value)}
            placeholder="e.g. MT Group and the sponsor will mutually agree in writing on enrollment allocations per cancer type"
          />
        </div>
      )}
    </div>
  )
}

function CohortCard({
  index,
  cohort: c,
  canRemove,
  additionalOnly,
  onChange,
  onRemove,
}: {
  index: number
  cohort: Cohort
  canRemove: boolean
  additionalOnly: boolean
  onChange: (patch: Partial<Cohort>) => void
  onRemove: () => void
}) {
  const id = useId()
  const n = index + 1
  const hasSubs = c.subcohorts.length > 0

  function updateSub(j: number, patch: Partial<Subcohort>) {
    onChange({ subcohorts: c.subcohorts.map((s, k) => (k === j ? { ...s, ...patch } : s)) })
  }

  return (
    <fieldset className="rounded-md border border-black/10 p-4 dark:border-white/15">
      <legend className="px-1 text-sm font-semibold">
        Cohort {n}: {c.name.trim() || 'Untitled cohort'}
      </legend>
      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="float-right -mt-1 text-xs text-red-600 underline underline-offset-4 dark:text-red-400"
          aria-label={`Remove cohort ${n}`}
        >
          Remove cohort
        </button>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_7rem_8rem]">
        <div>
          <label htmlFor={`${id}-name`} className="mb-1.5 block text-sm font-medium">
            Cohort description
          </label>
          <input
            id={`${id}-name`}
            className={field}
            value={c.name}
            onChange={(e) => onChange({ name: e.target.value })}
            onBlur={(e) => onChange({ name: cleanCohortName(e.target.value) })}
            placeholder="e.g. Colorectal cancer"
            aria-describedby={`${id}-name-hint`}
          />
          <p id={`${id}-name-hint`} className="mt-1 text-xs opacity-50">
            Just the description — &ldquo;Cohort {n}&rdquo; is added for you.
          </p>
        </div>
        <div>
          <label htmlFor={`${id}-count`} className="mb-1.5 block text-sm font-medium">
            {additionalOnly ? 'Additional' : 'How many'}
          </label>
          <input
            id={`${id}-count`}
            className={field}
            inputMode="numeric"
            disabled={hasSubs}
            value={hasSubs ? String(cohortCount(c)) : c.count}
            onChange={(e) => onChange({ count: e.target.value })}
            aria-describedby={`${id}-count-hint`}
          />
        </div>
        <div>
          <label htmlFor={`${id}-unit`} className="mb-1.5 block text-sm font-medium">
            Counted in
          </label>
          <select
            id={`${id}-unit`}
            className={field}
            value={c.unit}
            onChange={(e) => onChange({ unit: e.target.value as Cohort['unit'] })}
          >
            {COUNT_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}s
              </option>
            ))}
          </select>
        </div>
        <p id={`${id}-count-hint`} className="-mt-2 text-xs opacity-50 sm:col-span-3">
          {hasSubs
            ? 'Summed from the subcohorts below — edit them instead.'
            : 'Or add subcohorts below and this adds itself up.'}
        </p>
        <label className="flex items-center gap-2 text-sm sm:col-span-3">
          <input
            type="checkbox"
            className="size-4"
            checked={c.upTo}
            onChange={(e) => onChange({ upTo: e.target.checked })}
          />
          &ldquo;Up to&rdquo; this many (a ceiling, not an exact count)
        </label>
      </div>

      {additionalOnly ? (
        <p className="mt-3 text-xs opacity-60">
          Criteria are the original study&apos;s and are not repeated on an extension. Tick &ldquo;The study
          design has changed&rdquo; in §01 to edit them.
        </p>
      ) : (
      <div className="mt-4 grid gap-4">
        <BulletListField
          label="Inclusion criteria"
          value={c.inclusion}
          onChange={(inclusion) => onChange({ inclusion })}
          placeholder="Where you are collecting, any lab-value gate (which assay, how recent a result counts), treatment status."
        />
        <BulletListField
          label="Exclusion criteria"
          value={c.exclusion}
          onChange={(exclusion) => onChange({ exclusion })}
          placeholder="Name excluded therapies individually, and say whether any become acceptable after a washout — and how long."
        />
      </div>
      )}

      <div className="mt-4">
        <h4 className="mb-2 text-sm font-semibold">Subcohorts</h4>
        {c.subcohorts.map((s, j) => {
          const label = `${n}${String.fromCharCode(97 + j)}`
          return (
            <div
              key={s.id}
              className="mb-3 grid gap-3 rounded-md border border-black/10 p-3 sm:grid-cols-[3rem_7rem_1fr] dark:border-white/15"
            >
              <span className="pt-7 font-mono text-sm">{label}</span>
              <div>
                <label htmlFor={`${id}-s${j}-count`} className="mb-1 block text-xs font-medium">
                  How many
                </label>
                <input
                  id={`${id}-s${j}-count`}
                  className={field}
                  inputMode="numeric"
                  value={s.count}
                  onChange={(e) => updateSub(j, { count: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor={`${id}-s${j}-note`} className="mb-1 block text-xs font-medium">
                  Description
                </label>
                <input
                  id={`${id}-s${j}-note`}
                  className={field}
                  value={s.note}
                  onChange={(e) => updateSub(j, { note: e.target.value })}
                  placeholder="What distinguishes this subcohort"
                />
              </div>
              <div className="grid gap-3 sm:col-span-3">
                <BulletListField
                  label={`Inclusion criteria — subcohort ${label}`}
                  rows={2}
                  value={s.inclusion}
                  onChange={(inclusion) => updateSub(j, { inclusion })}
                  placeholder="Only what differs from the cohort above"
                />
                <BulletListField
                  label={`Exclusion criteria — subcohort ${label}`}
                  rows={2}
                  value={s.exclusion}
                  onChange={(exclusion) => updateSub(j, { exclusion })}
                  placeholder="Only what differs from the cohort above"
                />
              </div>
              <button
                type="button"
                className="justify-self-start text-xs text-red-600 underline underline-offset-4 sm:col-span-3 dark:text-red-400"
                onClick={() => onChange({ subcohorts: c.subcohorts.filter((_, k) => k !== j) })}
              >
                Remove subcohort {label}
              </button>
            </div>
          )
        })}
        <button
          type="button"
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
          onClick={() => {
            // The first subcohort inherits the cohort's typed count, so
            // nothing the rep entered silently disappears into a sum.
            const first = c.subcohorts.length === 0
            onChange({
              subcohorts: [...c.subcohorts, { ...newSubcohort(), count: first ? c.count : '' }],
            })
          }}
        >
          Add a subcohort
        </button>
      </div>
    </fieldset>
  )
}
