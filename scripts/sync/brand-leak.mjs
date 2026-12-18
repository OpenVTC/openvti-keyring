#!/usr/bin/env node
// Brand-leak check (docs/plans/vti-keyring-sync-plan.md §3.5): neither product's brand vocabulary may appear on a
// shared path. The vocabulary of both brands is one list, .sync/brand-denylist.json, which is not on a shared path
// itself. Shared paths come from .sync/shared-paths.txt minus .sync/never-sync.txt (paths.mjs).
//
//   node scripts/sync/brand-leak.mjs added --base <ref> [--head <ref>] [--report-only]
//       Only the lines the head adds on shared paths since its merge base with <base>. The check that blocks a leak.
//   node scripts/sync/brand-leak.mjs files [--rev <ref>] [--report-only] [--max <n>]
//       Every line of every shared text file. Report-only until the brand is out of shared files (step 7.4).
//
// A hit prints as `path:line: <entry id> (<brand> <category>) "<matched text>"`, then a count per brand and
// category. Exits 1 when there are hits, unless --report-only.
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { classify } from './paths.mjs'

export const DENYLIST = '.sync/brand-denylist.json'

/** Compiles the denylist's entries. Throws on an entry without a pattern, brand or category. */
export function compileDenylist(json) {
  const entries = (json.entries ?? []).map((e) => {
    for (const key of ['id', 'brand', 'category', 'pattern']) {
      if (!e[key]) throw new Error(`denylist entry ${JSON.stringify(e.id ?? e)} has no ${key}`)
    }
    return { ...e, re: new RegExp(e.pattern, `${(e.flags ?? '').replace('g', '')}g`) }
  })
  if (entries.length === 0) throw new Error('the denylist has no entries')
  return entries
}

/**
 * Hits on one line. Entries are tried in order; a span one entry matched is blanked before the next entry runs, so
 * a brand host is one host hit, not also a name hit for the brand word inside it.
 */
export function scanLine(text, entries) {
  const hits = []
  let masked = text
  for (const entry of entries) {
    entry.re.lastIndex = 0
    const found = [...masked.matchAll(entry.re)]
    for (const m of found) {
      if (m[0].length === 0) continue
      hits.push({ entry, match: m[0], column: m.index + 1 })
    }
    for (const m of found) masked = masked.slice(0, m.index) + ' '.repeat(m[0].length) + masked.slice(m.index + m[0].length)
  }
  return hits.sort((a, b) => a.column - b.column)
}

/** Hits in a whole file's text. Binary content (a NUL byte) is skipped. */
export function scanText(path, text, entries) {
  if (text.includes('\0')) return []
  const hits = []
  text.split('\n').forEach((line, i) => {
    for (const hit of scanLine(line, entries)) hits.push({ path, line: i + 1, ...hit })
  })
  return hits
}

/**
 * A path as git prints it in a `+++` header: C-quoted when it holds a quote, a backslash or a control character
 * (and non-ASCII, unless core.quotePath is off), and followed by a tab when it holds a space.
 */
export function diffPath(raw) {
  let text = raw.replace(/\t$/, '')
  if (text.startsWith('"') && text.endsWith('"') && text.length >= 2) {
    const bytes = []
    const body = text.slice(1, -1)
    for (let i = 0; i < body.length; i++) {
      const c = body[i]
      if (c !== '\\') {
        bytes.push(...Buffer.from(c, 'utf8'))
        continue
      }
      const next = body[++i]
      if (/[0-7]/.test(next)) {
        bytes.push(parseInt(body.slice(i, i + 3), 8))
        i += 2
      } else {
        bytes.push({ a: 7, b: 8, f: 12, n: 10, r: 13, t: 9, v: 11 }[next] ?? next.charCodeAt(0))
      }
    }
    text = Buffer.from(bytes).toString('utf8')
  }
  return text
}

/**
 * The lines a unified diff adds, with their line numbers in the new file. Only `+` lines count: context lines and
 * removed lines are never scanned, so editing a line next to an existing brand word reports nothing. `---` and `+++`
 * are file headers only between a `diff --git` line and that file's first hunk: inside a hunk, an added line whose
 * own text starts with `++` reads `+++…` and is still an added line.
 */
export function addedLines(diffText) {
  const out = []
  let path = null
  let newLine = 0
  let inHeader = false
  for (const line of diffText.split('\n')) {
    if (line.startsWith('diff --git ')) {
      path = null
      inHeader = true
      continue
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
    if (hunk) {
      inHeader = false
      newLine = Number(hunk[1])
      continue
    }
    if (inHeader) {
      if (line.startsWith('+++ ')) {
        const target = diffPath(line.slice(4))
        path = target === '/dev/null' ? null : target.replace(/^b\//, '')
      }
      continue
    }
    if (path === null) continue
    if (line.startsWith('+')) {
      out.push({ path, line: newLine, text: line.slice(1) })
      newLine++
    } else if (line.startsWith(' ')) {
      newLine++
    }
    // '-' lines and '\ No newline at end of file' do not move the new file's line count.
  }
  return out
}

/** Hits on the added lines of a diff, for shared paths only. */
export function scanAdded(diffText, entries, lists) {
  const hits = []
  for (const added of addedLines(diffText)) {
    if (classify(added.path, lists) !== 'shared') continue
    for (const hit of scanLine(added.text, entries)) hits.push({ path: added.path, line: added.line, ...hit })
  }
  return hits
}

export function formatHit(hit) {
  return `${hit.path}:${hit.line}: ${hit.entry.id} (${hit.entry.brand} ${hit.entry.category}) "${hit.match}"`
}

/** Counts per brand and category ("<brand> name: 3, <brand> id: 1"), in denylist order. */
export function summarise(hits, entries) {
  const counts = new Map()
  for (const e of entries) counts.set(`${e.brand} ${e.category}`, 0)
  for (const h of hits) counts.set(`${h.entry.brand} ${h.entry.category}`, counts.get(`${h.entry.brand} ${h.entry.category}`) + 1)
  const files = new Set(hits.map((h) => h.path)).size
  const parts = [...counts].filter(([, n]) => n > 0).map(([k, n]) => `${k}: ${n}`)
  return `${hits.length} hit(s) in ${files} file(s)${parts.length ? ` — ${parts.join(', ')}` : ''}`
}

async function main(argv) {
  const { git, listsAt, readFilesAt, showAt } = await import('./git.mjs')
  const [mode, ...rest] = argv
  const opt = (name, fallback) => {
    const i = rest.indexOf(name)
    return i >= 0 ? rest[i + 1] : fallback
  }
  const reportOnly = rest.includes('--report-only')
  const max = Number(opt('--max', 'Infinity'))

  let hits
  let rev
  if (mode === 'added') {
    const base = opt('--base')
    const head = opt('--head', 'HEAD')
    if (!base) throw new Error('added mode needs --base <ref>')
    rev = head
    const lists = listsAt(head)
    const entries = compileDenylist(JSON.parse(showAt(head, DENYLIST)))
    const diff = git(['-c', 'core.quotePath=false', 'diff', '--no-color', '--no-ext-diff', '--unified=0', '--no-renames', `${base}...${head}`])
    hits = scanAdded(diff, entries, lists)
    console.log(`Brand-leak check, added lines on shared paths, ${base}...${head}: ${summarise(hits, entries)}`)
  } else if (mode === 'files') {
    rev = opt('--rev', 'HEAD')
    const lists = listsAt(rev)
    const entries = compileDenylist(JSON.parse(showAt(rev, DENYLIST)))
    const shared = lists.files.filter((path) => classify(path, lists) === 'shared')
    hits = []
    for (const [path, text] of readFilesAt(rev, shared)) hits.push(...scanText(path, text, entries))
    console.log(`Brand-leak check, every shared file at ${rev}: ${summarise(hits, entries)}`)
  } else {
    console.error('usage: brand-leak.mjs added --base <ref> [--head <ref>] | files [--rev <ref>]  [--report-only] [--max <n>]')
    process.exit(2)
  }

  hits.slice(0, max).forEach((h) => console.log(formatHit(h)))
  if (hits.length > max) console.log(`… and ${hits.length - max} more`)
  if (hits.length && !reportOnly) process.exit(1)
}

// Run as a script, not when imported by the tests.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2))
}
