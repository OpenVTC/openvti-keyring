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
  waitLabel,
  type Graph,
  type Loaded,
  type Node,
  type Wait,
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

const links = {farm: 'example-org/farm'}
const pull: Wait = {repo: 'example-org/upstream', pull: 12, until: 'tagged', tags: 'client-v', expected: '2027-01-15'}
const named = doc.replace('### 7.1 One', `### 7.1 One
Waits for example-org/upstream#12.`)
const waits = (w: unknown, text = named) => errors(withFirst({waitsFor: [w] as Wait[]}), text)

test('a wait on another repository takes one of pull, commit and tag, with the fields that go with it', () => {
  const sha = 'a1b2c3d4'.repeat(5)
  const text = named.replace('#12.', `#12, commit a1b2c3d4 and tag client-v1.2.3.`)
  for (const w of [
    pull,
    {repo: 'example-org/upstream', pull: 12, until: 'merged', branch: 'release/1', before: 'merge'},
    {repo: 'example-org/upstream', commit: sha, until: 'merged'},
    {repo: 'example-org/upstream', tag: 'client-v1.2.3', before: 'start'},
  ])
    assert.equal(waits(w, text), '', JSON.stringify(w))
  const bad: [unknown, RegExp][] = [
    ['#12', /is not an object/],
    [{pull: 12, until: 'merged'}, /needs a repo/],
    [{...pull, repo: 'upstream'}, /badly formed repo/],
    [{...pull, repo: 'example-org/..'}, /badly formed repo/],
    [{repo: pull.repo, until: 'merged'}, /exactly one of/],
    [{...pull, tag: 'v1'}, /exactly one of/],
    [{...pull, pull: 0}, /badly formed pull/],
    [{...pull, pull: '12'}, /badly formed pull/],
    [{repo: pull.repo, commit: 'a1b2c3d4', until: 'merged'}, /badly formed commit/],
    [{repo: pull.repo, pull: 12}, /needs until/],
    [{repo: pull.repo, pull: 12, until: 'tagged'}, /needs tags/],
    [{...pull, until: 'merged'}, /goes only with until: tagged/],
    [{...pull, tags: 'v"] --> x'}, /badly formed tags/],
    [{repo: pull.repo, tag: 'v1', until: 'merged'}, /does not go with tag/],
    [{...pull, branch: 'a..b'}, /badly formed branch/],
    [{...pull, before: 'review'}, /not start or merge/],
    [{...pull, expected: '2027-02-30'}, /not a date/],
    [{...pull, expected: 'soon'}, /not a date/],
    [{...pull, befor: 'merge'}, /unknown field befor/],
  ]
  for (const [w, why] of bad) assert.match(waits(w), why, JSON.stringify(w))
  assert.match(errors(withFirst({waitsFor: pull as unknown as Wait[]})), /waitsFor is a list/)
  assert.match(errors(withFirst({waitsFor: Array(9).fill(pull)}), named), /at most 8/)
})

test('a misspelled field on a node or a graph is an error, not a missing wait', () => {
  assert.match(errors(withFirst({waitFor: [pull]} as Partial<Node>)), /a:7.1: unknown field waitFor/)
  assert.match(errors(good(), doc, {link: links} as Partial<Graph>), /a.graph.json: unknown field link$/m)
  const parsed = JSON.parse('{"__proto__": 1, "constructor": 1}') as Partial<Node>
  assert.match(errors([{...good()[0], ...parsed}, good()[1]]), /unknown field constructor/)
  // every known field passes
  const all = {contract: false, fix: false, round: 1, startNeeds: [], touches: [], repo: 'openvti-starter', blockedBy: '', state: 'done', waitsFor: []}
  assert.doesNotMatch(errors(withFirst(all), doc, {checkStack: false, storyModes: {}, links: {}}), /unknown field/)
})

test('a tag, prefix or branch name that could never be read is an error', () => {
  const tag = (name: string) => ({repo: pull.repo, tag: name})
  const long = 'v'.repeat(100)
  assert.equal(waits(tag(long), named.replace('#12.', `#12 ${long}.`)), '')
  for (const name of [`${long}v`, 'client@1.0.0', 'a//b', 'a..b', '/v1', '-v1', 'v 1', 'v1\n']) {
    assert.match(waits(tag(name)), /badly formed tag/, name)
    assert.match(waits({...pull, tags: name}), /badly formed tags/, name)
    assert.match(waits({...pull, branch: name}), /badly formed branch/, name)
  }
})

test("a wait is named in the step's own section", () => {
  assert.match(waits(pull, doc), /section of step 7.1 does not name example-org\/upstream #12, tagged client-v\*/)
  assert.match(waits(pull, doc.replace('### 7.2 Two', '### 7.2 Two\nexample-org/upstream#12')), /does not name/)
  assert.match(waits(pull, named.replace('#12', '#123')), /does not name/)
  assert.equal(waits(pull, named.replace('upstream#12.', 'upstream in https://github.com/example-org/upstream/pull/12')), '')
})

test('a step section runs past headings inside a code fence, and ends at the next heading outside one', () => {
  const after = (body: string) => doc.replace('### 7.1 One', `### 7.1 One\n${body}`)
  assert.equal(waits(pull, after('```sh\n# a comment\n```\nexample-org/upstream#12')), '')
  assert.match(waits(pull, after('## Next\nexample-org/upstream#12')), /does not name/)
  // an unclosed fence runs to the end of the plan
  assert.equal(waits(pull, `${after('~~~')}\nexample-org/upstream#12`), '')
})

test('the plan is split into step sections once, however many nodes wait', (t) => {
  const text = named + 'x\n'.repeat(1000)
  const nodes = (n: number) => [...good(), ...Array.from({length: n}, (_, i) => node(`a:7.1:p${i}`, {step: '7.1', waitsFor: [pull]}))]
  const split = t.mock.method(String.prototype, 'split')
  const splits = (n: number) => {
    split.mock.resetCalls()
    assert.deepEqual(check([plan(nodes(n), text)]), [])
    return split.mock.calls.filter((c) => String(c.this) === text).length
  }
  assert.equal(splits(50), splits(1))
})

test('a wait is named by whole repository, tag and commit names', () => {
  const tag: Wait = {repo: 'example-org/upstream', tag: 'v1'}
  const section = (body: string) => doc.replace('### 7.1 One', `### 7.1 One\n${body}`)
  for (const body of [
    'example-org/upstream v1',
    'Tag `v1` of example-org/upstream.',
    'Waits for example-org/upstream to tag v1.',
    'https://github.com/example-org/upstream/releases/tag/v1',
  ])
    assert.equal(waits(tag, section(body)), '', body)
  for (const body of [
    'example-org/upstream v1.2.3',
    'example-org/upstream v10',
    'example-org/upstream v1-rc1',
    'example-org/upstream release/v1',
    'example-org/upstream rev1',
    'example-org/upstream-fork v1',
    'example-org/upstream.js v1',
    'my-example-org/upstream v1',
  ])
    assert.match(waits(tag, section(body)), /does not name/, body)
  const commit = {repo: 'example-org/upstream', commit: 'a1b2c3d4'.repeat(5), until: 'merged'}
  assert.equal(waits(commit, section('example-org/upstream a1b2c3d4a1b2')), '')
  for (const body of ['example-org/upstream a1b2c3d4ffff', 'example-org/upstream ffa1b2c3d4', 'example-org/upstream a1b2c3d'])
    assert.match(waits(commit, section(body)), /does not name/, body)
})

test('a step heading inside a code fence is not the step section', () => {
  const real = '### 7.1 One\nNothing here.'
  const fenced = '### 7.1 One\nexample-org/upstream#12'
  for (const [open, close] of [['```md', '```'], ['~~~', '~~~'], ['````', '````'], ['~~~\n```', '~~~']]) {
    const before = doc.replace('### 7.1 One', `${open}\n${fenced}\n${close}\n\n${real}`)
    assert.match(waits(pull, before), /does not name/, open)
    // the real section is still read, and a fenced heading does not end it
    const after = doc.replace('### 7.1 One', `### 7.1 One\n${open}\n## Example\n${close}\nexample-org/upstream#12`)
    assert.equal(waits(pull, after), '', open)
  }
})

test('links name plans in other repositories, and needs may name their steps', () => {
  const nodes = [node('a:7.1'), node('a:7.2', {needs: ['a:7.1', 'farm:7.4']})]
  assert.deepEqual(check([plan(nodes, doc, {links})]), [])
  assert.match(errors(nodes), /unknown dependency farm:7.4/)
  assert.match(errors([nodes[0], node('a:7.2', {needs: ['farm:four']})], doc, {links}), /is not <plan>:<step>/)
  assert.match(errors(good(), doc, {links: {a: 'example-org/farm'}}), /link a is also a plan of this repository/)
  assert.match(errors(good(), doc, {links: {Farm: 'example-org/farm'}}), /badly formed plan id/)
  assert.match(errors(good(), doc, {links: {farm: 'farm'}}), /link farm is not owner\/name/)
  assert.match(errors(good(), doc, {links: [] as unknown as Record<string, string>}), /links maps a plan id/)
  const other = plan([node('b:7.1')], '### 7.1 One\n', {plan: 'b', links: {farm: 'example-org/other'}})
  assert.match(check([plan(nodes, doc, {links}), other]).join('\n'), /in another graph/)
  // a linked step's state is unknown here
  assert.deepEqual(check([plan([node('a:7.1', {state: 'done'}), node('a:7.2', {needs: ['farm:7.4'], state: 'done'})], doc, {links})]), [])
})

test('a linked start edge is in needs or is a contract of a needed step', () => {
  const second = (startNeeds: string[]) => [node('a:7.1'), node('a:7.2', {needs: ['farm:7.4'], startNeeds})]
  assert.deepEqual(check([plan(second(['farm:7.4:contract']), doc, {links})]), [])
  assert.match(errors(second(['farm:7.5']), doc, {links}), /neither in needs nor a contract/)
})

test('the stack table names a linked step by its id', () => {
  const nodes = [node('a:7.1'), node('a:7.2', {needs: ['a:7.1', 'farm:7.4'], startNeeds: ['a:7.1', 'farm:7.4:contract']})]
  const extra = {checkStack: true, links}
  assert.deepEqual(check([plan(nodes, table('none', 'PR 1, farm:7.4 contract; merges after farm:7.4'), extra)]), [])
  assert.match(errors(nodes, table('none', 'PR 1'), extra), /farm:7.4/)
  assert.deepEqual(stackDeps('| 1 of 1 | 7.1 | x | farm:7.4:contract, farm:7.5 |', 'a', {}, ['farm']).get('7.1'), {
    start: ['farm:7.4:contract', 'farm:7.5'],
    needs: ['farm:7.5'],
  })
})

test('ready lists a step held by a link or a wait as waiting, never as ready', () => {
  const nodes = [
    node('a:7.1', {waitsFor: [pull]}),
    node('a:7.2', {needs: ['farm:7.4']}),
    node('a:7.3', {waitsFor: [{...pull, before: 'merge'}]}),
    node('a:7.4', {needs: ['farm:7.4'], startNeeds: []}),
    node('a:7.5', {needs: ['a:7.1', 'farm:7.4']}),
    node('a:7.6', {blockedBy: 'a: Why?', waitsFor: [pull]}),
  ]
  const r = ready([plan(nodes, doc, {links})])
  assert.deepEqual(r.nodes.map((n) => n.id), ['a:7.3', 'a:7.4'])
  assert.deepEqual(r.waiting.map((w) => [w.node.id, w.on]), [
    ['a:7.1', [waitLabel(pull)]],
    ['a:7.2', ['farm:7.4']],
  ])
  assert.deepEqual(ready([plan(nodes, doc, {links, gate: 'pending'})]).waiting, [])
})

test('diagrams draw linked steps and waits as dashed boxes, and say what holds only the merge', () => {
  const nodes = [
    node('a:7.1', {waitsFor: [pull]}),
    node('a:7.2', {needs: ['a:7.1', 'farm:7.4'], startNeeds: ['a:7.1'], waitsFor: [{...pull, before: 'merge'}]}),
  ]
  const out = mermaid([plan(nodes, doc, {links})], 'a')
  assert.match(out, /farm_7_4\["farm 7\.4"\]/)
  assert.match(out, /farm_7_4 -\. before merge \.-> a_7_2/)
  assert.match(out, /wait0\["example-org\/upstream #12, tagged client-v\*"\]/)
  assert.match(out, /wait0 --> a_7_1/)
  assert.match(out, /wait0 -\. before merge \.-> a_7_2/)
  assert.match(out, /class wait0,farm_7_4 outside/)
  assert.doesNotMatch(mermaid([plan(good(), doc)], 'a'), /outside/)
  // a malformed graph is reported by check, and does not stop the diagrams
  assert.doesNotThrow(() => mermaid([plan(withFirst({waitsFor: [null] as unknown as Wait[]}), doc, {links: 5 as never})], 'a'))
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
