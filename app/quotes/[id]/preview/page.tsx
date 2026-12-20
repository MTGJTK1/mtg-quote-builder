import { requireUser } from '@/lib/session'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BulletList } from '@/components/ui/BulletList'
import { printedBlocks, resolveBlocks, type ResolvedBlock } from '@/lib/document/blocks'
import { composeSponsorQuote } from '@/lib/document/sponsorQuote'
import {
  ISSUE_PO_TO,
  LETTERHEAD,
  PAYMENT_TERMS,
  TERMS,
  preparerLine,
  printsTerms,
} from '@/lib/document/terms'
import { loadQuoteValues } from '@/lib/quoteFromDb'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Sponsor view — MT Group' }

/**
 * The quote exactly as the sponsor receives it: the generated text with the
 * rep's overrides applied, and nothing internal. A screen approximation of the
 * Word document — formatting is signed off against the .docx, not this page.
 */
export default async function SponsorPreviewPage({
  params,
}: PageProps<'/quotes/[id]/preview'>) {
  await requireUser()
  const { id } = await params
  const loaded = await loadQuoteValues(id)
  if (!loaded) notFound()

  const { values, preparedBy } = loaded
  const blocks = printedBlocks(
    resolveBlocks(composeSponsorQuote(values), values.formData.documentText),
  )
  const head = blocks.filter((b) => b.part === 'header')
  const body = blocks.filter((b) => b.part !== 'header')

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
        <Link href={`/quotes/${id}`} className="opacity-60 underline-offset-4 hover:underline">
          ← Back to editing
        </Link>
        <a href={`/api/quotes/${id}/docx`} className="underline underline-offset-4">
          Download sponsor quote (.docx)
        </a>
        <span className="ml-auto rounded-full border border-black/15 px-3 py-1 text-xs dark:border-white/20">
          Sponsor view — what the sponsor receives. No internal figures.
        </span>
      </div>

      <article className="bg-white px-12 py-12 font-serif text-[15px] leading-snug text-black shadow-sm ring-1 ring-black/10">
        <header className="mb-2">
          <Image
            src="/brand/mtg-logo.jpg"
            alt="MT Group — Biospecimens + Metadata"
            width={2000}
            height={700}
            className="mb-3 h-auto w-56"
            priority
          />
          {LETTERHEAD.map((l) => (
            <div key={l}>{l}</div>
          ))}
        </header>
        <hr className="my-3 border-black" />
        <div>
          {head.map((b) => (
            <Row key={b.id} block={b} />
          ))}
        </div>
        <hr className="my-3 border-black" />
        <div className="flex flex-col gap-3">
          {body.map((b) => (
            <Row key={b.id} block={b} />
          ))}
        </div>

        {printsTerms(values.formData.header?.governingAgreement) ? (
          <section className="mt-10 border-t border-dashed border-black/30 pt-6 text-[14px]">
            <p className="mb-1 text-[11px] tracking-wide uppercase opacity-50">
              Page break — Terms and Conditions start a new page
            </p>
            <h2 className="mb-3">TERMS AND CONDITIONS</h2>
            <div className="flex flex-col gap-2">
              {TERMS.map(([label, text]) => (
                <div key={label} className="grid grid-cols-[10rem_1fr] gap-4">
                  <span className="font-bold">{label}:</span>
                  <span>{text}</span>
                </div>
              ))}
              <div className="grid grid-cols-[10rem_1fr] gap-4">
                <span className="font-bold">Issue Purchase Orders to:</span>
                <span>{ISSUE_PO_TO}</span>
              </div>
            </div>
            <p className="mt-4">{preparerLine(preparedBy.name, preparedBy.email)}</p>
            <p className="mt-2">{PAYMENT_TERMS}</p>
            <div className="mt-10">
              <div>____________________</div>
              <div>Authorized Signature</div>
            </div>
          </section>
        ) : (
          <p className="mt-10 border-t border-dashed border-black/30 pt-4 text-[11px] tracking-wide uppercase opacity-50">
            No Terms and Conditions page — this quote is governed by the agreement cited above
          </p>
        )}
      </article>
    </main>
  )
}

function Row({ block }: { block: ResolvedBlock }) {
  const rich = block.state === 'generated' ? block.rich : undefined
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-4">
      <span className="font-bold">{block.label ? `${block.label}:` : ''}</span>
      <div>
        {rich
          ? rich.map((part, i) =>
              part.kind === 'heading' ? (
                <div key={i} className={i > 0 ? 'mt-3' : ''}>
                  {part.text}
                </div>
              ) : part.kind === 'bullets' ? (
                <BulletList key={i} items={part.items} />
              ) : (
                <div key={i} className="mt-3 underline">
                  {part.text}
                </div>
              ),
            )
          : block.printed.map((line, i) => (
              <div key={i} className="whitespace-pre-wrap">
                {line}
              </div>
            ))}
      </div>
    </div>
  )
}
