'use client'

import { useEffect, useId, useState } from 'react'

import type { DealDetail, DealHit } from '@/lib/hubspot'

/**
 * Finds the HubSpot deal and hands back its sponsor and contact (spec §17,
 * §18). The caller fills only fields that are still blank — a rep who typed
 * a contact keeps it. Never rebuilds anything under the rep's cursor.
 */
export function DealLookup({ onPick }: { onPick: (deal: DealDetail) => void }) {
  const id = useId()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<DealHit[] | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    if (q.trim().length < 2) return
    let cancelled = false
    const t = setTimeout(async () => {
      setState('loading')
      try {
        const res = await fetch(`/api/hubspot/deals?q=${encodeURIComponent(q)}`)
        if (!res.ok) throw new Error()
        const data = (await res.json()) as DealHit[]
        if (!cancelled) {
          setHits(data)
          setState('idle')
        }
      } catch {
        if (!cancelled) setState('error')
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q])

  async function pick(hit: DealHit) {
    setState('loading')
    try {
      const res = await fetch(`/api/hubspot/deals/${hit.id}`)
      if (!res.ok) throw new Error()
      const deal = (await res.json()) as DealDetail
      onPick(deal)
      setPicked(deal.name)
      setHits(null)
      setQ('')
      setState('idle')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="mb-5 rounded-md border border-black/10 p-4 dark:border-white/15">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        Find the HubSpot deal
      </label>
      <input
        id={id}
        className="w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Type part of the deal name, e.g. NTA 500 healthies"
        aria-describedby={`${id}-h`}
        autoComplete="off"
      />
      <p id={`${id}-h`} className="mt-1 text-xs opacity-50" aria-live="polite">
        {state === 'loading'
          ? 'Searching HubSpot…'
          : state === 'error'
            ? 'HubSpot did not answer. Type the details in by hand.'
            : picked
              ? `Filled from “${picked}” — only fields that were blank.`
              : 'Picking a deal fills the deal name, sponsor and contact where they are still blank.'}
      </p>
      {hits && q.trim().length >= 2 && (
        <ul className="mt-2 max-h-60 overflow-auto rounded-md border border-black/10 dark:border-white/15">
          {hits.length === 0 && <li className="px-3 py-2 text-sm opacity-60">No deals match.</li>}
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => pick(h)}
                className="w-full px-3 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10"
              >
                {h.name}
                {h.closeDate && <span className="ml-2 text-xs opacity-50">{h.closeDate.slice(0, 10)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
