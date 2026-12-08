import { prisma } from '@/lib/db'
import { emptyPriceLine, type QuoteFormValues } from '@/lib/quoteFormValues'
import type { QuoteFormData } from '@/lib/quotes'

/**
 * Loads a quote and shapes it as the form's values — the one shape the form,
 * the document composer and the preview all read. Null if it does not exist.
 */
export async function loadQuoteValues(id: string) {
  const quote = await prisma.quote.findUnique({
    where: { id },
    include: {
      priceLines: { orderBy: { position: 'asc' } },
      preparedBy: { select: { name: true, email: true } },
    },
  })
  if (!quote) return null

  const values: QuoteFormValues = {
    client: quote.client,
    sponsorAcronym: quote.sponsorAcronym ?? '',
    quoteName: quote.quoteName,
    preparedById: quote.preparedById,
    quoteDate: quote.quoteDate.toISOString().slice(0, 10),
    status: quote.status,
    priceLines: quote.priceLines.length
      ? quote.priceLines.map((l) => ({
          label: l.label,
          rate: l.rate.toFixed(2),
          unit: l.unit,
          quantity: l.quantity == null ? '' : String(l.quantity),
        }))
      : [emptyPriceLine()],
    specimenTypes: quote.specimenTypes,
    isExtension: quote.isExtension,
    hubspotDealName: quote.hubspotDealName ?? '',
    formData: (quote.formData ?? {}) as QuoteFormData,
  }

  return {
    values,
    quoteNumber: quote.quoteNumber,
    updatedAt: quote.updatedAt,
    preparedBy: quote.preparedBy,
  }
}
