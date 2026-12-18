// Path lists for the VTI Keyring sync (docs/plans/vti-keyring-sync-plan.md §3.2).
//
// Two versioned files, read from the commit being synced:
//   .sync/shared-paths.txt  globs that sync
//   .sync/never-sync.txt    globs that never sync; an entry here wins over a shared one
//
// One glob per line. Blank lines and lines starting with `#` are ignored. A glob is a path relative to the
// repository root: `*` matches within one path segment, `?` matches one character of a segment, and `**` (a whole
// segment) matches any number of segments, including none. Nothing else is special: no negation, no braces, no
// character classes, so an entry reads the same to a person, to this script and to Copybara.
//
// Pure functions only; check-paths.mjs reads git.

export const SHARED_LIST = '.sync/shared-paths.txt'
export const NEVER_LIST = '.sync/never-sync.txt'

/** Why a glob is malformed, or null when it is well formed. */
export function globProblem(glob) {
  if (glob !== glob.trim()) return 'leading or trailing whitespace'
  if (glob.length === 0) return 'empty'
  if (/[\t\r\n]/.test(glob)) return 'contains a tab or line break'
  if (glob.startsWith('/')) return 'starts with "/" (paths are relative to the repository root)'
  if (glob.startsWith('./')) return 'starts with "./"'
  if (glob.endsWith('/')) return 'ends with "/" (write "dir/**" for a folder)'
  if (glob.includes('//')) return 'contains "//"'
  if (/[\\[\]{}]/.test(glob)) return 'contains one of \\ [ ] { } (not supported)'
  if (glob.startsWith('!')) return 'starts with "!" (negation is not supported; use never-sync.txt)'
  for (const segment of glob.split('/')) {
    if (segment === '.' || segment === '..') return `contains a "${segment}" segment`
    if (segment.includes('**') && segment !== '**') return `"**" must be a whole segment, not "${segment}"`
  }
  return null
}

/** A RegExp matching the repository paths the glob names. Assumes the glob is well formed. */
export function globToRegExp(glob) {
  const segments = glob.split('/')
  let source = ''
  segments.forEach((segment, i) => {
    const last = i === segments.length - 1
    if (segment === '**') {
      // "a/**" matches everything under a; "a/**/b" matches a/b, a/x/b, a/x/y/b.
      source += last ? '.*' : '(?:[^/]+/)*'
      return
    }
    source += segment
      .split('')
      .map((c) => (c === '*' ? '[^/]*' : c === '?' ? '[^/]' : c.replace(/[.+^$()|]/g, '\\$&')))
      .join('')
    if (!last) source += '/'
  })
  return new RegExp(`^${source}$`)
}

/** Parses one list file's text into entries, and problems for malformed lines. */
export function parseList(text, listName) {
  const entries = []
  const problems = []
  text.split('\n').forEach((raw, i) => {
    const line = i + 1
    const content = raw.replace(/\r$/, '')
    if (content.trim() === '' || content.trimStart().startsWith('#')) return
    const problem = globProblem(content)
    if (problem) problems.push(`${listName}:${line}: "${content}" is malformed: ${problem}`)
    else entries.push({ glob: content, line, re: globToRegExp(content) })
  })
  return { entries, problems }
}

/**
 * Checks both lists against the files at a commit. Problems: a malformed entry, an entry twice in one list, an
 * entry in both lists, and an entry matching no file.
 */
export function validateLists({ sharedText, neverText, files }) {
  const shared = parseList(sharedText, SHARED_LIST)
  const never = parseList(neverText, NEVER_LIST)
  const problems = [...shared.problems, ...never.problems]

  for (const [list, name] of [
    [shared, SHARED_LIST],
    [never, NEVER_LIST],
  ]) {
    const seen = new Map()
    for (const entry of list.entries) {
      if (seen.has(entry.glob)) {
        problems.push(`${name}:${entry.line}: "${entry.glob}" is already listed at line ${seen.get(entry.glob)}`)
      } else seen.set(entry.glob, entry.line)
    }
  }

  const neverGlobs = new Map(never.entries.map((e) => [e.glob, e.line]))
  for (const entry of shared.entries) {
    if (neverGlobs.has(entry.glob)) {
      problems.push(
        `"${entry.glob}" is in both lists (${SHARED_LIST}:${entry.line}, ${NEVER_LIST}:${neverGlobs.get(entry.glob)})`,
      )
    }
  }

  for (const [list, name] of [
    [shared, SHARED_LIST],
    [never, NEVER_LIST],
  ]) {
    for (const entry of list.entries) {
      if (!files.some((f) => entry.re.test(f))) {
        problems.push(`${name}:${entry.line}: "${entry.glob}" matches no file at this commit`)
      }
    }
  }

  return { problems, shared: shared.entries, never: never.entries }
}

/** 'shared' when a shared entry matches and no never-sync entry does; 'never' when a never-sync entry matches;
 * otherwise 'unlisted' (does not sync). */
export function classify(path, { shared, never }) {
  if (never.some((e) => e.re.test(path))) return 'never'
  if (shared.some((e) => e.re.test(path))) return 'shared'
  return 'unlisted'
}
