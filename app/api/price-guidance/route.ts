import type { NextRequest } from 'next/server'

import { prisma } from '@/lib/db'
import { QUOTED_STATUSES, pickGuidance, type HistoryLine } from '@/lib/guidance'
import { apiUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

/**
 * GET /api/price-guidance?key=…&client=…&contact=…&exclude=…&months=24
 *
 * Internal price history for one price line (decisions 2026-12-08, Part 2).
 * Same unit only; tiering happens in lib/guidance.ts.
 */
export async function GET(request: NextRequest) {
  const { denied } = await apiUser()
  if (denied) return denied

  const q = request.nextUrl.searchParams
  const key = q.get('key')?.trim()
  if (!key) return Response.json({ error: 'key is required' }, { status: 400 })
  const unit = key.split('|')[3] ?? ''
  const months = Math.min(Math.max(Number(q.get('months')) || 24, 1), 120)

  const rows = await prisma.priceLine.findMany({
    where: {
      unit,
      bundleKey: { not: null },
      quote: {
        status: { in: [...QUOTED_STATUSES] },
        ...(q.get('exclude') ? { id: { not: q.get('exclude')! } } : {}),
      },
    },
    include: {
      quote: {
        select: { id: true, quoteNumber: true, quoteDate: true, status: true, client: true, sponsorContactEmail: true },
      },
    },
    orderBy: [{ quote: { quoteDate: 'desc' } }, { quote: { updatedAt: 'desc' } }],
    // Plenty for a handful of reps; tiering needs only the newest per sponsor.
    take: 2000,
  })

  const history: HistoryLine[] = rows.map((r) => ({
    quoteId: r.quote.id,
    quoteNumber: r.quote.quoteNumber,
    quoteDate: r.quote.quoteDate.toISOString().slice(0, 10),
    status: r.quote.status,
    client: r.quote.client,
    contactEmail: r.quote.sponsorContactEmail,
    label: r.label,
    rate: r.rate.toFixed(2),
    unit: r.unit,
    bundleKey: r.bundleKey!,
  }))

  return Response.json(
    pickGuidance(
      key,
      {
        client: q.get('client') ?? '',
        contactEmail: q.get('contact'),
        today: new Date().toISOString().slice(0, 10),
        windowMonths: months,
      },
      history,
    ),
  )
}
