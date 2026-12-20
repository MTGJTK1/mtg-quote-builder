/**
 * Boilerplate printed on every sponsor quote (spec §3). Quote data never
 * changes these, and the form never asks for them.
 */
export const LETTERHEAD = [
  'The MT Group',
  '7120 Hayvenhurst Avenue, Suite 317',
  'Los Angeles, CA 91406',
] as const

export const TERMS: readonly (readonly [string, string])[] = [
  ['IRB & HIPAA', 'The protocol is IRB approved. All patient samples and clinical data elements provided to client will be de-identified and all protected health information will be removed in accordance with the Health Insurance Portability and Accountability Act (“HIPAA”). Client will not receive any personal identifiers and will not be able to link any samples or data back to any individual.'],
  ['Research Use', 'Biospecimens will be used solely for research and specifically not be used in a commercial clinical diagnostic product, in genetic cloning, or in humans (transplantation or otherwise).'],
  ['Deliveries', 'When MT Group notifies Client that biospecimens are ready for shipment, Client must be ready to accept those deliveries within two weeks of said notification or execute an alternative arrangement with MT Group.'],
  ['Applicable Laws', 'Client will comply with the applicable legal and regulatory requirements, principles, guidelines and standards governing the sourcing, handling, preparation, storage, banking, use, disposal, transfer, transport, import or export of biospecimens and associated data including without limitation the Code of Federal Regulations Title 45 Public Welfare CFR 46 Protection of Human Subjects.'],
  ['Quality Guarantee', 'MT Group will replace or refund any out-of-specification biospecimens delivered hereunder when Client communicates its claimed specification deficiency within 3 months of biospecimen delivery. MT Group’s liability for out-of-specification biospecimens will be capped at the purchase order value.'],
  ['Publications', 'Client will reference MT Group in any publication of data using biospecimens and/or clinical data collected by the MT Group study network by: a) authorship of MT Group employee(s) if criteria established by ICMJE are met, including but not limited to participation in study design, subject inclusion, center participation and selection, and biospecimen collection strategies; and/or b) reference in the Methods section as a partner or vendor; and/or c) reference in the Acknowledgments section.'],
  ['Unknown Elements', 'Client acknowledges and agrees that the biospecimens may have unknown characteristics and may potentially carry infectious diseases.'],
  ['Taxes', 'There are none.'],
]

/** The sentence that cites an MSA in place of the T&Cs page. */
export function agreementSentence(agreement: string): string {
  const a = agreement.trim().replace(/[.\s]+$/, '')
  return `This quote and any order against this quote are governed by ${a}.`
}

/** Whether the standard T&Cs print: not when an MSA governs the quote. */
export function printsTerms(governingAgreement: string | undefined): boolean {
  return !governingAgreement?.trim()
}

export const ISSUE_PO_TO = 'THE MT GROUP, INC.'
export const PAYMENT_TERMS =
  'Payment terms are net 30 days. Invoices will be submitted the month after biospecimen deliveries.'

export function preparerLine(name: string, email: string): string {
  return `This Quote is prepared and approved by ${name} (${email}). By issuing a Purchase Order and signing this Quote, you are accepting the terms and conditions.`
}
