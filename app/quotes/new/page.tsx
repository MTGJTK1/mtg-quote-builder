import { requireUser } from '@/lib/session'
import Link from 'next/link'
import { hubspotEnabled } from '@/lib/hubspot'

import { QuoteForm } from '@/components/quotes/QuoteForm'
import { prisma } from '@/lib/db'
import { followOnFrom, type FollowOnKind } from '@/lib/followOn'
import { loadQuoteValues } from '@/lib/quoteFromDb'
import { emptyQuote } from '@/lib/quoteFormValues'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'New quote — MT Group' }

/**
 * /quotes/new, or /quotes/new?from=<id>&kind=extension|callback to start a
 * follow-on quote from a parent (lib/followOn.ts).
 */
export default async function NewQuotePage({ searchParams }: PageProps<'/quotes/new'>) {
  const me = await requireUser()
  const reps = await prisma.user.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  })

  const sp = await searchParams
  const from = typeof sp.from === 'string' ? sp.from : null
  const kind: FollowOnKind = sp.kind === 'callback' ? 'callback' : 'extension'
  const parent = from ? await loadQuoteValues(from) : null

  let initial = { ...emptyQuote(reps), preparedById: me.id }
  if (parent) {
    // Next extension number for this parent: the ones already started + 1.
    const earlier = await prisma.quote.count({
      where: {
        isExtension: true,
        formData: { path: ['header', 'originalStudyQuote'], equals: parent.quoteNumber },
        NOT: { formData: { path: ['header', 'followOnKind'], equals: 'callback' } },
      },
    })
    initial = followOnFrom(parent.values, parent.quoteNumber, kind, {
      preparedById: me.id,
      extensionNumber: earlier + 1,
      today: new Date().toISOString().slice(0, 10),
    })
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <Link
        href={parent ? `/quotes/${from}` : '/quotes'}
        className="text-sm opacity-60 underline-offset-4 hover:underline"
      >
        {parent ? `← ${parent.quoteNumber}` : '← Quote register'}
      </Link>
      <h1 className="mt-4 mb-2 text-2xl font-semibold tracking-tight">
        {parent ? (kind === 'callback' ? 'New callback quote' : 'New extension') : 'New quote'}
      </h1>
      {parent && (
        <p className="mb-8 text-sm opacity-60">
          Started from {parent.quoteNumber}: sponsor, cohorts, biospecimens
          {kind === 'extension' ? ' and rates' : ''} are copied. Enter what differs. Nothing is saved until you
          create it.
        </p>
      )}
      {!parent && from && (
        <p className="mb-8 text-sm text-red-700 dark:text-red-400">
          The quote to start from wasn&apos;t found, so this is a blank quote.
        </p>
      )}
      {!from && <div className="mb-6" />}
      <QuoteForm hubspot={hubspotEnabled()} reps={reps} initial={initial} />
    </main>
  )
}
