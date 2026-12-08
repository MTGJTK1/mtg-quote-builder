import Image from 'next/image'
import { redirect } from 'next/navigation'

import { AuthError } from 'next-auth'

import { auth, devSignInEnabled, signIn } from '@/auth'

export const metadata = { title: 'Sign in — MT Group Quote Builder' }

/** Only same-site paths, so the redirect can't be pointed elsewhere. */
function safeNext(next: string | string[] | undefined): string {
  const n = Array.isArray(next) ? next[0] : next
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/quotes'
}

export default async function SignInPage({ searchParams }: PageProps<'/signin'>) {
  const params = await searchParams
  const next = safeNext(params.next)
  if ((await auth())?.user?.id) redirect(next)
  const failed = Boolean(params.error)

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Image src="/brand/mtg-logo.jpg" alt="MT Group" width={2000} height={700} className="h-auto w-48" priority />
      <h1 className="text-xl font-semibold">Quote Builder</h1>

      {failed && (
        <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/5 px-3 py-2 text-sm">
          That account doesn&apos;t have access. Sign in with your MT Group
          Microsoft account, or ask John to add you.
        </p>
      )}

      {!devSignInEnabled && (
        <form
          action={async () => {
            'use server'
            await signIn('microsoft-entra-id', { redirectTo: next })
          }}
        >
          <button className="w-full rounded-md bg-foreground px-4 py-2.5 text-sm font-medium text-background">
            Sign in with Microsoft
          </button>
        </form>
      )}

      {devSignInEnabled && (
        <form
          className="flex flex-col gap-3 rounded-md border border-amber-500/50 p-4"
          action={async (formData) => {
            'use server'
            try {
              await signIn('dev', { email: formData.get('email'), redirectTo: next })
            } catch (error) {
              // A refused sign-in is an AuthError; anything else (including
              // the redirect that signals success) must propagate.
              if (error instanceof AuthError) {
                redirect(`/signin?error=AccessDenied&next=${encodeURIComponent(next)}`)
              }
              throw error
            }
          }}
        >
          <p className="text-xs opacity-70">
            Development sign-in — Microsoft sign-in is not configured on this
            machine. Never shown in production.
          </p>
          <label htmlFor="dev-email" className="text-sm font-medium">
            Email of a team member
          </label>
          <input
            id="dev-email"
            name="email"
            type="email"
            required
            className="rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
          />
          <button className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">
            Sign in
          </button>
        </form>
      )}
    </main>
  )
}
