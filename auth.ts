import NextAuth, { type NextAuthConfig } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id'

import { prisma } from '@/lib/db'

/**
 * Sign-in with MT Group Microsoft 365 accounts (decisions 2026-12-08, Part 4).
 *
 * Two gates: the Entra app registration is single-tenant, so only MT Group
 * accounts reach us at all; and the account's email must belong to a row in
 * the User table, so access is granted per person, not per tenant.
 *
 * Environment (read by Auth.js by name):
 *   AUTH_SECRET
 *   AUTH_MICROSOFT_ENTRA_ID_ID
 *   AUTH_MICROSOFT_ENTRA_ID_SECRET
 *   AUTH_MICROSOFT_ENTRA_ID_ISSUER   https://login.microsoftonline.com/<tenant id>/v2.0
 */

const entraConfigured = Boolean(
  process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
    process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET &&
    process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
)

/**
 * Local development only, and only when Entra is not configured: sign in as
 * any seeded user by email. Never available in a production build.
 */
export const devSignInEnabled = process.env.NODE_ENV !== 'production' && !entraConfigured

if (process.env.NODE_ENV === 'production' && !entraConfigured) {
  console.error(
    'Microsoft sign-in is not configured (AUTH_MICROSOFT_ENTRA_ID_*). Nobody can sign in.',
  )
}

async function findAllowedUser(email: string | null | undefined) {
  if (!email) return null
  return prisma.user.findFirst({
    where: { email: { equals: email.trim(), mode: 'insensitive' } },
    select: { id: true, name: true, email: true, role: true },
  })
}

const providers: NextAuthConfig['providers'] = []
if (entraConfigured) providers.push(MicrosoftEntraID)
if (devSignInEnabled) {
  providers.push(
    Credentials({
      id: 'dev',
      name: 'Development sign-in',
      credentials: { email: { label: 'Email', type: 'email' } },
      async authorize(credentials) {
        const user = await findAllowedUser(String(credentials?.email ?? ''))
        return user ? { id: user.id, name: user.name, email: user.email } : null
      },
    }),
  )
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: 'jwt', maxAge: 12 * 60 * 60 },
  pages: { signIn: '/signin', error: '/signin' },
  callbacks: {
    async signIn({ user, profile }) {
      // Entra puts the sign-in name in preferred_username when email is unset.
      const email = user.email ?? (profile?.preferred_username as string | undefined)
      return Boolean(await findAllowedUser(email))
    },
    async jwt({ token, user, profile }) {
      if (user) {
        const email = user.email ?? (profile?.preferred_username as string | undefined)
        const row = await findAllowedUser(email)
        if (row) {
          token.userId = row.id
          token.role = row.role
          token.name = row.name
          token.email = row.email
        }
      }
      return token
    },
    session({ session, token }) {
      if (token.userId) {
        session.user.id = token.userId as string
        session.user.role = token.role as string
      }
      return session
    },
  },
})

declare module 'next-auth' {
  interface Session {
    user: { id: string; role: string; name?: string | null; email?: string | null }
  }
}
