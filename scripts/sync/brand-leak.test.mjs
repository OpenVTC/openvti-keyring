// node --test scripts/sync/
//
// The brand words come from .sync/brand-denylist.json (its `sample`s), never from literals here: this file is on a
// shared path, so it must pass the check it tests.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { addedLines, compileDenylist, diffPath, scanAdded, scanLine, scanText, summarise } from './brand-leak.mjs'
import { validateLists } from './paths.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..', '..')
const denylistPath = join(repoRoot, '.sync/brand-denylist.json')
const denylist = JSON.parse(readFileSync(denylistPath, 'utf8'))
const entries = compileDenylist(denylist)
const brands = [...new Set(entries.map((e) => e.brand))]

const lists = validateLists({
  sharedText: 'app/src/**\n',
  neverText: 'app/src/brand/**\n',
  files: ['app/src/a.ts', 'app/src/brand/b.ts'],
})

describe('the denylist', () => {
  it('covers two brands', () => assert.equal(brands.length, 2))
  it('gives every brand a name, an id and at least one more category', () => {
    for (const brand of brands) {
      const categories = new Set(entries.filter((e) => e.brand === brand).map((e) => e.category))
      assert.ok(categories.has('name'), `${brand} name`)
      assert.ok(categories.has('id'), `${brand} id`)
      assert.ok(categories.size >= 3, `${brand} has ${[...categories]}`)
    }
  })
  it('rejects an entry with no pattern', () => {
    assert.throws(() => compileDenylist({ entries: [{ id: 'x', brand: 'b', category: 'name' }] }), /no pattern/)
  })
})

describe('one hit per category, per brand', () => {
  for (const entry of entries) {
    it(`${entry.brand} ${entry.category}: ${entry.id} catches its sample, as itself`, () => {
      const hits = scanLine(entry.sample, entries)
      assert.equal(hits.length, 1, JSON.stringify(hits.map((h) => [h.entry.id, h.match])))
      assert.equal(hits[0].entry.id, entry.id)
    })
  }
})

describe('scanLine', () => {
  it('reports a host once, not also as a name inside it', () => {
    const host = entries.find((e) => e.category === 'host')
    const hits = scanLine(`fetch('${host.sample}')`, entries)
    assert.deepEqual(
      hits.map((h) => h.entry.id),
      [host.id],
    )
  })
  it('reports two brands on one line, in column order', () => {
    const [a, b] = brands.map((brand) => entries.find((e) => e.brand === brand && e.category === 'name'))
    const hits = scanLine(`${a.sample} and ${b.sample}`, entries)
    assert.deepEqual(
      hits.map((h) => h.entry.brand),
      [a.brand, b.brand],
    )
  })
})

describe('whole-files mode', () => {
  it('a clean file has no hits', () => {
    const text = "import { t } from 'i18next'\n// Keyring's shared screen\nexport const title = t('Home.Title')\n"
    assert.deepEqual(scanText('app/src/a.ts', text, entries), [])
  })
  it('names the file, line and entry of a hit', () => {
    const entry = entries.find((e) => e.category === 'scheme')
    const hits = scanText('app/src/a.ts', `const a = 1\n${entry.sample}\n`, entries)
    assert.equal(hits.length, 1)
    assert.deepEqual([hits[0].path, hits[0].line, hits[0].entry.id], ['app/src/a.ts', 2, entry.id])
  })
  it('skips binary content', () => {
    assert.deepEqual(scanText('app/src/a.png', `\0${entries[0].sample}`, entries), [])
  })
  it('summarises by brand and category', () => {
    const hits = scanText('app/src/a.ts', entries.map((e) => e.sample).join('\n'), entries)
    assert.match(summarise(hits, entries), new RegExp(`^${entries.length} hit\\(s\\) in 1 file\\(s\\)`))
  })
})

describe('added-lines mode', () => {
  const name = entries.find((e) => e.category === 'name')
  const diff = [
    'diff --git a/app/src/a.ts b/app/src/a.ts',
    '--- a/app/src/a.ts',
    '+++ b/app/src/a.ts',
    '@@ -10,3 +10,4 @@ export function f() {',
    ` // ${name.sample}`,
    '-  return 1',
    '+  return 2',
    `+  // ${name.sample}`,
    ' }',
    'diff --git a/app/src/brand/b.ts b/app/src/brand/b.ts',
    '--- a/app/src/brand/b.ts',
    '+++ b/app/src/brand/b.ts',
    '@@ -0,0 +1 @@',
    `+export const name = '${name.sample}'`,
  ].join('\n')

  it('reads added lines with their new line numbers', () => {
    assert.deepEqual(
      addedLines(diff).map((l) => [l.path, l.line]),
      [
        ['app/src/a.ts', 11],
        ['app/src/a.ts', 12],
        ['app/src/brand/b.ts', 1],
      ],
    )
  })
  it('reports an added brand word on a shared path, not on a never-sync path or a context line', () => {
    const hits = scanAdded(diff, entries, lists)
    assert.deepEqual(
      hits.map((h) => [h.path, h.line, h.entry.id]),
      [['app/src/a.ts', 12, name.id]],
    )
  })
  it('passes an edit next to an existing brand word', () => {
    const nextTo = diff.split('\n').filter((l) => !l.startsWith(`+  // `)).join('\n')
    assert.deepEqual(scanAdded(nextTo, entries, lists), [])
  })
  it('counts an added line whose own text starts with "++", and the added lines after it', () => {
    const plusPlus = [
      'diff --git a/app/src/a.md b/app/src/a.md',
      '--- a/app/src/a.md',
      '+++ b/app/src/a.md',
      '@@ -1 +1,3 @@',
      ' intro',
      '+++ counter',
      `+${name.sample}`,
    ].join('\n')
    assert.deepEqual(
      addedLines(plusPlus).map((l) => [l.path, l.line, l.text]),
      [
        ['app/src/a.md', 2, '++ counter'],
        ['app/src/a.md', 3, name.sample],
      ],
    )
    assert.deepEqual(
      scanAdded(plusPlus, entries, lists).map((h) => [h.path, h.line, h.entry.id]),
      [['app/src/a.md', 3, name.id]],
    )
  })
  it('reads a quoted path and a path followed by a tab', () => {
    assert.equal(diffPath('"b/app/src/\\303\\274n\\"q\\".md"'), 'b/app/src/\u00fcn"q".md')
    assert.equal(diffPath('b/app/src/sp ace.md\t'), 'b/app/src/sp ace.md')
    assert.equal(diffPath('b/app/src/plain.md'), 'b/app/src/plain.md')
    const quoted = ['diff --git "a/app/src/\\303\\274.md" "b/app/src/\\303\\274.md"', '--- "a/app/src/\\303\\274.md"', '+++ "b/app/src/\\303\\274.md"', '@@ -0,0 +1 @@', `+${name.sample}`].join('\n')
    assert.deepEqual(
      scanAdded(quoted, entries, lists).map((h) => [h.path, h.line, h.entry.id]),
      [['app/src/\u00fc.md', 1, name.id]],
    )
  })
  it('ignores a deleted file', () => {
    const deleted = ['diff --git a/app/src/a.ts b/app/src/a.ts', '--- a/app/src/a.ts', '+++ /dev/null', '@@ -1 +0,0 @@', `-${name.sample}`].join('\n')
    assert.deepEqual(scanAdded(deleted, entries, lists), [])
  })
})

describe('brand-leak.mjs, on a scratch repository', () => {
  it('added mode: an edit next to a brand word passes; a new brand word fails, or is reported with --report-only', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sync-leak-'))
    try {
      const g = (...args) =>
        execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], {
          cwd: dir,
          encoding: 'utf8',
        })
      const run = (...args) =>
        execFileSync(process.execPath, [join(here, 'brand-leak.mjs'), ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
      const name = entries.find((e) => e.category === 'name')
      const host = entries.find((e) => e.category === 'host')

      g('init', '-q', '-b', 'main')
      mkdirSync(join(dir, '.sync'))
      mkdirSync(join(dir, 'app/src'), { recursive: true })
      copyFileSync(denylistPath, join(dir, '.sync/brand-denylist.json'))
      writeFileSync(join(dir, '.sync/shared-paths.txt'), 'app/src/**\n')
      writeFileSync(join(dir, '.sync/never-sync.txt'), '')
      writeFileSync(join(dir, 'app/src/a.ts'), `// ${name.sample}\nexport const a = 1\n`)
      g('add', '.')
      g('commit', '-q', '-m', 'base')

      g('switch', '-q', '-c', 'edit')
      writeFileSync(join(dir, 'app/src/a.ts'), `// ${name.sample}\nexport const a = 2\n`)
      g('commit', '-q', '-am', 'edit next to the brand word')
      assert.match(run('added', '--base', 'main'), /0 hit\(s\)/)

      writeFileSync(join(dir, 'app/src/a.ts'), `// ${name.sample}\nexport const a = '${host.sample}'\n`)
      g('commit', '-q', '-am', 'add a host')
      assert.throws(
        () => run('added', '--base', 'main'),
        (e) => e.status === 1 && String(e.stdout).includes(`app/src/a.ts:2: ${host.id}`),
      )
      assert.match(run('added', '--base', 'main', '--report-only'), /1 hit\(s\) in 1 file\(s\)/)

      // Whole-files mode sees the old brand word too.
      assert.match(run('files', '--report-only'), /2 hit\(s\) in 1 file\(s\)/)

      // A non-ASCII path, a path with a space, and an added line starting with "++" are all read.
      g('switch', '-q', '-c', 'odd-paths', 'main')
      writeFileSync(join(dir, 'app/src/\u00fcn\u00ef.md'), `${name.sample}\n`)
      writeFileSync(join(dir, 'app/src/sp ace.md'), `${name.sample}\n`)
      writeFileSync(join(dir, 'app/src/f.md'), `intro\n++ counter\n${name.sample}\n`)
      g('add', '.')
      g('commit', '-q', '-m', 'odd paths')
      const out = run('added', '--base', 'main', '--report-only')
      assert.match(out, /3 hit\(s\) in 3 file\(s\)/)
      assert.ok(out.includes(`app/src/\u00fcn\u00ef.md:1: ${name.id}`), out)
      assert.ok(out.includes(`app/src/sp ace.md:1: ${name.id}`), out)
      assert.ok(out.includes(`app/src/f.md:3: ${name.id}`), out)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
