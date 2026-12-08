'use client'

import Decimal from 'decimal.js'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import type { Guidance, GuidanceHit } from '@/lib/guidance'

import { formatMoney } from '@/lib/money'

const money = (s: string) => formatMoney(new Decimal(s))
const month = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

function Hit({ title, hit, empty }: { title: string; hit: GuidanceHit | null; empty: string }) {
  return (
    <div>
      <dt className="font-medium">{title}</dt>
      <dd className="opacity-80">
        {hit ? (
          <>
            {hit.matchNote && <span className="italic">{hit.matchNote} — </span>}
            <strong>{money(hit.rate)}</strong> / {hit.unit}, {month(hit.quoteDate)},{' '}
            <span className={hit.status === 'won' ? 'text-green-700 dark:text-green-400' : ''}>{hit.status}</span>{' '}
            (<Link href={`/quotes/${hit.quoteId}`} className="underline underline-offset-2" target="_blank">
              {hit.quoteNumber}
            </Link>
            )
          </>
        ) : (
          empty
        )}
      </dd>
    </div>
  )
}

/**
 * The internal price history beside a line. Decisions 2026-12-08, Part 2:
 * this contact (at this sponsor), this sponsor, then the last 6 across all
 * sponsors within the window. Never printed.
 */
export function PriceGuidance({
  bundleKey,
  client,
  contactEmail,
  quoteId,
}: {
  bundleKey: string | null
  client: string
  contactEmail: string
  quoteId?: string
}) {
  const [months, setMonths] = useState(24)
  const [state, setState] = useState<{ key: string; data: Guidance | null; error: boolean } | null>(null)
  const query = bundleKey
    ? new URLSearchParams({
        key: bundleKey,
        client,
        contact: contactEmail,
        months: String(months),
        ...(quoteId ? { exclude: quoteId } : {}),
      }).toString()
    : null

  useEffect(() => {
    if (!query) return
    let cancelled = false
    // Debounced: the key changes as the rep types a label.
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/price-guidance?${query}`)
        const data = res.ok ? ((await res.json()) as Guidance) : null
        if (!cancelled) setState({ key: query, data, error: !res.ok })
      } catch {
        if (!cancelled) setState({ key: query, data: null, error: true })
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [query])

  if (!bundleKey) return null
  const current = state?.key === query ? state : null
  const g = current?.data
  const nothing = g && !g.contact && !g.sponsor && g.all.hits.length === 0

  return (
    <section
      aria-label="Price history (internal)"
      className="rounded-md border border-amber-600/30 bg-amber-50/60 p-3 text-xs dark:border-amber-400/30 dark:bg-amber-950/20"
    >
      <h5 className="mb-2 flex items-center justify-between font-semibold">
        <span>
          Price history <span className="font-normal opacity-60">(internal — never printed)</span>
        </span>
        <label className="font-normal">
          All sponsors, last{' '}
          <select
            className="rounded border border-black/15 bg-transparent px-1 dark:border-white/20"
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          >
            {[6, 12, 24, 36, 60].map((m) => (
              <option key={m} value={m}>
                {m} months
              </option>
            ))}
          </select>
        </label>
      </h5>
      {!current ? (
        <p className="opacity-60">Looking up earlier quotes…</p>
      ) : current.error || !g ? (
        <p className="text-red-700 dark:text-red-400">Couldn&apos;t load price history.</p>
      ) : nothing ? (
        <p className="opacity-70">
          No earlier quotes for this bundle yet. History builds up as quotes are marked sent, won or lost.
        </p>
      ) : (
        <dl className="grid gap-2">
          {contactEmail.trim() && (
            <Hit title={`This contact (${contactEmail.trim()}) at ${client || 'this sponsor'}`} hit={g.contact} empty="Nothing quoted to this contact at this sponsor yet." />
          )}
          <Hit title={`${client || 'This sponsor'}, anyone`} hit={g.sponsor} empty="Nothing quoted to this sponsor yet." />
          <div>
            <dt className="font-medium">
              All sponsors, last {g.all.windowMonths} months
              {g.all.hits.length > 0 && !g.all.exact && <span className="font-normal italic"> — no exact match; nearest bundles</span>}
            </dt>
            <dd className="opacity-80">
              {g.all.hits.length === 0 ? (
                'None in this window.'
              ) : (
                <>
                  {g.all.hits.length > 1 && (
                    <p>
                      {money(g.all.min!)} – {money(g.all.max!)}, median {money(g.all.median!)} ({g.all.hits.length} quotes)
                    </p>
                  )}
                  <ul className="mt-1 list-disc pl-4">
                    {g.all.hits.map((h, i) => (
                      <li key={i}>
                        {money(h.rate)} — {h.client}, {month(h.quoteDate)}, {h.status}
                        {h.matchNote && <span className="italic"> ({h.matchNote.replace('Nearest: ', '')})</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </dd>
          </div>
        </dl>
      )}
    </section>
  )
}
