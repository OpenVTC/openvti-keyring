/**
 * The operational sign-in exchange (VTI #3417, VTI-KEY-087): `claim/0.4`, `prove/0.6` carrying `identify/0.2`,
 * `respond/0.4` carrying `grant/0.4`. A community at key assurance level 2 serves only this one; its replies are
 * signed with the operational key it lists under `authentication`, and the attestation key under `assertionMethod`
 * signs none of them. The community and the member's VTA are faked, with real Ed25519 proofs, and every document
 * the wallet makes is checked against the specification's schema (fixtures/auth-oob-operational).
 */
import { TypedArrayEncoder } from '@credo-ts/core'
import Ajv from 'ajv/dist/2020'
import { ed25519 } from '@noble/curves/ed25519.js'

import { verifyDocumentProof } from '../documentProof'
import { OOB_TASKS, SignInError, claimSignIn, signWithKey, type SignInDidDocument } from '../module/oobSignIn'
import {
  EXT_UV_CONSENT,
  GRANT_LIFETIME_SECONDS,
  approveSignIn,
  identifyAndProve,
  type SignInAgentDeps,
  type SignInVta,
} from '../module/oobSignInAgent'
import { VtiRefusal } from '../module/vtiAgent'

jest.mock('react-native-keychain', () => ({
  ACCESS_CONTROL: { BIOMETRY_CURRENT_SET: 'BiometryCurrentSet' },
  ACCESSIBLE: {},
  STORAGE_TYPE: {},
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}))

const NOW = Math.floor(Date.now() / 1000)
const VTC = 'did:webvh:QmCommScid:vtc.example.com'
const PERSONA = 'did:webvh:QmPersonaScid:dids.example.com:member'
const BASE = 'https://vtc.example.com/v1'
const ORIGIN = 'https://members.example.com'
const REQUEST_ID = 'q3Vn7Zk2Xo9Rt1LwPb4HdA'
const LINK = `https://link.trustoverip.org/t#_from=${encodeURIComponent(VTC)}&_id=${REQUEST_ID}&_exp=${
  NOW + 120
}&_type=/vti/flow/sign-in/0.1`

const rfc3339 = (seconds: number) => new Date(seconds * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z')
const multikey = (publicKey: Uint8Array) => `z${TypedArrayEncoder.toBase58(new Uint8Array([0xed, 0x01, ...publicKey]))}`
const method = (did: string, fragment: string, secret: Uint8Array) => ({
  id: `${did}#${fragment}`,
  type: 'Multikey',
  controller: did,
  publicKeyMultibase: multikey(ed25519.getPublicKey(secret)),
})

const attestation = new Uint8Array(32).fill(3)
const operational = new Uint8Array(32).fill(4)
const personaSecret = new Uint8Array(32).fill(5)
const uvSecret = new Uint8Array(32).fill(6)
const UV_DID = `did:key:${multikey(ed25519.getPublicKey(uvSecret))}`

const services = [
  { id: `${VTC}#tt`, type: 'TrustTaskHTTPS', serviceEndpoint: BASE },
  { id: `${VTC}#portal`, type: 'SignInPortal', serviceEndpoint: `${ORIGIN}/members/` },
]
const levelTwoDocument: SignInDidDocument = {
  id: VTC,
  verificationMethod: [method(VTC, 'attestation-0', attestation), method(VTC, 'operational-0', operational)],
  assertionMethod: [`${VTC}#attestation-0`],
  authentication: [`${VTC}#operational-0`],
  keyRoles: { attestation: ['#attestation-0'], operational: ['#operational-0'] },
  service: services,
}
/** A level-1 community: one key for both, no keyRoles. */
const levelOneDocument: SignInDidDocument = {
  id: VTC,
  verificationMethod: [method(VTC, 'operational-0', operational)],
  assertionMethod: [`${VTC}#operational-0`],
  authentication: [`${VTC}#operational-0`],
  service: services,
}
const personaDocument: SignInDidDocument = {
  id: PERSONA,
  verificationMethod: [method(PERSONA, 'key-0', personaSecret)],
  authentication: [`${PERSONA}#key-0`],
  assertionMethod: [`${PERSONA}#key-0`],
}

type Doc = Record<string, unknown> & { id: string; type: string; issuer: string; payload: Record<string, unknown> }
type Step = 'claim' | 'prove' | 'respond'

const ATTESTED: string[] = [OOB_TASKS.claim02, OOB_TASKS.claim, OOB_TASKS.prove03, OOB_TASKS.respond03]
const errorDocument = (code: string) => ({
  type: 'https://trusttasks.org/spec/trust-task-error/0.1',
  payload: { code, message: 'refused' },
})

type Community = {
  /** Its level: 2 refuses the attested exchange (vti-oob-server `refuse_unserved`). */
  level?: 1 | 2
  /** A community from before VTI #3417: claim/0.4 is a known task at a version it does not serve. */
  old?: boolean
  /** Change one reply before it is signed. */
  change?: (step: Step, reply: Doc) => void
  /** Sign one reply another way. */
  sign?: (step: Step, reply: Doc) => Record<string, unknown> | undefined
}

function fakeCommunity(options: Community = {}) {
  let replies = 0
  const post = jest.fn(async (_url: string, document: Record<string, unknown>) => {
    const doc = document as Doc
    const attested = ATTESTED.includes(doc.type)
    if (attested && options.level === 2) return errorDocument('unsupportedVersion')
    if (!attested && options.old) return errorDocument('unsupportedVersion')
    const step: Step = doc.type.includes('/claim/') ? 'claim' : doc.type.includes('/prove/') ? 'prove' : 'respond'
    const stepOne = {
      requestId: REQUEST_ID,
      service: { did: VTC, name: VTC },
      origin: ORIGIN,
      purpose: 'login',
      decisionClosesAt: rfc3339(NOW + 120),
    }
    const payload: Record<string, unknown> =
      step === 'respond'
        ? { status: 'approved' }
        : step === 'claim'
          ? stepOne
          : {
              ...stepOne,
              sessionKey: `did:key:${multikey(ed25519.getPublicKey(new Uint8Array(32).fill(8)))}`,
              requester: {
                location: 'unknown',
                browser: 'unknown',
                os: 'unknown',
                createdAt: rfc3339(NOW),
                sameNetwork: true,
              },
              identifiedAs: (doc.payload.identify as Doc).issuer,
            }
    const reply: Doc = {
      id: `urn:uuid:reply-${++replies}`,
      type: `${doc.type}#response`,
      issuer: VTC,
      recipient: doc.issuer,
      threadId: doc.id,
      issuedAt: rfc3339(NOW),
      payload,
    }
    options.change?.(step, reply)
    return (
      options.sign?.(step, reply) ??
      (attested
        ? signWithKey(reply, options.level === 2 ? attestation : operational, `${VTC}#operational-0`, 'assertionMethod')
        : signWithKey(reply, operational, `${VTC}#operational-0`, 'authentication'))
    )
  })
  const sent = () => post.mock.calls.map(([, d]) => d as Doc)
  return { post, sent, types: () => sent().map((d) => d.type) }
}

/** The member's VTA: identify signed for authentication, the grant for assertionMethod. */
function fakeVta(options: { old?: boolean } = {}) {
  const signTrustTask = jest.fn(async ({ unsignedEnvelope, ext }: Parameters<SignInVta['signTrustTask']>[0]) => {
    const type = unsignedEnvelope.type as string
    // A vta-service from before VTI #3417 (vta-service oob_sign_in.rs `classify`).
    if (options.old && (type === OOB_TASKS.identify02 || type === OOB_TASKS.grant04)) {
      throw new VtiRefusal('taskFailed', 'vault/sign-trust-task:oobUnsupportedType — refused', {
        code: 'oobUnsupportedType',
      })
    }
    const grant = type.includes('/grant/')
    if (grant) expect(ext?.[EXT_UV_CONSENT]).toBeDefined()
    return signWithKey(
      unsignedEnvelope,
      personaSecret,
      `${PERSONA}#key-0`,
      grant ? 'assertionMethod' : 'authentication'
    )
  })
  const vta = { did: 'did:webvh:QmVtaScid:vta.example.com', signTrustTask } as unknown as SignInVta
  return { vta, signTrustTask }
}

function setUp(document: SignInDidDocument, community: ReturnType<typeof fakeCommunity>, agent = fakeVta()) {
  const resolveDid = jest.fn(async (did: string) => (did === VTC ? document : personaDocument))
  const deps: SignInAgentDeps & { persona: { did: string; entryId: string } } = {
    post: community.post,
    resolveDid,
    now: () => NOW,
    vta: agent.vta,
    uvDid: async () => UV_DID,
    uvStoredDid: async () => UV_DID,
    uvSign: async (bytes) => ed25519.sign(bytes, uvSecret),
    uvReset: async () => undefined,
    persona: { did: PERSONA, entryId: 'vault_1' },
  }
  const claim = () => claimSignIn(LINK, { ...deps, isKnownCommunity: () => true })
  return { deps, claim, agent }
}

async function signIn(set: ReturnType<typeof setUp>) {
  const proved = await identifyAndProve(await set.claim(), '07', set.deps)
  return approveSignIn(proved, set.deps)
}

const failureOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected the sign-in to fail')
    },
    (e: unknown) => e as SignInError
  )

/** The specifications' schemas, each under its own path so that its relative `$ref`s resolve. */
function validator(name: string) {
  const at = (path: string) => `https://schemas.test/specs/${path}`
  const files: Record<string, string> = {
    '_framework/0.4/framework.schema.json': 'framework-0.4',
    '_framework/0.2/framework.schema.json': 'framework-0.2',
    'auth/oob/_shared/0.2/oob.schema.json': 'oob-shared-0.2',
    'acl/_shared/0.3/acl-entry.schema.json': 'acl-entry-0.3',
    'device/_shared/0.2/device-binding.schema.json': 'device-binding-0.2',
  }
  for (const task of ['claim/0.4', 'prove/0.6', 'identify/0.2', 'respond/0.4', 'grant/0.4']) {
    files[`auth/oob/${task}/payload.schema.json`] = task.replace('/', '-')
  }
  const ajv = new Ajv({ strict: false, allErrors: true, logger: false, validateFormats: false })
  for (const [path, file] of Object.entries(files)) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const schema = require(`./fixtures/auth-oob-operational/${file}.schema.json`)
    ajv.addSchema({ ...schema, $id: at(path) })
  }
  return ajv.getSchema(at(`auth/oob/${name}/payload.schema.json`))!
}

const expectValid = (name: string, document: Doc) => {
  const valid = validator(name)
  valid(document.payload)
  expect(valid.errors ?? []).toEqual([])
}

describe('the operational exchange with a level-2 community', () => {
  it('is claim/0.4, prove/0.6 with identify/0.2 and respond/0.4 with grant/0.4, each valid against its schema', async () => {
    const community = fakeCommunity({ level: 2 })
    const set = setUp(levelTwoDocument, community)
    await expect(signIn(set)).resolves.toEqual({ status: 'approved' })

    expect(community.types()).toEqual([OOB_TASKS.claim04, OOB_TASKS.prove06, OOB_TASKS.respond04])
    const [claim, prove, respond] = community.sent()
    const identify = prove.payload.identify as Doc
    const grant = respond.payload.grant as Doc
    expect(identify.type).toBe(OOB_TASKS.identify02)
    expect(grant.type).toBe(OOB_TASKS.grant04)
    expect(grant.payload).toMatchObject({ purpose: 'login', sessionEndsAt: rfc3339(NOW + GRANT_LIFETIME_SECONDS) })
    expect(grant.payload).not.toHaveProperty('notAfter')
    expect(grant.payload).not.toHaveProperty('aclScope')
    // The grant is still the persona's attestation.
    expect(grant.proof).toMatchObject({ proofPurpose: 'assertionMethod' })
    expectValid('claim/0.4', claim)
    expectValid('prove/0.6', prove)
    expectValid('identify/0.2', identify)
    expectValid('respond/0.4', respond)
    expectValid('grant/0.4', grant)
    const resolver = { dids: { resolveDidDocument: async () => personaDocument } } as never
    await expect(verifyDocumentProof(resolver, identify, PERSONA, { proofPurpose: 'authentication' })).resolves.toBe(
      true
    )
  })

  /** A reply at `at`, changed or signed wrongly, and how the sign-in ends. */
  const refused: [string, Community, string][] = []
  const attestationSigned = (reply: Doc) => signWithKey(reply, attestation, `${VTC}#attestation-0`, 'assertionMethod')
  /** Two proofs, one for each purpose: every one of a set must be for the purpose asked. */
  const mixed = (reply: Doc) => {
    const one = signWithKey(reply, operational, `${VTC}#operational-0`, 'authentication')
    const two = signWithKey(reply, attestation, `${VTC}#attestation-0`, 'assertionMethod')
    return { ...reply, proof: [one.proof, two.proof] }
  }
  for (const step of ['claim', 'prove', 'respond'] as Step[]) {
    const only =
      (apply: (reply: Doc) => void) =>
      (at: Step, reply: Doc): void => {
        if (at === step) apply(reply)
      }
    const signAs =
      (signer: (reply: Doc) => Record<string, unknown>) =>
      (at: Step, reply: Doc): Record<string, unknown> | undefined =>
        at === step ? signer(reply) : undefined
    refused.push(
      [`${step}: signed by the attestation key`, { sign: signAs(attestationSigned) }, step],
      [`${step}: a mixed-purpose proof set`, { sign: signAs(mixed) }, step],
      [`${step}: addressed to another key`, { change: only((r) => (r.recipient = UV_DID)) }, step],
      [`${step}: threaded to another document`, { change: only((r) => (r.threadId = 'urn:uuid:other')) }, step],
      [`${step}: issued too long ago`, { change: only((r) => (r.issuedAt = rfc3339(NOW - 301))) }, step],
      [`${step}: issued ahead of the clock`, { change: only((r) => (r.issuedAt = rfc3339(NOW + 61))) }, step],
      [`${step}: no issue time`, { change: only((r) => delete r.issuedAt) }, step],
      [`${step}: no id`, { change: only((r) => delete (r as Record<string, unknown>).id) }, step]
    )
    if (step !== 'claim') {
      refused.push([`${step}: an id seen before`, { change: only((r) => (r.id = 'urn:uuid:reply-1')) }, step])
    }
  }

  it.each(refused)('does not believe a reply, %s', async (_name, options, step) => {
    const community = fakeCommunity({ level: 2, ...options })
    const error = await failureOf(signIn(setUp(levelTwoDocument, community)))
    expect(error).toMatchObject({ reason: 'badAnswer', responded: step === 'respond' })
    expect(community.post).toHaveBeenCalledTimes(['claim', 'prove', 'respond'].indexOf(step) + 1)
  })
})

describe('which exchange a sign-in runs', () => {
  it('a level-1 community is claimed at 0.2 first, so an agent from before VTI #3417 still signs in', async () => {
    const community = fakeCommunity({ level: 1 })
    await expect(signIn(setUp(levelOneDocument, community, fakeVta({ old: true })))).resolves.toEqual({
      status: 'approved',
    })
    expect(community.types()).toEqual([OOB_TASKS.claim02, OOB_TASKS.prove03, OOB_TASKS.respond03])
  })

  it('a level-2 community with such an agent: the agent needs an update, and nothing follows the claim', async () => {
    const community = fakeCommunity({ level: 2 })
    const error = await failureOf(signIn(setUp(levelTwoDocument, community, fakeVta({ old: true }))))
    expect(error).toMatchObject({ reason: 'agentNeedsUpdate', detail: 'oobUnsupportedType' })
    expect(community.types()).toEqual([OOB_TASKS.claim04])
  })

  it('a level-2 community whose document shows no keyRoles is reached after it refuses the attested claim', async () => {
    const community = fakeCommunity({ level: 2 })
    const document = { ...levelTwoDocument, keyRoles: undefined }
    await expect(signIn(setUp(document, community))).resolves.toEqual({ status: 'approved' })
    expect(community.types()).toEqual([
      OOB_TASKS.claim02,
      OOB_TASKS.claim,
      OOB_TASKS.claim04,
      OOB_TASKS.prove06,
      OOB_TASKS.respond04,
    ])
  })

  it('a document with keyRoles served by a community from before the exchange falls back on unsupportedVersion', async () => {
    const community = fakeCommunity({ level: 1, old: true })
    const document = { ...levelOneDocument, keyRoles: { operational: ['#operational-0'] } }
    await expect(signIn(setUp(document, community))).resolves.toEqual({ status: 'approved' })
    expect(community.types()).toEqual([OOB_TASKS.claim04, OOB_TASKS.claim02, OOB_TASKS.prove03, OOB_TASKS.respond03])
  })

  it('does not fall back from claim/0.4 on any other refusal', async () => {
    const post = jest.fn(async (_url: string, _document: Record<string, unknown>) => errorDocument('unsupportedType'))
    const community = { ...fakeCommunity(), post }
    await expect(setUp(levelTwoDocument, community).claim()).rejects.toMatchObject({ reason: 'refused' })
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('a sign-in asked for the attested exchange only (a Farm) never claims at 0.4', async () => {
    const community = fakeCommunity({ level: 2 })
    const set = setUp(levelTwoDocument, community)
    await expect(
      claimSignIn(LINK, { ...set.deps, isKnownCommunity: () => true, attestedOnly: true })
    ).rejects.toMatchObject({ reason: 'refused', detail: 'unsupportedVersion' })
    expect(community.types()).toEqual([OOB_TASKS.claim02, OOB_TASKS.claim])
  })
})
