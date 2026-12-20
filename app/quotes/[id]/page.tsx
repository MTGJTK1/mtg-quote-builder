import { requireUser } from '@/lib/session'
import Link from 'next/link'
import { hubspotEnabled } from '@/lib/hubspot'
import { notFound } from 'next/navigation'

import { QuoteForm } from '@/components/quotes/QuoteForm'
import { loadQuoteValues } from '@/lib/quoteFromDb'
import { prisma } from '@/lib/db'
import { formatQuoteDate } from '@/lib/quotes'

export const dynamic = 'force-dynamic'

export default async function EditQuotePage({
  params,
}: PageProps<'/quotes/[id]'>) {
  await requireUser()
  const { id } = await params

  const [loaded, reps] = await Promise.all([
    loadQuoteValues(id),
    prisma.user.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ])

  if (!loaded) notFound()
  const initial = loaded.values

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <Link
        href="/quotes"
        className="text-sm opacity-60 underline-offset-4 hover:underline"
      >
        ← Quote register
      </Link>

      <div className="mt-4 mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">
          {initial.quoteName}
        </h1>
        <p className="mt-1.5 font-mono text-sm opacity-50">{loaded.quoteNumber}</p>
        <p className="mt-1 text-xs opacity-40">
          Last saved {formatQuoteDate(loaded.updatedAt)}
        </p>
        <Link
          href={`/quotes/${id}/preview`}
          className="mt-3 inline-block rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
        >
          Sponsor view
        </Link>{' '}
        {/* A plain <a>: a file download, not a page navigation. */}
        <a
          href={`/api/quotes/${id}/docx`}
          className="mt-3 inline-block rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
        >
          Download sponsor quote (.docx)
        </a>{' '}
        <a
          href={`/api/quotes/${id}/docx?internal=1`}
          className="mt-3 inline-block rounded-md border border-black/15 px-3 py-1.5 text-sm dark:border-white/20"
        >
          Download internal draft (.docx)
        </a>
        <p className="mt-1 text-xs opacity-40">
          These download the last saved version. To download unsaved changes, use the buttons at the bottom of the form.
        </p>
        <p className="mt-3 flex flex-wrap gap-4 text-sm">
          <Link href={`/quotes/new?from=${id}&kind=extension`} className="underline underline-offset-4">
            Start an extension of this study
          </Link>
          <Link href={`/quotes/new?from=${id}&kind=callback`} className="underline underline-offset-4">
            Start a callback quote
          </Link>
        </p>
      </div>

      <QuoteForm hubspot={hubspotEnabled()} reps={reps} initial={initial} quoteId={id} />
    </main>
  )
}
