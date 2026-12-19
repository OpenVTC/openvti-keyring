#!/usr/bin/env node
// The neutral rewrite: takes the active brand pack's product name out of the shared files, so that each product's
// name lives only in its pack (brands/<name>/brand.json) and the shared files read the same in every product built
// from this code. One rule table, deterministic, and a dry run unless --write is given.
//
//   node scripts/brand/neutralize.mjs            dry run: what each rule would change, and what no rule decides
//   node scripts/brand/neutralize.mjs --list     the same, with every undecided line
//   node scripts/brand/neutralize.mjs --json     the same, as JSON
//   node scripts/brand/neutralize.mjs --write    apply the rules
//
// The rules (the name is the active pack's identity.appName):
//   strings   localization files (…/localization/**, not tests): the name in a string becomes {{appName}}, which the
//             app's i18next fills from the pack (interpolation.defaultVariables). Articles before it are left as they
//             are, so the text people read does not change.
//   comments  comments in JavaScript and TypeScript: the name becomes "Keyring", the part every product's name shares,
//             and "an <name>" becomes "a Keyring".
//   docs      Markdown: the same as comments.
//   jsx       JSX text: the name becomes {brand.identity.appName}, importing `brand` from @keyring/brand.
// Everything else is listed, never guessed: the name in a string literal outside the localization files, in a test's
// literal, in e2e, in a regular expression or in another kind of file; and the pack's URL scheme, store identifiers
// and link hosts anywhere; and every hit in a stored-data migration file, which a release grades store whatever
// changes in it (scripts/release/tier.mjs), so that comments alone never need a store build. Each needs its own decision.
//
// Scope: the shared paths (SCOPE, minus NEVER), minus the areas another maintainer owns (OWNED), which get the same
// rules in their own change.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

// The shared paths, as globs: `*` within one segment, `**` (a whole segment) any number of segments.
export const SCOPE = [
  'packages/**',
  'app/src/**',
  'app/__tests__/**',
  'app/__mocks__/**',
  'e2e/**',
  'scripts/**',
  'tsp-reference/**',
  'docs/framework/**',
  'docs/bifold-origin/**',
  'docs/upstream/**',
  'docs/TESTING.md',
  'docs/HARDWARE_ATTESTATION_FLOW.md',
  'docs/CRYPTO_SUITE_FOLLOWUP.md',
  'docs/E2E_REAL_DEVICE_FLAKINESS.md',
  'docs/ANDROID_E2E_SANDBOX_SETUP.md',
  'docs/AGENT_CONNECT_GETTING_STARTED.md',
  'docs/COMMUNITY_ADMIN_INVITING.md',
  'docs/VTI_UPSTREAM_FINDINGS.md',
  'docs/VTI_CONFORMANCE_INVENTORY.md',
  'docs/UPSTREAM_ISSUES.md',
]
// Each product's own files inside those paths: its store and release tooling, and this script (whose rule table names
// no product but whose tests do).
export const NEVER = [
  'scripts/release/**',
  'scripts/testflight/**',
  'scripts/gpublish/**',
  'scripts/ota/**',
  'scripts/bump_ios_build.sh',
  'scripts/brand/**',
]
// Areas another maintainer owns: the same rules run there in that maintainer's own change.
export const OWNED = /(^|\/)(hcp|chat)\/|trust-tasks\/module\/|(^|\/)(services|pairing|addToRoom)\.ts$/
// The top-level groups of the localization files whose words that maintainer's module reads: listed, not rewritten,
// so that maintainer's tests and words change in the same change as the module.
export const OWNED_STRINGS = ['Chat']
// A value the app sends on the wire that carries the name, quoted by a string or a comment (the context a VTA is asked to
// create for a test request): the name followed by one of these is kept as it is, and listed.
export const PROTOCOL_SUFFIXES = [' test request']

const globRx = (glob) =>
  new RegExp(
    '^' +
      glob
        .split('/')
        .map((seg, i, all) => {
          const last = i === all.length - 1
          if (seg === '**') return last ? '.*' : '(?:[^/]+/)*'
          const s = seg
            .replace(/[.+^${}()|[\]\\]/g, '\\$&')
            .replace(/\*/g, '[^/]*')
            .replace(/\?/g, '[^/]')
          return last ? s : s + '/'
        })
        .join('') +
      '$'
  )
const SCOPE_RX = SCOPE.map(globRx)
const NEVER_RX = NEVER.map(globRx)

/** Whether a path (from the repository root) is one the rewrite reads. */
export const inScope = (f) => SCOPE_RX.some((r) => r.test(f)) && !NEVER_RX.some((r) => r.test(f)) && !OWNED.test(f)

const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs)$/
const isTest = (f) => /(^|\/)(__tests__|__mocks__)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(f)
/** A localization file: the app's words, read through i18next. */
export const isStrings = (f) => /(^|\/)localization\//.test(f) && /\.(json|ts)$/.test(f) && !isTest(f)

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The active pack's vocabulary: its name, and what the rewrite lists wherever it appears. */
export function vocabulary(root = ROOT) {
  const active = JSON.parse(fs.readFileSync(path.join(root, 'brands', 'active.json'), 'utf8')).brand
  if (typeof active !== 'string' || !/^[a-z0-9-]+$/.test(active) || active === 'test')
    throw new Error(`brands/active.json must name a product pack, not ${JSON.stringify(active)}`)
  const pack = JSON.parse(fs.readFileSync(path.join(root, 'brands', active, 'brand.json'), 'utf8'))
  const name = pack.identity.appName
  const hosts = [...new Set([...pack.links.universalLinkHosts, new URL(pack.links.inviteBase).host])]
  const ids = [...new Set([pack.native.android.applicationId, pack.native.ios.bundleId])]
  return {
    active,
    name,
    listed: [
      ['scheme', new RegExp(`\\b${escape(pack.links.urlScheme)}://`, 'gi')],
      ['store id', new RegExp(`\\b(?:${ids.map(escape).join('|')})\\b`, 'g')],
      ['link host', new RegExp(`\\b(?:${hosts.map(escape).join('|')})\\b`, 'gi')],
    ],
  }
}

let ts
const typescript = (root) => (ts ??= createRequire(path.join(root, 'app', 'package.json'))('typescript'))

/** Every comment's [start, end) in a source file, from the parser (so strings, templates and JSX are never read as
 * comments). */
function commentRanges(t, sf) {
  const text = sf.getFullText()
  const seen = new Map()
  const add = (ranges) => ranges?.forEach((r) => seen.set(r.pos, r.end))
  // Every node and every token (getChildren, not forEachChild): a comment before a closing brace, or alone inside a
  // JSX {/* … */}, is trivia of the punctuation token that follows it. JSX text is not trivia, so it is never read.
  const visit = (node) => {
    if (node.kind !== t.SyntaxKind.JsxText && node.kind !== t.SyntaxKind.JsxTextAllWhiteSpaces) {
      add(t.getLeadingCommentRanges(text, node.pos))
      add(t.getTrailingCommentRanges(text, node.end))
    }
    node.getChildren(sf).forEach(visit)
  }
  visit(sf)
  add(t.getLeadingCommentRanges(text, sf.endOfFileToken.pos))
  return [...seen].map(([start, end]) => [start, end]).sort((a, b) => a[0] - b[0])
}

/** What kind of place `pos` is in: a comment, JSX text, a string or template, a regular expression, or other code. */
function placeAt(t, sf, comments, pos) {
  if (comments.some(([s, e]) => pos >= s && pos < e)) return 'comment'
  let place = 'code'
  const visit = (node) => {
    if (pos < node.getStart(sf) || pos >= node.end) return
    const k = node.kind
    if (k === t.SyntaxKind.JsxText) place = 'jsx'
    else if (
      k === t.SyntaxKind.StringLiteral ||
      k === t.SyntaxKind.NoSubstitutionTemplateLiteral ||
      k === t.SyntaxKind.TemplateHead ||
      k === t.SyntaxKind.TemplateMiddle ||
      k === t.SyntaxKind.TemplateTail
    )
      place = 'string'
    else if (k === t.SyntaxKind.RegularExpressionLiteral) place = 'regex'
    node.forEachChild(visit)
  }
  visit(sf)
  return place
}

const lineOf = (text, pos) => text.slice(0, pos).split('\n').length

/** The name, as the comment and docs rule writes it: "Keyring", with "an" before it made "a". */
/** Whether the name at `index` is part of a value the app sends on the wire (PROTOCOL_SUFFIXES). */
const isProtocol = (text, index, name) =>
  PROTOCOL_SUFFIXES.some((suffix) => text.startsWith(suffix, index + name.length))

/** The [start, end) of each top-level key's value in a JSON object's text. */
export function topLevelSpans(text) {
  const spans = {}
  let depth = 0
  let key = null
  let start = -1
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      let j = i + 1
      while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1
      if (depth === 1) {
        let k = j + 1
        while (/\s/.test(text[k])) k++
        if (text[k] === ':') (key = JSON.parse(text.slice(i, j + 1))), (start = k + 1)
        else if (key !== null) (spans[key] = [start, j + 1]), (key = null)
      }
      i = j
    } else if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') {
      depth--
      if (depth === 1 && key !== null) (spans[key] = [start, i + 1]), (key = null)
    }
  }
  return spans
}

/**
 * Files a release grades store whatever changes in them: scripts/release/tier.mjs's stored-data migrations, read from
 * the repository's own tier.mjs. Their hits are listed, not rewritten, so that comments alone never make the rewrite
 * need a store build. An empty list where there is no tier.mjs.
 */
export async function frozenPaths(root = ROOT) {
  try {
    return (await import(pathToFileURL(path.join(root, 'scripts', 'release', 'tier.mjs')).href)).MIGRATION_PATHS ?? []
  } catch {
    return []
  }
}

/**
 * One file's rewrite: { text, changes: [{ rule, line }], undecided: [{ kind, line, excerpt }] }. Pure: it reads
 * nothing but its arguments, so the tests run it on fixtures.
 */
export function rewrite(file, text, vocab, root = ROOT, { frozen = false } = {}) {
  const { name, listed } = vocab
  const changes = []
  const undecided = []
  const note = (kind, pos, src = text) => {
    const line = lineOf(src, pos)
    undecided.push({ kind, line, excerpt: src.split('\n')[line - 1].trim().slice(0, 160) })
  }
  const nameRx = new RegExp(escape(name), 'g')
  let out = text

  if (frozen) {
    for (const m of text.matchAll(nameRx)) note('name in a stored-data migration file', m.index)
  } else if (file.endsWith('.md')) {
    const edits = []
    for (const m of text.matchAll(new RegExp(`(?:\\b([Aa])n )?${escape(name)}`, 'g'))) {
      const at = m.index + m[0].length - name.length
      if (isProtocol(text, at, name)) note('name in a protocol value', at)
      else
        edits.push([m.index, m.index + m[0].length, m[1] ? `${m[1]} Keyring` : 'Keyring']),
          changes.push({ rule: 'docs', line: lineOf(text, at) })
    }
    for (const [start, end, by] of edits.reverse()) out = out.slice(0, start) + by + out.slice(end)
  } else if (isStrings(file) && file.endsWith('.json')) {
    // Values only: a key that held the name would be a different key afterwards, so that is refused, not rewritten.
    const keys = (o, acc = []) => {
      if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) acc.push(k), keys(v, acc)
      return acc
    }
    if (keys(JSON.parse(text)).some((k) => k.includes(name))) throw new Error(`${file}: a key holds "${name}"`)
    const owned = Object.entries(topLevelSpans(text))
      .filter(([k]) => OWNED_STRINGS.includes(k))
      .map(([, span]) => span)
    const edits = []
    for (const m of text.matchAll(nameRx)) {
      if (owned.some(([s, e]) => m.index >= s && m.index < e)) note("name in another maintainer's strings", m.index)
      else if (isProtocol(text, m.index, name)) note('name in a protocol value', m.index)
      else edits.push(m.index), changes.push({ rule: 'strings', line: lineOf(text, m.index) })
    }
    for (const at of edits.reverse()) out = out.slice(0, at) + '{{appName}}' + out.slice(at + name.length)
  } else if (SOURCE.test(file)) {
    const t = typescript(root)
    const kind = /\.(tsx|jsx)$/.test(file)
      ? t.ScriptKind.TSX
      : /\.(ts|mts|cts)$/.test(file)
      ? t.ScriptKind.TS
      : t.ScriptKind.JSX
    const sf = t.createSourceFile(file, text, t.ScriptTarget.Latest, true, kind)
    const comments = commentRanges(t, sf)
    const edits = [] // [start, end, replacement]
    let jsx = false
    for (const m of text.matchAll(nameRx)) {
      const place = placeAt(t, sf, comments, m.index)
      const line = lineOf(text, m.index)
      if (isProtocol(text, m.index, name)) {
        note('name in a protocol value', m.index)
      } else if (place === 'comment') {
        // "an <name>" becomes "a Keyring"; the "an" must be a word of its own ("can <name>" is not an article).
        const article = /(?:^|[^A-Za-z])([Aa])n $/.exec(text.slice(Math.max(0, m.index - 4), m.index))
        if (article) edits.push([m.index - 3, m.index + name.length, `${article[1]} Keyring`])
        else edits.push([m.index, m.index + name.length, 'Keyring'])
        changes.push({ rule: 'comments', line })
      } else if (place === 'string' && isStrings(file)) {
        edits.push([m.index, m.index + name.length, '{{appName}}'])
        changes.push({ rule: 'strings', line })
      } else if (place === 'jsx' && !isTest(file)) {
        edits.push([m.index, m.index + name.length, '{brand.identity.appName}'])
        changes.push({ rule: 'jsx', line })
        jsx = true
      } else {
        const where = file.startsWith('e2e/') ? 'e2e' : isTest(file) ? 'test' : 'code'
        note(`name in ${where} ${place === 'code' ? 'code' : place}`, m.index)
      }
    }
    for (const [start, end, by] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + by + out.slice(end)
    if (jsx && !/import\s*\{[^}]*\bbrand\b[^}]*\}\s*from\s*'@keyring\/brand'/.test(out)) {
      const imports = t
        .createSourceFile(file, out, t.ScriptTarget.Latest, true, kind)
        .statements.filter(t.isImportDeclaration)
      const at = imports.length ? imports[imports.length - 1].end : 0
      out = out.slice(0, at) + `\nimport { brand } from '@keyring/brand'` + (at ? '' : '\n') + out.slice(at)
    }
  } else {
    for (const m of text.matchAll(nameRx)) note(`name in a ${path.extname(file).slice(1) || 'plain'} file`, m.index)
  }

  // The pack's scheme, store identifiers and link hosts: listed wherever they are, in the text as it now stands.
  for (const [what, rx] of listed) for (const m of out.matchAll(rx)) note(what, m.index, out)
  undecided.sort((a, b) => a.line - b.line)
  return { text: out, changes, undecided }
}

/** The files the rewrite reads: tracked, in scope, text. */
export function filesIn(root = ROOT) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\0')
    .filter((f) => f && inScope(f))
    .sort()
}

export async function run(argv = process.argv.slice(2), root = ROOT) {
  const write = argv.includes('--write')
  const vocab = vocabulary(root)
  const frozen = new Set(await frozenPaths(root))
  const report = { active: vocab.active, name: vocab.name, write, files: [] }
  const needle = [vocab.name, ...vocab.listed.map(([, rx]) => rx)]
  for (const file of filesIn(root)) {
    const abs = path.join(root, file)
    let text
    try {
      text = fs.readFileSync(abs, 'utf8')
    } catch {
      continue
    }
    if (text.includes('\0')) continue
    if (!needle.some((n) => (typeof n === 'string' ? text.includes(n) : new RegExp(n.source, n.flags).test(text))))
      continue
    const r = rewrite(file, text, vocab, root, { frozen: frozen.has(file) })
    if (!r.changes.length && !r.undecided.length) continue
    report.files.push({ file, changes: r.changes, undecided: r.undecided })
    if (write && r.text !== text) fs.writeFileSync(abs, r.text)
  }
  return report
}

function print(report, list) {
  const byRule = {}
  const byKind = {}
  for (const f of report.files) {
    for (const c of f.changes) (byRule[c.rule] ??= { files: new Set(), n: 0 }).files.add(f.file), byRule[c.rule].n++
    for (const u of f.undecided) (byKind[u.kind] ??= { files: new Set(), n: 0 }).files.add(f.file), byKind[u.kind].n++
  }
  const out = [
    `active pack: ${report.active}, name "${report.name}"${report.write ? '' : ' (dry run: nothing written)'}`,
  ]
  out.push('', 'rewritten:')
  for (const [rule, v] of Object.entries(byRule).sort())
    out.push(`  ${rule.padEnd(9)} ${String(v.n).padStart(5)} in ${v.files.size} files`)
  out.push('', 'not decided (listed, not changed):')
  for (const [kind, v] of Object.entries(byKind).sort())
    out.push(`  ${kind.padEnd(28)} ${String(v.n).padStart(5)} in ${v.files.size} files`)
  if (list)
    for (const f of report.files) for (const u of f.undecided) out.push(`${f.file}:${u.line}: [${u.kind}] ${u.excerpt}`)
  return out.join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const report = await run()
  console.log(
    process.argv.includes('--json') ? JSON.stringify(report, null, 2) : print(report, process.argv.includes('--list'))
  )
}
