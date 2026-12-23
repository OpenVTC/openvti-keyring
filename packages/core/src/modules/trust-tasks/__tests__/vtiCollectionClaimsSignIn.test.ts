/**
 * The shared session claims an identity before it signs in as it (VTI-NTF-083): `startCollectionClaims` puts a guard
 * on the real `vtiAgent`, which runs it before the socket opens. A sign-in as something that is not one of the phone's
 * identities claims nothing. A claim released, or one that ends unrenewed, closes the shared session when it is signed
 * in as that identity, before the release goes.
 *
 * Only the mediator's socket is faked, and the agent's answers (the claims' port).
 */
jest.mock('@bifold/trust-tasks', () => ({
  ...jest.requireActual('@bifold/trust-tasks'),
  tsp: { CODEC_FORMS_RELATIONSHIPS: true, peekRevision: () => ({ minor: 0 }) },
}))
jest.mock('@bifold/credo-tsp-adapter', () => ({}))
const mockLog: string[] = []
jest.mock('../module/VtiMediatorTransport', () => ({
  advertisedMediatorDid: jest.fn(async () => undefined),
  advertisedTspMediatorDid: jest.fn(async () => undefined),
  createVtiClientDid: jest.fn(async () => 'did:peer:client'),
  resolveVtiMediator: jest.fn(async (_a: unknown, did: string) => ({ did, wsEndpoint: `wss://${did}` })),
  resolveDidDocumentRetrying: jest.fn(),
  vtiClientIdentityFromDid: jest.fn(async (_a: unknown, did: string) => ({ did })),
  vtiClientIdentityFromPersona: jest.fn(async (_a: unknown, did: string) => ({ did })),
  VtiMediatorSession: class {
    private open = false
    private readonly did: string
    constructor(_agent: unknown, mockIdentity: { did: string }) {
      this.did = mockIdentity.did
    }
    get isOpen() {
      return this.open
    }
    async start() {
      mockLog.push(`socket open ${this.did}`)
      this.open = true
    }
    async stop() {
      if (this.open) mockLog.push(`socket closed ${this.did}`)
      this.open = false
    }
  },
}))
jest.mock('../module/vtiTsp', () => ({
  getPeerLegCarriage: () => 'didcomm',
  LOG_PREFIX: '[tsp]',
  tspSessionForPersona: jest.fn(async () => undefined),
}))
jest.mock('../module/vtaAgent', () => ({
  vtaAgent: { getState: () => ({ link: { kind: 'notLinked' } }), subscribe: () => () => undefined },
}))

import type { CollectionClaimOutcome } from '../module/VtaClient'
import { vtiAgent } from '../module/vtiAgent'
import { CollectionClaims, type ClaimTarget } from '../module/vtiCollectionClaims'
import { startCollectionClaims } from '../module/vtiIdentityListeners'
import type { VtiPersona } from '../module/VtiIdentityStore'

const logger = { info: jest.fn(), warn: jest.fn(), debug: jest.fn(), error: jest.fn() }
const agent = { config: { logger } } as never
const MEDIATOR = 'did:web:mediator.example'
const A: VtiPersona = {
  communityDid: 'did:webvh:QmC:vtc.example:community',
  vtaDid: 'did:webvh:QmVta:vta.example:agent',
  did: 'did:webvh:QmA:vta.example:a',
  contextId: 'keyring',
  vtaKeyIds: { signing: 's', keyAgreement: 'k' },
  kmsKeyIds: { signing: 'kms-s', keyAgreement: 'kms-k' },
  createdAt: '2026-12-23T00:00:00Z',
}
const grant = (t: ClaimTarget): CollectionClaimOutcome => ({
  kind: 'granted',
  identifier: t.did,
  endsAt: new Date(Date.now() + 86_400_000).toISOString(),
  renewed: false,
})

let stop: (() => void) | undefined
const claims = new CollectionClaims()
function wire(answer: (t: ClaimTarget) => Promise<CollectionClaimOutcome> = async (t) => grant(t)) {
  const claim = jest.fn(async (t: ClaimTarget) => {
    mockLog.push(`claim ${t.did}`)
    const outcome = await answer(t)
    mockLog.push(`claimed ${t.did}`)
    return outcome
  })
  const release = jest.fn(async (t: ClaimTarget) => {
    mockLog.push(`release ${t.did}`)
    return { kind: 'released' as const, identifier: t.did }
  })
  stop = startCollectionClaims(agent, { claims, personas: async () => [A], port: { claim, release } })
  return { claim, release }
}

beforeEach(() => {
  mockLog.length = 0
})
afterEach(async () => {
  stop?.()
  stop = undefined
  claims.stop()
  await vtiAgent.disconnect()
})

describe('the shared session signs in as an identity', () => {
  it('only once the identity is claimed: the claim is answered before the socket opens', async () => {
    let answer!: () => void
    wire((t) => new Promise((resolve) => (answer = () => resolve(grant(t)))))
    const signingIn = vtiAgent.connect(agent, MEDIATOR, { persona: A })
    for (let i = 0; i < 100 && !answer; i++) await new Promise((resolve) => setImmediate(resolve))
    expect(mockLog).toEqual([`claim ${A.did}`])
    answer()
    await signingIn
    expect(mockLog).toEqual([`claim ${A.did}`, `claimed ${A.did}`, `socket open ${A.did}`])
    expect(claims.heldUntil(A.did)).toBeDefined()
  })

  it('CONTROL: a sign-in as something that is not one of its identities claims nothing', async () => {
    const { claim } = wire()
    await vtiAgent.connect(agent, MEDIATOR, { identity: { did: 'did:peer:2.client' } as never })
    expect(claim).not.toHaveBeenCalled()
    expect(mockLog).toEqual(['socket open did:peer:2.client'])
  })

  it('an agent that cannot be reached: it signs in anyway, as it did before claims', async () => {
    wire(async () => {
      throw new Error('agentUnreachable')
    })
    await vtiAgent.connect(agent, MEDIATOR, { persona: A })
    expect(mockLog).toEqual([`claim ${A.did}`, `socket open ${A.did}`])
  })
})

describe('a claim let go while the shared session holds its identity', () => {
  it('released (the identity deleted): the session closes first, then the release goes', async () => {
    const { release } = wire()
    await vtiAgent.connect(agent, MEDIATOR, { persona: A })
    await claims.forgotten(A)
    expect(release).toHaveBeenCalledTimes(1)
    expect(mockLog.slice(-2)).toEqual([`socket closed ${A.did}`, `release ${A.did}`])
    expect(vtiAgent.isConnected).toBe(false)
  })

  it('CONTROL: a claim let go for another identity leaves the session as it is', async () => {
    wire()
    await vtiAgent.connect(agent, MEDIATOR, { persona: A })
    const other = { ...A, did: 'did:webvh:QmB:vta.example:b' }
    await claims.ensure(other)
    await claims.forgotten(other)
    expect(vtiAgent.isConnected).toBe(true)
    expect(mockLog).not.toContain(`socket closed ${A.did}`)
  })
})
