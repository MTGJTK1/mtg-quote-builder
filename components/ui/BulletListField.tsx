'use client'

import { useId, useRef } from 'react'

import { parseBullets, shiftLine } from '@/lib/document/bullets'

import { BulletList } from './BulletList'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 font-mono text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50'

/**
 * A free-text list, one item per line, where an indented line becomes a
 * sub-bullet. Indent / Outdent buttons act on the line with the cursor, so
 * the Tab key keeps its normal job of moving between fields.
 */
export function BulletListField({
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  label: string
  value: string
  onChange: (text: string) => void
  rows?: number
  placeholder?: string
}) {
  const id = useId()
  const ref = useRef<HTMLTextAreaElement>(null)
  const items = parseBullets(value)
  const hasNesting = items.some((i) => i.children.length > 0)

  function shift(direction: 1 | -1) {
    const el = ref.current
    if (!el) return
    const { text, caret } = shiftLine(value, el.selectionStart, direction)
    onChange(text)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(caret, caret)
    })
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <span className="ml-auto flex gap-3 text-xs">
          <button type="button" className="underline underline-offset-4" onClick={() => shift(1)}>
            Indent line
          </button>
          <button type="button" className="underline underline-offset-4" onClick={() => shift(-1)}>
            Outdent line
          </button>
        </span>
      </div>
      <textarea
        ref={ref}
        id={id}
        className={field}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="mt-1 text-xs opacity-50">
        One item per line. Indent a line (two spaces, or the button) to make it a sub-bullet.
      </p>
      {hasNesting && (
        <div className="mt-2 rounded-md bg-black/[.03] px-3 py-2 font-serif text-sm dark:bg-white/[.04]">
          <BulletList items={items} />
        </div>
      )}
    </div>
  )
}
