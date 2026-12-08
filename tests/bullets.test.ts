import assert from 'node:assert/strict'
import { test } from 'node:test'

import { flattenBullets, parseBullets, shiftLine } from '@/lib/document/bullets'

test('bullets: nesting, markers, indent/outdent', () => {
  const text = [
    'Diagnosed with MS',
    'Prior treatment with any of:',
    '  - Anti-CD20 antibodies: ocrelizumab (Ocrevus)',
    '    • within the last 12 months',
    '  - S1P modulators',
    '\tNatalizumab',
    'Age 18+',
    '',
  ].join('\n')
  const flat = flattenBullets(parseBullets(text))
  assert.deepEqual(flat, [
    { text: 'Diagnosed with MS', depth: 0 },
    { text: 'Prior treatment with any of:', depth: 0 },
    { text: 'Anti-CD20 antibodies: ocrelizumab (Ocrevus)', depth: 1 },
    { text: 'within the last 12 months', depth: 2 },
    { text: 'S1P modulators', depth: 1 },
    { text: 'Natalizumab', depth: 1 },
    { text: 'Age 18+', depth: 0 },
  ])
  // "o " marker only when followed by space; "obesity" kept whole
  assert.equal(parseBullets('o Obesity\nobesity')[1].text, 'obesity')
  assert.equal(parseBullets('o Obesity')[0].text, 'Obesity')

  const s1 = shiftLine('a\nb\nc', 3, 1)
  assert.equal(s1.text, 'a\n  b\nc')
  assert.equal(shiftLine(s1.text, 5, -1).text, 'a\nb\nc')
})
