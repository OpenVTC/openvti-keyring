/**
 * Reading a step-up by its code (vtcApprover/stepUpLink, approveFlow's readHandoff), through the real pieces against a
 * faked agent and a faked community: the code read on the phone first; then one `requests/show`, signed as the identity
 * for `authentication`, sent once; then the community's signed reply through every check a shown step-up gets.
 */
import { TypedArrayEncoder } from '@credo-ts/core'
import { ed25519 } from '@noble/curves/ed25519.js'

import { Platform } from 'react-native'

import { signWithKey, type SignInDidDocument } from '../module/oobSignIn'
import { signInAgentDeps } from '../module/oobSignInAgent'
import { vtaAgent } from '../module/vtaAgent'
import { NotAnswered, readHandoff, type Answering } from '../vtcApprover/approveFlow'
import { ApproverKeys } from '../vtcApprover/approverKey'
import { CommunityReader, sendToTheCommunity } from '../vtcApprover/communityPost'
import { NotAllowed } from '../vtcApprover/gate'
import { SHOWN_REQUEST_TYPE, StepUpRefused } from '../vtcApprover/shownStepUp'
import { readStepUpLink, type StepUpHandoff } from '../vtcApprover/stepUpLink'
import { stepUpDigest } from '../vtcApprover/stepUpDigest'
import { setVtcApproverEnabled } from '../vtcApprover/vtcApproverFlag'

jest.mock('react-native-keychain', () => ({
  ACCESS_CONTROL: {},
  ACCESSIBLE: {},
  STORAGE_TYPE: {},
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}))
jest.mock('../module/vtaAgent', () => ({
  vtaAgent: { withAgentSession: jest.fn(), getState: jest.fn(), hasAgent: jest.fn() },
}))
jest.mock('../module/oobSignInAgent', () => ({
  ...jest.requireActual('../module/oobSignInAgent'),
  ensureSignInVaultEntry: jest.fn(),
  signInAgentDeps: jest.fn(),
}))
jest.mock('../vtcApprover/communityPost', () => ({
  ...jest.requireActual('../vtcApprover/communityPost'),
  sendToTheCommunity: jest.fn(),
}))

const NOW = Date.parse('2026-12-03T18:00:00.750Z')
const VTC = 'did:webvh:QmCommScid:vtc.example.com'
const PERSONA = 'did:webvh:QmPersona:persona.example.com'
const VTA = 'did:web:vta.example'

const didKeyOf = (key: Uint8Array) => {
  const prefixed = new Uint8Array(34)
  prefixed.set([0xed, 0x01], 0)
  prefixed.set(ed25519.getPublicKey(key), 2)
  return `did:key:z${TypedArrayEncoder.toBase58(prefixed)}`
}
const approverSecret = new Uint8Array(32).fill(7)
const APPROVER = didKeyOf(approverSecret)
const personaSecret = new Uint8Array(32).fill(5)
const communitySecret = new Uint8Array(32).fill(4)

const operation = { type: 'https://trusttasks.org/spec/acl/grant/0.1', payload: { role: 'admin' } }
const CHALLENGE = 'q3Vn7Zk2Xo9Rt1LwPb4HdA'

type Doc = Record<string, unknown>
const SHOW = 'https://trusttasks.org/spec/auth/step-up/requests/show/0.1'
const HANDLE = 'Hk2pQ9xV4mT7rW1sZ8yN3A'
const communityDocument: SignInDidDocument = {
  id: VTC,
  verificationMethod: [
    {
      id: `${VTC}#auth`,
      type: 'Multikey',
      controller: VTC,
      publicKeyMultibase: didKeyOf(communitySecret).slice('did:key:'.length),
    },
  ],
  authentication: [`${VTC}#auth`],
}
/** The step-up the community shows, signed by it, for `subject`. */
const stepUpRequest = (subject = PERSONA) =>
  signWithKey(
    {
      id: 'urn:uuid:0b0e7a52-5f0c-4c54-9a5c-5f7f1f6f2a10',
      type: SHOWN_REQUEST_TYPE,
      issuer: VTC,
      recipient: subject,
      issuedAt: '2026-12-03T18:00:00Z',
      expiresAt: '2026-12-03T18:04:00Z',
      payload: {
        subject,
        challenge: CHALLENGE,
        boundTo: stepUpDigest(operation.type, operation.payload, CHALLENGE),
        reason: 'add this browser',
        accepts: ['approverSigned'],
        approvers: [APPROVER],
      },
    },
    communitySecret,
    `${VTC}#auth`,
    'authentication'
  )
/** The community's signed reply to a `requests/show`. */
const showReply = (
  sent: Doc,
  payload: Doc = { request: stepUpRequest(), operation },
  changes: Doc = {},
  key = communitySecret
) =>
  signWithKey(
    {
      id: 'urn:uuid:reply-show',
      type: `${sent.type}#response`,
      issuer: VTC,
      recipient: PERSONA,
      issuedAt: '2026-12-03T18:00:00Z',
      threadId: sent.id,
      payload,
      ...changes,
    },
    key,
    `${VTC}#auth`,
    'authentication'
  )
let answer: (sent: Doc) => unknown
const handoff = (changes: Partial<StepUpHandoff> = {}): StepUpHandoff => ({
  communityDid: VTC,
  handle: HANDLE,
  expiresAt: NOW + 240_000,
  showType: SHOW,
  ...changes,
})
const link = (parts: Record<string, string>) =>
  `https://link.trustoverip.org/t#${Object.entries(parts)
    .map(([name, value]) => `${name}=${value}`)
    .join('&')}`
const EXP = String(Math.floor(NOW / 1000) + 240)
const GOOD = { _from: VTC, _id: HANDLE, _exp: EXP, _type: '/vti/flow/step-up/0.1' }

const identityDocument: SignInDidDocument = {
  id: PERSONA,
  verificationMethod: [
    {
      id: `${PERSONA}#key-0`,
      type: 'Multikey',
      controller: PERSONA,
      publicKeyMultibase: didKeyOf(personaSecret).slice('did:key:'.length),
    },
  ],
  authentication: [`${PERSONA}#key-0`],
  assertionMethod: [`${PERSONA}#key-0`],
}

/** What happened, in order. */
let log: string[]

/** A wallet whose stored links are the agent's, or whose read fails. */
const wallet = (readable = true) =>
  ({
    genericRecords: {
      findAllByQuery: jest.fn(async () => {
        log.push('links read')
        if (!readable) throw new Error('wallet locked')
        return [{ content: { vtaDid: VTA, label: 'agent', linkedAt: '2026-12-01T00:00:00Z' } }]
      }),
    },
  }) as never

const keys = new ApproverKeys({
  list: async () => [],
  dids: async () => [],
  put: async () => undefined,
  remove: async () => undefined,
})
jest.spyOn(keys, 'enrolledAt').mockResolvedValue(APPROVER)

const answering = (changes: Partial<Answering> = {}): Answering => ({
  agent: wallet(),
  identity: { vtaDid: VTA, did: PERSONA, contextId: 'ctx', entryId: 'vault_1' },
  keys,
  communities: new CommunityReader({
    dids: { resolve: async () => ({ didDocument: { toJSON: () => communityDocument } }) },
  } as never),
  clock: () => NOW,
  ...changes,
})

const realConstants = Platform.constants
beforeEach(() => {
  log = []
  jest.clearAllMocks()
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' })
  Object.defineProperty(Platform, 'constants', {
    configurable: true,
    get: () => ({ ...realConstants, interfaceIdiom: 'phone' }),
  })
  setVtcApproverEnabled(true)
  jest.mocked(vtaAgent.getState).mockReturnValue({ link: { kind: 'linked', vtaDid: VTA } } as never)
  jest.mocked(vtaAgent.hasAgent).mockReturnValue(true)
  jest.mocked(vtaAgent.withAgentSession).mockImplementation(async (_agent, _vtaDid, use) => {
    log.push('session opens')
    try {
      return await use({
        whoAmI: async () => {
          log.push('agent answers')
          return {}
        },
      } as never)
    } finally {
      log.push('session ends')
    }
  })
  jest.mocked(signInAgentDeps).mockReturnValue({
    vta: {
      signTrustTask: jest.fn(async ({ unsignedEnvelope }: { unsignedEnvelope: Record<string, unknown> }) => {
        log.push('agent signs')
        return signWithKey(unsignedEnvelope, personaSecret, `${PERSONA}#key-0`, 'authentication')
      }),
    },
    resolveDid: async () => identityDocument,
  } as never)
  answer = (sent) => showReply(sent)
  jest.mocked(sendToTheCommunity).mockImplementation(async (document) => {
    log.push('send')
    return answer(document as unknown as Doc)
  })
})
afterEach(() => setVtcApproverEnabled(false))

describe('a step-up code, read on the phone', () => {
  test('the console’s own form, members in any order, the absolute type too', () => {
    const want = { handoff: { communityDid: VTC, handle: HANDLE, expiresAt: Number(EXP) * 1000, showType: SHOW } }
    expect(readStepUpLink(link(GOOD), NOW)).toEqual(want)
    expect(readStepUpLink(link({ _type: GOOD._type, _exp: EXP, _id: HANDLE, _from: VTC }), NOW)).toEqual(want)
    expect(readStepUpLink(link({ ...GOOD, _type: 'https://link.trustoverip.org/vti/flow/step-up/0.1' }), NOW)).toEqual(
      want
    )
    // The console percent-encodes `&`, `=`, `#` and `%` in the community's DID.
    expect(readStepUpLink(link({ ...GOOD, _from: 'did:web:a.example%3Ax' }), NOW)).toMatchObject({
      handoff: { communityDid: 'did:web:a.example:x' },
    })
  })

  test.each([
    ['another link', 'https://example.com/t#_from=x'],
    ['an agent connect code', link({ _from: VTC, _id: HANDLE, _type: '/vti/flow/hcp-connect/0.1' })],
    ['a step-up flow version the phone does not know', link({ ...GOOD, _type: '/vti/flow/step-up/0.2' })],
    ['a member missing', link({ _from: VTC, _id: HANDLE, _type: GOOD._type })],
    ['a member twice', `${link(GOOD)}&_id=${HANDLE}`],
    ['a member it does not know', link({ ...GOOD, extra: '1' })],
    ['a handle too short', link({ ...GOOD, _id: 'short' })],
    ['a handle with other characters', link({ ...GOOD, _id: `${HANDLE}!` })],
    ['an expiry that is not seconds', link({ ...GOOD, _exp: 'soon' })],
    ['no community', link({ ...GOOD, _from: 'riverside' })],
  ])('CONTROL: %s is not a step-up code', (_name, text) => {
    expect(readStepUpLink(text, NOW)).toEqual({ problem: 'notStepUp' })
  })

  test('expired, with the clock difference allowed', () => {
    const at = (seconds: number) => link({ ...GOOD, _exp: String(seconds) })
    const now = Math.floor(NOW / 1000)
    expect(readStepUpLink(at(now - 60), NOW)).toEqual({ problem: 'expired' })
    expect(readStepUpLink(at(now - 10), NOW)).toMatchObject({ handoff: { handle: HANDLE } })
  })
})

describe('reading it from the community', () => {
  test('one requests/show at the version the code names, signed as the identity for authentication, then checked', async () => {
    const shown = await readHandoff(handoff(), answering())
    expect(log).toEqual(['links read', 'session opens', 'agent answers', 'agent signs', 'send', 'session ends'])
    expect(sendToTheCommunity).toHaveBeenCalledTimes(1)
    const [sent] = jest.mocked(sendToTheCommunity).mock.calls[0] as unknown as [Doc]
    expect(sent).toMatchObject({ type: SHOW, issuer: PERSONA, recipient: VTC, payload: { handle: HANDLE } })
    expect((sent.proof as Doc).proofPurpose).toBe('authentication')
    expect(shown).toMatchObject({ communityDid: VTC, subject: PERSONA, reason: 'add this browser', operation })
  })

  test('a signed refusal (unknown, used, expired or someone else’s: one code) is expired, nothing more sent', async () => {
    answer = (sent) =>
      showReply(
        sent,
        { code: `${SHOW.replace('https://trusttasks.org/spec/', '')}:notFound`, retryable: false },
        {
          type: 'https://trusttasks.org/spec/trust-task-error/0.1',
        }
      )
    await expect(readHandoff(handoff(), answering())).rejects.toMatchObject({
      name: 'StepUpRefused',
      reason: 'expired',
    })
    expect(sendToTheCommunity).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['signed by someone else', (sent: Doc) => showReply(sent, undefined, {}, new Uint8Array(32).fill(9))],
    ['a reply to another document', (sent: Doc) => showReply(sent, undefined, { threadId: 'urn:uuid:x' })],
    ['no reply at all', () => undefined],
  ])('CONTROL: a reply %s is not put to the person', async (_name, reply) => {
    answer = reply
    await expect(readHandoff(handoff(), answering())).rejects.toBeInstanceOf(StepUpRefused)
  })

  test('the step-up still gets every check: one for another identity is refused', async () => {
    answer = (sent) => showReply(sent, { request: stepUpRequest('did:webvh:QmOther:other.example'), operation })
    await expect(readHandoff(handoff(), answering())).rejects.toMatchObject({ reason: 'otherIdentity' })
  })

  test('the stored links can’t be read: nothing is signed or sent', async () => {
    await expect(readHandoff(handoff(), answering({ agent: wallet(false) }))).rejects.toBeInstanceOf(NotAnswered)
    expect(sendToTheCommunity).not.toHaveBeenCalled()
    expect(log).not.toContain('agent signs')
  })

  test('the code expired by the time it is sent: nothing is sent', async () => {
    jest
      .mocked(sendToTheCommunity)
      .mockImplementation(jest.requireActual('../vtcApprover/communityPost').sendToTheCommunity)
    await expect(readHandoff(handoff({ expiresAt: NOW - 1 }), answering())).rejects.toBeInstanceOf(NotAllowed)
  })
})
