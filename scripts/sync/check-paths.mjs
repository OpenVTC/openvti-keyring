#!/usr/bin/env node
// Validates .sync/shared-paths.txt and .sync/never-sync.txt at a commit (docs/plans/vti-keyring-sync-plan.md §3.2).
//
//   node scripts/sync/check-paths.mjs [--rev <commit>]     (default HEAD)
//
// Exits 1 on a malformed entry, an entry listed twice, an entry in both lists, or an entry that matches no file at
// that commit. Prints how many files each list covers.
import { classify } from './paths.mjs'
import { listsAt } from './git.mjs'

const args = process.argv.slice(2)
const revAt = args.indexOf('--rev')
const rev = revAt >= 0 ? args[revAt + 1] : 'HEAD'

const { problems, shared, never, files } = listsAt(rev)
const counts = { shared: 0, never: 0, unlisted: 0 }
for (const f of files) counts[classify(f, { shared, never })]++

console.log(
  `Path lists at ${rev}: ${shared.length} shared and ${never.length} never-sync entries; ` +
    `${counts.shared} files sync, ${counts.never} never sync, ${counts.unlisted} are unlisted (do not sync).`,
)
if (problems.length) {
  for (const p of problems) console.error(`ERROR ${p}`)
  process.exit(1)
}
