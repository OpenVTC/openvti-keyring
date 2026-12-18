// node --test scripts/sync/
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { classify, globProblem, globToRegExp, parseList, validateLists } from './paths.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..', '..')

const files = ['packages/core/src/a.ts', 'packages/core/src/b/c.ts', 'app/src/x.ts', 'app/src/theme/t.ts', 'README.md']

describe('globToRegExp', () => {
  it('matches ** across any number of segments, including none', () => {
    const re = globToRegExp('packages/**/c.ts')
    assert.ok(re.test('packages/c.ts'))
    assert.ok(re.test('packages/core/src/b/c.ts'))
    assert.ok(!re.test('app/c.ts'))
  })
  it('keeps * and ? inside one segment', () => {
    assert.ok(globToRegExp('app/*/x.ts').test('app/src/x.ts'))
    assert.ok(!globToRegExp('app/*/x.ts').test('app/src/deep/x.ts'))
    assert.ok(globToRegExp('app/src/?.ts').test('app/src/x.ts'))
  })
  it('treats dots and other regex characters literally', () => {
    assert.ok(!globToRegExp('README.md').test('READMEXmd'))
    assert.ok(globToRegExp('a+b(c).md').test('a+b(c).md'))
  })
  it('a trailing ** matches everything under the folder', () => {
    assert.ok(globToRegExp('app/src/**').test('app/src/theme/t.ts'))
    assert.ok(!globToRegExp('app/src/**').test('app/srcx/t.ts'))
  })
})

describe('globProblem: malformed entries', () => {
  for (const [glob, why] of [
    ['/packages/**', 'leading slash'],
    ['./packages/**', 'leading ./'],
    ['packages/', 'trailing slash'],
    ['packages//core', 'double slash'],
    ['packages/../app', 'dot-dot segment'],
    ['packages/a**', '** inside a segment'],
    ['!packages/**', 'negation'],
    ['packages/{a,b}/**', 'braces'],
    ['packages/[ab]/**', 'character class'],
    ['packages/** ', 'trailing space'],
    ['packages\\core', 'backslash'],
  ]) {
    it(`rejects ${why}`, () => assert.ok(globProblem(glob), glob))
  }
  it('accepts plain, * and ** globs', () => {
    for (const glob of ['README.md', 'packages/**', 'app/*/x.ts', 'app/**/legal.ts', 'scripts/?.sh']) {
      assert.equal(globProblem(glob), null, glob)
    }
  })
})

describe('parseList', () => {
  it('skips blank lines and comments, and reports malformed lines with their line number', () => {
    const { entries, problems } = parseList('# c\n\npackages/**\n/bad\n', 'list')
    assert.deepEqual(
      entries.map((e) => [e.glob, e.line]),
      [['packages/**', 3]],
    )
    assert.equal(problems.length, 1)
    assert.match(problems[0], /^list:4: "\/bad" is malformed/)
  })
})

describe('validateLists', () => {
  it('passes well-formed lists that all match', () => {
    const { problems } = validateLists({ sharedText: 'packages/**\napp/src/**\n', neverText: 'app/src/theme/**\n', files })
    assert.deepEqual(problems, [])
  })
  it('fails a malformed entry', () => {
    const { problems } = validateLists({ sharedText: 'packages/**/\n', neverText: '', files })
    assert.ok(problems.some((p) => /malformed/.test(p)))
  })
  it('fails an entry that matches no file', () => {
    const { problems } = validateLists({ sharedText: 'packages/**\nnothing/here/**\n', neverText: '', files })
    assert.deepEqual(problems, ['.sync/shared-paths.txt:2: "nothing/here/**" matches no file at this commit'])
  })
  it('fails a path in both lists', () => {
    const { problems } = validateLists({ sharedText: 'packages/**\nREADME.md\n', neverText: 'README.md\n', files })
    assert.ok(problems.some((p) => /"README.md" is in both lists/.test(p)))
  })
  it('fails an entry listed twice in one list', () => {
    const { problems } = validateLists({ sharedText: 'packages/**\npackages/**\n', neverText: '', files })
    assert.ok(problems.some((p) => /already listed at line 1/.test(p)))
  })
})

describe('classify', () => {
  const lists = validateLists({ sharedText: 'packages/**\napp/src/**\n', neverText: 'app/src/theme/**\n', files })
  it('a never-sync entry wins over a shared one', () => assert.equal(classify('app/src/theme/t.ts', lists), 'never'))
  it('a shared path', () => assert.equal(classify('app/src/x.ts', lists), 'shared'))
  it('a path in neither list does not sync', () => assert.equal(classify('README.md', lists), 'unlisted'))
})

describe("this repository's lists", () => {
  it('validate against the files in the work tree', () => {
    const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: repoRoot, encoding: 'utf8' }).split('\0').filter(Boolean)
    const { problems } = validateLists({
      sharedText: readFileSync(join(repoRoot, '.sync/shared-paths.txt'), 'utf8'),
      neverText: readFileSync(join(repoRoot, '.sync/never-sync.txt'), 'utf8'),
      files: tracked,
    })
    assert.deepEqual(problems, [])
  })
})

describe('check-paths.mjs, on a scratch repository', () => {
  it('exits 0 on good lists and 1 on an unmatched entry', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sync-paths-'))
    try {
      const g = (...args) =>
        execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], {
          cwd: dir,
          encoding: 'utf8',
        })
      g('init', '-q')
      mkdirSync(join(dir, '.sync'))
      mkdirSync(join(dir, 'packages'))
      writeFileSync(join(dir, 'packages/a.ts'), 'export {}\n')
      writeFileSync(join(dir, '.sync/shared-paths.txt'), 'packages/**\n')
      writeFileSync(join(dir, '.sync/never-sync.txt'), '')
      g('add', '.')
      g('commit', '-q', '-m', 'one')
      const script = join(here, 'check-paths.mjs')
      const ok = execFileSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' })
      assert.match(ok, /1 files sync/)

      writeFileSync(join(dir, '.sync/shared-paths.txt'), 'packages/**\nmissing/**\n')
      g('commit', '-q', '-am', 'two')
      assert.throws(
        () => execFileSync(process.execPath, [script], { cwd: dir, encoding: 'utf8', stdio: 'pipe' }),
        (e) => e.status === 1 && /matches no file/.test(String(e.stderr)),
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
