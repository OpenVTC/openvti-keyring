/**
 * Every listener claims its identity before it opens (VTI-NTF-083, vtiCollectionClaims): at boot, for every identity
 * of the linked agent, and again when one reopens. A claim that ends unrenewed closes the listener, which claims again
 * before it reopens; a released one closes it for good. While its agent is being unlinked nothing listens as its
 * identities, whose claims the unlink releases.
 *
 * The order is the point, so every step is logged: a listener that opened before its claim was answered would hold
 * the identity's one mediator connection beside the agent's.
 */
import type { VtiPersona } from '../module/VtiIdentityStore'
import type { CollectionClaimOutcome } from '../module/VtaClient'

type Guard = (did: string) => Promise<void>
const mockGuards = new Set<Guard>()
const mockAgentState = { unlinking: false }
jest.mock('../module/vtiAgent', () => ({
  vtiAgent: {
    checkAlive: () => undefined,
    answerFromListener: () => undefined,
    getState: () => ({ did: undefined, signingInAs: undefined, status: 'disconnected' }),
    isConnected: false,
    subscribe: () => () => undefined,
    beforeSignIn: (g: Guard) => {
      mockGuards.add(g)
      return () => mockGuards.delete(g)
    },
  },
  unwrapBindingEnvelope: jest.requireActual('../module/vtiAgent').unwrapBindingEnvelope,
}))
jest.mock('../module/vtaAgent', () => ({
  vtaAgent: {
    getState: () => ({ link: { kind: 'linked', vtaDid: 'did:webvh:vta' }, unlinking: mockAgentState.unlinking }),
    subscribe: () => () => undefined,
  },
}))
jest.mock('../module/vtiPersonaInbox', () => ({ keepForPersona: jest.fn(), ownedByInbox: () => false }))
jest.mock('../module/VtiMediatorTransport', () => ({}))
jest.mock('../module/vtiTsp', () => ({}))
jest.mock('../module/VtiIdentityStore', () => ({ GenericRecordsIdentityStore: jest.fn() }))

import { startIdentityListeners, type ListenerSession } from '../module/vtiIdentityListeners'
import { CLAIM_SKEW_MS, CollectionClaims, type ClaimTarget } from '../module/vtiCollectionClaims'

const VTA = 'did:webvh:vta'
const persona = (name: string): VtiPersona =>
  ({
    did: `did:webvh:${name}`,
    communityDid: `did:webvh:community-${name}`,
    vtaDid: VTA,
    contextId: 'ctx',
    vtaKeyIds: { signing: 's', keyAgreement: 'k' },
    kmsKeyIds: { signing: 's', keyAgreement: 'k' },
    createdAt: '2026-10-03T00:00:00Z',
  }) as VtiPersona

const flush = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve()
}

let log: string[]
let stops: Array<() => Promise<void>>
const open = jest.fn(async (p: VtiPersona): Promise<ListenerSession> => {
  log.push(`open ${p.did}`)
  return {
    start: async () => void log.push(`listening ${p.did}`),
    stop: async () => void log.push(`stopped ${p.did}`),
    checkAlive: () => undefined,
  }
})
const start = (personas: VtiPersona[], claims: unknown) => {
  const stop = startIdentityListeners({ config: { logger: {} } } as never, {
    open,
    personas: async () => personas,
    intervalMs: 3_600_000,
    claims: claims as never,
  })
  stops.push(stop)
  return stop
}

/** The agent: each claim answered when `answer` says, logged as it is asked and as it is answered. */
function agentClaims(answer: (t: ClaimTarget) => Promise<CollectionClaimOutcome>) {
  const claims = new CollectionClaims()
  const claim = jest.fn(async (t: ClaimTarget) => {
    log.push(`claim ${t.did}`)
    const outcome = await answer(t)
    log.push(`claimed ${t.did}`)
    return outcome
  })
  const release = jest.fn(async (t: ClaimTarget) => {
    log.push(`release ${t.did}`)
    return { kind: 'released' as const, identifier: t.did }
  })
  claims.start({ claim, release })
  started.push(claims)
  return { claims, claim, release }
}
/** Every set of claims a test started, stopped after it: their renewal timers would outlive it. */
const started: CollectionClaims[] = []
const grant = (t: ClaimTarget): CollectionClaimOutcome => ({
  kind: 'granted',
  identifier: t.did,
  endsAt: new Date(Date.now() + 86_400_000).toISOString(),
  renewed: false,
})

beforeEach(() => {
  log = []
  stops = []
  open.mockClear()
  mockGuards.clear()
  mockAgentState.unlinking = false
})
/** Set by a test on jest's clock: stopping waits on deadlines that only that clock moves. */
let fake = false
const useFakeClock = () => {
  fake = true
  jest.useFakeTimers()
}
afterEach(async () => {
  const stopping = Promise.all(stops.map((stop) => stop()))
  if (fake) await jest.advanceTimersByTimeAsync(60_000)
  await stopping
  started.splice(0).forEach((claims) => claims.stop())
  fake = false
  jest.useRealTimers()
})

describe('a listener claims its identity before it opens', () => {
  it('at boot, every identity of the linked agent: each claim answered before that identity’s listener opens', async () => {
    const a = persona('a')
    const b = persona('b')
    const answers = new Map<string, () => void>()
    const { claims } = agentClaims((t) => new Promise((resolve) => answers.set(t.did, () => resolve(grant(t)))))
    start([a, b], claims)
    await flush()
    // Both asked; nothing opened while the agent has not answered.
    expect(log).toEqual([`claim ${a.did}`, `claim ${b.did}`])
    expect(open).not.toHaveBeenCalled()
    answers.get(b.did)!()
    await flush()
    expect(log.slice(2)).toEqual([`claimed ${b.did}`, `open ${b.did}`, `listening ${b.did}`])
    answers.get(a.did)!()
    await flush()
    for (const p of [a, b]) expect(log.indexOf(`claimed ${p.did}`)).toBeLessThan(log.indexOf(`open ${p.did}`))
  })

  it('an agent that does not answer: the listener opens anyway once the wait is over, and the claim goes on', async () => {
    useFakeClock()
    const a = persona('a')
    const { claims } = agentClaims(() => new Promise<never>(() => undefined))
    start([a], claims)
    await jest.advanceTimersByTimeAsync(9_999)
    expect(open).not.toHaveBeenCalled()
    await jest.advanceTimersByTimeAsync(1)
    expect(log).toEqual([`claim ${a.did}`, `open ${a.did}`, `listening ${a.did}`])
  })

  it('CONTROL: without claims a listener opens at once, as before', async () => {
    const a = persona('a')
    start([a], undefined)
    await flush()
    expect(log).toEqual([`open ${a.did}`, `listening ${a.did}`])
  })
})

describe('a claim that ends', () => {
  it('unrenewed: its listener closes before the end less the skew, and claims again before it reopens', async () => {
    useFakeClock()
    const a = persona('a')
    let asked = 0
    let renewals = 0
    // The first claim is granted; every one after it goes unanswered (the agent unreachable).
    const { claims } = agentClaims(async (t) => {
      if (++asked === 1) return grant(t)
      renewals++
      throw new Error('agentUnreachable')
    })
    start([a], claims)
    await jest.advanceTimersByTimeAsync(0)
    expect(log).toEqual([`claim ${a.did}`, `claimed ${a.did}`, `open ${a.did}`, `listening ${a.did}`])
    log.length = 0
    // Renewals fail from half-time on. A moment before the end less the skew the listener still listens.
    await jest.advanceTimersByTimeAsync(86_400_000 - CLAIM_SKEW_MS - 1)
    expect(renewals).toBeGreaterThan(1)
    expect(log).not.toContain(`stopped ${a.did}`)
    // At it, the listener stops; it claims again (unanswered: the agent is still unreachable), and only then reopens.
    log.length = 0
    await jest.advanceTimersByTimeAsync(1)
    // The agent's refusal comes at once, so the listener reopens without a claim, as before: after asking, never before.
    expect(log).toEqual([`stopped ${a.did}`, `claim ${a.did}`, `open ${a.did}`, `listening ${a.did}`])
  })

  it('released (its identity deleted): its listener closes first, then the release goes', async () => {
    const a = persona('a')
    const listed = [a]
    const { claims, release } = agentClaims(async (t) => grant(t))
    const stopIt = startIdentityListeners({ config: { logger: {} } } as never, {
      open,
      personas: async () => [...listed],
      intervalMs: 3_600_000,
      claims,
    })
    stops.push(stopIt)
    await flush()
    listed.length = 0
    await claims.forgotten(a)
    await flush()
    expect(release).toHaveBeenCalledTimes(1)
    expect(log.indexOf(`stopped ${a.did}`)).toBeLessThan(log.indexOf(`release ${a.did}`))
    // Not reopened: the identity is gone.
    expect(log.filter((l) => l === `open ${a.did}`)).toHaveLength(1)
  })
})

describe('an agent being unlinked', () => {
  it('nothing listens as its identities while the unlink runs', async () => {
    const a = persona('a')
    mockAgentState.unlinking = true
    start([a], agentClaims(async (t) => grant(t)).claims)
    await flush()
    expect(open).not.toHaveBeenCalled()
  })
})
