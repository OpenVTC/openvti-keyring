/**
 * The app's channel for D63 pairing (pairClaim/channel.ts): the mediator named as the agent names it, `K_p` signed in
 * with both forwarded flags on (bam-5 R4), and each message carried as the chat's documents are.
 */
import type { DidCommV2PlaintextMessage } from '@credo-ts/didcomm'

import { MediatorRefusalError } from '../chat/carrier'
import {
  type DidLogRead,
  fetchDidLog,
  mediatorPairChannel,
  pairMediatorDid,
  webvhDidFromLog,
  type PairMediatorSession,
} from '../pairClaim/channel'
import type { SignedPairDocument } from '../pairClaim/messages'

const HOST = 'mb.example'
const K_P = 'did:key:z6MkPhone'
const K_T = 'did:key:z6MkAgent'
const logEntry = (id: string) => JSON.stringify({ versionId: '1-Qm', state: { id } })

describe('the mediator is named as the agent names it', () => {
  it("the host's own did:webvh, from the last entry of its log", () => {
    const log = [logEntry('did:webvh:QmOld:mb.example'), logEntry('did:webvh:QmNew:mb.example'), ''].join('\n')
    expect(webvhDidFromLog(HOST, log)).toBe('did:webvh:QmNew:mb.example')
  })

  it.each([
    ['another host', logEntry('did:webvh:Qm:other.example')],
    ['a DID served below the host', logEntry('did:webvh:Qm:mb.example:users:x')],
    ['an empty SCID', logEntry('did:webvh::mb.example')],
    ['a did:web', logEntry('did:web:mb.example')],
    ['no state', JSON.stringify({ versionId: '1' })],
    ['not JSON', 'not json'],
    ['nothing', ''],
  ])('%s: none', (_name, log) => {
    expect(webvhDidFromLog(HOST, log)).toBeUndefined()
  })

  it('did:web:<host> only for a mediator that publishes no did:webvh: a log naming none, or no log (404)', async () => {
    const ok = (text: string) => async (): Promise<DidLogRead> => ({ read: 'ok', text })
    expect(await pairMediatorDid(HOST, ok(logEntry('did:webvh:Qm:mb.example')))).toBe('did:webvh:Qm:mb.example')
    expect(await pairMediatorDid(HOST, ok(logEntry('did:web:mb.example')))).toBe('did:web:mb.example')
    expect(await pairMediatorDid(HOST, async () => ({ read: 'none' }))).toBe('did:web:mb.example')
  })

  it('a log that could not be read is no DID at all, never a guess of did:web', async () => {
    expect(await pairMediatorDid(HOST, async () => ({ read: 'failed' }))).toBeUndefined()
    expect(await pairMediatorDid(HOST, async () => Promise.reject(new Error('offline')))).toBeUndefined()
  })

  describe('reading the log', () => {
    const realFetch = global.fetch
    afterEach(() => {
      global.fetch = realFetch
    })
    // As a phone's fetch answers: from the address asked for.
    const answer = (status: number, text = '') =>
      jest.fn(async (url: string) => ({
        ok: status >= 200 && status < 300,
        status,
        url,
        text: async () => text,
      })) as never

    it.each([
      ['200, with its text', answer(200, 'line'), { read: 'ok', text: 'line' }],
      ['404: no log published', answer(404), { read: 'none' }],
      ['500: failed', answer(500), { read: 'failed' }],
      [
        'a network error: failed',
        jest.fn(async () => Promise.reject(new Error('offline'))) as never,
        { read: 'failed' },
      ],
    ])('%s', async (_name, fetcher, expected) => {
      global.fetch = fetcher
      expect(await fetchDidLog(HOST)).toEqual(expected)
      expect((fetcher as jest.Mock).mock.calls[0][0]).toBe('https://mb.example/.well-known/did.jsonl')
    })
  })
})

/** The mailbox's addresses, as a mailbox publishes them: https and wss on its own host. */
const MB_ENDPOINTS = {
  authEndpoint: 'https://mb.example/mediator/v1/authenticate',
  wsEndpoint: 'wss://mb.example/mediator/v1/ws',
}

type Answer = { sendForwarded?: boolean; receiveForwarded?: boolean } | Error

function harness(
  answer: Answer,
  start: () => Promise<void> = async () => undefined,
  readLog: () => Promise<DidLogRead> = async () => ({ read: 'ok', text: logEntry('did:webvh:QmMb:mb.example') }),
  endpoints: { authEndpoint: string; wsEndpoint: string } = MB_ENDPOINTS
) {
  const asked: Record<string, unknown>[] = []
  const sent: { peer: string; plaintext: DidCommV2PlaintextMessage }[] = []
  let deliver: ((p: DidCommV2PlaintextMessage) => Promise<void>) | undefined
  const session: PairMediatorSession & { stopped: boolean } = {
    stopped: false,
    start: jest.fn(start),
    stop: jest.fn(async () => {
      session.stopped = true
    }),
    sendToSettled: jest.fn(async (peer: string, plaintext: DidCommV2PlaintextMessage) => {
      sent.push({ peer, plaintext })
      return { settled: 'fenced' }
    }),
    ask: jest.fn(async (doc: Record<string, unknown>) => {
      asked.push(doc)
      if (answer instanceof Error) throw answer
      return { body: { payload: { account: { acl: answer } } } } as unknown as DidCommV2PlaintextMessage
    }),
  }
  const resolveMediator = jest.fn(async () => ({ did: 'did:webvh:QmMb:mb.example', ...endpoints }) as never)
  const channel = mediatorPairChannel(
    { config: { logger: { info: jest.fn(), warn: jest.fn() } } } as never,
    K_P,
    HOST,
    {
      readDidLog: readLog,
      resolveMediator,
      allowLocalLabs: false,
      identityOf: async () => ({ did: K_P }) as never,
      makeSession: (_a, _i, _m, onMessage) => {
        deliver = onMessage
        return session
      },
      signForMediator: async (doc) => ({ ...doc, proof: { proofPurpose: 'authentication' } }),
      now: () => 1_733_313_600_000,
    }
  )
  return {
    channel,
    session,
    asked,
    sent,
    resolveMediator,
    readLog,
    deliver: (p: DidCommV2PlaintextMessage) => deliver?.(p),
  }
}

describe('R4: K_p signs in and switches on both forwarded flags', () => {
  it('open only when the answer shows both on, asked of the mediator named by its did:webvh', async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    expect(await h.channel.open()).toBe('open')
    expect(h.resolveMediator).toHaveBeenCalledWith(expect.anything(), 'did:webvh:QmMb:mb.example')
    expect(h.asked).toHaveLength(1)
    expect(h.asked[0]).toMatchObject({
      issuer: K_P,
      recipient: 'did:webvh:QmMb:mb.example',
      payload: { acl: { sendForwarded: true, receiveForwarded: true } },
    })
    expect((h.asked[0].payload as { did: string }).did).toMatch(/^[0-9a-f]{64}$/)
  })

  it.each([
    ['send only', { sendForwarded: true, receiveForwarded: false }],
    ['receive only', { sendForwarded: false, receiveForwarded: true }],
    ['neither', {}],
  ])('%s: refused', async (_name, acl) => {
    expect(await harness(acl).channel.open()).toBe('refused')
  })

  it("the mediator's refusal of the update: refused", async () => {
    const h = harness(new MediatorRefusalError('closed', 403, 'e.p.authorization.send_forwarded'))
    expect(await h.channel.open()).toBe('refused')
  })

  it('no answer to the update: unreachable', async () => {
    expect(await harness(new Error('socket closed')).channel.open()).toBe('unreachable')
  })

  it("a did.jsonl that can't be read: unreachable, with no sign-in tried and nothing asked", async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true }, undefined, async () => ({ read: 'failed' }))
    expect(await h.channel.open()).toBe('unreachable')
    expect(h.resolveMediator).not.toHaveBeenCalled()
    expect(h.session.start).not.toHaveBeenCalled()
    expect(h.asked).toHaveLength(0)
  })

  it('a sign-in that fails with no refusal: unreachable, and nothing is asked', async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true }, async () => {
      throw new Error('connect ECONNREFUSED')
    })
    expect(await h.channel.open()).toBe('unreachable')
    expect(h.asked).toHaveLength(0)
  })

  it('a sign-in the mediator refuses: refused', async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true }, async () => {
      throw new MediatorRefusalError('sign-up closed', 403)
    })
    expect(await h.channel.open()).toBe('refused')
  })
})

describe("the mailbox's addresses are checked before anything is sent", () => {
  it('CONTROL: https and wss on its own host: open', async () => {
    expect(await harness({ sendForwarded: true, receiveForwarded: true }).channel.open()).toBe('open')
  })

  it.each([
    ['another host', { ...MB_ENDPOINTS, wsEndpoint: 'wss://elsewhere.example/ws' }],
    ['plain http', { ...MB_ENDPOINTS, authEndpoint: 'http://mb.example/mediator/v1/authenticate' }],
    ['plain ws', { ...MB_ENDPOINTS, wsEndpoint: 'ws://mb.example/mediator/v1/ws' }],
    ['a private address', { ...MB_ENDPOINTS, authEndpoint: 'https://10.0.2.2/authenticate' }],
  ])('%s: unreachable, with no sign-in and nothing asked', async (_name, endpoints) => {
    const h = harness({ sendForwarded: true, receiveForwarded: true }, undefined, undefined, endpoints)
    expect(await h.channel.open()).toBe('unreachable')
    expect(h.session.start).not.toHaveBeenCalled()
    expect(h.asked).toHaveLength(0)
  })
})

describe("each message goes as the chat's documents do", () => {
  const doc: SignedPairDocument = {
    type: 'keyring/agent/pair-claim/1.0',
    id: 'urn:uuid:00000000-0000-4000-9000-000000000001',
    issuer: K_P,
    recipient: K_T,
    issuedAt: '2026-12-04T12:00:00Z',
    payload: { version: '1.0' },
    proof: { type: 'DataIntegrityProof' },
  }

  it("the DIDComm type is the document's, the body is the signed document, and the envelope id is its own", async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    await h.channel.open()
    expect(await h.channel.send(doc)).toBe('sent')
    expect(h.sent).toHaveLength(1)
    expect(h.sent[0].peer).toBe(K_T)
    expect(h.sent[0].plaintext).toMatchObject({ type: doc.type, from: K_P, to: [K_T], body: doc })
    expect(h.sent[0].plaintext.id).toMatch(/^urn:uuid:[0-9a-f-]{36}$/)
    expect(h.sent[0].plaintext.id).not.toBe(doc.id)
  })

  it('a resend: a fresh envelope id, and the same signed document, byte for byte, with its own id', async () => {
    const signed: SignedPairDocument = {
      ...doc,
      payload: { version: '1.0', requestId: 'Q7m2X9k4Lr8Vd1nT3pW6sA', claimant: K_P, replyMediator: 'mb.example' },
      proof: {
        type: 'DataIntegrityProof',
        cryptosuite: 'eddsa-jcs-2022',
        proofPurpose: 'assertionMethod',
        created: '2026-12-04T12:00:00Z',
        verificationMethod: `${K_P}#key`,
        proofValue: 'z3signature',
      },
    }
    const bytes = JSON.stringify(signed)
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    await h.channel.open()
    await h.channel.send(signed)
    await h.channel.send(signed)
    expect(h.sent).toHaveLength(2)
    expect(h.sent[0].plaintext.id).not.toBe(h.sent[1].plaintext.id)
    // The signed document is what the proof covers: each send carries it exactly as it was signed, members in order.
    expect(JSON.stringify(h.sent[0].plaintext.body)).toBe(bytes)
    expect(JSON.stringify(h.sent[1].plaintext.body)).toBe(bytes)
    expect((h.sent[1].plaintext.body as SignedPairDocument).id).toBe(signed.id)
    // The sender's own copy is not changed by a send.
    expect(JSON.stringify(signed)).toBe(bytes)
  })

  it("a reply threaded to the first send's envelope, after the resend went out, still reaches the handler", async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    const bodies: unknown[] = []
    h.channel.onMessage((body) => bodies.push(body))
    await h.channel.open()
    await h.channel.send(doc)
    await h.channel.send(doc)
    const verdict = { type: 'keyring/agent/pair-verdict/1.0', id: 'urn:uuid:v' }
    // CONTROL first: one with no thread at all.
    await h.deliver({ to: [K_P], body: verdict } as unknown as DidCommV2PlaintextMessage)
    await h.deliver({ to: [K_P], thid: h.sent[0].plaintext.id, body: verdict } as unknown as DidCommV2PlaintextMessage)
    expect(bodies).toEqual([verdict, verdict])
  })

  it('CONTROL: nothing is sent before the channel is open, or after it is closed', async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    expect(await h.channel.send(doc)).toBe('notSent')
    await h.channel.open()
    await h.channel.close()
    expect(await h.channel.send(doc)).toBe('notSent')
    expect(h.sent).toHaveLength(0)
    expect(h.session.stopped).toBe(true)
  })

  it('a send the mediator refuses is notSent', async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    await h.channel.open()
    ;(h.session.sendToSettled as jest.Mock).mockRejectedValueOnce(new Error('refused'))
    expect(await h.channel.send(doc)).toBe('notSent')
  })

  it("what arrives for K_p reaches the handler as its body; what is addressed elsewhere doesn't", async () => {
    const h = harness({ sendForwarded: true, receiveForwarded: true })
    const bodies: unknown[] = []
    h.channel.onMessage((body) => bodies.push(body))
    await h.channel.open()
    await h.deliver({ to: [K_P], body: { a: 1 } } as never)
    await h.deliver({ to: ['did:key:z6MkOther'], body: { b: 2 } } as never)
    expect(bodies).toEqual([{ a: 1 }])
  })
})
