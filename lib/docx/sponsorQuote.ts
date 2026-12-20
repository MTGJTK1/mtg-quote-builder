/**
 * The sponsor quote as a Word document. Spec §3 formatting rules, fed by the
 * same resolved blocks as the sponsor-view page (lib/document/*), so the Word
 * file, the preview and the form can never disagree on wording.
 *
 * Server-only (reads the logo from disk). Not stored: regenerated on every
 * download from the saved quote (lib/docx/README.md).
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  TabStopType,
  TextRun,
  UnderlineType,
  type IParagraphOptions,
  Table,
  TableRow,
  TableCell,
  WidthType,
  TableLayoutType,
} from 'docx'

import type { ResolvedBlock } from '@/lib/document/blocks'
import type { InternalRow } from '@/lib/document/internalNotes'
import { flattenBullets } from '@/lib/document/bullets'
import { ISSUE_PO_TO, LETTERHEAD, PAYMENT_TERMS, TERMS, preparerLine, printsTerms } from '@/lib/document/terms'

const FONT = 'Times New Roman'
const BODY = 22 // half-points: 11pt
const TERMS_SIZE = 21 // 10.5pt — deliberately smaller (spec §3)
/** The left column: 2 inches, in twips. Content sits at this tab stop. */
const COL = 2880
/** Letter width less 1in margins each side, in twips. */
const TEXT_WIDTH = 12240 - 2 * 1440
const SECTION_GAP = 240 // ~one blank line before a new section label

type Run = { text: string; bold?: boolean; underline?: boolean; color?: string }

/** Internal annotations: dark red, so nobody mistakes them for quote text. */
const INTERNAL_RED = 'B00000'

function runs(parts: Run[], size: number): TextRun[] {
  return parts.map(
    (p) =>
      new TextRun({
        text: p.text,
        bold: p.bold,
        color: p.color,
        font: FONT,
        size,
        underline: p.underline ? { type: UnderlineType.SINGLE } : undefined,
      }),
  )
}

/**
 * A labelled row: bold label in the 2in column, content at the tab stop;
 * wrapped lines stay at the content column (hanging indent + tab stop).
 */
function labelled(label: string, first: Run[], opts: { size?: number; before?: number; keepNext?: boolean; color?: string } = {}): Paragraph {
  const size = opts.size ?? BODY
  return new Paragraph({
    tabStops: [{ type: TabStopType.LEFT, position: COL }],
    indent: { left: COL, hanging: COL },
    spacing: { before: opts.before ?? 0, after: 0 },
    keepNext: opts.keepNext,
    keepLines: opts.keepNext,
    children: runs([{ text: label ? `${label}:` : '', bold: true, color: opts.color }, { text: '\t' }, ...first], size),
  })
}

/** A continuation line in the content column. */
function cont(parts: Run[], opts: { before?: number; keepNext?: boolean; size?: number } = {}): Paragraph {
  return new Paragraph({
    indent: { left: COL },
    spacing: { before: opts.before ?? 0, after: 0 },
    keepNext: opts.keepNext,
    keepLines: opts.keepNext,
    children: runs(parts, opts.size ?? BODY),
  })
}

function bullet(text: string, depth: number): Paragraph {
  return new Paragraph({
    numbering: { reference: 'quote-bullets', level: Math.min(depth, 2) },
    spacing: { before: 0, after: 0 },
    children: runs([{ text }], BODY),
  })
}

/** The rules under the letterhead and the header block: a paragraph border. */
function rule(): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } },
    children: [],
  })
}

function plain(text: string, opts: Omit<IParagraphOptions, 'children'> & { size?: number } = {}): Paragraph {
  const { size, ...rest } = opts
  return new Paragraph({ spacing: { before: 0, after: 0 }, ...rest, children: runs([{ text }], size ?? BODY) })
}

/** A body block → paragraphs. Generated rich content keeps its bullets. */
function blockParagraphs(
  b: ResolvedBlock,
  opts: { first: boolean; keepNext: boolean; lastOfKept?: boolean },
): Paragraph[] {
  const before = opts.first ? 0 : SECTION_GAP
  const keep = opts.keepNext
  const out: Paragraph[] = []

  if (b.state === 'generated' && b.rich?.length) {
    let labelUsed = false
    b.rich.forEach((part, i) => {
      if (part.kind === 'bullets') {
        if (!labelUsed) {
          out.push(labelled(b.label, [], { before, keepNext: keep }))
          labelUsed = true
        }
        for (const item of flattenBullets(part.items)) out.push(bullet(item.text, item.depth))
        return
      }
      const r: Run[] = [{ text: part.text, underline: part.kind === 'closing' }]
      // A visual break wherever the content shifts register (spec §3):
      // before "Exclusions", before the closing line.
      const gap = i > 0 && (part.kind === 'closing' || b.rich![i - 1].kind === 'bullets') ? 120 : 0
      // A heading never sits alone at a page foot, away from its list.
      const k = keep || b.rich![i + 1]?.kind === 'bullets'
      if (!labelUsed) {
        out.push(labelled(b.label, r, { before, keepNext: k }))
        labelUsed = true
      } else {
        out.push(cont(r, { before: gap, keepNext: k }))
      }
    })
    return out
  }

  const lines = b.printed
  const underlineAt = b.id === 'pricing.total' && lines.length > 1 ? lines.length - 2 : -1
  lines.forEach((line, i) => {
    // Rep-typed bullets ("• x" / "  • y") print as real bullets.
    const m = /^(\s*)[•\-*]\s+(.*)$/.exec(line)
    if (m && i > 0) {
      out.push(bullet(m[2], Math.floor(m[1].length / 2)))
      return
    }
    // Leading spaces in generated lines (subcohorts) become indentation.
    const lead = /^(\s*)/.exec(line)![1].length
    const r: Run[] = [{ text: line.trimStart(), underline: i === underlineAt }]
    const k = keep && !(opts.lastOfKept && i === lines.length - 1)
    if (i === 0) out.push(labelled(b.label, r, { before, keepNext: k }))
    else {
      const p = cont(r, { keepNext: k })
      out.push(
        lead
          ? new Paragraph({
              indent: { left: COL + lead * 90 },
              spacing: { before: 0, after: 0 },
              keepNext: k,
              children: runs(r, BODY),
            })
          : p,
      )
    }
  })
  return out
}

export async function sponsorQuoteDocx(input: {
  blocks: ResolvedBlock[]
  preparedBy: { name: string; email: string }
  /** When set, an MSA governs the quote and the T&Cs page is left off. */
  governingAgreement?: string
  /**
   * Present only for the internal draft: rows of internal costs and notes,
   * printed in red after the pricing under an internal-only heading.
   */
  internal?: InternalRow[]
}): Promise<Buffer> {
  const logo = await readFile(path.join(process.cwd(), 'public', 'brand', 'mtg-logo.jpg'))
  const head = input.blocks.filter((b) => b.part === 'header')
  const body = input.blocks.filter((b) => b.part === 'body')
  const pricing = input.blocks.filter((b) => b.part === 'pricing')

  const children: (Paragraph | Table)[] = [
    // The internal draft says so at the top of the first page.
    ...(input.internal
      ? [
          new Paragraph({
            spacing: { after: 120 },
            children: runs([{ text: 'INTERNAL DRAFT — NOT FOR THE SPONSOR. Red text is internal only.', bold: true, color: INTERNAL_RED }], BODY),
          }),
        ]
      : []),
    new Paragraph({
      spacing: { after: 120 },
      children: [
        // 2000×700 source; 2.4in wide.
        new ImageRun({ type: 'jpg', data: logo, transformation: { width: 230, height: 81 } }),
      ],
    }),
    ...LETTERHEAD.map((l) => plain(l)),
    rule(),
  ]

  // Header facts stack tight, no gaps (spec §3).
  for (const b of head) {
    b.printed.forEach((line, i) =>
      children.push(i === 0 ? labelled(b.label, [{ text: line }]) : cont([{ text: line }])),
    )
  }
  children.push(rule())

  body.forEach((b, i) => children.push(...blockParagraphs(b, { first: i === 0, keepNext: false })))
  // The pricing block never splits across a page (spec §3). Keep-with-next
  // on each paragraph was not enough: LibreOffice split the block anyway
  // (2026-12-20). So the block sits in one borderless table row that may not
  // break across pages, with keep-with-next kept as well for Word.
  if (pricing.length) {
    const priced = pricing.flatMap((b, i) =>
      blockParagraphs(b, { first: false, keepNext: true, lastOfKept: i === pricing.length - 1 }),
    )
    const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
    children.push(
      new Table({
        layout: TableLayoutType.FIXED,
        width: { size: TEXT_WIDTH, type: WidthType.DXA },
        columnWidths: [TEXT_WIDTH],
        borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: TEXT_WIDTH, type: WidthType.DXA },
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                children: priced,
              }),
            ],
          }),
        ],
      }),
    )
  }

  // Internal draft only: costs and notes after the pricing, in red.
  if (input.internal?.length) {
    children.push(
      plain('', { spacing: { before: SECTION_GAP } }),
      new Paragraph({
        spacing: { before: 0, after: 120 },
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: INTERNAL_RED, space: 4 } },
        children: runs([{ text: 'INTERNAL — NOT FOR THE SPONSOR', bold: true, color: INTERNAL_RED }], BODY),
      }),
    )
    input.internal.forEach((row, r) =>
      row.lines.forEach((line, i) =>
        children.push(
          i === 0
            ? labelled(row.label, [{ text: line, color: INTERNAL_RED }], { before: r === 0 ? 0 : 120, color: INTERNAL_RED })
            : cont([{ text: line, color: INTERNAL_RED }]),
        ),
      ),
    )
  }

  // Under an MSA the quote ends at the pricing: the agreement's terms govern
  // (QTE NTA20261219), so no T&Cs page, preparer line or signature.
  if (printsTerms(input.governingAgreement)) {
    // Terms & Conditions on their own page, plain heading, 10.5pt.
    children.push(plain('TERMS AND CONDITIONS', { pageBreakBefore: true, size: TERMS_SIZE, spacing: { after: 240 } }))
    for (const [label, text] of TERMS) {
      children.push(labelled(label, [{ text }], { size: TERMS_SIZE, before: 120 }))
    }
    children.push(labelled('Issue Purchase Orders to', [{ text: ISSUE_PO_TO }], { size: TERMS_SIZE, before: 120 }))
    children.push(plain(preparerLine(input.preparedBy.name, input.preparedBy.email), { size: TERMS_SIZE, spacing: { before: 240 } }))
    children.push(plain(PAYMENT_TERMS, { size: TERMS_SIZE, spacing: { before: 120 } }))
    // The signature line is literal underscores (spec §3), unlike the rules.
    children.push(plain('____________________', { size: TERMS_SIZE, spacing: { before: 720 } }))
    children.push(plain('Authorized Signature', { size: TERMS_SIZE }))
  } else {
    // The pricing table now ends the document, and a Word document may not
    // end in a table: close it with an empty paragraph.
    children.push(plain(''))
  }

  const doc = new Document({
    creator: 'The MT Group',
    styles: { default: { document: { run: { font: FONT, size: BODY } } } },
    numbering: {
      config: [
        {
          reference: 'quote-bullets',
          levels: [
            { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: COL + 360, hanging: 360 } } } },
            { level: 1, format: LevelFormat.BULLET, text: 'o', alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: COL + 720, hanging: 360 } } } },
            { level: 2, format: LevelFormat.BULLET, text: '▪', alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: COL + 1080, hanging: 360 } } } },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ font: FONT, size: 20, children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES] }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  })
  return Packer.toBuffer(doc)
}
