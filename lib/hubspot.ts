/**
 * HubSpot deal lookup for §01 (spec §5, §17, §18). Server-side only: the
 * token is HUBSPOT_PRIVATE_APP_TOKEN (the static token of the private app in
 * hubspot-app/), never sent to the browser. Without it, the lookup is off and
 * reps type the deal name, sponsor and contact by hand.
 *
 * Read-only: deals, their associated contact and company. Scopes are listed
 * in hubspot-app/src/app/app-hsmeta.json.
 */

const API = 'https://api.hubapi.com'

export function hubspotEnabled(): boolean {
  return Boolean(process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim())
}

async function hs<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.HUBSPOT_PRIVATE_APP_TOKEN}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`HubSpot ${path.split('?')[0]} answered ${res.status}`)
  return (await res.json()) as T
}

export type DealHit = { id: string; name: string; stage: string | null; closeDate: string | null }

/** Deals whose name contains the words typed, newest first. */
export async function searchDeals(query: string): Promise<DealHit[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const body = {
    // HubSpot's free-text search over default searchable properties, which
    // include the deal name; tokens match on word starts.
    query: q,
    properties: ['dealname', 'dealstage', 'closedate'],
    sorts: [{ propertyName: 'createdate', direction: 'DESCENDING' }],
    limit: 10,
  }
  const data = await hs<{ results: { id: string; properties: Record<string, string | null> }[] }>(
    '/crm/v3/objects/deals/search',
    { method: 'POST', body: JSON.stringify(body) },
  )
  return data.results.map((r) => ({
    id: r.id,
    name: r.properties.dealname ?? '(unnamed deal)',
    stage: r.properties.dealstage ?? null,
    closeDate: r.properties.closedate ?? null,
  }))
}

export type DealDetail = {
  id: string
  name: string
  /** "NTA" from "NTA: 500 healthies - blood" — the sponsor-code prefix. */
  acronym: string | null
  company: { id: string; name: string } | null
  contact: { id: string; name: string; email: string } | null
  stage: string | null
}

type Assoc = { results?: { id: string }[] }
type WithAssoc = {
  id: string
  properties: Record<string, string | null>
  associations?: { contacts?: Assoc; companies?: Assoc }
}

export async function getDeal(id: string): Promise<DealDetail> {
  if (!/^\d+$/.test(id)) throw new Error('Not a HubSpot deal id')
  const deal = await hs<WithAssoc>(
    `/crm/v3/objects/deals/${id}?properties=dealname,dealstage&associations=contacts,companies`,
  )
  const name = deal.properties.dealname ?? ''
  const contactId = deal.associations?.contacts?.results?.[0]?.id
  const companyId = deal.associations?.companies?.results?.[0]?.id

  const [contact, company] = await Promise.all([
    contactId
      ? hs<WithAssoc>(`/crm/v3/objects/contacts/${contactId}?properties=firstname,lastname,email`).catch(() => null)
      : null,
    companyId ? hs<WithAssoc>(`/crm/v3/objects/companies/${companyId}?properties=name`).catch(() => null) : null,
  ])

  const prefix = /^\s*([A-Z0-9]{2,6})\s*:/.exec(name)?.[1] ?? null
  return {
    id: deal.id,
    name,
    acronym: prefix,
    stage: deal.properties.dealstage ?? null,
    company: company ? { id: company.id, name: company.properties.name ?? '' } : null,
    contact: contact
      ? {
          id: contact.id,
          name: [contact.properties.firstname, contact.properties.lastname].filter(Boolean).join(' '),
          email: contact.properties.email ?? '',
        }
      : null,
  }
}
