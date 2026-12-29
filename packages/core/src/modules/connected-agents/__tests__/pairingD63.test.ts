/**
 * The pairing machine's D63 path (bam-4 finding 2 steps 3 to 8; the screens brief of 2026-12-02, section 4): a D63 code
 * runs the phone's pairing session, whose states become the machine's phases, and Approve sends the fallback's grant for
 * the agent's `K_t`. The session is faked here; `pairSession.test.ts` holds the session itself to bam-5.
 */
import { LockoutStore, PairingLockout } from '../lockout'
import { didFingerprint } from '../pairClaim/fingerprint'
import type { PairLink } from '../pairClaim/messages'
import type { PairState } from '../pairClaim/session'
import {
  AgentAclScope,
  AgentConnectChoice,
  D63Session,
  D63_NUMBER_DIGITS,
  GrantOutcome,
  PairingLink,
  PairingMachine,
  PairingState,
  PairingTransport,
  SpentRequestStore,
} from '../pairing'

const VTA = 'did:webvh:QmVtaScid:vta.example.org'
const GRANTER = 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK'
const K_T = 'did:key:z6MkvqZfFzjjGUqJUmvqQ1UPvdrAayc3xtWAmTmvbV6TdRtm'
const ID = 'Q7m2X9k4Lr8Vd1nT3pW6sA'
const T0 = Date.parse('2026-12-28T12:00:00Z')

const choice: AgentConnectChoice = {
  name: 'Notes helper',
  memoryContexts: ['ctx-1'],
  purposes: ['personalisation'],
  ownerPersonaDid: 'did:webvh:QmPersona:persona.example.org',
}
const d63Link = (): PairingLink => ({
  kind: 'd63',
  agentDid: K_T,
  requestId: ID,
  exp: T0 / 1000 + 300,
  mediatorHost: 'mb.example',
  agentName: 'Notes helper',
})

/** A session the test drives: it says what state it is in, and records what the machine asked of it. */
class FakeSession implements D63Session {
  public state: PairState = { phase: 'signingIn' }
  public listeners = new Set<(s: PairState) => void>()
  public timeLeft: number | undefined = 120_000
  public constructor(private readonly startEmits = true) {}
  public start = jest.fn(async () => {
    if (this.startEmits) this.emit({ phase: 'claiming' })
  })
  public submitNumber = jest.fn(async (typed: string) => /^\d{6}$/.test(typed.replace(/[\s-]/g, '')))
  public approveTimeLeft = jest.fn(() => this.timeLeft)
  public cancel = jest.fn(async () => this.emit({ phase: 'ended', end: 'cancelled' }))
  public close = jest.fn(async () => undefined)
  public subscribe(listener: (s: PairState) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  public emit(state: PairState) {
    this.state = state
    for (const l of [...this.listeners]) l(state)
  }
}

class FakeTransport implements PairingTransport {
  public calls: string[] = []
  public grantAnswer: GrantOutcome = { ok: true }
  public async claim(): Promise<never> {
    throw new Error('a D63 code never claims at the VTA')
  }
  public async prove(): Promise<never> {
    throw new Error('a D63 code never proves at the VTA')
  }
  public async grant(): Promise<never> {
    throw new Error('a D63 code never grants through auth/oob')
  }
  public async decline(_v: string, id: string) {
    this.calls.push(`decline ${id}`)
  }
  public async grantFallback(_v: string, subject: string, _scope: AgentAclScope) {
    this.calls.push(`grantFallback ${subject}`)
    return this.grantAnswer
  }
}

class MemorySpent implements SpentRequestStore {
  public ids = new Set<string>()
  public async has(id: string) {
    return this.ids.has(id)
  }
  public async add(id: string) {
    this.ids.add(id)
  }
}

class MemoryLockoutStore implements LockoutStore {
  public times: number[] = []
  public async load() {
    return [...this.times]
  }
  public async save(t: number[]) {
    this.times = [...t]
  }
}

function setup(over: { d63?: boolean; startEmits?: boolean } = {}) {
  let now = T0
  const transport = new FakeTransport()
  const spent = new MemorySpent()
  const lockoutStore = new MemoryLockoutStore()
  const lockout = new PairingLockout(lockoutStore, () => now)
  const sessions: { link: PairLink; session: FakeSession; recordWrongNumber: () => Promise<void> }[] = []
  const history: PairingState['phase'][] = []
  const machine = new PairingMachine({
    clock: () => now,
    resolver: { administers: (did) => did === VTA, ownVta: () => VTA },
    transport,
    entries: { find: async () => ({ reachable: true as const }) },
    spent,
    lockout,
    takenHandles: () => [],
    ...(over.d63 === false
      ? {}
      : {
          d63Session: (link: PairLink, hooks: { recordWrongNumber(): Promise<void> }) => {
            const session = new FakeSession(over.startEmits ?? true)
            sessions.push({ link, session, recordWrongNumber: hooks.recordWrongNumber })
            return session
          },
        }),
    onTransition: (s) => history.push(s.phase),
  })
  const flush = () => new Promise((r) => setImmediate(r))
  return {
    machine,
    transport,
    spent,
    lockoutStore,
    sessions,
    history,
    flush,
    advance: (ms: number) => {
      now += ms
    },
    session: () => sessions[sessions.length - 1].session,
  }
}

async function scanned(over: { d63?: boolean } = {}) {
  const t = setup(over)
  await t.machine.start(choice)
  await t.machine.scan(d63Link())
  return t
}

async function atApprove() {
  const t = await scanned()
  t.session().emit({ phase: 'awaitingNumber' })
  await t.machine.enterNumber('004217')
  t.session().emit({ phase: 'numberSent' })
  t.session().emit({ phase: 'proceed', deadline: T0 + 210_000, identity: { vtaDid: VTA, granterDid: GRANTER } })
  await t.flush()
  return t
}

describe('a D63 code runs D63 pairing', () => {
  it("makes one session for the link's request, agent and mediator, spends the code, and waits for the terminal", async () => {
    const t = await scanned()
    expect(t.sessions).toHaveLength(1)
    expect(t.sessions[0].link).toEqual({ requestId: ID, agentDid: K_T, mediatorHost: 'mb.example' })
    expect(t.session().start).toHaveBeenCalledTimes(1)
    expect(t.spent.ids.has(ID)).toBe(true)
    expect(t.machine.state.phase).toBe('awaitingTerminal')
    expect(t.transport.calls).toEqual([])
  })

  it('waiting: the number step; the number goes to the session, six digits or nothing', async () => {
    const t = await scanned()
    t.session().emit({ phase: 'awaitingNumber' })
    expect(t.machine.state.phase).toBe('awaitingNumber')
    expect(await t.machine.enterNumber('12')).toEqual({
      sent: false,
      reason: 'needs-digits',
      digits: D63_NUMBER_DIGITS,
    })
    expect(await t.machine.enterNumber('004217')).toEqual({ sent: true })
    expect(t.session().submitNumber).toHaveBeenLastCalledWith('004217')
    t.session().emit({ phase: 'numberSent' })
    expect(t.machine.state.phase).toBe('awaitingTerminal')
  })

  it("proceed: Approve, with the VTA by its host and the granter by fingerprint, for the agent's K_t", async () => {
    const t = await atApprove()
    const s = t.machine.state
    expect(s.phase).toBe('awaitingApproval')
    if (s.phase !== 'awaitingApproval') return
    expect(s.names).toEqual({ vta: 'vta.example.org', granter: didFingerprint(GRANTER) })
    expect(s.subject).toBe(K_T)
    expect(s.deadline).toBe(T0 + 210_000)
  })

  it("Approve with time left: the fallback's grant for K_t, the session closed and no longer heard", async () => {
    const t = await atApprove()
    const session = t.session()
    await t.machine.approve()
    expect(t.transport.calls).toEqual([`grantFallback ${K_T}`])
    expect(session.close).toHaveBeenCalled()
    expect(t.machine.state.phase).toBe('awaitingEnrolment')
    session.emit({ phase: 'ended', end: 'tooLate' })
    await t.flush()
    expect(t.machine.state.phase).toBe('awaitingEnrolment')
  })

  it('Approve under 10 s left: "too late", and nothing is sent', async () => {
    const t = await atApprove()
    t.session().timeLeft = undefined
    await t.machine.approve()
    expect(t.machine.state).toMatchObject({ phase: 'failed', reason: 'too-late' })
    expect(t.transport.calls).toEqual([])
    expect(t.history.filter((p) => p === 'failed')).toHaveLength(1)
  })

  it("the phone clock past the code's _exp does not expire it: the agent's clock decides (R3)", async () => {
    const t = await scanned()
    t.session().emit({ phase: 'awaitingNumber' })
    t.advance(10 * 60 * 1000)
    await t.machine.tick()
    expect(t.machine.state.phase).toBe('awaitingNumber')
  })
})

describe("each of the session's ends, as the screens brief's section 4 has it", () => {
  it.each([
    ['claimed', { phase: 'failed', reason: 'spent' }],
    ['pinMismatch', { phase: 'failed', reason: 'pin-mismatch' }],
    ['mediatorRefused', { phase: 'failed', reason: 'mediator-refused' }],
    ['unreachable', { phase: 'failed', reason: 'terminal-unreachable' }],
    ['couldNotPair', { phase: 'failed', reason: 'could-not-pair' }],
    ['tooLate', { phase: 'failed', reason: 'too-late' }],
    ['expired', { phase: 'expired' }],
  ] as const)('%s', async (end, expected) => {
    const t = await scanned()
    t.session().emit({ phase: 'ended', end })
    await t.flush()
    expect(t.machine.state).toMatchObject(expected)
    expect(t.transport.calls).toEqual([])
  })

  it('numberMismatch: a wrong number, with the lockout as the session counted it', async () => {
    const t = await scanned()
    t.session().emit({ phase: 'awaitingNumber' })
    await t.machine.enterNumber('004217')
    await t.sessions[0].recordWrongNumber()
    t.session().emit({ phase: 'ended', end: 'numberMismatch' })
    await t.flush()
    expect(t.machine.state).toMatchObject({ phase: 'failed', reason: 'wrong-number', lockout: { locked: false } })
    expect(t.lockoutStore.times).toHaveLength(1)
  })

  it('a start that never leaves signing in is no answer: "Couldn\'t reach your terminal"', async () => {
    const t = setup({ startEmits: false })
    await t.machine.start(choice)
    await t.machine.scan(d63Link())
    expect(t.machine.state).toMatchObject({ phase: 'failed', reason: 'terminal-unreachable' })
    expect(t.session().close).toHaveBeenCalled()
  })
})

describe('cancel, and the switch off', () => {
  it('a cancel while waiting ends the session, sends nothing to any VTA, and does not count', async () => {
    const t = await scanned()
    const session = t.session()
    await t.machine.cancel()
    expect(session.cancel).toHaveBeenCalled()
    expect(t.machine.state.phase).toBe('cancelled')
    expect(t.transport.calls).toEqual([])
    expect(t.lockoutStore.times).toEqual([])
  })

  it('with no D63 session to run, a D63 code is unsupported, and nothing is claimed', async () => {
    const t = await scanned({ d63: false })
    expect(t.machine.state).toMatchObject({ phase: 'failed', reason: 'unsupported' })
    expect(t.transport.calls).toEqual([])
  })

  it("CONTROL: the 0.1 fallback code is unchanged: straight to Approve, no session, the fallback's grant", async () => {
    const t = setup()
    await t.machine.start(choice)
    await t.machine.scan({ kind: 'fallback', agentDid: K_T, requestId: ID, exp: T0 / 1000 + 300 })
    expect(t.sessions).toHaveLength(0)
    expect(t.machine.state.phase).toBe('awaitingApproval')
    await t.machine.approve()
    expect(t.transport.calls).toEqual([`grantFallback ${K_T}`])
  })
})
