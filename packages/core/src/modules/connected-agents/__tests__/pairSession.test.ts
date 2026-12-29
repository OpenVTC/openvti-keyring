/**
 * The phone's D63 pairing session (pairClaim/session.ts), one case for each "Test:" line of bam-5 that the phone's
 * half answers, with a fake channel and a fake clock; and the session held to the shared vectors' own verdicts.
 */
import { readFileSync } from 'fs'
import { join } from 'path'

import { DidKey } from '@credo-ts/core'

import {
  PAIR_TYPE,
  readVerdict,
  type PairLink,
  type SignedPairDocument,
  type VerdictReading,
} from '../pairClaim/messages'
import {
  ANSWER_WAIT_MS,
  APPROVE_MIN_LEFT_MS,
  PairSession,
  RESEND_AFTER_MS,
  type PairChannel,
  type PairSessionDeps,
} from '../pairClaim/session'

const read = <T>(name: string): T => JSON.parse(readFileSync(join(__dirname, '..', 'vectors', name), 'utf8')) as T

const LINK: PairLink = {
  requestId: 'Q7m2X9k4Lr8Vd1nT3pW6sA',
  agentDid: 'did:key:z6MkAgent',
  mediatorHost: 'mb.example',
}
const K_P = 'did:key:z6MkPhone'
const IDENTITY = { vtaDid: 'did:webvh:QmVtaScid:vta.example.org', granterDid: 'did:key:z6MkGranter' }

/** A channel that records what was sent and lets the test deliver bodies. */
function fakeChannel(opened: 'open' | 'refused' | 'unreachable' = 'open') {
  const sent: SignedPairDocument[] = []
  let handler: ((body: unknown) => void) | undefined
  const channel: PairChannel & { closed: boolean } = {
    closed: false,
    open: jest.fn(async () => opened),
    send: jest.fn(async (doc: SignedPairDocument) => {
      sent.push(doc)
      return 'sent' as const
    }),
    onMessage: (h) => {
      handler = h
      return () => {
        handler = undefined
      }
    },
    close: jest.fn(async () => {
      channel.closed = true
    }),
  }
  return { channel, sent, deliver: (body: unknown) => handler?.(body) }
}

/** Fake readings: the "verdict" body is the reading itself, so each test says exactly what the phone reads. */
const fakeRead = jest.fn(async (_agent: unknown, body: unknown) => body as VerdictReading)

let counter = 0
const fakeSign = jest.fn(
  async (_agent: unknown, type: string, issuer: string, link: PairLink, payload: Record<string, unknown>) =>
    ({
      type,
      id: `urn:uuid:${++counter}`,
      issuer,
      recipient: link.agentDid,
      issuedAt: '2026-12-04T12:00:00Z',
      payload,
      proof: {},
    }) as SignedPairDocument
)

function makeSession(opened: 'open' | 'refused' | 'unreachable' = 'open', overrides: Partial<PairSessionDeps> = {}) {
  const fake = fakeChannel(opened)
  const recordWrongNumber = jest.fn(async () => undefined)
  let now = 1_000_000
  const deps: PairSessionDeps = {
    agent: {} as never,
    channelFor: jest.fn(() => fake.channel),
    phoneIdentity: async () => IDENTITY,
    recordWrongNumber,
    makePairingKey: async () => K_P,
    sign: fakeSign as never,
    read: fakeRead as never,
    now: () => now,
    ...overrides,
  }
  const session = new PairSession(deps, LINK)
  const advance = async (ms: number) => {
    now += ms
    await jest.advanceTimersByTimeAsync(ms)
  }
  const deliver = async (reading: VerdictReading) => {
    fake.deliver(reading)
    await jest.advanceTimersByTimeAsync(0)
  }
  return { session, ...fake, recordWrongNumber, advance, deliver, deps }
}

/** A session that has had `waiting` and is on the number screen. */
async function onNumberScreen(overrides: Partial<PairSessionDeps> = {}) {
  const s = makeSession('open', overrides)
  await s.session.start()
  await s.deliver({ kind: 'waiting' })
  expect(s.session.state.phase).toBe('awaitingNumber')
  return s
}

beforeEach(() => {
  jest.useFakeTimers()
  fakeRead.mockClear()
  fakeSign.mockClear()
})
afterEach(() => {
  jest.useRealTimers()
})

describe('R4: K_p signs in on the link mediator before the claim', () => {
  it('signs in on the link host, then sends the claim', async () => {
    const s = makeSession()
    await s.session.start()
    expect(s.deps.channelFor).toHaveBeenCalledWith(K_P, 'mb.example')
    expect(s.channel.open).toHaveBeenCalledTimes(1)
    expect(s.sent).toHaveLength(1)
    expect(s.sent[0].type).toBe(PAIR_TYPE.claim)
    expect(s.sent[0].payload).toEqual({
      version: '1.0',
      requestId: LINK.requestId,
      claimant: K_P,
      replyMediator: 'mb.example',
    })
    expect(s.session.state.phase).toBe('claiming')
  })

  it('a mediator that refuses: "doesn\'t let {{appName}} connect", and no claim is sent', async () => {
    const s = makeSession('refused')
    await s.session.start()
    expect(s.session.state).toEqual({ phase: 'ended', end: 'mediatorRefused' })
    expect(s.sent).toHaveLength(0)
    expect(s.channel.closed).toBe(true)
  })

  it("a mediator that can't be reached: 33's line, and no claim is sent", async () => {
    const s = makeSession('unreachable')
    await s.session.start()
    expect(s.session.state).toEqual({ phase: 'ended', end: 'unreachable' })
    expect(s.sent).toHaveLength(0)
  })

  it('a pairing key that cannot be made ends the pairing ("Could not pair"), with nothing opened or sent', async () => {
    const s = makeSession('open', { makePairingKey: async () => Promise.reject(new Error('no key')) })
    await s.session.start()
    expect(s.session.state).toEqual({ phase: 'ended', end: 'couldNotPair' })
    expect(s.channel.open).not.toHaveBeenCalled()
    expect(s.sent).toHaveLength(0)
  })

  it('an open that throws is unreachable, not refused', async () => {
    const s = makeSession()
    ;(s.channel.open as jest.Mock).mockRejectedValueOnce(new Error('socket closed'))
    await s.session.start()
    expect(s.session.state).toEqual({ phase: 'ended', end: 'unreachable' })
  })
})

describe('R1: every claim is answered', () => {
  it('waiting: the number screen', async () => {
    await onNumberScreen()
  })

  it('a repeated waiting changes nothing', async () => {
    const s = await onNumberScreen()
    await s.deliver({ kind: 'waiting' })
    expect(s.session.state.phase).toBe('awaitingNumber')
  })

  it('refused claimed: "This code was already used", and the lockout does not count it', async () => {
    const s = makeSession()
    await s.session.start()
    await s.deliver({ kind: 'refused', code: 'claimed' })
    expect(s.session.state).toEqual({ phase: 'ended', end: 'claimed' })
    expect(s.recordWrongNumber).not.toHaveBeenCalled()
  })

  it('CONTROL: nothing is acted on before the claim was sent', async () => {
    let release: (v: 'open') => void = () => undefined
    const s = makeSession()
    ;(s.channel.open as jest.Mock).mockImplementationOnce(() => new Promise((r) => (release = r)))
    const started = s.session.start()
    await jest.advanceTimersByTimeAsync(0)
    await s.deliver({ kind: 'waiting' })
    expect(s.session.state.phase).toBe('signingIn')
    release('open')
    await started
    expect(s.session.state.phase).toBe('claiming')
  })
})

describe('R3 and R2: the waits, and the identical resend', () => {
  it('no answer: the identical claim again at 10 s, and "Couldn\'t reach your terminal" at 20 s', async () => {
    const s = makeSession()
    await s.session.start()
    await s.advance(RESEND_AFTER_MS - 1)
    expect(s.sent).toHaveLength(1)
    await s.advance(1)
    expect(s.sent).toHaveLength(2)
    expect(s.sent[1]).toBe(s.sent[0])
    await s.advance(ANSWER_WAIT_MS - RESEND_AFTER_MS - 1)
    expect(s.session.state.phase).toBe('claiming')
    await s.advance(1)
    expect(s.session.state).toEqual({ phase: 'ended', end: 'unreachable' })
    expect(s.sent).toHaveLength(2)
    expect(fakeSign).toHaveBeenCalledTimes(1)
  })

  it('CONTROL: an answer in time ends the wait; the number screen does not time out', async () => {
    const s = await onNumberScreen()
    await s.advance(ANSWER_WAIT_MS * 10)
    expect(s.session.state.phase).toBe('awaitingNumber')
    expect(s.sent).toHaveLength(1)
  })

  it('the number is resent identical at 10 s, never rebuilt and never another number', async () => {
    const s = await onNumberScreen()
    expect(await s.session.submitNumber('004217')).toBe(true)
    await s.advance(RESEND_AFTER_MS)
    expect(s.sent).toHaveLength(3)
    expect(s.sent[2]).toBe(s.sent[1])
    expect(await s.session.submitNumber('111111')).toBe(false)
    await s.advance(ANSWER_WAIT_MS - RESEND_AFTER_MS)
    expect(s.session.state).toEqual({ phase: 'ended', end: 'unreachable' })
    expect(s.sent.filter((d) => d.type === PAIR_TYPE.number)).toHaveLength(2)
  })

  it("the countdown is the agent's grace from receipt: 210 s whatever this phone's clock reads", async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.advance(3_000)
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    const state = s.session.state
    expect(state.phase).toBe('proceed')
    expect(s.session.approveTimeLeft()).toBe(210_000)
    await s.advance(200_000 - 1)
    expect(s.session.approveTimeLeft()).toBe(10_001)
  })

  it('a resent proceed does not restart the countdown', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    await s.advance(60_000)
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    expect(s.session.approveTimeLeft()).toBe(150_000)
  })

  it('under 10 s left: "too late", and Approve gets no time', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'proceed', remainingMs: 30_000 })
    await s.advance(30_000 - APPROVE_MIN_LEFT_MS + 1)
    expect(s.session.approveTimeLeft()).toBeUndefined()
    expect(s.session.state).toEqual({ phase: 'ended', end: 'tooLate' })
  })

  it('CONTROL: exactly 10 s left still approves', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'proceed', remainingMs: 30_000 })
    await s.advance(30_000 - APPROVE_MIN_LEFT_MS)
    expect(s.session.approveTimeLeft()).toBe(APPROVE_MIN_LEFT_MS)
  })
})

describe('R8: the number is six digits, or it is not sent', () => {
  it.each([
    ['004 217', '004217'],
    ['004-217', '004217'],
    ['004217', '004217'],
  ])('%s is sent as %s, with the VTA and administrator as stored (R5)', async (typed, wire) => {
    const s = await onNumberScreen()
    expect(await s.session.submitNumber(typed)).toBe(true)
    expect(s.sent[1].type).toBe(PAIR_TYPE.number)
    expect(s.sent[1].payload).toEqual({
      version: '1.0',
      requestId: LINK.requestId,
      agentDid: LINK.agentDid,
      claimant: K_P,
      number: wire,
      vtaDid: IDENTITY.vtaDid,
      granterDid: IDENTITY.granterDid,
    })
    expect(s.session.state.phase).toBe('numberSent')
  })

  it.each(['4217', '00421', '00421a', '0042170', ''])('%p is not sent, and the screen stays', async (typed) => {
    const s = await onNumberScreen()
    expect(await s.session.submitNumber(typed)).toBe(false)
    expect(s.sent).toHaveLength(1)
    expect(s.session.state.phase).toBe('awaitingNumber')
  })

  it('a number before waiting is not sent', async () => {
    const s = makeSession()
    await s.session.start()
    expect(await s.session.submitNumber('004217')).toBe(false)
    expect(s.sent).toHaveLength(1)
  })
})

describe('R9: a verdict is acted on only where it is expected', () => {
  it('a proceed before the number was sent is ignored', async () => {
    const s = await onNumberScreen()
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    expect(s.session.state.phase).toBe('awaitingNumber')
  })

  it('a verdict from another key, request or recipient does nothing, and the wait goes on', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    for (const why of ['issuer', 'request', 'recipient', 'proof', 'schema'] as const)
      await s.deliver({ kind: 'ignore', why })
    expect(s.session.state.phase).toBe('numberSent')
    await s.advance(ANSWER_WAIT_MS)
    expect(s.session.state).toEqual({ phase: 'ended', end: 'unreachable' })
  })

  it('the first refused wins; a later proceed is ignored', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'refused', code: 'expired' })
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    expect(s.session.state).toEqual({ phase: 'ended', end: 'expired' })
  })

  it('the first proceed wins; a later refused is ignored', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    await s.deliver({ kind: 'refused', code: 'numberMismatch' })
    expect(s.session.state.phase).toBe('proceed')
    expect(s.recordWrongNumber).not.toHaveBeenCalled()
  })

  it('a reading that throws is ignored', async () => {
    const read = async (_agent: unknown, body: unknown) => {
      if (body === 'unreadable') throw new Error('bad')
      return body as VerdictReading
    }
    const s = await onNumberScreen({ read: read as never })
    await s.session.submitNumber('004217')
    s.deliver('unreadable' as never)
    await jest.advanceTimersByTimeAsync(0)
    expect(s.session.state.phase).toBe('numberSent')
    await s.deliver({ kind: 'proceed', remainingMs: 210_000 })
    expect(s.session.state.phase).toBe('proceed')
  })
})

describe('R6: a verdict this phone cannot read', () => {
  it('"Could not pair. Try again." and nothing is retried', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'unknown' })
    expect(s.session.state).toEqual({ phase: 'ended', end: 'couldNotPair' })
    await s.advance(ANSWER_WAIT_MS)
    expect(s.sent).toHaveLength(2)
  })
})

describe('R12: the lockout counts a numberMismatch, and nothing else', () => {
  it('a wrong number: one count, and the pairing ends', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'refused', code: 'numberMismatch' })
    expect(s.recordWrongNumber).toHaveBeenCalledTimes(1)
    expect(s.session.state).toEqual({ phase: 'ended', end: 'numberMismatch' })
  })

  it.each(['expired', 'claimed', 'pinMismatch'] as const)('%s: no count', async (code) => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'refused', code })
    expect(s.recordWrongNumber).not.toHaveBeenCalled()
    expect(s.session.state).toEqual({ phase: 'ended', end: code })
  })

  it('pinMismatch names nothing: the end carries only its code', async () => {
    const s = await onNumberScreen()
    await s.session.submitNumber('004217')
    await s.deliver({ kind: 'refused', code: 'pinMismatch' })
    expect(Object.keys(s.session.state)).toEqual(['phase', 'end'])
  })

  it('a numberMismatch before any number was sent is not counted', async () => {
    const s = await onNumberScreen()
    await s.deliver({ kind: 'refused', code: 'numberMismatch' })
    expect(s.recordWrongNumber).not.toHaveBeenCalled()
    expect(s.session.state.phase).toBe('awaitingNumber')
  })

  it('a cancel is not a wrong number, and sends nothing', async () => {
    const s = await onNumberScreen()
    await s.session.cancel()
    expect(s.session.state).toEqual({ phase: 'ended', end: 'cancelled' })
    expect(s.recordWrongNumber).not.toHaveBeenCalled()
    expect(s.sent).toHaveLength(1)
    expect(s.channel.closed).toBe(true)
  })
})

describe("the session reads the vectors' own verdicts (vectors/pairing.json)", () => {
  interface Case {
    name: string
    receiver: { did: string }
    document: { type: string; payload: Record<string, unknown> }
  }
  const pairing = read<{ link: { _id: string; _from: string; _m: string }; valid: Case[]; refuse: Case[] }>(
    'pairing.json'
  )
  const verifier = { dids: { resolveDidDocument: async (did: string) => DidKey.fromDid(did).didDocument } } as never
  const link: PairLink = { requestId: pairing.link._id, agentDid: pairing.link._from, mediatorHost: pairing.link._m }
  const verdict = (name: string) => pairing.valid.find((c) => c.name === name)!
  const claimant = verdict('verdict waiting').receiver.did

  function vectorSession() {
    const fake = fakeChannel()
    const recordWrongNumber = jest.fn(async () => undefined)
    const session = new PairSession(
      {
        agent: verifier,
        channelFor: () => fake.channel,
        phoneIdentity: async () => IDENTITY,
        recordWrongNumber,
        makePairingKey: async () => claimant,
        sign: fakeSign as never,
        read: readVerdict,
      },
      link
    )
    return { session, fake, recordWrongNumber }
  }

  it('waiting, then proceed with 210 s, then Approve has 210 s', async () => {
    jest.useRealTimers()
    const s = vectorSession()
    await s.session.start()
    s.fake.deliver(verdict('verdict waiting').document)
    await waitFor(() => s.session.state.phase === 'awaitingNumber')
    await s.session.submitNumber('004217')
    s.fake.deliver(verdict('verdict proceed, with graceEndsAt').document)
    await waitFor(() => s.session.state.phase === 'proceed')
    const left = s.session.approveTimeLeft()!
    expect(left).toBeGreaterThan(209_000)
    expect(left).toBeLessThanOrEqual(210_000)
    await s.session.close()
  })

  it('a refused numberMismatch from the vectors counts once', async () => {
    jest.useRealTimers()
    const s = vectorSession()
    await s.session.start()
    s.fake.deliver(verdict('verdict waiting').document)
    await waitFor(() => s.session.state.phase === 'awaitingNumber')
    await s.session.submitNumber('004217')
    s.fake.deliver(verdict('verdict refused: numberMismatch').document)
    await waitFor(() => s.session.state.phase === 'ended')
    expect(s.session.state).toEqual({ phase: 'ended', end: 'numberMismatch' })
    expect(s.recordWrongNumber).toHaveBeenCalledTimes(1)
  })

  it("CONTROL: the vectors' waiting, sent to another pairing key, is ignored", async () => {
    jest.useRealTimers()
    const fake = fakeChannel()
    const session = new PairSession(
      {
        agent: verifier,
        channelFor: () => fake.channel,
        phoneIdentity: async () => IDENTITY,
        recordWrongNumber: async () => undefined,
        makePairingKey: async () => 'did:key:z6MkSomeoneElse',
        sign: fakeSign as never,
        read: readVerdict,
      },
      link
    )
    await session.start()
    fake.deliver(verdict('verdict waiting').document)
    await new Promise((r) => setTimeout(r, 200))
    expect(session.state.phase).toBe('claiming')
    await session.close()
  })
})

async function waitFor(done: () => boolean, ms = 3_000): Promise<void> {
  const until = Date.now() + ms
  while (!done()) {
    if (Date.now() > until) throw new Error('timed out')
    await new Promise((r) => setTimeout(r, 10))
  }
}
