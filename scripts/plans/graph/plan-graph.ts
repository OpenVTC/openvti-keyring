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
}

export interface Graph {
  plan: string
  doc: string
  gate: 'pending' | 'passed'
  checkStack?: boolean
  storyModes?: Record<string, string>
  nodes: Node[]
}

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
 * References are `<plan>:<step>` or `<plan>:<step>:contract`.
 */
export function stackDeps(text: string, plan: string, names: Record<string, string> = {}): Map<string, {start: string[]; needs: string[]}> {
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
  const table = stackDeps(text, graph.plan, names)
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
    if (!TYPES.includes(n.type)) errors.push(`${n.id}: unknown work type ${n.type}`)
    if (!AREAS.includes(n.area)) errors.push(`${n.id}: unknown review area ${n.area}`)
    if (n.state !== undefined && !STATES.includes(n.state)) errors.push(`${n.id}: unknown state ${n.state}`)
    if (n.repo !== undefined && !REPOS.includes(n.repo)) errors.push(`${n.id}: unknown repository ${n.repo}`)
    if (n.area === 'demo-page' && ((!n.fix && !['FLOW', 'BACKEND'].includes(n.type)) || !n.repo))
      errors.push(`${n.id}: a demo-page node is FLOW or BACKEND and names its repo`)
    const security = (n.touches ?? []).filter((t) => SECURITY_TOUCHES.includes(t))
    if (security.length && n.type !== 'SEC') errors.push(`${n.id}: touches ${security.join(', ')}, so its type is SEC`)
    for (const dep of uniq(expand(all, [...n.needs, ...(n.startNeeds ?? [])])))
      if (!byId.has(dep)) errors.push(`${n.id}: unknown dependency ${dep}`)
    if (n.state === 'done')
      for (const dep of expand(all, n.needs)) if (byId.get(dep)?.state !== 'done') errors.push(`${n.id}: done, but ${dep} is not`)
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
      if (!d || before.has(dep)) continue
      if (!(d.contract && steps.has(`${planOf(d.id)}:${d.step}`)))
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

/** Nodes whose start dependencies are done, in plans that passed the planning gate, in the order the graph lists them. */
export function ready(loaded: Loaded[], ignoreGate = false): {nodes: Node[]; overlaps: string[]} {
  const all = allNodes(loaded)
  const done = new Set(all.filter((n) => n.state === 'done').map((n) => n.id))
  const nodes = loaded
    .filter((l) => ignoreGate || l.graph.gate === 'passed')
    .flatMap((l) => l.graph.nodes)
    .filter((n) => !n.state && !n.blockedBy && expand(all, startRefs(n)).every((d) => done.has(d)))
  const open = [...all.filter((n) => n.state === 'in-progress'), ...nodes]
  const overlaps: string[] = []
  open.forEach((a, i) => {
    for (const b of open.slice(i + 1)) {
      const shared = (a.touches ?? []).filter((t) => b.touches?.includes(t))
      if (shared.length) overlaps.push(`${a.id} and ${b.id} both touch ${shared.join(', ')}`)
    }
  })
  return {nodes, overlaps}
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
      if (!r.nodes.length) console.log('nothing ready (has the plan passed its planning gate?)')
    } else {
      console.log(`${loaded.length} graphs, ${allNodes(loaded).length} build nodes, ${testNodes(loaded).length} story test nodes: ok`)
    }
  }
}
