import type { BulletItem } from '@/lib/document/bullets'

/** Nested bullets as real list markup. Server- and client-safe. */
export function BulletList({ items, className = '' }: { items: BulletItem[]; className?: string }) {
  if (!items.length) return null
  return (
    <ul className={`list-disc pl-5 [&_ul]:list-[circle] [&_ul_ul]:list-[square] ${className}`}>
      {items.map((item, i) => (
        <li key={i}>
          {item.text}
          {item.children.length > 0 && <BulletList items={item.children} />}
        </li>
      ))}
    </ul>
  )
}
