import { getDeal, hubspotEnabled } from '@/lib/hubspot'
import { apiUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

/** GET /api/hubspot/deals/:id — the deal with its contact and company. */
export async function GET(_request: Request, ctx: RouteContext<'/api/hubspot/deals/[id]'>) {
  const { denied } = await apiUser()
  if (denied) return denied
  if (!hubspotEnabled()) return Response.json({ error: 'HubSpot is not connected' }, { status: 503 })
  const { id } = await ctx.params
  try {
    return Response.json(await getDeal(id))
  } catch (e) {
    console.error(e)
    return Response.json({ error: 'HubSpot lookup failed' }, { status: 502 })
  }
}
