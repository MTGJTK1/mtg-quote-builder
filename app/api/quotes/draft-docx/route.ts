import { prisma } from '@/lib/db'
import { docxResponse } from '@/lib/docx/response'
import { emptyQuote, type QuoteFormValues } from '@/lib/quoteFormValues'
import { buildQuoteNumber } from '@/lib/quotes'
import { apiUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

/**
 * POST /api/quotes/draft-docx — the sponsor quote as Word from the form as it
 * stands, saved or not and complete or not (John, 2026-12-19: "download
 * draft quotes"). Nothing is stored. The body is the form's values;
 * ?internal=1 gives the internal draft with costs and notes.
 */
export async function POST(request: Request) {
  const { user, denied } = await apiUser()
  if (denied) return denied
  const raw = await request.json().catch(() => null)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return Response.json({ error: 'Expected the quote form values.' }, { status: 400 })
  }
  const body = raw as Partial<QuoteFormValues>
  const base = emptyQuote([])
  const values: QuoteFormValues = {
    ...base,
    ...body,
    priceLines: Array.isArray(body.priceLines) ? body.priceLines : base.priceLines,
    formData: body.formData && typeof body.formData === 'object' ? body.formData : {},
  }
  for (const k of ['client', 'sponsorAcronym', 'quoteName', 'preparedById', 'quoteDate'] as const) {
    if (typeof values[k] !== 'string') values[k] = base[k]
  }

  const rep = values.preparedById
    ? await prisma.user.findUnique({ where: { id: values.preparedById }, select: { name: true, email: true } })
    : null
  const preparedBy = rep ?? { name: user.name ?? '', email: user.email ?? '' }

  const date = new Date(`${values.quoteDate}T00:00:00Z`)
  const number =
    values.client.trim() && values.quoteName.trim() && !Number.isNaN(date.getTime())
      ? buildQuoteNumber({ sponsorAcronym: values.sponsorAcronym, client: values.client, quoteDate: date, quoteName: values.quoteName })
      : 'Draft quote'
  const internal = new URL(request.url).searchParams.get('internal') === '1'
  return docxResponse(values, preparedBy, number, { internal })
}
