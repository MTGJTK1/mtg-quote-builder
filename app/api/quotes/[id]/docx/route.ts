import { printedBlocks, resolveBlocks } from '@/lib/document/blocks'
import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import { sponsorQuoteDocx } from '@/lib/docx/sponsorQuote'
import { loadQuoteValues } from '@/lib/quoteFromDb'
import { apiUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

/** GET /api/quotes/:id/docx — the sponsor quote as Word, generated fresh. */
export async function GET(_request: Request, ctx: RouteContext<'/api/quotes/[id]/docx'>) {
  const { denied } = await apiUser()
  if (denied) return denied
  const { id } = await ctx.params
  const loaded = await loadQuoteValues(id)
  if (!loaded) return Response.json({ error: 'Not found' }, { status: 404 })

  const blocks = printedBlocks(
    resolveBlocks(composeSponsorQuote(loaded.values), loaded.values.formData.documentText),
  )
  const buffer = await sponsorQuoteDocx({ blocks, preparedBy: loaded.preparedBy })
  // "QTE NTA20260730 Clean colonoscopy – plasma.docx", safe for any filesystem.
  const name = `${loaded.quoteNumber.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'quote'}.docx`
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '-')}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'no-store',
    },
  })
}
