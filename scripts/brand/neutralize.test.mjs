// node --test scripts/brand/neutralize.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { frozenPaths, inScope, isStrings, rewrite, ROOT, topLevelSpans, vocabulary } from './neutralize.mjs'

// A product that is not a real one, so the rules are seen to come from the pack and not from a typed name.
const vocab = {
  active: 'acme',
  name: 'Acme Keyring',
  listed: [
    ['scheme', /\bacme:\/\//gi],
    ['store id', /\b(?:org\.acme\.keyring)\b/g],
    ['link host', /\b(?:wallet\.acme\.example)\b/gi],
  ],
}
const run = (file, text) => rewrite(file, text, vocab, ROOT)
const kinds = (r) => r.undecided.map((u) => u.kind)

test('strings: the name in a localization value becomes {{appName}}, keys and articles untouched', () => {
  const json = '{\n  "Welcome": "Welcome to Acme Keyring",\n  "Owner": "An Acme Keyring holds your keys"\n}\n'
  const r = run('packages/core/src/localization/en/en.json', json)
  assert.equal(r.text, '{\n  "Welcome": "Welcome to {{appName}}",\n  "Owner": "An {{appName}} holds your keys"\n}\n')
  assert.deepEqual(
    r.changes.map((c) => c.rule),
    ['strings', 'strings']
  )
  assert.throws(() => run('packages/core/src/localization/en/en.json', '{ "Acme Keyring": "x" }'), /a key holds/)
})

test("strings: the app's localization module, in its literals; its comments get the comment rule", () => {
  const src =
    "// Words for Acme Keyring\nconst en = { Title: 'Acme Keyring', Body: `Open Acme Keyring` }\nexport default en\n"
  const r = run('app/src/localization/en/index.ts', src)
  assert.equal(
    r.text,
    "// Words for Keyring\nconst en = { Title: '{{appName}}', Body: `Open {{appName}}` }\nexport default en\n"
  )
})

test('comments: every kind of comment, and only comments, says "Keyring"; "an" before it becomes "a"', () => {
  const src = [
    '/** Acme Keyring keeps it. */',
    'const x = {',
    '  a: 1, // an Acme Keyring value',
    '  // before the closing brace: Acme Keyring',
    '}',
    "const s = 'Acme Keyring'",
    '/* can Acme Keyring do it */',
    '',
  ].join('\n')
  const r = run('packages/core/src/x.ts', src)
  assert.equal(
    r.text,
    [
      '/** Keyring keeps it. */',
      'const x = {',
      '  a: 1, // a Keyring value',
      '  // before the closing brace: Keyring',
      '}',
      "const s = 'Acme Keyring'",
      '/* can Keyring do it */',
      '',
    ].join('\n')
  )
  assert.deepEqual(kinds(r), ['name in code string'])
})

test('jsx: text becomes {brand.identity.appName}, imported once; a JSX comment is a comment', () => {
  const src = [
    "import React from 'react'",
    "import { Text } from 'react-native'",
    '',
    'export const A = () => (',
    '  <Text>',
    '    {/* about Acme Keyring */}',
    '    Welcome to Acme Keyring.',
    '  </Text>',
    ')',
    '',
  ].join('\n')
  const r = run('packages/core/src/screens/A.tsx', src)
  assert.match(r.text, /import \{ brand \} from '@keyring\/brand'\n/)
  assert.equal(r.text.match(/@keyring\/brand/g).length, 1)
  assert.match(r.text, /\{\/\* about Keyring \*\/\}/)
  assert.match(r.text, /Welcome to \{brand\.identity\.appName\}\./)
  // Run again: nothing more changes, and the import is not added twice.
  const again = run('packages/core/src/screens/A.tsx', r.text)
  assert.equal(again.text, r.text)
  assert.equal(again.changes.length, 0)
})

test('listed, not changed: literals in tests and e2e, regular expressions, other file kinds', () => {
  const t = run(
    'packages/core/__tests__/x.test.ts',
    "expect(t).toBe('Acme Keyring') // Acme Keyring\nconst r = /Acme Keyring/\n"
  )
  assert.equal(t.text, "expect(t).toBe('Acme Keyring') // Keyring\nconst r = /Acme Keyring/\n")
  assert.deepEqual(kinds(t), ['name in test string', 'name in test regex'])
  assert.deepEqual(kinds(run('e2e/run.js', "const label = 'Acme Keyring'\n")), ['name in e2e string'])
  const sh = run('scripts/x.sh', 'echo "Acme Keyring"\n')
  assert.equal(sh.text, 'echo "Acme Keyring"\n')
  assert.deepEqual(kinds(sh), ['name in a sh file'])
})

test("listed wherever they are: the pack's scheme, store ids and link hosts", () => {
  const r = run('packages/core/src/links.ts', "// acme://x on wallet.acme.example\nconst id = 'org.acme.keyring'\n")
  assert.deepEqual(kinds(r).sort(), ['link host', 'scheme', 'store id'])
  assert.equal(r.text, "// acme://x on wallet.acme.example\nconst id = 'org.acme.keyring'\n")
})

test('docs: Markdown says "Keyring", with the article fixed', () => {
  const r = run('docs/TESTING.md', '# Testing Acme Keyring\n\nInstall an Acme Keyring build.\n')
  assert.equal(r.text, '# Testing Keyring\n\nInstall a Keyring build.\n')
})

test('the rewrite is idempotent', () => {
  const src = "/** Acme Keyring */\nconst s = 'Acme Keyring'\n"
  const once = run('packages/core/src/y.ts', src).text
  assert.equal(run('packages/core/src/y.ts', once).text, once)
})

test('scope: shared paths only; store tooling, this script and owned areas are out', () => {
  for (const f of [
    'packages/core/src/a.ts',
    'app/src/a.ts',
    'app/__tests__/a.test.ts',
    'e2e/a.js',
    'docs/TESTING.md',
    'scripts/ci/a.mjs',
  ])
    assert.equal(inScope(f), true, f)
  for (const f of [
    'app/android/app/build.gradle',
    'app/ios/Info.plist',
    'brands/openvti/brand.json',
    'README.md',
    'docs/plans/x.md',
    'scripts/release/tier.mjs',
    'scripts/brand/neutralize.mjs',
    'packages/core/src/modules/hcp/a.ts',
    'packages/core/src/modules/chat/a.ts',
    'packages/core/src/modules/trust-tasks/module/a.ts',
    'packages/core/src/modules/connected-agents/pairing.ts',
    'packages/core/src/services.ts',
    'packages/core/src/modules/rooms/addToRoom.ts',
  ])
    assert.equal(inScope(f), false, f)
  assert.equal(isStrings('packages/core/src/localization/fr/fr.json'), true)
  assert.equal(isStrings('packages/core/__tests__/localization/x.test.ts'), false)
})

test('vocabulary: read from the active pack, which must be a product pack', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neutralize-'))
  fs.mkdirSync(path.join(root, 'brands', 'acme'), { recursive: true })
  const pack = {
    identity: { appName: 'Acme Keyring' },
    links: {
      urlScheme: 'acme',
      inviteBase: 'https://wallet.acme.example/invite',
      universalLinkHosts: ['wallet.acme.example'],
    },
    native: { android: { applicationId: 'org.acme.keyring' }, ios: { bundleId: 'org.acme.keyring' } },
  }
  fs.writeFileSync(path.join(root, 'brands', 'acme', 'brand.json'), JSON.stringify(pack))
  fs.writeFileSync(path.join(root, 'brands', 'active.json'), '{ "brand": "acme" }')
  const v = vocabulary(root)
  assert.equal(v.name, 'Acme Keyring')
  assert.deepEqual(
    v.listed.map(([k]) => k),
    ['scheme', 'store id', 'link host']
  )
  fs.writeFileSync(path.join(root, 'brands', 'active.json'), '{ "brand": "test" }')
  assert.throws(() => vocabulary(root), /must name a product pack/)
})

test('a stored-data migration file is listed, not rewritten, so comments alone never need a store build', async () => {
  const src = "/** Opens Acme Keyring's store. */\nexport const x = 1\n"
  const r = rewrite('app/src/hooks/useBCAgentSetup.ts', src, vocab, ROOT, { frozen: true })
  assert.equal(r.text, src)
  assert.deepEqual(kinds(r), ['name in a stored-data migration file'])
  // The list is the repository's own: tier.mjs's stored-data migrations.
  assert.ok((await frozenPaths(ROOT)).includes('app/src/hooks/useBCAgentSetup.ts'))
})

test("strings: another maintainer's group and a protocol value are listed, not rewritten", () => {
  const json =
    '{\n  "Chat": { "Update": "Ask them to update Acme Keyring." },\n  "AskMe": { "Kept": "It made \\"Acme Keyring test request\\", which Acme Keyring kept." }\n}\n'
  const r = run('packages/core/src/localization/en/en.json', json)
  assert.equal(
    r.text,
    '{\n  "Chat": { "Update": "Ask them to update Acme Keyring." },\n  "AskMe": { "Kept": "It made \\"Acme Keyring test request\\", which {{appName}} kept." }\n}\n'
  )
  assert.deepEqual(kinds(r), ["name in another maintainer's strings", 'name in a protocol value'])
})

test('a protocol value keeps the name in comments and docs too', () => {
  const src = '// Creates the "Acme Keyring test request" context for Acme Keyring.\nexport const x = 1\n'
  assert.equal(
    run('packages/core/src/z.ts', src).text,
    '// Creates the "Acme Keyring test request" context for Keyring.\nexport const x = 1\n'
  )
  assert.equal(run('docs/TESTING.md', 'An Acme Keyring test request.\n').text, 'An Acme Keyring test request.\n')
})

test('topLevelSpans: each top-level value, nested braces and escaped quotes included', () => {
  const text = '{ "A": { "x": "}\\"{" }, "B": "b", "C": [1, { "d": 2 }] }'
  const spans = topLevelSpans(text)
  assert.deepEqual(Object.keys(spans), ['A', 'B', 'C'])
  assert.equal(JSON.parse(text.slice(...spans.A).trim()).x, '}"{')
  assert.equal(text.slice(...spans.B).trim(), '"b"')
})
