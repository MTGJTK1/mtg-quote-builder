import type { Cohort, QuoteFormData, Subcohort } from './quotes'

/**
 * Values shared between the server pages (which load a quote and build the
 * starting values) and the client form component that edits them.
 *
 * These live outside the `'use client'` component on purpose: a server
 * component cannot call a function exported from a client module, so keeping
 * `emptyQuote` here is what lets /quotes/new build its initial state.
 */
export type Rep = { id: string; name: string }

/** One price line as the form edits it: every value a string until saved. */
export type PriceLineValues = {
  label: string
  rate: string
  unit: string
  /** Blank = a printed rate only (decisions 2026-12-08, Part 1). */
  quantity: string
  /**
   * Which cohort this line prices: a cohort id, 'quote' for the whole quote,
   * or blank to let lib/priceLineDetails.ts work it out from the label.
   */
  appliesTo?: string
  /** Overrides the indication taken from the cohort, for price history. */
  indication?: string
  /** A §04 timepoint id when the line prices one timepoint; blank = all. */
  timepoint?: string
  // ---- Internal costs (John, 2026-12-19). Never printed.
  /** What the site charges, $ per unit of this line. */
  siteCost?: string
  /** Shipping cost, $ per aliquot (international shipments are priced so). */
  shipPerAliquot?: string
  /** Aliquots shipped per unit of this line. */
  shipAliquots?: string
  internalNote?: string
}

export function emptyPriceLine(): PriceLineValues {
  return { label: '', rate: '', unit: 'subject', quantity: '' }
}

export type QuoteFormValues = {
  client: string
  sponsorAcronym: string
  quoteName: string
  preparedById: string
  quoteDate: string
  status: string
  priceLines: PriceLineValues[]
  specimenTypes: string[]
  isExtension: boolean
  hubspotDealName: string
  formData: QuoteFormData
}

export function emptyQuote(reps: Rep[]): QuoteFormValues {
  return {
    client: '',
    sponsorAcronym: '',
    quoteName: '',
    preparedById: reps[0]?.id ?? '',
    quoteDate: new Date().toISOString().slice(0, 10),
    status: 'draft',
    priceLines: [emptyPriceLine()],
    specimenTypes: [],
    isExtension: false,
    hubspotDealName: '',
    formData: {},
  }
}

/** A short random id for cohorts and other repeatable rows. */
export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10)
}

export function newCohort(): Cohort {
  return {
    id: newId(),
    name: '',
    count: '',
    upTo: false,
    unit: 'subject',
    inclusion: '',
    exclusion: '',
    subcohorts: [],
  }
}

export function newSubcohort(): Subcohort {
  return { id: newId(), note: '', count: '', inclusion: '', exclusion: '' }
}
