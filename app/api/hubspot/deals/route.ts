import type { NextRequest } from 'next/server'

import { hubspotEnabled, searchDeals } from '@/lib/hubspot'
import { apiUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

/** GET /api/hubspot/deals?q=… — deal names for the §01 lookup. */
export async function GET(request: NextRequest) {
  const { denied } = await apiUser()
  if (denied) return denied
  if (!hubspotEnabled()) return Response.json({ error: 'HubSpot is not connected' }, { status: 503 })
  try {
    return Response.json(await searchDeals(request.nextUrl.searchParams.get('q') ?? ''))
  } catch (e) {
    console.error(e)
    return Response.json({ error: 'HubSpot lookup failed' }, { status: 502 })
  }
}
