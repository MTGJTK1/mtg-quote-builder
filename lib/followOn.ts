/**
 * Extensions and callback quotes started from a parent quote. Decisions
 * 2026-12-08, Callbacks: "Treat that as the same mechanism as extensions,
 * not a third track." Both copy the parent's sponsor, cohorts, biospecimens
 * and rates, start design-unchanged, and leave the counts for the rep.
 */
import { emptyPriceLine, type QuoteFormValues } from './quoteFormValues'

export type FollowOnKind = 'extension' | 'callback'

export function followOnFrom(
  parent: QuoteFormValues,
  parentNumber: string,
  kind: FollowOnKind,
  opts: { preparedById: string; extensionNumber: number; today: string },
): QuoteFormValues {
  const ph = parent.formData.header ?? {}
  const cohorts = (parent.formData.cohorts ?? []).map((c) => ({
    ...c,
    // Counts are what an extension changes: the rep types the additional ones.
    count: '',
    subcohorts: c.subcohorts.map((s) => ({ ...s, count: '' })),
  }))
  const extension = kind === 'extension'

  return {
    client: parent.client,
    sponsorAcronym: parent.sponsorAcronym,
    quoteName: `${parent.quoteName}${extension ? ` extension #${opts.extensionNumber}` : ' – call backs'}`,
    preparedById: opts.preparedById,
    quoteDate: opts.today,
    status: 'draft',
    // Extensions repeat the parent's pricing for clarity (real extension
    // quotes do); quantities are cleared because they belonged to the parent.
    priceLines: extension
      ? parent.priceLines.map((l) => ({ ...l, quantity: '' }))
      : [{ ...emptyPriceLine(), label: 'Callback', unit: 'callback' }],
    specimenTypes: parent.specimenTypes,
    isExtension: true,
    hubspotDealName: '',
    formData: {
      header: {
        sponsorContactName: ph.sponsorContactName,
        sponsorContactEmail: ph.sponsorContactEmail,
        validity: ph.validity,
        serviceTypes: ph.serviceTypes,
        originalStudyQuote: parentNumber,
        // An extension of an extension still points at the same study.
        originalStudyPo: ph.originalStudyPo,
        parentMtNumber: ph.parentMtNumber,
        extensionNumber: extension ? String(opts.extensionNumber) : '',
        designChanged: false,
        followOnKind: kind,
      },
      cohorts,
      specimens: parent.formData.specimens,
      clinicalData: parent.formData.clinicalData,
      reports: parent.formData.reports,
      timeline: parent.formData.timeline,
      ...(extension ? {} : { callbacks: { enabled: true, kinds: [] } }),
      // Overrides belonged to the parent's wording; start from generated text.
    },
  }
}
