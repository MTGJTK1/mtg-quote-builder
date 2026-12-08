/**
 * Bulleted lists with sub-bullets, typed as plain text: one item per line,
 * indented to nest (Heather, 2026-10-28: "Need to be able to list sub-bullets").
 *
 * Kept as free text on purpose — the architecture doc warns against
 * structuring I/E criteria — so the only structure added is indentation.
 * A leading "-", "*", "•" or "o " marker is accepted and dropped, so text
 * pasted from a sponsor's protocol keeps its shape.
 */

export type BulletItem = { text: string; children: BulletItem[] }

const INDENT_UNIT = 2
const MARKER = /^(?:[-*•‣◦▪]|o(?=\s))\s*/

/** Leading whitespace width; a tab counts as one indent step. */
function indentWidth(line: string): number {
  const lead = /^[ \t]*/.exec(line)![0]
  let w = 0
  for (const ch of lead) w += ch === '\t' ? INDENT_UNIT : 1
  return w
}

export function parseBullets(text: string): BulletItem[] {
  const roots: BulletItem[] = []
  // Stack of [indent width, item]; the nearest shallower item is the parent.
  const stack: { width: number; item: BulletItem }[] = []

  for (const raw of text.split('\n')) {
    if (!raw.trim()) continue
    const width = indentWidth(raw)
    const item: BulletItem = { text: raw.trim().replace(MARKER, '').trim(), children: [] }
    if (!item.text) continue

    while (stack.length && stack[stack.length - 1].width >= width) stack.pop()
    if (stack.length) stack[stack.length - 1].item.children.push(item)
    else roots.push(item)
    stack.push({ width, item })
  }
  return roots
}

/** Flattened for line-based renderers (the Word document): depth 0 = top. */
export function flattenBullets(items: BulletItem[], depth = 0): { text: string; depth: number }[] {
  return items.flatMap((i) => [{ text: i.text, depth }, ...flattenBullets(i.children, depth + 1)])
}

/** Indent or outdent the line holding the caret. Returns the new text and caret. */
export function shiftLine(
  text: string,
  caret: number,
  direction: 1 | -1,
): { text: string; caret: number } {
  const start = text.lastIndexOf('\n', caret - 1) + 1
  const line = text.slice(start)
  if (direction === 1) {
    const pad = ' '.repeat(INDENT_UNIT)
    return { text: text.slice(0, start) + pad + line, caret: caret + INDENT_UNIT }
  }
  const lead = /^ {0,2}|^\t/.exec(line)![0]
  return {
    text: text.slice(0, start) + line.slice(lead.length),
    caret: Math.max(start, caret - lead.length),
  }
}
