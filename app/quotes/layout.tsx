import { signOut } from '@/auth'
import { requireUser } from '@/lib/session'

export default async function QuotesLayout({ children }: LayoutProps<'/quotes'>) {
  const user = await requireUser()
  return (
    <>
      <div className="flex items-center justify-end gap-4 border-b border-black/10 px-6 py-2 text-xs dark:border-white/15">
        <span className="opacity-60">Signed in as {user.name ?? user.email}</span>
        <form
          action={async () => {
            'use server'
            await signOut({ redirectTo: '/signin' })
          }}
        >
          <button className="underline underline-offset-4">Sign out</button>
        </form>
      </div>
      {children}
    </>
  )
}
