'use client'

import { useId } from 'react'

import type { Cohort } from '@/lib/quotes'
import type { TimepointItem } from '@/lib/studyDesign'
import {
  CNB_PRESERVATION,
  CRYOVIAL_SIZES,
  SPECIMEN_GROUPS,
  TUBE_SIZES,
  TUBE_TYPES,
  orderedSpecimens,
  type BloodDraw,
  type SpecimenDetail,
  type SpecimenSpec,
  type SpecimensData,
} from '@/lib/specimens'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50'
const small = 'mb-1 block text-xs font-medium'

export const emptySpecimens = (): SpecimensData => ({ types: [], detail: {} })

/**
 * §05 Biospecimens. Port notes: docs/PORT_NOTES_sections_03-05.md, as changed
 * by DECISIONS 2026-12-08 (CNB, blood derivatives from one draw, specimens
 * per cohort).
 */
export function BiospecimensSection({
  data,
  cohorts,
  timepoints = [],
  retrospectiveOnly,
  onChange,
}: {
  data: SpecimensData
  cohorts: Cohort[]
  /** The quote's timepoints (§04); a picker appears when there are two or more. */
  timepoints?: TimepointItem[]
  retrospectiveOnly: boolean
  onChange: (next: SpecimensData) => void
}) {
  const ticked = orderedSpecimens(data.types)
  const derivatives = ticked.filter((s) => s.bloodDerivative)
  const others = ticked.filter((s) => !s.bloodDerivative)
  const namedCohorts = cohorts.filter((c) => c.name.trim())

  function toggle(name: string) {
    const types = data.types.includes(name)
      ? data.types.filter((t) => t !== name)
      : [...data.types, name]
    onChange({ ...data, types })
  }
  function setDetail(name: string, patch: Partial<SpecimenDetail>) {
    onChange({ ...data, detail: { ...data.detail, [name]: { ...data.detail[name], ...patch } } })
  }
  function setDraw(patch: Partial<BloodDraw>) {
    onChange({ ...data, bloodDraw: { ...data.bloodDraw, ...patch } })
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What is collected</legend>
        <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-3">
          {SPECIMEN_GROUPS.map((group, g) => (
            <div key={g} className="flex flex-col gap-1.5">
              {group
                .filter((s) => !(retrospectiveOnly && s.noRetro))
                .map((s) => (
                  <label key={s.name} className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={data.types.includes(s.name)}
                      onChange={() => toggle(s.name)}
                    />
                    {s.name}
                  </label>
                ))}
            </div>
          ))}
        </div>
      </fieldset>

      {derivatives.length > 0 && (
        <BloodDrawCard
          draw={data.bloodDraw ?? {}}
          derivatives={derivatives}
          detail={data.detail}
          cohorts={namedCohorts}
          timepoints={timepoints}
          onDraw={setDraw}
          onDetail={setDetail}
        />
      )}

      {others.map((s) => (
        <SpecimenCard
          key={s.name}
          spec={s}
          detail={data.detail[s.name] ?? {}}
          cohorts={namedCohorts}
          timepoints={timepoints}
          onChange={(patch) => setDetail(s.name, patch)}
        />
      ))}

      {ticked.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Provided by the sponsor"
            value={data.providedBySponsor ?? ''}
            placeholder="e.g. Streck tubes, collection kits, shipping boxes and labels"
            onChange={(providedBySponsor) => onChange({ ...data, providedBySponsor })}
          />
          <TextField
            label="Processing protocol document"
            value={data.protocolDocument ?? ''}
            placeholder="e.g. Plasma Isolations for Vendor (5).doc"
            onChange={(protocolDocument) => onChange({ ...data, protocolDocument })}
          />
        </div>
      )}
    </div>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  hint?: string
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={small}>
        {label}
      </label>
      <input id={id} className={field} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="mt-1 text-xs opacity-50">{hint}</p>}
    </div>
  )
}

function PickOrType({
  label,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  options: readonly string[]
  onChange: (v: string) => void
  placeholder?: string
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={small}>
        {label}
      </label>
      <input
        id={id}
        className={field}
        list={`${id}-list`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={`${id}-list`}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </div>
  )
}

/** Which cohorts a specimen comes from (Heather: HS lesional + non-lesional, healthy non-lesional only). */
function CohortPicker({
  cohorts,
  selected,
  onChange,
}: {
  cohorts: Cohort[]
  selected: string[] | undefined
  onChange: (ids: string[] | undefined) => void
}) {
  if (cohorts.length < 2) return null
  const all = !selected
  const set = new Set(selected ?? cohorts.map((c) => c.id))
  return (
    <fieldset className="sm:col-span-3">
      <legend className={small}>Collected from</legend>
      <div className="flex flex-wrap gap-4">
        {cohorts.map((c, i) => (
          <label key={c.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={set.has(c.id)}
              onChange={() => {
                const next = new Set(set)
                if (next.has(c.id)) next.delete(c.id)
                else next.add(c.id)
                const ids = cohorts.map((x) => x.id).filter((id) => next.has(id))
                onChange(ids.length === cohorts.length ? undefined : ids)
              }}
            />
            Cohort {i + 1}: {c.name}
          </label>
        ))}
      </div>
      {!all && set.size === 0 && (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">No cohort selected — this will not print.</p>
      )}
    </fieldset>
  )
}

/** Which timepoints a specimen is collected at (John, 2026-12-19). */
function TimepointPicker({
  timepoints,
  selected,
  onChange,
}: {
  timepoints: TimepointItem[]
  selected: string[] | undefined
  onChange: (ids: string[] | undefined) => void
}) {
  if (timepoints.length < 2) return null
  const set = new Set(selected ?? timepoints.map((t) => t.id))
  return (
    <fieldset className="sm:col-span-3">
      <legend className={small}>Collected at</legend>
      <div className="flex flex-wrap gap-4">
        {timepoints.map((t) => (
          <label key={t.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={set.has(t.id)}
              onChange={() => {
                const next = new Set(set)
                if (next.has(t.id)) next.delete(t.id)
                else next.add(t.id)
                const ids = timepoints.map((x) => x.id).filter((id) => next.has(id))
                onChange(ids.length === timepoints.length ? undefined : ids)
              }}
            />
            Timepoint {t.n}{t.label ? `: ${t.label}` : ''}
          </label>
        ))}
      </div>
      {selected && set.size === 0 && (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">No timepoint selected — this will not print.</p>
      )}
    </fieldset>
  )
}

function BloodDrawCard({
  draw,
  derivatives,
  detail,
  cohorts,
  timepoints,
  onDraw,
  onDetail,
}: {
  draw: BloodDraw
  derivatives: SpecimenSpec[]
  detail: Record<string, SpecimenDetail>
  cohorts: Cohort[]
  timepoints: TimepointItem[]
  onDraw: (patch: Partial<BloodDraw>) => void
  onDetail: (name: string, patch: Partial<SpecimenDetail>) => void
}) {
  return (
    <fieldset className="rounded-md border border-black/10 p-4 dark:border-white/15">
      <legend className="px-1 text-sm font-semibold">
        Blood draw, processed to {derivatives.map((d) => d.name.toLowerCase().replace('pbmcs', 'PBMCs')).join(' and ')}
      </legend>
      <p className="mb-3 text-xs opacity-60">
        One draw for everything processed from it, unless a product is marked
        as drawn in its own tubes below. Ships as what is delivered, not as
        whole blood.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Tubes per subject" value={draw.tubeCount ?? ''} placeholder="e.g. 4" onChange={(tubeCount) => onDraw({ tubeCount })} />
        <PickOrType label="Tube size" value={draw.tubeSize ?? ''} options={TUBE_SIZES} placeholder="e.g. 10 mL" onChange={(tubeSize) => onDraw({ tubeSize })} />
        <PickOrType label="Tube type" value={draw.tubeType ?? ''} options={TUBE_TYPES} placeholder="e.g. Streck Cell-Free DNA" onChange={(tubeType) => onDraw({ tubeType })} />
        <div className="sm:col-span-3">
          <TextField
            label="Processed when"
            value={draw.processingWindow ?? ''}
            placeholder="e.g. within 7 days of collection"
            onChange={(processingWindow) => onDraw({ processingWindow })}
          />
        </div>
        <div className="sm:col-span-3">
          <TextField
            label="Processing instructions"
            value={draw.processingNotes ?? ''}
            placeholder="Double-spin, aliquoting, time to process…"
            onChange={(processingNotes) => onDraw({ processingNotes })}
          />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {derivatives.map((d) => {
          const dd = detail[d.name] ?? {}
          return (
            <div key={d.name} className="grid gap-3 rounded-md bg-black/[.03] p-3 sm:grid-cols-3 dark:bg-white/[.04]">
              <span className="text-sm font-medium sm:col-span-3">{d.name} delivered as</span>
              <TextField label="Aliquots per tube" value={dd.aliquots ?? ''} placeholder="e.g. 1" onChange={(aliquots) => onDetail(d.name, { aliquots })} />
              <PickOrType label="Cryovial size" value={dd.cryovial ?? ''} options={CRYOVIAL_SIZES} placeholder="e.g. 5 mL" onChange={(cryovial) => onDetail(d.name, { cryovial })} />
              {derivatives.length > 1 && (
                <label className="flex items-center gap-2 text-sm sm:col-span-3">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={!!dd.ownDraw}
                    onChange={(e) => onDetail(d.name, { ownDraw: e.target.checked })}
                  />
                  Drawn in its own tubes (e.g. buffy coat from one EDTA tube)
                </label>
              )}
              {dd.ownDraw && derivatives.length > 1 && (
                <>
                  <TextField label="Tubes per subject" value={dd.tubeCount ?? ''} placeholder="e.g. 1" onChange={(tubeCount) => onDetail(d.name, { tubeCount })} />
                  <PickOrType label="Tube size" value={dd.tubeSize ?? ''} options={TUBE_SIZES} placeholder="e.g. 10 mL" onChange={(tubeSize) => onDetail(d.name, { tubeSize })} />
                  <PickOrType label="Tube type" value={dd.tubeType ?? ''} options={TUBE_TYPES} placeholder="e.g. EDTA" onChange={(tubeType) => onDetail(d.name, { tubeType })} />
                </>
              )}
              <CohortPicker cohorts={cohorts} selected={dd.cohortIds} onChange={(cohortIds) => onDetail(d.name, { cohortIds })} />
              <TimepointPicker timepoints={timepoints} selected={dd.timepointIds} onChange={(timepointIds) => onDetail(d.name, { timepointIds })} />
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

function SpecimenCard({
  spec,
  detail: d,
  cohorts,
  timepoints,
  onChange,
}: {
  spec: SpecimenSpec
  detail: SpecimenDetail
  cohorts: Cohort[]
  timepoints: TimepointItem[]
  onChange: (patch: Partial<SpecimenDetail>) => void
}) {
  const id = useId()
  const perCohortMass = spec.amount === 'mass' && cohorts.length > 1
  return (
    <fieldset className="rounded-md border border-black/10 p-4 dark:border-white/15">
      <legend className="px-1 text-sm font-semibold">{spec.name}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {spec.named && (
          <TextField label="What is it" value={d.otherName ?? ''} placeholder={spec.namePlaceholder} onChange={(otherName) => onChange({ otherName })} />
        )}

        {spec.preservation && (
          <div>
            <label htmlFor={`${id}-pres`} className={small}>
              Preserved as
            </label>
            <select id={`${id}-pres`} className={field} value={d.preservedAs ?? ''} onChange={(e) => onChange({ preservedAs: e.target.value })}>
              <option value="">Choose…</option>
              {CNB_PRESERVATION.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.value}
                </option>
              ))}
            </select>
          </div>
        )}

        {spec.amount !== 'none' && !perCohortMass && spec.amountLabel && (
          <TextField label={spec.amountLabel} value={d.amount ?? ''} placeholder={spec.amountPlaceholder} onChange={(amount) => onChange({ amount })} />
        )}
        {perCohortMass && (
          <fieldset className="sm:col-span-3">
            <legend className={small}>Minimum weight, per cohort</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {cohorts.map((c, i) => (
                <TextField
                  key={c.id}
                  label={`Cohort ${i + 1}: ${c.name}`}
                  value={d.amountByCohort?.[c.id] ?? ''}
                  placeholder="e.g. 100 mg"
                  onChange={(v) => onChange({ amountByCohort: { ...d.amountByCohort, [c.id]: v } })}
                />
              ))}
            </div>
          </fieldset>
        )}

        {spec.media && (
          <TextField label="Media" value={d.media ?? ''} placeholder="e.g. OCT, RNAlater, Hypothermosol" onChange={(media) => onChange({ media })} />
        )}

        {spec.tubes && (
          <>
            <TextField label="Tubes per subject" value={d.tubeCount ?? ''} placeholder="e.g. 3" onChange={(tubeCount) => onChange({ tubeCount })} />
            <PickOrType label="Tube size" value={d.tubeSize ?? ''} options={TUBE_SIZES} placeholder="e.g. 10 mL" onChange={(tubeSize) => onChange({ tubeSize })} />
            <PickOrType label="Tube type" value={d.tubeType ?? ''} options={TUBE_TYPES} placeholder="e.g. K2EDTA" onChange={(tubeType) => onChange({ tubeType })} />
          </>
        )}

        {spec.aliquoted && !spec.tubes && (
          <TextField label="Aliquots per subject" value={d.aliquots ?? ''} placeholder="Leave blank if not aliquoted" onChange={(aliquots) => onChange({ aliquots })} />
        )}

        {spec.describe && (
          <div className="sm:col-span-3">
            <TextField label="Describe what is needed" value={d.describe ?? ''} placeholder="Everything about it — amount, handling, storage, shipping" onChange={(describe) => onChange({ describe })} />
          </div>
        )}

        {spec.process && (
          <div className="sm:col-span-3">
            <TextField
              label="Additional processing requirements"
              value={d.processing ?? ''}
              placeholder="e.g. sterile collection, time-to-ship limit, on-site aliquoting"
              onChange={(processing) => onChange({ processing })}
            />
          </div>
        )}

        <CohortPicker cohorts={cohorts} selected={d.cohortIds} onChange={(cohortIds) => onChange({ cohortIds })} />
        <TimepointPicker timepoints={timepoints} selected={d.timepointIds} onChange={(timepointIds) => onChange({ timepointIds })} />
      </div>
    </fieldset>
  )
}
