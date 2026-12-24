import assert from 'node:assert/strict'
import {mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname, join, resolve} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'

import {
  check,
  diagramBlock,
  docsOutside,
  load,
  longestChain,
  mermaid,
  ready,
  stackDeps,
  staleDiagrams,
  stories,
  testNodes,
  type Graph,
  type Loaded,
  type Node,
} from './plan-graph.ts'

const node = (id: string, extra: Partial<Node> = {}): Node => ({
  id,
  step: id.split(':')[1],
  type: 'LOGIC',
  area: 'journeys',
  title: id,
  needs: [],
  ...extra,
})
const plan = (nodes: Node[], text: string, extra: Partial<Graph> = {}): Loaded => ({
  graph: {plan: 'a', doc: 'a.md', gate: 'passed', nodes, ...extra},
  path: '/x/a.graph.json',
  text,
})
const doc = `### 7.1 One
### 7.2 Two
### 7.3 Moved (moved to elsewhere)
| US-1 | M | As a | sees | A1 | 7.1, \`x.test.ts\` |
| US-2 | M | As a | sees | A2 | not claimed, because |
| US-3 | M | As a | — | — | dropped: not wanted |
`
const good = () => [node('a:7.1'), node('a:7.2', {needs: ['a:7.1']})]
const errors = (nodes: Node[], text = doc, extra: Partial<Graph> = {}) => check([plan(nodes, text, extra)]).join('\n')
const withFirst = (extra: Partial<Node>) => [node('a:7.1', extra), good()[1]]

test('a matching graph passes and derives one test node per claimed story', () => {
  const l = [plan(good(), doc)]
  assert.deepEqual(check(l), [])
  assert.deepEqual(testNodes(l).map((t) => [t.id, t.mode, t.needs]), [['a:US-1', 'emulator', ['a:7.1']]])
})

test('cycles, unknown dependencies and missing steps are errors', () => {
  assert.match(errors([node('a:7.1', {needs: ['a:7.2']}), node('a:7.2', {needs: ['a:7.1']})]), /cycle/)
  assert.match(errors(withFirst({needs: ['b:7.9']})), /unknown dependency/)
  assert.match(errors([good()[0]]), /step 7.2 has no node/)
  assert.match(errors(good(), doc.replace('| 7.1, \`x.test.ts\` |', '| 7.9, \`x.test.ts\` |').replace('| 7.1, `x.test.ts` |', '| 7.9, `x.test.ts` |')), /no step of this plan builds it/)
})

test('state is known, and a done node has its dependencies done', () => {
  assert.match(errors(withFirst({state: 'finished'})), /unknown state/)
  assert.match(errors([node('a:7.1'), node('a:7.2', {needs: ['a:7.1'], state: 'done'})]), /done, but a:7.1 is not/)
})

test('a start edge is in needs or is a contract of a needed step', () => {
  const contract = node('a:7.1:contract', {contract: true})
  const second = (startNeeds: string[]) => node('a:7.2', {needs: ['a:7.1'], startNeeds})
  assert.deepEqual(check([plan([contract, node('a:7.1'), second(['a:7.1:contract'])], doc)]), [])
  const other = node('a:7.1b', {step: '7.1'})
  assert.match(errors([node('a:7.1'), other, node('a:7.2', {needs: [], startNeeds: ['a:7.1b']})]), /neither in needs nor a contract/)
})

test('demo-page nodes name a repository, and security files make a node SEC', () => {
  assert.match(errors(withFirst({area: 'demo-page'})), /demo-page node is FLOW or BACKEND/)
  assert.doesNotMatch(errors(withFirst({area: 'demo-page', type: 'SEC', repo: 'openvti-starter', fix: true})), /demo-page/)
  assert.match(errors(withFirst({touches: ['VtaClient.ts']})), /its type is SEC/)
})

test('the stack row of a fixes step describes its first round', () => {
  const fix = (id: string, round: number, needs: string[]) => node(id, {step: '7.2', fix: true, round, needs})
  const nodes = [node('a:7.1'), fix('a:7.2:1', 1, ['a:7.1']), fix('a:7.2:2', 2, ['a:7.2:1'])]
  const rows = `${doc}| 1 of 2 | 7.1 | x | none |\n| 2 of 2 | 7.2 | PR 1 | PR 1 |\n`
  assert.deepEqual(check([plan(nodes, rows, {checkStack: true})]), [])
})

const table = (first: string, second: string) => `${doc}| 1 of 2 | 7.1 | x | ${first} |
| 2 of 2 | 7.2 | PR 1 | ${second} |
`

test('the stack table agrees with needs and with start order', () => {
  const contract = node('a:7.1:contract', {contract: true})
  const nodes = [contract, node('a:7.1'), node('a:7.2', {needs: ['a:7.1'], startNeeds: ['a:7.1:contract']})]
  const ok = {checkStack: true}
  assert.deepEqual(check([plan(nodes, table('none', 'PR 1 contract; merges after PR 1'), ok)]), [])
  assert.match(errors(nodes, table('none', 'PR 1'), ok), /starts after/)
  assert.match(errors(nodes, table('none', 'PR 1 contract'), ok), /needs \[a:7.1\], the stack table says \[\]/)
})

test('stack rows name other plans and their contracts', () => {
  const rows = stackDeps(
    '| 1 of 2 | 7.0a | x | none |\n| 2 of 2 | 7.1 | x | PR 1; b_subtask step 7.8 contract; merges after b_subtask steps 7.3, 7.4 and 7.8 |',
    'camp',
    {b_subtask: 'pws'}
  )
  assert.deepEqual(rows.get('7.1'), {start: ['camp:7.0a', 'pws:7.8:contract'], needs: ['camp:7.0a', 'pws:7.3', 'pws:7.4', 'pws:7.8']})
  assert.deepEqual(stories(doc).map((s) => s.id), ['US-1', 'US-2'])
  assert.deepEqual(stories(doc)[0].steps, ['7.1'])
})

test('gate rows are passed, assumptions with a fallback, or owner-only and blocking a node', () => {
  const gate = (position: string, state: string) => `${doc}
| Question | Blocks | Position | Gate |
|---|---|---|---|
| Why? | 7.2 | ${position} | ${state} |
`
  assert.deepEqual(check([plan(good(), gate('**Assumption:** yes. Fallback: no', 'assumption'))]), [])
  assert.match(errors(good(), gate('yes', 'waiting')), /use passed, assumption or owner/)
  assert.match(errors(good(), gate('**Assumption:** yes', 'assumption')), /an Assumption and a Fallback/)
  assert.match(errors(good(), gate('ask', 'owner: maintainers')), /blocks no node/)
  const blocked = [good()[0], node('a:7.2', {needs: ['a:7.1'], startNeeds: [], blockedBy: 'a: Why?'})]
  assert.deepEqual(check([plan(blocked, gate('ask', 'owner: maintainers'))]), [])
  assert.deepEqual(ready([plan(blocked, doc)]).nodes.map((n) => n.id), ['a:7.1'])
})

test('ready waits for the gate and start edges, keeps the graph order and warns on shared files', () => {
  const nodes = [
    node('a:7.2', {needs: ['a:7.1'], startNeeds: [], touches: ['locales']}),
    node('a:7.1', {touches: ['locales']}),
  ]
  assert.equal(ready([plan(nodes, doc, {gate: 'pending'})]).nodes.length, 0)
  const r = ready([plan(nodes, doc)])
  assert.deepEqual(r.nodes.map((n) => n.id), ['a:7.2', 'a:7.1'])
  assert.equal(r.overlaps.length, 1)
})

test('a split step is one box, a reference to it means all its PRs, and stale diagrams are reported', () => {
  const nodes = [node('a:7.1:x', {step: '7.1'}), node('a:7.1:y', {step: '7.1', needs: ['a:7.1:x']}), node('a:7.2', {needs: ['a:7.1']})]
  const l = [plan(nodes, doc)]
  assert.deepEqual(check(l), [])
  assert.match(mermaid(l, 'a'), /7\.1 One, 2 PRs/)
  assert.deepEqual(longestChain(l, 'a'), ['a:7.1:x', 'a:7.1:y', 'a:7.2'])
  assert.match(staleDiagrams(l)[0], /no generated diagram/)
  assert.deepEqual(staleDiagrams([plan(nodes, doc + diagramBlock(l, 'a'))]), [])
  assert.match(staleDiagrams([plan(nodes, doc + diagramBlock(l, 'a').replace('flowchart LR', 'flowchart TD'))])[0], /stale/)
})

test('write is refused for a doc outside docs/plans, by path, by a sibling folder or through a link', () => {
  const root = mkdtempSync(join(tmpdir(), 'plan-graph-'))
  try {
    const plans = join(root, 'plans')
    mkdirSync(join(plans, 'a'), {recursive: true})
    mkdirSync(join(root, 'plans-other'))
    for (const f of ['plans/a.md', 'plans-other/a.md', 'README.md']) writeFileSync(join(root, f), '')
    symlinkSync(join(root, 'README.md'), join(plans, 'link.md'))
    const at = (doc: string) => docsOutside(plans, [{...plan(good(), '', {doc}), path: join(plans, 'a/a.graph.json')}])
    assert.deepEqual(at('../a.md'), [])
    for (const doc of ['../../README.md', '../../plans-other/a.md', join(root, 'README.md'), '../link.md', '../../new.md'])
      assert.match(at(doc)[0], /outside docs\/plans/, doc)
  } finally {
    rmSync(root, {recursive: true, force: true})
  }
})

test('the graphs in docs/plans agree with their plans', () => {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/plans')
  const loaded = load(dir)
  // Every *.graph.json in docs/plans is loaded and checked, however many a branch has;
  // a fixed count held this test to one branch's set of plans.
  const files = (readdirSync(dir, {recursive: true}) as string[]).filter((f) => f.endsWith('.graph.json'))
  assert.ok(files.length >= 1, 'docs/plans has no graph to check')
  assert.equal(loaded.length, files.length)
  assert.deepEqual(check(loaded), [])
  assert.deepEqual(staleDiagrams(loaded), [])
})
