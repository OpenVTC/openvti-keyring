// Small git readers shared by check-paths.mjs and brand-leak.mjs.
import { execFileSync } from 'node:child_process'

import { NEVER_LIST, SHARED_LIST, validateLists } from './paths.mjs'

export function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1024 * 1024 * 512, ...opts })
}

/** Every file path at a commit. */
export function filesAt(rev, cwd) {
  return git(['ls-tree', '-r', '-z', '--name-only', rev], { cwd })
    .split('\0')
    .filter(Boolean)
}

/** A file's text at a commit. */
export function showAt(rev, path, cwd) {
  return git(['show', `${rev}:${path}`], { cwd })
}

/** The text of many files at a commit, in one `git cat-file --batch` call: a Map of path → content. */
export function readFilesAt(rev, paths, cwd) {
  const wanted = new Set(paths)
  const blobs = git(['ls-tree', '-r', '-z', rev], { cwd })
    .split('\0')
    .filter(Boolean)
    .map((row) => {
      const [meta, path] = row.split('\t')
      const [, type, oid] = meta.split(' ')
      return { type, oid, path }
    })
    .filter((b) => b.type === 'blob' && wanted.has(b.path))
  if (blobs.length === 0) return new Map()
  const out = execFileSync('git', ['cat-file', '--batch'], {
    cwd,
    input: blobs.map((b) => b.oid).join('\n') + '\n',
    maxBuffer: 1024 * 1024 * 1024,
  })
  const result = new Map()
  let at = 0
  for (const blob of blobs) {
    const headerEnd = out.indexOf(0x0a, at)
    const size = Number(out.subarray(at, headerEnd).toString('utf8').split(' ')[2])
    const start = headerEnd + 1
    result.set(blob.path, out.subarray(start, start + size).toString('utf8'))
    at = start + size + 1
  }
  return result
}

/** Both path lists at a commit, validated against that commit's files. */
export function listsAt(rev, cwd) {
  const files = filesAt(rev, cwd)
  const result = validateLists({
    sharedText: showAt(rev, SHARED_LIST, cwd),
    neverText: showAt(rev, NEVER_LIST, cwd),
    files,
  })
  return { ...result, files }
}
