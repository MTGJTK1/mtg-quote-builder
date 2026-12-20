import { printedBlocks, resolveBlocks } from '@/lib/document/blocks'
import { internalRows } from '@/lib/document/internalNotes'
import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import type { QuoteFormValues } from '@/lib/quoteFormValues'

import { sponsorQuoteDocx } from './sponsorQuote'

/**
 * The sponsor quote as a Word download, from form values. Shared by the saved
 * quote's download and the form's "download draft", so both print the same.
 */
export async function docxResponse(
  values: QuoteFormValues,
  preparedBy: { name: string; email: string },
  fileStem: string,
  opts: { internal?: boolean } = {},
): Promise<Response> {
  const blocks = printedBlocks(resolveBlocks(composeSponsorQuote(values), values.formData.documentText))
  const buffer = await sponsorQuoteDocx({
    blocks,
    preparedBy,
    governingAgreement: values.formData.header?.governingAgreement,
    internal: opts.internal ? internalRows(values) : undefined,
  })
  // "QTE NTA20260730 Clean colonoscopy – plasma.docx", safe for any filesystem.
  const stem = opts.internal ? `${fileStem} (internal draft)` : fileStem
  const name = `${stem.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'quote'}.docx`
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '-')}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'no-store',
    },
  })
}
