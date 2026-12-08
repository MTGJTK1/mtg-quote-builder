'use client'

import { useId } from 'react'

import {
  generatedText,
  resolveBlocks,
  type DocBlock,
  type ResolvedBlock,
  type TextOverride,
  type TextOverrides,
} from '@/lib/document/blocks'

const field =
  'w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/50 dark:border-white/20 dark:focus:border-white/50'
const linkButton = 'underline underline-offset-4 disabled:opacity-30'

/**
 * Every editable block of the sponsor document, as the builder would write it,
 * with three choices: reword it, don't print it, or go back to the generated
 * wording. Decisions 2026-12-08, Part 3.
 */
export function DocumentTextEditor({
  blocks,
  overrides,
  onChange,
}: {
  blocks: DocBlock[]
  overrides: TextOverrides | undefined
  onChange: (next: TextOverrides) => void
}) {
  const resolved = resolveBlocks(blocks, overrides).filter((b) => b.editable)

  function setOverride(id: string, o: TextOverride | null) {
    const next = { ...(overrides ?? {}) }
    if (o) next[id] = o
    else delete next[id]
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs opacity-60">
        This is the wording the quote will print, written from the sections
        above. Change any of it: your wording is kept even when you edit the
        form again. <strong>Don&apos;t print</strong> leaves the section off the
        quote entirely.
      </p>
      {resolved.map((b) => (
        <BlockEditor
          key={b.id}
          block={b}
          override={overrides?.[b.id]}
          onOverride={(o) => setOverride(b.id, o)}
        />
      ))}
    </div>
  )
}

function BlockEditor({
  block,
  override,
  onOverride,
}: {
  block: ResolvedBlock
  override: TextOverride | undefined
  onOverride: (o: TextOverride | null) => void
}) {
  const id = useId()
  const generated = generatedText(block)
  const empty = generated.trim() === ''

  return (
    <div className="rounded-md border border-black/10 p-3 dark:border-white/15">
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <span className="text-sm font-semibold">{block.label}</span>
        <span className="text-xs opacity-50">
          {block.state === 'custom'
            ? 'Your wording'
            : block.state === 'hidden'
              ? 'Not printed'
              : empty
                ? 'Nothing to print yet'
                : 'Written from the form'}
        </span>
        <span className="ml-auto flex gap-3 text-xs">
          {block.state !== 'custom' && (
            <button
              type="button"
              className={linkButton}
              onClick={() =>
                onOverride({ mode: 'custom', text: generated, generatedWhenEdited: generated })
              }
            >
              Edit wording
            </button>
          )}
          {block.state !== 'hidden' && (
            <button type="button" className={linkButton} onClick={() => onOverride({ mode: 'hidden' })}>
              Don&apos;t print
            </button>
          )}
          {block.state !== 'generated' && (
            <button type="button" className={linkButton} onClick={() => onOverride(null)}>
              Use the form&apos;s wording
            </button>
          )}
        </span>
      </div>

      {block.state === 'custom' ? (
        <>
          <label htmlFor={id} className="sr-only">
            {block.label} wording
          </label>
          <textarea
            id={id}
            className={`${field} font-serif`}
            rows={Math.max(2, block.printed.length + 1)}
            value={block.printed.join('\n')}
            onChange={(e) =>
              onOverride({
                mode: 'custom',
                text: e.target.value,
                // Typing keeps the baseline, so it never clears the "form has
                // changed" warning by itself — only "Keep mine" does.
                generatedWhenEdited:
                  override?.mode === 'custom' ? override.generatedWhenEdited : generated,
              })
            }
          />
          {block.stale && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              The form has changed since you wrote this. It would now say:{' '}
              <span className="font-serif whitespace-pre-wrap">{generated || '(nothing)'}</span>{' '}
              <button
                type="button"
                className={linkButton}
                onClick={() =>
                  onOverride({
                    mode: 'custom',
                    text: block.printed.join('\n'),
                    generatedWhenEdited: generated,
                  })
                }
              >
                Keep mine
              </button>
            </p>
          )}
        </>
      ) : (
        <p
          className={`font-serif text-sm whitespace-pre-wrap ${block.state === 'hidden' ? 'line-through opacity-40' : ''}`}
        >
          {empty ? <span className="font-sans text-xs opacity-50">—</span> : generated}
        </p>
      )}
    </div>
  )
}
