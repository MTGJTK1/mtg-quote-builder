import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// Marius deploys by version number: every release must say what it contains.
test('the package version has a CHANGELOG entry', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
  const changelog = readFileSync('CHANGELOG.md', 'utf8')
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert.ok(
    changelog.includes(`\n## ${version} — `),
    `CHANGELOG.md has no "## ${version} — <date>" entry: describe this release before merging it.`,
  )
})
