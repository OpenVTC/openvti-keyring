/**
 * oobSignIn — the first step of signing in to a community's website from a
 * scanned code (Trust Task `auth/oob`): claiming the browser's sign-in
 * request, and checking the community's signed answer before anything is
 * shown to the person.
 *
 * Ported from the reference rung that claims against a live community
 * (openvti-keyring `tsp-reference/ref-22-oob-claim`, 15/15) and the findings
 * beside it (`docs/spikes/20261011-oob-sign-in-findings.md`, "The wallet's
 * flow", M1–M3, G3):
 *
 *  - only a community already in OpenVTI Keyring's records is acted for, and that is
 *    checked before anything goes over the network;
 *  - the community's endpoints (`TrustTaskHTTPS`, `SignInPortal`) come from
 *    its verified DID document, by type — never from the link;
 *  - the claim is signed by a fresh throwaway key (K_a), and the answer must
 *    be signed by the community and name this claim, this key, this request,
 *    this community, `login`, the portal's origin and a deadline still ahead:
 *    for `assertionMethod` in the attested exchange (claim 0.2 and 0.1), for
 *    `authentication`, fresh and not seen before, in the operational one
 *    (claim 0.4, {@link operationalReplyProblem}).
 *
 * The network, the DID resolver and the membership check are passed in, so
 * this is tested without either; nothing here is reachable from a screen yet.
 *
 * @module trust-tasks/module/oobSignIn
 */
import type { Agent } from '@credo-ts/core'
import { TypedArrayEncoder, utils } from '@credo-ts/core'
import { ed25519 } from '@noble/curves/ed25519.js'
import { sha256 } from '@noble/hashes/sha2.js'

import {
  TRUST_TASK_PROOF_CLOCK_SKEW_MS,
  jcsCanonicalize,
  verifyDocumentProof,
  wireTimestamp,
  type ProofPurpose,
} from '../documentProof'

import { resolveDidDocumentRetrying } from './VtiMediatorTransport'
import { readTrigger, serviceEndpointOfType, triggerAction, type TriggerAccept } from './triggerLink'

/** The `auth/oob` task types the wallet sends (trust-tasks-tf `specs/auth/oob/*`). */
export const OOB_TASKS = {
  claim: 'https://trusttasks.org/spec/auth/oob/claim/0.1',
  cancel: 'https://trusttasks.org/spec/auth/oob/cancel/0.1',
  /** Signed by the member's VTA as the persona (oobSignInAgent). */
  identify: 'https://trusttasks.org/spec/auth/oob/identify/0.1',
  prove: 'https://trusttasks.org/spec/auth/oob/prove/0.1',
  /** Signed by the member's VTA as the persona, on the phone's user verification (oobSignInAgent). */
  grant: 'https://trusttasks.org/spec/auth/oob/grant/0.1',
  respond: 'https://trusttasks.org/spec/auth/oob/respond/0.1',
  // 0.2 (VTI #2190, trust-tasks-tf #820): step 2 may offer `signingScope`, which the grant copies to let the
  // browser's key sign those task families as the member for the session. identify stays 0.1.
  prove02: 'https://trusttasks.org/spec/auth/oob/prove/0.2',
  grant02: 'https://trusttasks.org/spec/auth/oob/grant/0.2',
  respond02: 'https://trusttasks.org/spec/auth/oob/respond/0.2',
  // The 2026-10-24 naming pass (trust-tasks-tf f27ea5387): claim 0.2 and prove 0.3 answer `decisionClosesAt`
  // (RFC 3339) where 0.1/0.2 answered `decisionDeadline` (epoch seconds); grant 0.3 names `sessionEndsAt`
  // (RFC 3339) where 0.2 named `notAfter`; respond 0.3 carries a 0.3 grant. A community from 0d3f268e
  // (vtc-service member_portal/oob.rs) serves only claim 0.2, prove/grant/respond 0.3; one at vtc 0.14 or before
  // only claim 0.1 and prove/grant/respond 0.1-0.2. identify stays 0.1.
  claim02: 'https://trusttasks.org/spec/auth/oob/claim/0.2',
  prove03: 'https://trusttasks.org/spec/auth/oob/prove/0.3',
  grant03: 'https://trusttasks.org/spec/auth/oob/grant/0.3',
  respond03: 'https://trusttasks.org/spec/auth/oob/respond/0.3',
  // The operational exchange (VTI #3417, VTI-KEY-087): the community signs steps 1 and 2 for `authentication`, so
  // one at key assurance level 2 can answer. It serves only these; a level-1 community serves both exchanges. The
  // grant is still the persona's attestation, signed for `assertionMethod`.
  claim04: 'https://trusttasks.org/spec/auth/oob/claim/0.4',
  identify02: 'https://trusttasks.org/spec/auth/oob/identify/0.2',
  prove06: 'https://trusttasks.org/spec/auth/oob/prove/0.6',
  grant04: 'https://trusttasks.org/spec/auth/oob/grant/0.4',
  respond04: 'https://trusttasks.org/spec/auth/oob/respond/0.4',
} as const

/**
 * Which `grant` / `respond` a sign-in runs at. In the attested exchange `prove` has the same number: 0.3 is tried
 * first, then 0.2, then 0.1; a community that does not serve one refuses it as a type or version it does not serve,
 * before the request is touched. 0.1 delegates nothing. 0.4 is the operational exchange, whose prove is 0.6; which
 * exchange runs is fixed at the claim ({@link claimSignIn}).
 */
export type OobVersion = '0.1' | '0.2' | '0.3' | '0.4'

/** A sign-in's decision deadline, in epoch seconds: claim 0.2 / prove 0.3 say `decisionClosesAt`, earlier ones `decisionDeadline`. */
export function decisionDeadlineOf(payload: Record<string, unknown>): number | undefined {
  const closes = payload.decisionClosesAt
  if (typeof closes === 'string') {
    const ms = Date.parse(closes)
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : undefined
  }
  const deadline = payload.decisionDeadline
  return typeof deadline === 'number' && Number.isInteger(deadline) ? deadline : undefined
}

/**
 * Task families a wallet never lets a browser sign as the member, whatever a community offers (auth/oob/grant/0.2):
 * signing in, access control, consent. A member's VTA refuses them too (vta-service oob_sign_in.rs).
 */
export const UNDELEGABLE_FAMILIES = ['auth', 'acl', 'consent', 'task-consent', 'confirm'] as const

/** A task-family slug prefix, as `SigningScope` admits one. */
const SCOPE_FAMILY = /^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/

/**
 * Why a step 2's `signingScope` cannot be granted, or undefined when it can: 1–8 distinct task-family slugs
 * (`SigningScope`), none of them a family a wallet never delegates.
 */
export function signingScopeProblem(scope: unknown): string | undefined {
  if (!Array.isArray(scope) || scope.length === 0 || scope.length > 8 || new Set(scope).size !== scope.length) {
    return "step 2's signing scope is malformed"
  }
  for (const family of scope) {
    if (typeof family !== 'string' || !SCOPE_FAMILY.test(family)) return "step 2's signing scope is malformed"
    if (UNDELEGABLE_FAMILIES.some((never) => family === never || family.startsWith(`${never}/`))) {
      return `step 2 asks to let the browser sign ${family} documents as the member, which a wallet never delegates`
    }
  }
  return undefined
}

/**
 * A refusal for a task type or version the other side does not serve (VTI `unsupported_type_or_version`): the
 * community's, which sends prove at 0.1 instead. Case-sensitive on purpose: it does not match the member VTA's
 * `oobUnsupportedType`, the separate sentinel the grant's fallback keys on, so neither fallback fires on the other's
 * refusal. Normalising either code would join them, and nothing would fail loudly.
 */
export const isUnsupportedTaskCode = (code: string | undefined): boolean =>
  /(^|[:/])unsupported(Type|Version)$/.test(code ?? '')

/** A refusal of the version alone: the community serves the task, at other versions. */
const isUnsupportedVersionCode = (code: string | undefined): boolean => /(^|[:/])unsupportedVersion$/.test(code ?? '')

/** The service types a sign-in community's DID document publishes. */
export const TRUST_TASK_HTTPS = 'TrustTaskHTTPS'
export const SIGN_IN_PORTAL = 'SignInPortal'

/** The only purpose OpenVTI Keyring signs in for. */
const LOGIN = 'login'

/**
 * Why a sign-in could not go ahead, for a screen to word:
 *  - `expired`, `invalid`, `update`, `unreachable`: what the scanner says of the code;
 *  - `notAMember`: the code is from a community this phone has not joined;
 *  - `noSignIn`: the community's DID document offers no sign-in endpoint;
 *  - `alreadyClaimed`: another phone took this code first;
 *  - `notFound`: the community no longer knows the request (the page was refreshed);
 *  - `refused`: the community said no for another reason;
 *  - `badAnswer`: the answer failed a check, so it was not believed.
 *
 * The later steps (oobSignInAgent):
 *  - `badNumber`: what was typed is not two digits; nothing was sent, type it again;
 *  - `wrongNumber`: the community says it is not the number on the page; the request is over;
 *  - `noVaultEntry`: the member's agent has no sign-in entry for this persona and community;
 *  - `notEnrolledDevice`: the agent does not know this phone as a registered device;
 *  - `noUvKey` / `uvRequired`: the agent has no Face ID approval key for this phone, or got no approval;
 *  - `uvCancelled`: the person cancelled the Face ID prompt; nothing was sent;
 *  - `uvKeyLost`: the approval key is gone (Face ID or fingerprints changed) and setting it up again failed too;
 *  - `uvKeyNotReplaceable`: the agent holds an approval key that this phone's cannot replace (vta-service 0.98.0 on);
 *  - `uvUnavailable`: the phone could not use its approval key;
 *  - `grantReplayed`: the agent already signed this approval;
 *  - `assertionMethodMissing`: the persona's DID document cannot approve sign-ins;
 *  - `agentRefused` / `agentUnreachable`: the member's own agent said no, or did not answer.
 *
 * Signing in to a VTA Farm (farmSignIn):
 *  - `farmNotLinked`: the Farm does not know the agent chosen as one got from it; the request is over;
 *  - `farmKeyMissing`: this phone no longer holds the key it got the agent with, so it cannot sign;
 *  - `contextMismatch`: the Farm says the approval does not match its request; the request is over.
 */
export type SignInFailure =
  | 'expired'
  | 'invalid'
  | 'update'
  | 'unreachable'
  | 'notAMember'
  | 'noSignIn'
  | 'alreadyClaimed'
  | 'notFound'
  | 'refused'
  | 'badAnswer'
  | 'badNumber'
  | 'wrongNumber'
  | 'noVaultEntry'
  | 'notEnrolledDevice'
  | 'noUvKey'
  | 'uvRequired'
  | 'uvCancelled'
  | 'uvKeyLost'
  | 'uvKeyNotReplaceable'
  | 'uvUnavailable'
  | 'grantReplayed'
  | 'assertionMethodMissing'
  | 'agentRefused'
  | 'agentNeedsUpdate'
  | 'agentUnreachable'
  | 'farmNotLinked'
  | 'farmKeyMissing'
  | 'contextMismatch'

/** The words for each, in the person's terms. */
export const SIGN_IN_FAILURE_MESSAGES: Record<SignInFailure, string> = {
  expired: 'This code has expired. Get a new one.',
  invalid: "This code can't be used.",
  update: 'This code needs a newer version of the app.',
  unreachable: "This service can't be reached from your wallet.",
  notAMember: "This sign-in code is from a community you haven't joined on this phone.",
  noSignIn: "This community doesn't offer sign-in from the app.",
  alreadyClaimed: 'Another device already scanned this code. Refresh the sign-in page and scan the new code.',
  notFound: 'This sign-in has ended. Refresh the sign-in page and scan the new code.',
  refused: "The community didn't accept this sign-in. Refresh the sign-in page and try again.",
  badAnswer: "The community's answer couldn't be checked, so nothing was signed in.",
  badNumber: 'Enter the two digits shown on the sign-in page.',
  wrongNumber: "That isn't the number on the sign-in page. Refresh the page and scan the new code.",
  noVaultEntry: "Your agent isn't set up to sign in to this community yet.",
  notEnrolledDevice: "This phone isn't registered with your agent, so it can't sign in.",
  noUvKey: "This phone isn't set up to approve sign-ins with your agent yet.",
  uvRequired: 'Your agent needs your approval on this phone to sign in.',
  uvCancelled: "The sign-in wasn't approved.",
  uvKeyLost:
    "Approving sign-ins couldn't be set up again after your Face ID or fingerprints changed. Try signing in again.",
  uvKeyNotReplaceable:
    "Your agent won't accept a new approval key for this phone. This can happen after your Face ID or fingerprints change. First get a new link code for your agent, from another device or whoever runs your agent. Then unlink your agent from this phone and link it again.",
  uvUnavailable: "This phone couldn't approve the sign-in.",
  grantReplayed: 'This approval was already used. Refresh the sign-in page and scan the new code.',
  assertionMethodMissing: "Your identity in this community can't approve sign-ins yet.",
  agentRefused: 'Your agent refused this sign-in.',
  agentNeedsUpdate: 'Your agent needs an update before it can sign you in to websites.',
  agentUnreachable: "Your agent couldn't be reached.",
  farmNotLinked:
    "This service doesn't know that agent as one you got from it. Refresh the sign-in page, scan the new code and pick the agent you got from this service. If you have none, get a new agent from this service, or sign in another way.",
  farmKeyMissing:
    "This phone no longer holds the key it got that agent with, so it can't sign in with it. Get a new agent from this service, or sign in another way.",
  contextMismatch: "The service didn't accept the approval for this sign-in. Refresh the sign-in page and try again.",
}

export class SignInError extends Error {
  constructor(
    readonly reason: SignInFailure,
    /** Which check failed, for the Release log and tests. Never the link, never a key. */
    readonly detail?: string,
    options: { responded?: boolean } = {}
  ) {
    super(SIGN_IN_FAILURE_MESSAGES[reason])
    this.name = 'SignInError'
    this.responded = options.responded ?? false
  }

  /** The sign-in versions asked before this ended: prove's, then the grant's. For the Release log. */
  tried?: { prove?: OobVersion[]; grant?: OobVersion[] }

  /**
   * Whether the grant may already have reached the community (`respond` was
   * sent, answered or not). Then the sign-in must NOT be cancelled: the VTC
   * cancels a request it already approved (findings G2).
   */
  readonly responded: boolean

  /** The agent holds another UV key than the one that signed the approval. */
  otherUvKey?: boolean
}

/**
 * A detail as the Release log may keep it: no link, no key, no document, a DID to its prefix (releaseLog's rule),
 * and short. A detail is a check's name or an error's words, which can quote any of these.
 */
function forTheLog(detail: string): string {
  const kept = detail
    .replace(/https?:\/\/\S+/g, '<link>')
    .replace(/\{[^]*\}/g, '{…}')
    .replace(/did:key:z[1-9A-HJ-NP-Za-km-z]+/g, 'did:key:…')
    .replace(/(did:[a-z0-9]+:)([^\s:"',)]{8})[^\s"',)]*/g, '$1$2…')
    .replace(/\bz[1-9A-HJ-NP-Za-km-z]{20,}/g, '…')
  return kept.length > 200 ? `${kept.slice(0, 199)}…` : kept
}

/**
 * The one Release line a sign-in that ended leaves (IN-390: nothing said which check ended one): its reason, the
 * detail, and the versions asked. An error that is not a sign-in error is named by its kind only.
 */
export function signInEndLine(error: unknown): string {
  if (!(error instanceof SignInError)) {
    const kind = error instanceof Error ? error.name : typeof error
    return `[SignIn] not signed in: unknown (${kind})`
  }
  const parts = [`[SignIn] not signed in: ${error.reason}${error.detail ? ` (${forTheLog(error.detail)})` : ''}`]
  if (error.tried?.prove?.length) parts.push(`prove ${error.tried.prove.join('>')}`)
  if (error.tried?.grant?.length) parts.push(`grant ${error.tried.grant.join('>')}`)
  return parts.join('; ')
}

/**
 * The community's refusals, by their FULL code: the VTC sends
 * `auth/oob/claim:alreadyClaimed`, not the bare `alreadyClaimed` the browser
 * plugin matches (findings G3). An unknown code is `refused`.
 */
const REFUSALS: Record<string, SignInFailure> = {
  'auth/oob/claim:alreadyClaimed': 'alreadyClaimed',
  // One try: a wrong number declines the request (vtc-service oob_tasks.rs:689-695).
  'auth/oob/prove:numberMismatch': 'wrongNumber',
  'auth/oob:requestExpired': 'expired',
  'auth/oob:requestNotFound': 'notFound',
}

/**
 * The throwaway key (K_a) that signs everything the wallet sends the
 * community for one sign-in, as an Ed25519 `did:key`.
 *
 * Held in memory, with @noble/curves, not in Credo's KMS:
 * `signDocumentProof` signs only through the agent's KMS, and a key made
 * there is written to the wallet's store and outlives the sign-in unless it
 * is found and deleted; the in-memory `ephemeral` KMS backend is reserved for
 * the VTA's persona keys (`vta-copy:` ids). K_a has no use beyond one
 * sign-in, is never a persona key, and is dropped with the session. The proof
 * is the same eddsa-jcs-2022 proof `signDocumentProof` makes (the same JCS,
 * the same whole-second timestamps), so the community reads them alike.
 */
export type ThrowawayKey = {
  did: string
  verificationMethod: string
  sign: (document: Record<string, unknown>, proofPurpose: ProofPurpose) => Record<string, unknown>
}

/** A did:key's multibase: base58btc of the Ed25519 multicodec (0xed01) and the raw key. */
function ed25519Multikey(publicKey: Uint8Array): string {
  const prefixed = new Uint8Array(2 + publicKey.length)
  prefixed.set([0xed, 0x01], 0)
  prefixed.set(publicKey, 2)
  return `z${TypedArrayEncoder.toBase58(prefixed)}`
}

/** An eddsa-jcs-2022 proof's configuration and the 64 bytes its signature covers. */
function eddsaJcsProofInput(
  document: Record<string, unknown>,
  verificationMethod: string,
  proofPurpose: ProofPurpose
): { proofConfig: Record<string, unknown>; signedInput: Uint8Array } {
  const proofConfig = {
    type: 'DataIntegrityProof',
    cryptosuite: 'eddsa-jcs-2022',
    created: wireTimestamp(wholeSecond()),
    verificationMethod,
    proofPurpose,
  }
  const configHash = sha256(new TextEncoder().encode(jcsCanonicalize(proofConfig)))
  const documentHash = sha256(new TextEncoder().encode(jcsCanonicalize(document)))
  const signedInput = new Uint8Array(64)
  signedInput.set(configHash, 0)
  signedInput.set(documentHash, 32)
  return { proofConfig, signedInput }
}

/** An eddsa-jcs-2022 proof over `document` by `secretKey`, named as `verificationMethod`. */
export function signWithKey(
  document: Record<string, unknown>,
  secretKey: Uint8Array,
  verificationMethod: string,
  proofPurpose: ProofPurpose
): Record<string, unknown> {
  const { proofConfig, signedInput } = eddsaJcsProofInput(document, verificationMethod, proofPurpose)
  const signature = ed25519.sign(signedInput, secretKey)
  return { ...document, proof: { ...proofConfig, proofValue: `z${TypedArrayEncoder.toBase58(signature)}` } }
}

/**
 * The same proof, made by a signer that holds its key elsewhere — the phone's
 * biometric-gated UV key, whose signature is made only after Face ID
 * (`uvKey.uvSign`). `sign` gets the 64-byte signing input and returns the raw
 * 64-byte Ed25519 signature.
 */
export async function signWithSigner(
  document: Record<string, unknown>,
  sign: (signedInput: Uint8Array) => Promise<Uint8Array>,
  verificationMethod: string,
  proofPurpose: ProofPurpose
): Promise<Record<string, unknown>> {
  const { proofConfig, signedInput } = eddsaJcsProofInput(document, verificationMethod, proofPurpose)
  const signature = await sign(signedInput)
  return { ...document, proof: { ...proofConfig, proofValue: `z${TypedArrayEncoder.toBase58(signature)}` } }
}

/** A fresh K_a. Its secret stays inside the closure. */
export function newThrowawayKey(secretKey: Uint8Array = ed25519.utils.randomSecretKey()): ThrowawayKey {
  const multikey = ed25519Multikey(ed25519.getPublicKey(secretKey))
  const did = `did:key:${multikey}`
  const verificationMethod = `${did}#${multikey}`
  return {
    did,
    verificationMethod,
    sign: (document, proofPurpose) => signWithKey(document, secretKey, verificationMethod, proofPurpose),
  }
}

/** Now, to the whole second: the VTC rebuilds instants without a fraction. */
const wholeSecond = () => new Date(Math.floor(Date.now() / 1000) * 1000)

/** A Trust Task envelope, as the member portal and the browser plugin build one. */
export function oobEnvelope(
  type: string,
  payload: Record<string, unknown>,
  issuer: string,
  recipient: string,
  parentThreadId: string
): Record<string, unknown> {
  return {
    id: `urn:uuid:${utils.uuid()}`,
    type,
    issuer,
    recipient,
    issuedAt: wireTimestamp(wholeSecond()),
    // Without it the VTC answers `malformedRequest` (findings, step 4).
    parentThreadId,
    payload,
  }
}

/** A DID document as sign-in reads it. */
export type SignInDidDocument = {
  id?: string
  service?: { id?: string; type?: unknown; serviceEndpoint?: unknown }[]
  [member: string]: unknown
}

export type SignInDeps = {
  /**
   * The community's DID document, its log VERIFIED (a did:webvh; a did:webs is not, see {@link agentDidResolver}),
   * or a throw.
   * Production: the Credo agent's resolver ({@link agentDidResolver}).
   */
  resolveDid: (did: string) => Promise<SignInDidDocument>
  /** POST a document as JSON and return the answer's JSON, error documents included. Production: {@link httpsPost}. */
  post: (url: string, document: Record<string, unknown>) => Promise<unknown>
  /** Whether OpenVTI Keyring's own records hold a current membership of this community. */
  isKnownCommunity: (vtcDid: string) => boolean | Promise<boolean>
  /**
   * How the claim is sent: `make` signs a claim, again when a retry needs a new document. The answer, and the
   * document that drew it. Default: once ({@link sendToCommunity}); a Farm's sign-in passes its retry rules
   * (farmSignIn.sendToFarm).
   */
  send?: (base: string, make: () => Record<string, unknown>) => Promise<SentDocument>
  /** Never the operational exchange: a Farm's sign-in speaks claim 0.2 / prove, grant and respond 0.3 only. */
  attestedOnly?: boolean
  /** A fresh K_a; a test passes its own. */
  newKey?: () => ThrowawayKey
  /** Now, in seconds. */
  now?: () => number
}

/** A document sent, and the answer it drew. */
export type SentDocument = { answer: Record<string, unknown>; document: Record<string, unknown> }

/** A claimed sign-in: what the next steps (identify, prove, grant) need. */
export type ClaimedSignIn = {
  requestId: string
  vtcDid: string
  /** The `TrustTaskHTTPS` endpoint every later step posts to. */
  base: string
  /** The `SignInPortal` origin: the website the person is signing in to. */
  portalOrigin: string
  decisionDeadline: number
  keyA: ThrowawayKey
  /** The community's whole signed answer. */
  answer: Record<string, unknown>
  /** Present when claimed at 0.4: the reply ids accepted so far, so that none is accepted twice. */
  operational?: { seenReplyIds: Set<string> }
}

const nowSeconds = (deps: { now?: () => number }) => deps.now?.() ?? Math.floor(Date.now() / 1000)

export const tasksUrl = (base: string) => `${base.replace(/\/+$/, '')}/trust-tasks`

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

/** A `trust-task-error` answer's code, or undefined for any other answer. */
function errorCode(answer: Record<string, unknown>): string | undefined {
  if (!String(answer.type ?? '').includes('/trust-task-error/')) return undefined
  const payload = isObject(answer.payload) ? answer.payload : {}
  return typeof payload.code === 'string' ? payload.code : ''
}

/**
 * POST a document to the community's Trust Task endpoint and return its
 * answer; a refusal or a failure to reach it is a {@link SignInError}.
 * `responded` marks the errors of a `respond` send (see {@link SignInError.responded}).
 */
export async function sendToCommunity(
  deps: Pick<SignInDeps, 'post'>,
  base: string,
  document: Record<string, unknown>,
  options: { responded?: boolean } = {}
): Promise<Record<string, unknown>> {
  let answer: unknown
  try {
    answer = await deps.post(tasksUrl(base), document)
  } catch (e) {
    throw new SignInError('unreachable', e instanceof Error ? e.message : String(e), options)
  }
  if (!isObject(answer)) throw new SignInError('badAnswer', 'the answer is not a JSON object', options)
  const code = errorCode(answer)
  if (code !== undefined) throw new SignInError(REFUSALS[code] ?? 'refused', code || 'an error with no code', options)
  return answer
}

/** The community's name to show: the one in OpenVTI Keyring's records, else its DID — never the answer's `service.name`. */
export const signInCommunityLabel = (recordedName: string | undefined, vtcDid: string): string =>
  recordedName?.trim() || vtcDid

/** The origin of an https URL, or undefined. */
function originOf(url: string): string | undefined {
  try {
    return new URL(url).origin
  } catch {
    return undefined
  }
}

/** Read a scanned link as a sign-in, or say why it isn't one OpenVTI Keyring can carry through. */
function signInTrigger(link: string | TriggerAccept, now: number): TriggerAccept {
  if (typeof link !== 'string') return link
  const action = triggerAction(readTrigger(link, { now }))
  if (action.kind === 'proceed' && action.flow === 'sign-in') return action.trigger
  const ui = action.kind === 'say' ? action.ui : 'update'
  throw new SignInError(ui === 'pass-on' ? 'invalid' : ui)
}

/** How old an operational reply may be; how far ahead of this phone's clock, {@link TRUST_TASK_PROOF_CLOCK_SKEW_MS}. */
const REPLY_MAX_AGE_SECONDS = 5 * 60

/**
 * What the operational exchange asks of a community's reply beyond its `authentication` proof, a reason when it
 * fails: such a proof carries no challenge or domain, so the reply must be addressed to this claim key, be fresh,
 * and have an id not accepted before (VTI-KEY-107). An id that passes is recorded.
 */
export function operationalReplyProblem(
  reply: Record<string, unknown>,
  expected: { keyA: string; seenReplyIds: Set<string>; now: number }
): string | undefined {
  if (reply.recipient !== expected.keyA) return 'the reply is not addressed to this claim key'
  const issuedAt = typeof reply.issuedAt === 'string' ? Date.parse(reply.issuedAt) / 1000 : NaN
  if (
    !(
      issuedAt >= expected.now - REPLY_MAX_AGE_SECONDS &&
      issuedAt <= expected.now + TRUST_TASK_PROOF_CLOCK_SKEW_MS / 1000
    )
  ) {
    return 'the reply was not issued just now'
  }
  if (typeof reply.id !== 'string' || !reply.id) return 'the reply has no id'
  if (expected.seenReplyIds.has(reply.id)) return 'the reply was seen before'
  expected.seenReplyIds.add(reply.id)
  return undefined
}

/**
 * Check the community's answer to a claim; a reason when it fails. Every
 * check is one the spec asks of the wallet (claim/spec.md), and each was
 * measured against a live community by ref-22.
 */
async function answerProblem(
  answer: Record<string, unknown>,
  expected: {
    vtcDid: string
    vtcDocument: SignInDidDocument
    claimId: string
    keyA: string
    requestId: string
    portalOrigin: string
    now: number
    /** Set for claim 0.4. */
    seenReplyIds?: Set<string>
  }
): Promise<string | undefined> {
  // The document already resolved is the one checked against: no second
  // resolution that could answer differently.
  const resolver = { dids: { resolveDidDocument: async () => expected.vtcDocument } } as unknown as Agent
  const proofPurpose: ProofPurpose = expected.seenReplyIds ? 'authentication' : 'assertionMethod'
  if (!(await verifyDocumentProof(resolver, answer, expected.vtcDid, { proofPurpose }))) {
    return `the answer is not signed by a key under the community's ${proofPurpose}`
  }
  if (expected.seenReplyIds) {
    const { keyA, seenReplyIds, now } = expected
    const problem = operationalReplyProblem(answer, { keyA, seenReplyIds, now })
    if (problem) return problem
  }
  if (answer.threadId !== expected.claimId) return 'the answer does not thread to the claim'
  if (answer.recipient !== expected.keyA) return 'the answer is not addressed to this claim key'
  const payload = isObject(answer.payload) ? answer.payload : {}
  if (payload.requestId !== expected.requestId) return 'the answer names another request'
  const service = isObject(payload.service) ? payload.service : {}
  if (service.did !== expected.vtcDid) return 'the answer names another community'
  if (payload.purpose !== LOGIN) return 'the answer is not for signing in'
  if (payload.origin !== expected.portalOrigin) return "the answer's origin is not the community's sign-in portal"
  const deadline = decisionDeadlineOf(payload)
  if (deadline === undefined) return 'the answer has no decision deadline'
  if (deadline <= expected.now) return 'the decision deadline has passed'
  return undefined
}

/**
 * Claim a scanned sign-in code for this phone. On success the browser shows
 * its two-digit number and waits; the caller asks the person to confirm and
 * carries on with identify. Throws a {@link SignInError} otherwise — before
 * any network call when the code cannot be used or the community is not one
 * this phone has joined.
 *
 * @versionLadder auth/oob/claim
 */
export async function claimSignIn(link: string | TriggerAccept, deps: SignInDeps): Promise<ClaimedSignIn> {
  const trigger = signInTrigger(link, nowSeconds(deps))
  const vtcDid = trigger.from
  const requestId = trigger.id

  // Local, and first: a code from a community this phone has not joined
  // reaches nobody, not even the community's DID host.
  if (!(await deps.isKnownCommunity(vtcDid))) throw new SignInError('notAMember')

  let vtcDocument: SignInDidDocument
  try {
    vtcDocument = await deps.resolveDid(vtcDid)
  } catch (e) {
    throw new SignInError('unreachable', e instanceof Error ? e.message : String(e))
  }
  if (vtcDocument.id !== vtcDid) throw new SignInError('badAnswer', 'the DID document is for another DID')

  // By type, from the verified document; the link names no endpoint.
  const base = serviceEndpointOfType(vtcDocument, TRUST_TASK_HTTPS)
  const portal = serviceEndpointOfType(vtcDocument, SIGN_IN_PORTAL)
  const portalOrigin = portal ? originOf(portal) : undefined
  if (!base || !portalOrigin) throw new SignInError('noSignIn')

  const keyA = (deps.newKey ?? newThrowawayKey)()
  // K_a proves control of itself to the community: `authentication`.
  const claimAt = (type: string) =>
    keyA.sign(oobEnvelope(type, { requestId }, keyA.did, vtcDid, requestId), 'authentication')
  const send = async (type: string): Promise<SentDocument> => {
    if (deps.send) return deps.send(base, () => claimAt(type))
    const document = claimAt(type)
    return { answer: await sendToCommunity(deps, base, document), document }
  }
  // The exchange is fixed by the claim's version: a community refuses a prove of the other one and ends the request.
  // A community that does not serve a version refuses it at dispatch, before the request is touched, so it is
  // claimed again at the next. One whose document has `keyRoles` (key assurance level 2 or above) is asked the
  // operational exchange first. Any other is asked the attested one first, so that a level-1 community keeps taking
  // a member whose agent signs nothing newer (the agent is only asked after the claim); a level-2 community refuses
  // it, and is claimed at 0.4.
  const newestFirst = [OOB_TASKS.claim04, OOB_TASKS.claim02, OOB_TASKS.claim]
  const [operationalClaim, ...attested] = newestFirst
  const ladder: string[] = deps.attestedOnly
    ? attested
    : vtcDocument.keyRoles
      ? newestFirst
      : [...attested, operationalClaim]
  let type = ladder[0]
  let sent: SentDocument | undefined
  for (let i = 0; !sent; ) {
    try {
      sent = await send(type)
    } catch (error) {
      // Past claim/0.4 only for the version itself; claim 0.2 and 0.1 also for the type, as communities before
      // 0.2 have answered it.
      const unsupported =
        error instanceof SignInError &&
        error.reason === 'refused' &&
        (type === OOB_TASKS.claim04 ? isUnsupportedVersionCode(error.detail) : isUnsupportedTaskCode(error.detail))
      if (!unsupported || ++i >= ladder.length) throw error
      type = ladder[i]
    }
  }
  const operational = type === OOB_TASKS.claim04 ? { seenReplyIds: new Set<string>() } : undefined
  const { answer } = sent
  const problem = await answerProblem(answer, {
    vtcDid,
    vtcDocument,
    claimId: sent.document.id as string,
    keyA: keyA.did,
    requestId,
    portalOrigin,
    now: nowSeconds(deps),
    seenReplyIds: operational?.seenReplyIds,
  })
  if (problem) throw new SignInError('badAnswer', problem)

  return {
    requestId,
    vtcDid,
    base,
    portalOrigin,
    decisionDeadline: decisionDeadlineOf(answer.payload as Record<string, unknown>) as number,
    keyA,
    answer,
    ...(operational ? { operational } : {}),
  }
}

/**
 * Give a claimed sign-in up: how OpenVTI Keyring declines, too, since the VTA refuses
 * a declining grant (findings G1). Never sent after `respond` — the VTC would
 * cancel a request already approved (G2). The answer is signed for
 * `authentication`, not `assertionMethod`, and carries nothing the wallet acts
 * on, so only its status is read.
 */
export async function cancelSignIn(
  session: Pick<ClaimedSignIn, 'requestId' | 'vtcDid' | 'base' | 'keyA'>,
  deps: Pick<SignInDeps, 'post'>
): Promise<{ cancelled: boolean }> {
  const { requestId, vtcDid, base, keyA } = session
  const cancel = keyA.sign(oobEnvelope(OOB_TASKS.cancel, { requestId }, keyA.did, vtcDid, requestId), 'authentication')
  const answer = await sendToCommunity(deps, base, cancel)
  const payload = isObject(answer.payload) ? answer.payload : {}
  return { cancelled: payload.status === 'cancelled' }
}

/** How long a sign-in request may take to answer. The VTC holds a claim open only briefly. */
export const SIGN_IN_POST_TIMEOUT_MS = 40_000

/**
 * POST a Trust Task document to the HTTPS binding and return the answer's
 * JSON, error documents included (they are answers too). No Origin header: the
 * VTC takes a request only from its portal's origin, and a wallet is not that
 * (findings M2) — it never sends a request, only what follows one.
 */
export async function httpsPost(url: string, document: Record<string, unknown>): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SIGN_IN_POST_TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(document),
      signal: controller.signal,
    })
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The Credo agent's resolver as sign-in's `resolveDid`: Credo's did:webvh
 * resolver (`RetryingWebVhDidResolver`, over didwebvh-ts) returns a document
 * only when its log verifies. A did:webs (a SEDI community) goes through
 * `WebsDidResolver`, which is NOT KEL-verified: its keys are what the host
 * publishes over HTTPS, as a did:web's are. Bounded and retried, as every other community
 * lookup in OpenVTI Keyring is, so a host that never answers cannot hold the screen.
 */
export const agentDidResolver =
  (agent: Agent) =>
  async (did: string): Promise<SignInDidDocument> => {
    const document = await resolveDidDocumentRetrying(agent, did)
    return document.toJSON() as SignInDidDocument
  }
