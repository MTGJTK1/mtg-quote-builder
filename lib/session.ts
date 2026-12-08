import { redirect } from 'next/navigation'

import { auth } from '@/auth'

/**
 * The data access layer's auth check. The proxy only does an optimistic
 * cookie check; every page and route handler that reads or writes quotes
 * calls one of these as well, so no data is served on the proxy's word alone.
 */
export async function requireUser() {
  const session = await auth()
  if (!session?.user?.id) redirect('/signin')
  return session.user
}

/** For route handlers: the user, or a 401 response to return. */
export async function apiUser() {
  const session = await auth()
  if (!session?.user?.id) {
    return { user: null, denied: Response.json({ error: 'Sign in first.' }, { status: 401 }) }
  }
  return { user: session.user, denied: null }
}
