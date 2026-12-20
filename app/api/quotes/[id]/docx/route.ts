import { docxResponse } from '@/lib/docx/response'
import { loadQuoteValues } from '@/lib/quoteFromDb'
import { apiUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

/**
 * GET /api/quotes/:id/docx — the saved quote as Word, generated fresh: the
 * sponsor version, or with ?internal=1 the internal draft (costs and notes in red).
 */
export async function GET(request: Request, ctx: RouteContext<'/api/quotes/[id]/docx'>) {
  const { denied } = await apiUser()
  if (denied) return denied
  const { id } = await ctx.params
  const loaded = await loadQuoteValues(id)
  if (!loaded) return Response.json({ error: 'Not found' }, { status: 404 })
  const internal = new URL(request.url).searchParams.get('internal') === '1'
  return docxResponse(loaded.values, loaded.preparedBy, loaded.quoteNumber, { internal })
}
