// Reads every docs/plans/**/*.graph.json and checks it against the plan it belongs to.
// Format and rules: docs/plans/CLAUDE.md, "Building in parallel".
//
//   node --experimental-strip-types scripts/plans/graph/plan-graph.ts check
//   node --experimental-strip-types scripts/plans/graph/plan-graph.ts ready [--ignore-gate]
//   node --experimental-strip-types scripts/plans/graph/plan-graph.ts write      # regenerate the diagrams in the plans
//   node --experimental-strip-types scripts/plans/graph/plan-graph.ts mermaid <plan>
import {existsSync, readFileSync, readdirSync, realpathSync, writeFileSync} from 'node:fs'
import {basename, dirname, join, resolve, sep} from 'node:path'

export const TYPES = ['SEC', 'DEVICE', 'FLOW', 'BACKEND', 'UI', 'LOGIC', 'DOCS']
export const AREAS = ['ask-approve', 'who-can-read', 'web-space', 'activity', 'start-recover', 'demo-page', 'contacts', 'journeys']
export const MODES = ['emulator', 'device', 'judgement']
export const STATES = ['in-progress', 'done']
export const REPOS = ['openvti-starter', 'vti-agent-control-room']
/** `touches` entries that name security code: a node that touches one is SEC. */
export const SECURITY_TOUCHES = ['VtaClient.ts', 'grant record', 'phone lock', 'keys', 'signing']
const PLAN_NAMES: Record<string, string> = {access: 'access plan', pws: 'web space plan', camp: 'CAMP plan', fpc: 'sheet plan'}

/** At most this many `waitsFor` entries on a node. */
export const MAX_WAITS = 8

/**
 * Something in another public repository that a node waits for. Exactly one of `pull`, `commit` and `tag`; `until`
 * goes with `pull` and `commit`, and `tags` with `until: 'tagged'`. This file only reads graphs: whether a wait is
 * met is for whoever can read that repository.
 */
export interface Wait {
  /** `owner/name` */
  repo: string
  pull?: number
  /** 40 lowercase hex digits */
  commit?: string
  /** an exact tag name */
  tag?: string
  /** `merged`: the change is in `branch`. `tagged`: also in a tag `<tags><major>.<minor>.<patch>`. */
  until?: 'merged' | 'tagged'
  /** the tag name up to the version */
  tags?: string
  /** default: the repository's default branch */
  branch?: string
  /** `start` (the default) holds the start and the merge; `merge` holds only the merge */
  before?: 'start' | 'merge'
  /** a forecast date, `YYYY-MM-DD`; it meets nothing */
  expected?: string
}

export interface Node {
  id: string
  step: string
  contract?: boolean
  /** A fix node: one per round and review area of a fixes step. */
  fix?: boolean
  /** The round of a fix node, from 1: the stack row describes the first. */
  round?: number
  type: string
  area: string
  title: string
  needs: string[]
  startNeeds?: string[]
  touches?: string[]
  repo?: string
  /** An owner-only question that blocks this node: names the gate row. */
  blockedBy?: string
  state?: string
  /** Waits on other repositories: each is named in the step's own section of the plan. */
  waitsFor?: Wait[]
}

export interface Graph {
  plan: string
  doc: string
  gate: 'pending' | 'passed'
  checkStack?: boolean
  storyModes?: Record<string, string>
  /** Plans in other repositories that `needs` may name: plan id to `owner/name`. */
  links?: Record<string, string>
  nodes: Node[]
}

// Every field of the types above: `check` reports any other, so a misspelled `waitsFor` cannot pass as no wait.
// Typed by `keyof`, so a field added to a type has to be added here.
const NODE_FIELDS: Record<keyof Node, true> = {
  id: true, step: true, contract: true, fix: true, round: true, type: true, area: true, title: true, needs: true,
  startNeeds: true, touches: true, repo: true, blockedBy: true, state: true, waitsFor: true,
}
const GRAPH_FIELDS: Record<keyof Graph, true> = {plan: true, doc: true, gate: true, checkStack: true, storyModes: true, links: true, nodes: true}

export interface Loaded {
  graph: Graph
  path: string
  text: string
}

export interface TestNode {
  id: string
  plan: string
  story: string
  mode: string
  needs: string[]
}

const cells = (line: string) =>
  line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())

const uniq = <T>(xs: T[]) => [...new Set(xs)]
const same = (a: string[], b: string[]) => uniq(a).sort().join() === uniq(b).sort().join()
const planOf = (id: string) => id.split(':')[0]
const stepOf = (id: string) => id.split(':')[1]

const PLAN_ID = /^[a-z0-9-]{1,64}$/
const REPO_NAME = /^[A-Za-z0-9-]{1,39}\/(?!\.\.?$)[A-Za-z0-9._-]{1,100}$/
/** Tag names, tag prefixes and branch names, as far as they can be read: no `..` or `//`, at most 100 characters. */
const REF_NAME = /^(?!.*(\.\.|\/\/))[A-Za-z0-9][A-Za-z0-9._/+-]{0,99}$/
const LINKED_REF = /^[a-z0-9-]+:7\.\d+[a-z]?(:[\w.-]+)?$/
const WAIT_FIELDS = ['repo', 'pull', 'commit', 'tag', 'until', 'tags', 'branch', 'before', 'expected']

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
// Tolerant of a malformed graph: `check` reports it, and diagrams are still drawn from it.
const linksOf = (graph: Graph): Record<string, string> => (isObject(graph.links) ? graph.links : {})
const waitsOf = (n: Node): Wait[] => (Array.isArray(n.waitsFor) ? n.waitsFor.filter(isObject) : []) as Wait[]
const isLinked = (links: Record<string, string>, ref: string) => Object.hasOwn(links, planOf(ref))

/** One line naming a wait, as `ready` and the diagrams show it. */
export function waitLabel(w: Wait): string {
  if (w.tag !== undefined) return `${w.repo} tag ${w.tag}`
  const what = w.pull !== undefined ? `#${w.pull}` : `commit ${String(w.commit).slice(0, 8)}`
  const into = w.branch === undefined ? '' : ` into ${w.branch}`
  return `${w.repo} ${what}, ${w.until === 'tagged' ? `tagged ${w.tags}*` : 'merged'}${into}`
}

function checkWait(w: unknown): string[] {
  if (!isObject(w)) return ['is not an object']
  const out: string[] = []
  for (const k of Object.keys(w)) if (!WAIT_FIELDS.includes(k)) out.push(`has an unknown field ${k}`)
  const text = (k: string, pattern: RegExp) => {
    const v = w[k]
    if (v !== undefined && !(typeof v === 'string' && pattern.test(v))) out.push(`has a badly formed ${k}`)
  }
  if (w.repo === undefined) out.push('needs a repo')
  text('repo', REPO_NAME)
  if (['pull', 'commit', 'tag'].filter((k) => w[k] !== undefined).length !== 1) out.push('needs exactly one of pull, commit and tag')
  if (w.pull !== undefined && !(Number.isSafeInteger(w.pull) && (w.pull as number) > 0)) out.push('has a badly formed pull')
  text('commit', /^[0-9a-f]{40}$/)
  text('tag', REF_NAME)
  text('tags', REF_NAME)
  text('branch', REF_NAME)
  if (w.tag !== undefined) {
    for (const k of ['until', 'tags', 'branch']) if (w[k] !== undefined) out.push(`has ${k}, which does not go with tag`)
  } else {
    if (w.until !== 'merged' && w.until !== 'tagged') out.push('needs until: merged or tagged')
    if (w.until === 'tagged' && w.tags === undefined) out.push('needs tags, the tag name up to the version')
    if (w.until !== 'tagged' && w.tags !== undefined) out.push('has tags, which goes only with until: tagged')
  }
  if (w.before !== undefined && w.before !== 'start' && w.before !== 'merge') out.push('has a before that is not start or merge')
  if (w.expected !== undefined) {
    const day = typeof w.expected === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.expected) ? new Date(`${w.expected}T00:00:00Z`) : null
    if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== w.expected) out.push('has an expected that is not a date (YYYY-MM-DD)')
  }
  return out
}

/**
 * The text under each step's heading, up to the next heading of its level or above. A heading inside a code fence is
 * code: it neither starts nor ends a section. One pass over the text for all the steps: `check` runs on whatever a
 * graph's plan holds.
 */
function stepSections(text: string): Map<string, string> {
  const out = new Map<string, string>()
  let open: {step: string; from: number} | undefined
  const close = (end: number) => {
    if (open && !out.has(open.step)) out.set(open.step, text.slice(open.from, end))
    open = undefined
  }
  let fence = ''
  let from = 0
  for (const line of text.split('\n')) {
    if (fence) {
      // only the same character, at least as many times and with nothing after it, closes a fence
      const end = /^\s*(`{3,}|~{3,})\s*$/.exec(line)?.[1]
      if (end?.startsWith(fence)) fence = ''
    } else {
      fence = /^\s*(`{3,}(?=[^`]*$)|~{3,})/.exec(line)?.[1] ?? ''
      if (/^#{1,3} /.test(line)) {
        close(from - 1)
        const step = /^### ([^ ]+) /.exec(line)?.[1]
        if (step) open = {step, from}
      }
    }
    from += line.length + 1
  }
  close(text.length)
  return out
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether a section names a wait: its repository, and its pull request number, commit or tag, each as a whole name.
 * `v1` is not named by `v1.2.3` or `release/v1`, nor `org/app` by `org/app-server`.
 */
function isNamed(section: string, w: Wait): boolean {
  // not followed by more of a name: punctuation that ends a sentence or a URL segment is not
  if (!new RegExp(`(?<![\\w.-])${escapeRegExp(w.repo)}(?![\\w-]|\\.\\w)`).test(section)) return false
  if (w.tag !== undefined) {
    // a slash before the tag is part of another tag's name, unless it ends a URL or ref path
    const before = '(?:(?<![\\w./+-])|(?<=/releases/tag/|/tree/|refs/tags/))'
    return new RegExp(`${before}${escapeRegExp(w.tag)}(?![./+-]*\\w)(?![+-])`).test(section)
  }
  if (w.pull !== undefined) return new RegExp(`(#|/pull/)${w.pull}(?!\\w)`).test(section)
  const commit = String(w.commit)
  return (section.match(/\b[0-9a-f]{8,40}\b/g) ?? []).some((c) => commit.startsWith(c))
}

/** Step headings: `### 7.3 Title`. A step moved to another plan is a stub and has no node. */
export function stepHeadings(text: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const m of text.matchAll(/^### (7\.\d+[a-z]?) (.*?)\s*$/gm)) {
    if (m[1] !== '7.0' && !/moved to/.test(m[2])) out.set(m[1], m[2])
  }
  return out
}

/** Story rows of a `| Story id | Persona | Story | Acceptance | Flow | Step / test |` table. */
export function stories(text: string): {id: string; steps: string[]; claimed: boolean}[] {
  const out = []
  for (const line of text.split('\n')) {
    if (!/^\| US-\d+ \|/.test(line)) continue
    const c = cells(line)
    if (c.length !== 6 || /^dropped\b/i.test(c[5])) continue
    const head = c[5].split(';')[0].replace(/\([^)]*\)/g, '')
    out.push({
      id: c[0],
      steps: [...head.matchAll(/(?<![\d.])7\.\d+[a-z]?/g)].map((m) => m[0]),
      claimed: !c[5].startsWith('not claimed'),
    })
  }
  return out
}

/**
 * Dependencies from a stack table `| PR n of N | Step | Base | Can start after |`.
 * A cell reads `<start>[; merges after <more>]`. `start` is what must be done to start
 * (a `contract` after a reference means only its contract PR); `needs` is the merge order.
 * References are `<plan>:<step>` or `<plan>:<step>:contract`. A cell names a step of a `linked` plan by its id,
 * `farm:7.4` or `farm:7.4 contract`.
 */
export function stackDeps(
  text: string,
  plan: string,
  names: Record<string, string> = {},
  linked: string[] = []
): Map<string, {start: string[]; needs: string[]}> {
  const ids = linked.filter((id) => PLAN_ID.test(id))
  const literal = ids.length ? new RegExp(`(?<![\\w-])(${ids.join('|')}):(7\\.\\d+[a-z]?)([ :]contract)?`, 'g') : null
  const rows = text
    .split('\n')
    .filter((l) => /^\| \d+ of \d+ \|/.test(l))
    .map(cells)
  const stepOfPr = new Map(rows.map((r) => [r[0].split(' ')[0], `${plan}:${r[1]}`]))
  const refs = (part: string): string[] => {
    const out: string[] = []
    for (const m of part.matchAll(/PR (\d+)( contract)?/g)) out.push((stepOfPr.get(m[1]) ?? `${plan}:PR ${m[1]}`) + (m[2] ? ':contract' : ''))
    for (const m of part.matchAll(/(\w+_subtask) steps? ((?:7\.\d+[a-z]?(?:, | and )?)+)( contract)?/g)) {
      const other = names[m[1]] ?? m[1]
      for (const s of m[2].match(/7\.\d+[a-z]?/g) ?? []) out.push(`${other}:${s}${m[3] ? ':contract' : ''}`)
    }
    if (literal) for (const m of part.matchAll(literal)) out.push(`${m[1]}:${m[2]}${m[3] ? ':contract' : ''}`)
    return out
  }
  const out = new Map<string, {start: string[]; needs: string[]}>()
  for (const r of rows) {
    const [first, after = ''] = r[3].split('merges after')
    const start = refs(first)
    out.set(r[1], {start, needs: uniq([...start.filter((d) => !d.endsWith(':contract')), ...refs(after)])})
  }
  return out
}

/** Rows of the planning gate's `| Question | Blocks | Position | Gate |` table. */
export function gateRows(text: string): {question: string; position: string; gate: string}[] {
  const lines = text.split('\n')
  const at = lines.findIndex((l) => /^\| Question \| Blocks \| Position \| Gate \|/.test(l))
  if (at < 0) return []
  const out = []
  for (const line of lines.slice(at + 2)) {
    if (!line.startsWith('|')) break
    const c = cells(line)
    out.push({question: c[0], position: c[2], gate: c[3]})
  }
  return out
}

export function load(plansDir: string): Loaded[] {
  return (readdirSync(plansDir, {recursive: true}) as string[])
    .filter((f) => f.endsWith('.graph.json'))
    .sort()
    .map((f) => {
      const path = join(plansDir, f)
      const graph = JSON.parse(readFileSync(path, 'utf8')) as Graph
      const doc = resolve(dirname(path), graph.doc)
      return {graph, path, text: existsSync(doc) ? readFileSync(doc, 'utf8') : ''}
    })
}

export const allNodes = (loaded: Loaded[]) => loaded.flatMap((l) => l.graph.nodes)

/**
 * `<plan>:<step>` with no node of that exact id means every PR of a split step.
 */
export function expand(all: Node[], refs: string[]): string[] {
  return refs.flatMap((ref) => {
    if (all.some((n) => n.id === ref)) return [ref]
    const parts = all.filter((n) => !n.contract && `${planOf(n.id)}:${n.step}` === ref)
    return parts.length ? parts.map((n) => n.id) : [ref]
  })
}

const startRefs = (n: Node) => n.startNeeds ?? n.needs

/** One test node per claimed story, depending on the step nodes that build it. */
export function testNodes(loaded: Loaded[]): TestNode[] {
  return loaded.flatMap(({graph, text}) =>
    stories(text)
      .filter((s) => s.claimed)
      .map((s) => ({
        id: `${graph.plan}:${s.id}`,
        plan: graph.plan,
        story: s.id,
        mode: graph.storyModes?.[s.id] ?? 'emulator',
        needs: graph.nodes
          .filter((n) => !n.contract && s.steps.includes(n.step))
          .map((n) => n.id),
      }))
  )
}

const docNames = (loaded: Loaded[]) => Object.fromEntries(loaded.map((l) => [basename(l.graph.doc, '.md'), l.graph.plan]))

function checkStackTable(graph: Graph, text: string, where: string, names: Record<string, string>): string[] {
  const errors: string[] = []
  const table = stackDeps(text, graph.plan, names, Object.keys(linksOf(graph)))
  for (const step of stepHeadings(text).keys()) {
    let parts = graph.nodes.filter((n) => !n.contract && n.step === step)
    if (parts.some((n) => n.fix)) {
      const first = Math.min(...parts.map((n) => n.round ?? 1))
      parts = parts.filter((n) => (n.round ?? 1) === first)
    }
    if (!parts.length) continue
    const self = `${graph.plan}:${step}`
    const toStep = (ref: string) => (ref.endsWith(':contract') ? ref : `${planOf(ref)}:${stepOf(ref)}`)
    const external = (refs: string[]) =>
      uniq(refs.map(toStep).filter((d) => d !== self && d !== `${self}:contract` && !d.startsWith(`${self}:`)))
    const start = external(parts.flatMap(startRefs))
    const needs = external(parts.flatMap((n) => n.needs))
    const row = table.get(step)
    if (!row) errors.push(`${where}: step ${step} has no stack row`)
    else {
      if (!same(needs, row.needs)) errors.push(`${self}: needs [${needs.join(', ')}], the stack table says [${row.needs.join(', ')}]`)
      if (!same(start, row.start)) errors.push(`${self}: starts after [${start.join(', ')}], the stack table says [${row.start.join(', ')}]`)
    }
  }
  return errors
}

export function check(loaded: Loaded[]): string[] {
  const errors: string[] = []
  const all = allNodes(loaded)
  const names = docNames(loaded)
  const byId = new Map<string, Node>()
  for (const n of all) {
    if (byId.has(n.id)) errors.push(`${n.id}: duplicate id`)
    byId.set(n.id, n)
  }
  const local = new Set([...loaded.map((l) => l.graph.plan), ...all.map((n) => planOf(n.id))])
  const linksFor = new Map(loaded.flatMap(({graph}) => graph.nodes.map((n) => [n.id, linksOf(graph)] as const)))
  const linkedTo = new Map<string, string>()
  for (const {graph, path} of loaded) {
    const where = path.split('/').slice(-2).join('/')
    for (const k of Object.keys(graph)) if (!Object.hasOwn(GRAPH_FIELDS, k)) errors.push(`${where}: unknown field ${k}`)
    if (graph.links !== undefined && !isObject(graph.links)) errors.push(`${where}: links maps a plan id to owner/name`)
    for (const [id, repo] of Object.entries(linksOf(graph))) {
      if (!PLAN_ID.test(id)) errors.push(`${where}: links has a badly formed plan id ${id}`)
      if (typeof repo !== 'string' || !REPO_NAME.test(repo)) errors.push(`${where}: link ${id} is not owner/name`)
      else if ((linkedTo.get(id) ?? repo) !== repo) errors.push(`${where}: link ${id} is ${repo}, and ${linkedTo.get(id)} in another graph`)
      else linkedTo.set(id, repo)
      if (local.has(id)) errors.push(`${where}: link ${id} is also a plan of this repository`)
    }
  }
  /** Everything a node waits for before it can merge, directly or not. */
  const closure = (id: string, seen = new Set<string>()): Set<string> => {
    for (const d of expand(all, byId.get(id)?.needs ?? []))
      if (!seen.has(d)) {
        seen.add(d)
        closure(d, seen)
      }
    return seen
  }
  for (const n of all) {
    for (const k of Object.keys(n)) if (!Object.hasOwn(NODE_FIELDS, k)) errors.push(`${n.id}: unknown field ${k}`)
    if (!TYPES.includes(n.type)) errors.push(`${n.id}: unknown work type ${n.type}`)
    if (!AREAS.includes(n.area)) errors.push(`${n.id}: unknown review area ${n.area}`)
    if (n.state !== undefined && !STATES.includes(n.state)) errors.push(`${n.id}: unknown state ${n.state}`)
    if (n.repo !== undefined && !REPOS.includes(n.repo)) errors.push(`${n.id}: unknown repository ${n.repo}`)
    if (n.area === 'demo-page' && ((!n.fix && !['FLOW', 'BACKEND'].includes(n.type)) || !n.repo))
      errors.push(`${n.id}: a demo-page node is FLOW or BACKEND and names its repo`)
    const security = (n.touches ?? []).filter((t) => SECURITY_TOUCHES.includes(t))
    if (security.length && n.type !== 'SEC') errors.push(`${n.id}: touches ${security.join(', ')}, so its type is SEC`)
    const links = linksFor.get(n.id) ?? {}
    for (const dep of uniq(expand(all, [...n.needs, ...(n.startNeeds ?? [])])))
      if (!byId.has(dep)) {
        if (!isLinked(links, dep)) errors.push(`${n.id}: unknown dependency ${dep}`)
        else if (!LINKED_REF.test(dep)) errors.push(`${n.id}: ${dep} is not <plan>:<step>`)
      }
    // a linked step's state is not in these files
    if (n.state === 'done')
      for (const dep of expand(all, n.needs))
        if (byId.get(dep)?.state !== 'done' && !isLinked(links, dep)) errors.push(`${n.id}: done, but ${dep} is not`)
    if (n.waitsFor !== undefined) {
      if (!Array.isArray(n.waitsFor)) errors.push(`${n.id}: waitsFor is a list`)
      else {
        if (n.waitsFor.length > MAX_WAITS) errors.push(`${n.id}: at most ${MAX_WAITS} waitsFor entries`)
        n.waitsFor.forEach((w, i) => errors.push(...checkWait(w).map((why) => `${n.id}: waitsFor ${i + 1} ${why}`)))
      }
    }
  }
  // cycles, over merge order and start order together
  const state = new Map<string, 1 | 2>()
  let cyclic = false
  const visit = (id: string, trail: string[]) => {
    if (state.get(id) === 2) return
    if (state.get(id) === 1) {
      cyclic = true
      errors.push(`cycle: ${[...trail.slice(trail.indexOf(id)), id].join(' -> ')}`)
      return
    }
    state.set(id, 1)
    const n = byId.get(id)
    if (n) for (const d of expand(all, [...n.needs, ...(n.startNeeds ?? [])])) visit(d, [...trail, id])
    state.set(id, 2)
  }
  for (const n of all) visit(n.id, [])

  // a start edge is a merge-order edge, or a contract of a step the node merges after
  for (const n of all) {
    if (!n.startNeeds || cyclic) continue
    const before = closure(n.id)
    const steps = new Set([...before, n.id].map((id) => `${planOf(id)}:${stepOf(id)}`))
    for (const dep of expand(all, n.startNeeds)) {
      const d = byId.get(dep)
      const linked = !d && isLinked(linksFor.get(n.id) ?? {}, dep)
      if ((!d && !linked) || before.has(dep)) continue
      const contract = d ? d.contract && steps.has(`${planOf(d.id)}:${d.step}`) : dep.endsWith(':contract') && steps.has(`${planOf(dep)}:${stepOf(dep)}`)
      if (!contract)
        errors.push(`${n.id}: startNeeds ${dep}, which is neither in needs nor a contract of a needed step`)
    }
  }

  for (const {graph, path, text} of loaded) {
    const where = path.split('/').slice(-2).join('/')
    if (!text) {
      errors.push(`${where}: plan document ${graph.doc} not found`)
      continue
    }
    const heads = stepHeadings(text)
    const own = graph.nodes.filter((n) => !n.contract)
    for (const step of heads.keys()) if (!own.some((n) => n.step === step)) errors.push(`${where}: step ${step} has no node`)
    for (const n of graph.nodes) if (!heads.has(n.step)) errors.push(`${n.id}: the plan has no step ${n.step}`)
    if (graph.checkStack) errors.push(...checkStackTable(graph, text, where, names))
    const waiting = graph.nodes.filter((n) => heads.has(n.step) && waitsOf(n).length)
    const sections = waiting.length ? stepSections(text) : new Map<string, string>()
    for (const n of waiting) {
      const section = sections.get(n.step) ?? ''
      for (const w of waitsOf(n))
        if (!checkWait(w).length && !isNamed(section, w)) errors.push(`${n.id}: the section of step ${n.step} does not name ${waitLabel(w)}`)
    }
    const list = stories(text)
    for (const t of testNodes([{graph, path, text}])) if (!t.needs.length) errors.push(`${t.id}: no step of this plan builds it`)
    for (const [id, mode] of Object.entries(graph.storyModes ?? {})) {
      if (!list.some((s) => s.id === id)) errors.push(`${where}: storyModes names unknown story ${id}`)
      if (!MODES.includes(mode)) errors.push(`${where}: unknown story mode ${mode}`)
    }
    const rows = gateRows(text)
    for (const r of rows) {
      if (!/^(passed|assumption|owner)\b/.test(r.gate)) errors.push(`${where}: gate row "${r.question}" reads ${r.gate}; use passed, assumption or owner`)
      if (r.gate.startsWith('assumption') && !(/\*\*Assumption:\*\*/.test(r.position) && /Fallback/.test(r.position)))
        errors.push(`${where}: gate row "${r.question}" needs an Assumption and a Fallback`)
    }
    const owner = rows.some((r) => r.gate.startsWith('owner'))
    const blocked = loaded.some((l) => l.graph.nodes.some((n) => n.blockedBy?.startsWith(`${graph.plan}:`)))
    if (owner && !blocked) errors.push(`${where}: an owner-only gate row blocks no node (set blockedBy to "${graph.plan}: <question>")`)
    if (graph.gate === 'passed' && /\bTBD\b/.test(text)) errors.push(`${where}: gate passed but the plan still says TBD`)
  }
  return errors
}

export interface Waiting {
  node: Node
  /** the linked steps it names and the waits that hold its start */
  on: string[]
}

/**
 * Nodes whose start dependencies are done, in plans that passed the planning gate, in the order the graph lists them.
 * A node held by a linked step or by a wait on another repository is never in `nodes`: these files cannot say whether
 * that is met, so it is listed in `waiting`.
 */
export function ready(loaded: Loaded[], ignoreGate = false): {nodes: Node[]; waiting: Waiting[]; overlaps: string[]} {
  const all = allNodes(loaded)
  const done = new Set(all.filter((n) => n.state === 'done').map((n) => n.id))
  const nodes: Node[] = []
  const waiting: Waiting[] = []
  for (const {graph} of loaded.filter((l) => ignoreGate || l.graph.gate === 'passed'))
    for (const n of graph.nodes) {
      if (n.state || n.blockedBy) continue
      const deps = expand(all, startRefs(n))
      const linked = deps.filter((d) => !done.has(d) && isLinked(linksOf(graph), d))
      if (!deps.every((d) => done.has(d) || linked.includes(d))) continue
      const on = [...linked, ...waitsOf(n).filter((w) => w.before !== 'merge').map(waitLabel)]
      if (on.length) waiting.push({node: n, on})
      else nodes.push(n)
    }
  const open = [...all.filter((n) => n.state === 'in-progress'), ...nodes]
  const overlaps: string[] = []
  open.forEach((a, i) => {
    for (const b of open.slice(i + 1)) {
      const shared = (a.touches ?? []).filter((t) => b.touches?.includes(t))
      if (shared.length) overlaps.push(`${a.id} and ${b.id} both touch ${shared.join(', ')}`)
    }
  })
  return {nodes, waiting, overlaps}
}

/** The longest run of PRs that must follow one another, ending in this plan. Fix nodes are left out. */
export function longestChain(loaded: Loaded[], plan: string): string[] {
  const all = allNodes(loaded)
  const byId = new Map(all.map((n) => [n.id, n]))
  const memo = new Map<string, string[]>()
  const chain = (id: string): string[] => {
    const hit = memo.get(id)
    if (hit) return hit
    memo.set(id, [id])
    let best: string[] = []
    for (const d of expand(all, startRefs(byId.get(id)!))) {
      if (!byId.has(d) || byId.get(d)!.fix) continue
      const c = chain(d)
      if (c.length > best.length) best = c
    }
    memo.set(id, [...best, id])
    return memo.get(id)!
  }
  let longest: string[] = []
  for (const n of all.filter((x) => planOf(x.id) === plan && !x.fix && !x.contract)) {
    const c = chain(n.id)
    if (c.length > longest.length) longest = c
  }
  return longest
}

const key = (id: string) => id.replace(/[^A-Za-z0-9]/g, '_')

interface Edge {
  from: string
  to: string
  contract: boolean
}

/** One box per step (a split step is one box); another plan's steps show only where this plan needs them. */
export function mermaid(loaded: Loaded[], plan: string): string {
  const entry = loaded.find((l) => l.graph.plan === plan)
  if (!entry) throw new Error(`no graph for plan ${plan}`)
  const all = allNodes(loaded)
  const byId = new Map(all.map((n) => [n.id, n]))
  const boxOf = (n: Node) => `${planOf(n.id)}:${n.step}`
  const wanted = new Set<string>()
  const add = (id: string) => {
    if (wanted.has(id)) return
    wanted.add(id)
    if (planOf(id) === plan) for (const d of expand(all, startRefs(byId.get(id)!))) if (byId.has(d)) add(d)
  }
  for (const n of entry.graph.nodes) add(n.id)

  const edges = new Map<string, Edge>()
  for (const id of wanted) {
    const n = byId.get(id)!
    if (planOf(id) !== plan) continue
    // the diagram shows what must be done to start
    for (const d of expand(all, startRefs(n))) {
      const dep = byId.get(d)
      if (!dep || boxOf(dep) === boxOf(n)) continue
      const k = `${boxOf(dep)} ${boxOf(n)}`
      const old = edges.get(k)
      edges.set(k, {from: boxOf(dep), to: boxOf(n), contract: !!dep.contract && (old?.contract ?? true)})
    }
  }
  // Linked steps and waits, dashed. An edge says when it holds only the merge.
  const outside = new Map<string, {key: string; label: string}>()
  const held = new Map<string, {from: string; to: string; contract: boolean; merge: boolean}>()
  const hold = (name: string, label: string, to: string, contract: boolean, merge: boolean) => {
    const box = outside.get(name) ?? {key: name.startsWith('wait ') ? `wait${outside.size}` : key(name), label}
    outside.set(name, box)
    const k = `${box.key} ${to}`
    const old = held.get(k)
    held.set(k, {from: box.key, to, contract: contract && (old?.contract ?? true), merge: merge && (old?.merge ?? true)})
  }
  for (const id of wanted) {
    const n = byId.get(id)!
    if (planOf(id) !== plan) continue
    const start = startRefs(n)
    for (const d of uniq([...start, ...n.needs])) {
      if (byId.has(d) || !isLinked(linksOf(entry.graph), d)) continue
      const name = `${planOf(d)}:${stepOf(d)}`
      hold(name, `${planOf(d)} ${stepOf(d)}`, key(boxOf(n)), d.endsWith(':contract'), !start.includes(d))
    }
    for (const w of waitsOf(n)) hold(`wait ${waitLabel(w)}`, waitLabel(w), key(boxOf(n)), false, w.before === 'merge')
  }
  const list = [...edges.values()]

  const heads = stepHeadings(entry.text)
  const boxes = uniq([...wanted].map((id) => boxOf(byId.get(id)!)))
  const label = (box: string) => {
    const [p, step] = box.split(':')
    if (p !== plan) return `${PLAN_NAMES[p] ?? p} ${step}`
    const parts = entry.graph.nodes.filter((n) => !n.contract && n.step === step)
    const count = parts.length > 1 ? (parts[0].fix ? ', per round and area' : `, ${parts.length} PRs`) : ''
    return `${step} ${heads.get(step) ?? parts[0]?.title ?? ''}${count}`
  }
  const thick = new Set<string>()
  const chain = longestChain(loaded, plan)
  chain.slice(1).forEach((id, i) => thick.add(`${boxOf(byId.get(chain[i])!)} ${boxOf(byId.get(id)!)}`))

  const lines = ['flowchart LR']
  for (const b of boxes) lines.push(`    ${key(b)}["${label(b).replace(/"/g, "'")}"]`)
  list.forEach((e) => lines.push(`    ${key(e.from)} ${e.contract ? '-. contract .->' : '-->'} ${key(e.to)}`))
  for (const b of outside.values()) lines.push(`    ${b.key}["${b.label.replace(/"/g, "'")}"]`)
  for (const e of held.values()) lines.push(`    ${e.from} ${e.merge ? '-. before merge .->' : e.contract ? '-. contract .->' : '-->'} ${e.to}`)
  if (outside.size) {
    lines.push('    classDef outside stroke-dasharray:5 5')
    lines.push(`    class ${[...outside.values()].map((b) => b.key).join(',')} outside`)
  }
  const bold = list.map((e, i) => (thick.has(`${e.from} ${e.to}`) ? i : -1)).filter((i) => i >= 0)
  if (bold.length) lines.push(`    linkStyle ${bold.join(',')} stroke-width:4px`)
  return lines.join('\n')
}

const OPEN = '<!-- plan-graph:diagram'
const CLOSE = '<!-- /plan-graph:diagram -->'

/** The generated block a plan carries: its diagram and longest chains. */
export function diagramBlock(loaded: Loaded[], plan: string): string {
  const name = (id: string) => {
    const [p, step, ...part] = id.split(':')
    return `${p === plan ? '' : `${PLAN_NAMES[p] ?? p} `}${[step, ...part].join(' ')}`
  }
  const chain = longestChain(loaded, plan)
  return [
    `${OPEN} ${plan}: generated by scripts/plans/graph/plan-graph.ts write; do not edit -->`,
    '```mermaid',
    mermaid(loaded, plan),
    '```',
    '',
    `Longest chain of PRs in which each can start only after the one before (${chain.length} PRs, thick above; counted in PRs, not effort): ${chain.map(name).join(' → ')}.`,
    CLOSE,
  ].join('\n')
}

const BLOCK = new RegExp(`${OPEN} [\\s\\S]*?${CLOSE}`)

export function staleDiagrams(loaded: Loaded[]): string[] {
  return loaded.flatMap((l) => {
    const block = BLOCK.exec(l.text)?.[0]
    if (!block) return [`${l.graph.doc}: no generated diagram (plan-graph:diagram markers)`]
    return block === diagramBlock(loaded, l.graph.plan) ? [] : [`${l.graph.doc}: generated diagram is stale; run plan-graph.ts write`]
  })
}

// `write` rewrites the file a graph names as its "doc", so that file must be inside the plans folder (links followed).
export function docsOutside(plansDir: string, loaded: Loaded[]): string[] {
  const real = (p: string) => (existsSync(p) ? realpathSync(p) : resolve(p))
  const root = real(plansDir) + sep
  return loaded
    .filter((l) => !real(resolve(dirname(l.path), l.graph.doc)).startsWith(root))
    .map((l) => `${l.path}: "doc" ${l.graph.doc} is outside docs/plans; nothing written`)
}

if (process.argv[1]?.endsWith('plan-graph.ts')) {
  const plans = resolve(dirname(process.argv[1]), '../../../docs/plans')
  const loaded = load(plans)
  const [cmd = 'check', ...rest] = process.argv.slice(2)
  if (cmd === 'mermaid') console.log(mermaid(loaded, rest[0]))
  else if (cmd === 'write') {
    const outside = docsOutside(plans, loaded)
    if (outside.length) {
      console.error(outside.join('\n'))
      process.exit(1)
    }
    for (const l of loaded) {
      if (!BLOCK.test(l.text)) console.error(`${l.graph.doc}: no plan-graph:diagram markers`)
      else writeFileSync(resolve(dirname(l.path), l.graph.doc), l.text.replace(BLOCK, () => diagramBlock(loaded, l.graph.plan)))
    }
  } else {
    const errors = [...check(loaded), ...staleDiagrams(loaded)]
    if (errors.length) {
      console.error(errors.join('\n'))
      process.exit(1)
    }
    if (cmd === 'ready') {
      const r = ready(loaded, rest.includes('--ignore-gate'))
      for (const n of r.nodes) console.log(`${n.id}${n.contract ? ' (contract)' : ''}  ${n.type} ${n.area}  ${n.title}`)
      for (const o of r.overlaps) console.log(`warning: ${o}`)
      for (const w of r.waiting) console.log(`waiting: ${w.node.id}  on ${w.on.join('; ')}`)
      if (!r.nodes.length && !r.waiting.length) console.log('nothing ready (has the plan passed its planning gate?)')
    } else {
      console.log(`${loaded.length} graphs, ${allNodes(loaded).length} build nodes, ${testNodes(loaded).length} story test nodes: ok`)
    }
  }
}
