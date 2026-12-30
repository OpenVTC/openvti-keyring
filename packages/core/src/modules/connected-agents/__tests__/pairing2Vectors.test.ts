/**
 * The pairing 2.0 test values (`vectors/pairing-2.json`) hold together: every proof, the commitment, the number and the
 * members of each message.
 */
import { readFileSync } from 'fs'
import { join } from 'path'

import { DidKey, TypedArrayEncoder } from '@credo-ts/core'
import { ed25519 } from '@noble/curves/ed25519.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { utf8ToBytes } from '@noble/hashes/utils.js'

import { verifyDocumentProof } from '../../trust-tasks/documentProof'

interface Doc extends Record<string, unknown> {
  type: string
  issuer: string
  payload: Record<string, unknown>
}

const vectors = JSON.parse(readFileSync(join(__dirname, '..', 'vectors', 'pairing-2.json'), 'utf8')) as {
  codes: { accept: { link: string; bytes: number }[]; refuse: { link: string; reason: string }[] }
  numbers: Record<
    'code' | 'requestId' | 'programKey' | 'claimant' | 'value' | 'share' | 'commitment' | 'number',
    string
  >[]
  attempts: {
    name: string
    side: 'program' | 'phone'
    /** The program's share, where the program is the side described. */
    answer?: Doc
    steps: { after: number; document: Doc; expect: 'share' | 'value' | 'number' | 'same' | 'ends' | 'refused' }[]
  }[]
  outcomes: { name: string; request: Doc; approved: Doc; expect: 'accept' | 'refuse'; reason?: string }[]
  messages: { valid: Record<string, Doc>; refuse: Record<string, { name: string; document: Doc; reason: string }[]> }
}

/** Resolves any did:key locally: all a proof check needs. */
const verifier = { dids: { resolveDidDocument: async (did: string) => DidKey.fromDid(did).didDocument } } as never
const proofHolds = (doc: Doc) => verifyDocumentProof(verifier, doc, doc.issuer, { proofPurpose: 'assertionMethod' })

const digest = (parts: string[]) => sha256(utf8ToBytes(JSON.stringify(parts)))

const COMMON = ['version', 'requestId', 'claimant']
const MEMBERS: Record<string, string[]> = {
  claim: ['replyMediator', 'commitment'],
  share: ['commitment', 'share'],
  open: ['value'],
  matched: ['vtaDid', 'granterDid'],
  requestAgentChat: ['from', 'asks'],
  requestAgentRooms: ['from', 'asks'],
  requestAgentBoth: ['from', 'asks'],
  requestAgentBothOtherOrder: ['from', 'asks'],
  requestAgentBothRoomsFirstKey: ['from', 'asks'],
  requestAppRooms: ['from', 'asks'],
  approvedChat: ['grants'],
  approvedRooms: ['grants'],
  approvedBoth: ['grants'],
}

// The commitment and the number: the only test that says what goes into them.
it.each(vectors.numbers.map((n) => [n.code, n] as const))('the commitment and number of %s', (_code, n) => {
  const committed = digest(['keyring/agent/pairing-commitment/2', n.requestId, n.programKey, n.claimant, n.value])
  expect(TypedArrayEncoder.toBase64Url(committed)).toBe(n.commitment)
  const bytes = digest([
    'keyring/agent/pairing-number/2',
    n.code,
    n.programKey,
    n.claimant,
    n.requestId,
    n.value,
    n.share,
  ])
  const number = bytes.slice(0, 8).reduce((total, byte) => (total * 256 + byte) % 1_000_000, 0)
  expect(String(number).padStart(6, '0')).toBe(n.number)
})

it('each code has the size the file says, and an accepted one is within 251 bytes', () => {
  for (const { link, bytes } of vectors.codes.accept) {
    expect(utf8ToBytes(link)).toHaveLength(bytes)
    expect(bytes).toBeLessThanOrEqual(251)
  }
})

it.each(Object.entries(vectors.messages.valid))('%s is signed and has exactly its members', async (kind, doc) => {
  expect(doc.type).toMatch(/^keyring\/agent\/pair-[a-z]+\/2\.0$/)
  expect(doc.payload.version).toBe('2.0')
  expect(Object.keys(doc.payload).sort()).toEqual([...COMMON, ...MEMBERS[kind]].sort())
  expect(await proofHolds(doc)).toBe(true)
})

describe('each refused message has one defect', () => {
  const cases = Object.entries(vectors.messages.refuse).flatMap(([kind, list]) =>
    list.map((c) => [`${kind}: ${c.name}`, c] as const)
  )

  it.each(cases)('%s', async (_name, c) => {
    // Only a case refused for its proof may carry one that does not verify.
    expect(await proofHolds(c.document)).toBe(c.reason !== 'proof')
  })
})

describe('what is asked for and what is given', () => {
  const GRANT: Record<string, string[]> = {
    'chat-memories': ['type', 'until'],
    rooms: ['person', 'rooms', 'type', 'until'],
  }
  const typesOf = (list: unknown) => (list as { type: string }[]).map(({ type }) => type)
  const { valid } = vectors.messages

  it('every combination there is, each ask with a key of its own', () => {
    const requests = Object.values(valid).filter((d) => d.type.includes('/pair-request/'))
    expect(requests.map(({ payload }) => [payload.from, ...typesOf(payload.asks)].join(' ')).sort()).toEqual([
      'agent chat-memories',
      'agent chat-memories rooms',
      'agent chat-memories rooms',
      'agent rooms',
      'agent rooms chat-memories',
      'app rooms',
    ])
    for (const { payload, issuer } of requests) {
      const asks = payload.asks as { type: string; key: string }[]
      for (const ask of asks)
        expect(Object.keys(ask).sort()).toEqual(ask.key === issuer ? ['key', 'type'] : ['key', 'signature', 'type'])
      expect(new Set(asks.map(({ key }) => key)).size).toBe(asks.length)
      expect(asks.filter(({ key }) => key === issuer)).toHaveLength(1)
    }
  })

  // The only test that says what a second key signs.
  it('a second key signs the request, the keys of both sides, itself and its part', () => {
    const signed = Object.values(valid).flatMap(({ issuer, payload }) =>
      ((payload.asks ?? []) as { type: string; key: string; signature?: string }[])
        .filter(({ key }) => key !== issuer)
        .map((ask) => ({ ...ask, request: [payload.requestId, issuer, payload.claimant] }))
    )
    expect(new Set(signed.map(({ type }) => type))).toEqual(new Set(['rooms', 'chat-memories']))
    for (const { type, key, signature, request } of signed) {
      const text = JSON.stringify(['keyring/agent/pairing-second-key/2', ...request, key, type])
      const pub = DidKey.fromDid(key).publicJwk.publicKey as { publicKey: Uint8Array }
      expect(
        ed25519.verify(TypedArrayEncoder.fromBase64Url(signature as string), utf8ToBytes(text), pub.publicKey)
      ).toBe(true)
    }
  })

  it('every grant has an end', () => {
    for (const { payload } of Object.values(valid).filter((d) => d.type.includes('/pair-approved/')))
      for (const grant of payload.grants as { type: string; until: string }[]) {
        expect(Object.keys(grant).sort()).toEqual(GRANT[grant.type])
        expect(Date.parse(grant.until)).toBeGreaterThan(0)
      }
  })

  it.each(vectors.outcomes.map((o) => [o.name, o] as const))('%s', async (_name, o) => {
    expect(await proofHolds(o.request)).toBe(true)
    expect(await proofHolds(o.approved)).toBe(true)
    const asked = typesOf(o.request.payload.asks)
    const within = typesOf(o.approved.payload.grants).every((type) => asked.includes(type))
    expect(o.expect).toBe(within ? 'accept' : 'refuse')
    expect(o.reason).toBe(within ? undefined : 'kind')
  })
})

describe('one code, one attempt', () => {
  it('the vectors hold every way to end a code, on both sides', () => {
    expect(vectors.attempts.map((a) => `${a.side}: ${a.name}`)).toEqual(
      expect.arrayContaining([
        'program: a silent attempt uses up the code',
        'program: a second phone ends the code',
        'program: a second value ends the code',
        'program: a value that does not fit ends the code',
        'program: a message nobody signed changes nothing',
        'phone: a second share ends the code',
        'phone: a share nobody signed changes nothing',
      ])
    )
  })

  it.each(vectors.attempts.map((a) => [a.name, a] as const))('%s', async (_name, { side, answer, steps }) => {
    expect(answer !== undefined).toBe(side === 'program')
    if (answer) expect(await proofHolds(answer)).toBe(true)
    const taken: string[] = []
    let over = false
    for (const step of steps) {
      const text = JSON.stringify(step.document)
      const signed = await proofHolds(step.document)
      // Nothing after the end is answered, and what changes nothing before it is only what nobody signed.
      if (over) expect(step.expect).toBe('refused')
      else if (step.expect === 'refused') expect(signed && step.after < 20).toBe(false)
      else if (step.expect === 'same') expect(taken).toContain(text)
      else {
        expect(signed).toBe(true)
        expect(taken).not.toContain(text)
        taken.push(text)
      }
      over ||= step.expect === 'ends' || step.after >= 20
    }
  })
})
