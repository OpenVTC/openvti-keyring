/**
 * An envelope that opens to a signed message (a JWS, what a sender that signs and then encrypts sends) is not read by
 * this session. It now says so in the log, once per session and counted on stop, in plain words naming no content or
 * key (of the phone's own DID only the short tail every line here carries); what `unpack` gives back is unchanged.
 */
import { releaseWarn } from '../module/releaseLog'
import {
  isSignedInside,
  VtiMediatorSession,
  type VtiClientIdentity,
  type VtiMediatorEndpoints,
} from '../module/VtiMediatorTransport'

jest.mock('../module/releaseLog', () => ({ releaseWarn: jest.fn() }))
const warned = releaseWarn as jest.Mock

const identity: VtiClientIdentity = { did: 'did:peer:2:phone', kid: 'did:peer:2:phone#key-2', senderKey: {} as never }
const mediator: VtiMediatorEndpoints = {
  did: 'did:peer:2:mediator',
  authEndpoint: 'https://mediator.example/mediator/v1',
  wsEndpoint: 'wss://mediator.example/mediator/v1/ws',
  publicJwk: {} as never,
  kid: 'did:peer:2:mediator#key-1',
}

const SIGNED = {
  payload: 'eyJ0eXBlIjoiaHR0cHM6Ly9leGFtcGxlL3NlY3JldCJ9',
  signatures: [
    { protected: 'eyJhbGciOiJFZERTQSJ9', signature: 'c2ln', header: { kid: 'did:key:z6MkAgent#z6MkAgent' } },
  ],
}
const PLAIN = { type: 'https://didcomm.org/basicmessage/2.0/message', from: 'did:peer:2.a-peer', body: { n: 1 } }

/** A session whose envelope service opens every envelope to `opened`. */
const sessionOpeningTo = (opened: unknown) => {
  const agent = {
    config: {
      logger: { info: () => undefined, debug: () => undefined, warn: () => undefined, error: () => undefined },
    },
    context: {},
    dids: { resolveDidDocument: async () => ({ dereferenceKey: () => undefined }) },
    dependencyManager: { resolve: () => ({ unpack: async () => ({ plaintext: opened, senderKey: null }) }) },
  } as never
  return new VtiMediatorSession(agent, identity, mediator, { owner: 'agent-pairing' })
}
const unpack = (session: VtiMediatorSession) =>
  (session as unknown as { unpack: (e: unknown) => Promise<unknown> }).unpack({ recipients: [] })

beforeEach(() => warned.mockClear())

describe('isSignedInside', () => {
  it.each([
    ['a JWS', SIGNED, true],
    ['CONTROL: a plaintext message', PLAIN, false],
    ['a plaintext with a payload member of its own', { ...PLAIN, payload: 'x', signatures: [] }, false],
    ['nothing', undefined, false],
    ['a string', 'eyJ', false],
  ])('%s: %s', (_name, opened, expected) => {
    expect(isSignedInside(opened)).toBe(expected)
  })
})

describe('unpack', () => {
  it('a signed message inside: one plain line, and what comes back is unchanged', async () => {
    const back = await unpack(sessionOpeningTo(SIGNED))
    expect(back).toBe(SIGNED)
    expect(warned).toHaveBeenCalledTimes(1)
    const line = String(warned.mock.calls[0][0])
    expect(line).toMatch(/signed inside its encryption, which this version does not read/)
    // No content or key; of this phone's own DID only the short tail every line in this file carries (ownerTag).
    expect(line).toMatch(/\(owner agent-pairing …:phone\)$/)
    expect(line).not.toMatch(/did:|eyJ|c2ln|z6Mk|secret/)
  })

  it('many: said once, then counted when the session stops', async () => {
    const session = sessionOpeningTo(SIGNED)
    for (let i = 0; i < 5; i++) await unpack(session)
    expect(warned).toHaveBeenCalledTimes(1)
    await session.stop()
    expect(warned).toHaveBeenCalledTimes(2)
    expect(String(warned.mock.calls[1][0])).toMatch(/5 messages in all were signed inside their encryption/)
  })

  it('CONTROL: one, then a stop, says nothing more', async () => {
    const session = sessionOpeningTo(SIGNED)
    await unpack(session)
    await session.stop()
    expect(warned).toHaveBeenCalledTimes(1)
  })

  it('CONTROL: a plaintext message logs nothing here and comes back unchanged', async () => {
    const back = await unpack(sessionOpeningTo(PLAIN))
    expect(back).toBe(PLAIN)
    expect(warned).not.toHaveBeenCalled()
  })
})
