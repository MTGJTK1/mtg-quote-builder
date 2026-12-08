/**
 * Generated document text with a rep override. Decisions 2026-12-08, Part 3:
 * every block of the sponsor document is default text the builder writes
 * from the form, which the rep can reword, stop from printing, or reset.
 *
 * The override is stored in formData.documentText, keyed by block id, and is
 * what makes an edit stick: the generated text is recomputed on every render,
 * so without a stored override a rep's deletion simply comes back — the bug
 * Heather hit on Shipping & Handling.
 */

export type DocBlock = {
  /** Stable id; overrides are keyed on it. Never rename an id once shipped. */
  id: string
  /** The bold left-column label, e.g. "Summary". Empty for continuation rows. */
  label: string
  /** The text the builder writes from the form, one entry per printed line. */
  lines: string[]
  /** Whether the rep may reword or hide it. Header facts and T&Cs may not. */
  editable: boolean
  /** Where on the document it sits — used for grouping and keep-together. */
  part: 'header' | 'body' | 'pricing'
  /**
   * Structured content for blocks that are more than lines (I/E criteria
   * with nested bullets). Renderers prefer it while the block is generated;
   * `lines` stays the plain-text form, used for overrides.
   */
  rich?: RichPart[]
}

export type RichPart =
  | { kind: 'heading'; text: string }
  | { kind: 'bullets'; items: BulletItem[] }
  | { kind: 'closing'; text: string }

import type { BulletItem } from './bullets'

export type TextOverride =
  | {
      mode: 'custom'
      text: string
      /** The generated text when the rep took over, to spot later drift. */
      generatedWhenEdited: string
    }
  | { mode: 'hidden' }

export type TextOverrides = Record<string, TextOverride>

export type BlockState = 'generated' | 'custom' | 'hidden'

export type ResolvedBlock = DocBlock & {
  state: BlockState
  /** What prints: the custom text, or the generated lines. Empty if hidden. */
  printed: string[]
  /** The form has changed what it would generate since the rep's edit. */
  stale: boolean
}

export function generatedText(block: DocBlock): string {
  return block.lines.join('\n')
}

function splitLines(text: string): string[] {
  return text.split('\n').map((l) => l.replace(/\s+$/, ''))
}

export function resolveBlock(block: DocBlock, override?: TextOverride): ResolvedBlock {
  if (!block.editable || !override) {
    return { ...block, state: 'generated', printed: block.lines, stale: false }
  }
  if (override.mode === 'hidden') {
    return { ...block, state: 'hidden', printed: [], stale: false }
  }
  const text = override.text.trim() ? splitLines(override.text) : []
  return {
    ...block,
    state: 'custom',
    printed: text,
    stale: override.generatedWhenEdited !== generatedText(block),
  }
}

/**
 * The blocks as they will print. A block with nothing to print — generated
 * empty, hidden, or custom text cleared — is dropped, so its label never
 * prints over a blank (Heather: "leave this section blank on quote if no
 * timeline is specified").
 */
export function resolveBlocks(
  blocks: readonly DocBlock[],
  overrides: TextOverrides | undefined,
): ResolvedBlock[] {
  return blocks.map((b) => resolveBlock(b, overrides?.[b.id]))
}

export function printedBlocks(resolved: readonly ResolvedBlock[]): ResolvedBlock[] {
  return resolved.filter((b) => b.printed.some((l) => l.trim() !== ''))
}
