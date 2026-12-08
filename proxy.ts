import { NextResponse } from 'next/server'

import { auth } from '@/auth'

/**
 * Optimistic check: no session cookie, no page. Reads the cookie only — the
 * real check is lib/session.ts in each page and route handler.
 */
export default auth((req) => {
  if (req.auth?.user) return NextResponse.next()
  if (req.nextUrl.pathname.startsWith('/api/')) {
    return Response.json({ error: 'Sign in first.' }, { status: 401 })
  }
  const url = new URL('/signin', req.nextUrl)
  url.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search)
  return NextResponse.redirect(url)
})

export const config = {
  // Everything except sign-in itself, Auth.js's own routes, the health check
  // (Marius's deploy check) and static assets.
  matcher: ['/((?!signin|api/auth|api/health|_next/static|_next/image|favicon.ico|brand/).*)'],
}
