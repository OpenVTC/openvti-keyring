/**
 * The app's {@link PairChannel}: `K_p` on the link's mediator (bam-5 R4, R11). It names the mediator as the agent does
 * (the plugin's `pair_mailbox.rs`, `mediator_did_for`): the host's own did:webvh from its `/.well-known/did.jsonl`,
 * else `did:web:<host>`. It signs `K_p` in, switches on both forwarded flags with one signed
 * `messaging/account/update`, and counts the account open only when the answer shows both on, as the chat's
 * self-grant does (`chat/carrier.ts`). Each pairing message goes as the chat's documents do: a DIDComm plaintext whose
 * `type` is the document's and whose `body` is the signed document, which is what the agent reads (`body`).
 *
 * The mailbox's addresses: its host meets the link host rules (`readHost`); its DID files are used only when they came,
 * unredirected, from the address asked for, and are at most {@link DID_FILE_MAX_BYTES}; its DID document is read from
 * those files (not through the agent's resolver); and the addresses that document gives are https and wss, with no
 * user name or port, on the mailbox's own host or a name under it ({@link pairEndpointsProblem}). A development build
 * may use a lab on this computer or its network (`localLabs.ts`).
 *
 * @module connected-agents/pairClaim/channel
 */
import { type Agent, DidDocument, utils } from '@credo-ts/core'
import type { DidCommV2PlaintextMessage } from '@credo-ts/didcomm'
import { signDocumentProof, wireTimestamp } from '@bifold/trust-tasks'
import { resolveDIDFromLog } from 'didwebvh-ts'

import { kmsVerifier, logProblem } from '../../../utils/RetryingWebVhDidResolver'
import { readHost } from '../../trust-tasks/module/hostRules'
import { utf8ByteLength } from '../../trust-tasks/module/triggerLink'
import {
  mediatorEndpointsOf,
  type MediatorSchemes,
  vtiClientIdentityFromDid,
  type VtiClientIdentity,
  type VtiMediatorEndpoints,
  VtiMediatorSession,
} from '../../trust-tasks/module/VtiMediatorTransport'
import {
  mailboxAccountKey,
  MEDIATOR_ACCOUNT_UPDATE,
  MEDIATOR_ASK_ERROR_FORMAT,
} from '../../trust-tasks/module/walletMailbox'
import { errorName } from '../chat/errorName'
import { mediatorRefusalOf } from '../chat/carrier'
import { isDevelopmentBuild, isLocalLabHost } from './localLabs'
import type { SignedPairDocument } from './messages'
import type { PairChannel } from './session'

const LOG_PREFIX = '[ConnectedAgents:Pairing]'
const PLAIN = 'application/didcomm-plain+json'
/**
 * How long the did.jsonl read may take: the plugin's own bound (`mediator_did_for`, 15 s). A read that takes longer is
 * a failed read, never a fallback (see {@link pairMediatorDid}).
 */
export const DID_LOG_TIMEOUT_MS = 15_000

/**
 * The did.jsonl read: `ok` with its text, `none` when the host publishes no log (404), `failed` when it could not be
 * read at all (offline, a timeout, any other status).
 */
export type DidLogRead = { read: 'ok'; text: string } | { read: 'none' } | { read: 'failed' }

/** What the channel needs of a mediator session: {@link VtiMediatorSession} in the app, a fake in tests. */
export interface PairMediatorSession {
  start(): Promise<void>
  stop(): Promise<void>
  sendToSettled(peerDid: string, plaintext: DidCommV2PlaintextMessage): Promise<unknown>
  ask(document: Record<string, unknown>): Promise<DidCommV2PlaintextMessage>
}

export interface PairChannelDeps {
  /** The read of `https://<host>/.well-known/did.jsonl`. Default `fetch`, bounded by {@link DID_LOG_TIMEOUT_MS}. */
  readDidLog?: (host: string) => Promise<DidLogRead>
  /** The read of `https://<host>/.well-known/did.json`, for a mailbox with no did:webvh. Default {@link fetchDidJson}. */
  readDidJson?: (host: string) => Promise<DidLogRead>
  /**
   * The mailbox's addresses. Default: {@link pairMediatorDocument} read by `mediatorEndpointsOf`, https and wss only.
   * Whatever it gives is checked by {@link pairEndpointsProblem} before anything is sent.
   */
  resolveMediator?: (agent: Agent, mediatorDid: string) => Promise<VtiMediatorEndpoints>
  /** A local lab's allowance (`localLabs.ts`). Default: only in a development build. */
  allowLocalLabs?: boolean
  identityOf?: (agent: Agent, did: string) => Promise<VtiClientIdentity>
  makeSession?: (
    agent: Agent,
    identity: VtiClientIdentity,
    mediator: VtiMediatorEndpoints,
    onMessage: (plaintext: DidCommV2PlaintextMessage) => Promise<void>
  ) => PairMediatorSession
  signForMediator?: (document: Record<string, unknown>, did: string) => Promise<Record<string, unknown>>
  now?: () => number
}

/** The last entry's `state.id` of a did:webvh log, if it is `did:webvh:<scid>:<host>` for this very host. */
export function webvhDidFromLog(host: string, log: string): string | undefined {
  const lines = log.split('\n').filter((line) => line.trim() !== '')
  const last = lines[lines.length - 1]
  if (!last) return undefined
  let id: unknown
  try {
    id = (JSON.parse(last) as { state?: { id?: unknown } }).state?.id
  } catch {
    return undefined
  }
  if (typeof id !== 'string') return undefined
  const parts = id.split(':')
  // did:webvh:<scid>:<host>, a SCID and the host with no path: the mediator's own DID, not one served below it, as the
  // plugin's `webvh_did_from_log` reads it. `_m` never carries a port (bam-5 R10; `readMediator` refuses one), so the
  // host never holds a colon.
  return parts.length === 4 && parts[0] === 'did' && parts[1] === 'webvh' && parts[2] !== '' && parts[3] === host
    ? id
    : undefined
}

/**
 * The most of a mailbox's did.jsonl or did.json the phone reads. A mailbox's log is one entry of about 3 KB
 * (2026-12-29) and grows by one entry per key change: this is far above any such log and far below what a phone holds
 * with ease.
 */
export const DID_FILE_MAX_BYTES = 256 * 1024

const READ_FAILED: DidLogRead = { read: 'failed' }

/**
 * One GET of a mailbox's DID file. An answer is used only when it came, unredirected, from the address asked for:
 * `response.url` is that address, exactly, and an answer that names no address (an empty or missing `response.url`)
 * is not used either. On a phone that compare is what holds: React Native fills `response.url` with the address that
 * answered on both platforms (Android, OkHttp's `response.request().url()`; iOS, `NSURLResponse.URL`, read in
 * `RCTNetworking.mm`), while its fetch never sets `response.redirected` and does not act on `redirect: 'error'`. Both are
 * still checked and passed, for a fetch that does (Node, a browser). The address is built from a host already lower-cased,
 * port-free and plain ASCII (`pairMailboxHostAllowed`), so the platform hands it back unchanged.
 *
 * If the platform gave no response URL at all, whatwg-fetch would take the answer's own `X-Request-URL` header instead.
 * React Native does not do that for an HTTP answer, which always carries its URL; a change to it, or to the fetch
 * polyfill, should be checked against this.
 *
 * Size: a Content-Length over the cap is refused before the body is read, and a body over it once it is read (React
 * Native reads the whole body before `text()` answers).
 */
export async function readMailboxFile(url: string, fetchImpl: typeof fetch = fetch): Promise<DidLogRead> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), DID_LOG_TIMEOUT_MS)
  try {
    const response = await fetchImpl(url, { signal: controller.signal, redirect: 'error' })
    if (response.redirected === true) return READ_FAILED
    if (response.url !== url) return READ_FAILED
    if (response.status === 404) return { read: 'none' }
    if (!response.ok) return READ_FAILED
    const length = Number(response.headers?.get?.('content-length') ?? undefined)
    if (Number.isFinite(length) && length > DID_FILE_MAX_BYTES) return READ_FAILED
    const text = await response.text()
    return utf8ByteLength(text) > DID_FILE_MAX_BYTES ? READ_FAILED : { read: 'ok', text }
  } catch {
    return READ_FAILED
  } finally {
    clearTimeout(timer)
  }
}

/** The mailbox's `https://<host>/.well-known/did.jsonl`, read by {@link readMailboxFile}. */
export const fetchDidLog = (host: string, fetchImpl?: typeof fetch): Promise<DidLogRead> =>
  readMailboxFile(`https://${host}/.well-known/did.jsonl`, fetchImpl)

/** The mailbox's `https://<host>/.well-known/did.json` (its did:web), read by {@link readMailboxFile}. */
export const fetchDidJson = (host: string, fetchImpl?: typeof fetch): Promise<DidLogRead> =>
  readMailboxFile(`https://${host}/.well-known/did.json`, fetchImpl)

/** The DID the mailbox answers to, and the log it was read from when it is a did:webvh. */
export type PairMediatorNamed = { did: string; log?: string }

/** {@link pairMediatorDid}, with the log kept for {@link pairMediatorDocument}. */
export async function pairMediatorNamed(
  host: string,
  readDidLog: (host: string) => Promise<DidLogRead> = fetchDidLog
): Promise<PairMediatorNamed | undefined> {
  const log = await readDidLog(host).catch((): DidLogRead => READ_FAILED)
  if (log.read === 'failed') return undefined
  const webvh = log.read === 'ok' ? webvhDidFromLog(host, log.text) : undefined
  return webvh && log.read === 'ok' ? { did: webvh, log: log.text } : { did: `did:web:${host}` }
}

/**
 * The DID the link's mediator answers to, as the agent names it: its did:webvh, else `did:web:<host>` for a mediator
 * that publishes no did:webvh (a log read that names none, or no log at all). Undefined when the log could not be read:
 * a mediator that holds its keys under its did:webvh refuses a sign-in addressed to its did:web form (the plugin's
 * `webvh_did_from_log`), so a guess here would fail the sign-in later with a line that blames the mediator. The phone
 * says it could not reach the terminal instead, and the person runs `pair` again.
 */
export async function pairMediatorDid(
  host: string,
  readDidLog: (host: string) => Promise<DidLogRead> = fetchDidLog
): Promise<string | undefined> {
  return (await pairMediatorNamed(host, readDidLog))?.did
}

/**
 * The mailbox's DID document, from the pairing's own reads ({@link readMailboxFile}), not through the agent's resolver:
 * its did:webvh from the log already read, checked as the app's resolver checks one (its signatures, its SCID, its
 * `id`, not deactivated; `RetryingWebVhDidResolver.ts`), else its did:web from `/.well-known/did.json`, whose `id`
 * must be that did:web. The log is checked from that text alone: its entries must be signed by a `did:key`, and a log
 * that needs witnesses is refused.
 */
export async function pairMediatorDocument(
  agent: Agent,
  host: string,
  named: PairMediatorNamed,
  readDidJson: (host: string) => Promise<DidLogRead> = fetchDidJson
): Promise<DidDocument> {
  if (named.log !== undefined) {
    const entries = named.log
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as { proof?: unknown })
    const byDidKey = (proof: unknown) =>
      typeof (proof as { verificationMethod?: unknown })?.verificationMethod === 'string' &&
      (proof as { verificationMethod: string }).verificationMethod.startsWith('did:key:')
    if (!entries.every((entry) => Array.isArray(entry.proof) && entry.proof.length > 0 && entry.proof.every(byDidKey)))
      throw new Error('the mailbox log is signed by something other than a did:key')
    const { doc, meta } = await resolveDIDFromLog(entries as Parameters<typeof resolveDIDFromLog>[0], {
      verifier: kmsVerifier(agent.context),
      witnessProofs: [],
    })
    if (!doc) throw new Error('the mailbox log does not check')
    const problem = logProblem(named.did, doc, meta)
    if (problem) throw new Error(problem)
    return DidDocument.fromJSON(doc)
  }
  const read = await readDidJson(host)
  if (read.read !== 'ok') throw new Error('the mailbox publishes no DID document')
  const json = JSON.parse(read.text) as { id?: unknown }
  if (json?.id !== named.did) throw new Error('the mailbox DID document is not its own')
  return DidDocument.fromJSON(json)
}

/** The schemes D63 pairing takes from a mailbox's DID document: https and wss (and, for a local lab, http and ws). */
const PAIR_SCHEMES: MediatorSchemes = { http: ['https://'], ws: ['wss://'] }
const LOCAL_LAB_SCHEMES: MediatorSchemes = { http: ['https://', 'http://'], ws: ['wss://', 'ws://'] }

/** Whether `host` may be the pairing's mailbox: the link host rules, or a local lab in a development build. */
export function pairMailboxHostAllowed(host: string, allowLocalLabs: boolean = isDevelopmentBuild()): boolean {
  return readHost(host) === host || (allowLocalLabs && isLocalLabHost(host))
}

/**
 * Why the addresses a mailbox's DID document gives may not be used, or undefined when they may. Each is https (the
 * sign-in) or wss (the socket), with no user name and no port, and its host meets the link host rules and is the
 * mailbox's own host or a name under it. A local lab in a development build may use http, ws and a port.
 */
export function pairEndpointsProblem(
  host: string,
  endpoints: Pick<VtiMediatorEndpoints, 'authEndpoint' | 'wsEndpoint'>,
  allowLocalLabs: boolean = isDevelopmentBuild()
): string | undefined {
  const local = allowLocalLabs && isLocalLabHost(host)
  const checks: [string, string, string][] = [
    [endpoints.authEndpoint, 'https://', 'http://'],
    [endpoints.wsEndpoint, 'wss://', 'ws://'],
  ]
  for (const [uri, secure, plain] of checks) {
    const scheme = uri.startsWith(secure) ? secure : local && uri.startsWith(plain) ? plain : undefined
    if (!scheme) return `an address that is not ${secure.slice(0, -3)}`
    const authority = uri.slice(scheme.length).split(/[/?#]/)[0]
    if (authority.includes('@')) return 'an address with a user name'
    let name = authority
    const colon = authority.lastIndexOf(':')
    if (colon !== -1) {
      if (!local) return 'an address with a port'
      if (!/^\d{1,5}$/.test(authority.slice(colon + 1))) return 'an address with an unreadable port'
      name = authority.slice(0, colon)
    }
    const lower = name.toLowerCase()
    const read = readHost(name) ?? (local && isLocalLabHost(lower) ? lower : undefined)
    if (read === undefined) return 'an address whose host breaks the host rules'
    if (read !== host && !read.endsWith(`.${host}`)) return 'an address on another host'
  }
  return undefined
}

/** `K_p` on the mediator at `host`. One per pairing; closed when the pairing ends. */
export function mediatorPairChannel(
  agent: Agent,
  pairingKey: string,
  host: string,
  deps: PairChannelDeps = {}
): PairChannel {
  const handlers = new Set<(body: unknown) => void>()
  let session: PairMediatorSession | undefined
  let closed = false

  const onMessage = async (plaintext: DidCommV2PlaintextMessage): Promise<void> => {
    if (plaintext.to && plaintext.to.length > 0 && !plaintext.to.includes(pairingKey)) return
    for (const handler of [...handlers]) handler(plaintext.body)
  }

  /** R4: both flags on, read back from the mediator's answer. */
  const selfGrant = async (
    open: PairMediatorSession,
    mediator: string
  ): Promise<'open' | 'refused' | 'unreachable'> => {
    const document = {
      id: `urn:uuid:${utils.uuid()}`,
      type: MEDIATOR_ACCOUNT_UPDATE,
      issuer: pairingKey,
      recipient: mediator,
      issuedAt: wireTimestamp(),
      ...MEDIATOR_ASK_ERROR_FORMAT,
      payload: { did: mailboxAccountKey(pairingKey), acl: { sendForwarded: true, receiveForwarded: true } },
    }
    let answer: DidCommV2PlaintextMessage
    try {
      const signed = deps.signForMediator
        ? await deps.signForMediator(document, pairingKey)
        : await signDocumentProof(agent, document, pairingKey, { proofPurpose: 'authentication' })
      answer = await open.ask(signed)
    } catch (error) {
      return mediatorRefusalOf(error) ? 'refused' : 'unreachable'
    }
    const payload = (answer.body as { payload?: unknown } | undefined)?.payload as
      | { account?: { acl?: Record<string, unknown> }; acl?: Record<string, unknown> }
      | undefined
    const acl = payload?.account?.acl ?? payload?.acl
    return acl?.sendForwarded === true && acl?.receiveForwarded === true ? 'open' : 'refused'
  }

  return {
    async open() {
      if (closed) return 'unreachable'
      let opened: PairMediatorSession
      let named: string | undefined
      const allowLocalLabs = deps.allowLocalLabs ?? isDevelopmentBuild()
      if (!pairMailboxHostAllowed(host, allowLocalLabs)) {
        agent.config.logger.info(`${LOG_PREFIX} the pairing mailbox's host breaks the host rules`)
        return 'unreachable'
      }
      try {
        const found = await pairMediatorNamed(host, deps.readDidLog)
        if (found === undefined) {
          agent.config.logger.info(`${LOG_PREFIX} the pairing mediator's did.jsonl could not be read`)
          return 'unreachable'
        }
        named = found.did
        const mediator = deps.resolveMediator
          ? await deps.resolveMediator(agent, found.did)
          : mediatorEndpointsOf(
              found.did,
              await pairMediatorDocument(agent, host, found, deps.readDidJson),
              allowLocalLabs && isLocalLabHost(host) ? LOCAL_LAB_SCHEMES : PAIR_SCHEMES
            )
        const problem = pairEndpointsProblem(host, mediator, allowLocalLabs)
        if (problem) {
          agent.config.logger.info(`${LOG_PREFIX} the pairing mailbox's DID document gives ${problem}`)
          return 'unreachable'
        }
        const identity = await (deps.identityOf ?? vtiClientIdentityFromDid)(agent, pairingKey)
        opened = deps.makeSession
          ? deps.makeSession(agent, identity, mediator, onMessage)
          : new VtiMediatorSession(agent, identity, mediator, {
              owner: 'agent-pairing',
              onMessage,
              onError: (error) => agent.config.logger.warn(`${LOG_PREFIX} pairing session: ${errorName(error)}`),
              keepOpen: true,
            })
        await opened.start()
      } catch (error) {
        agent.config.logger.info(`${LOG_PREFIX} could not sign in on the pairing mediator: ${errorName(error)}`)
        return mediatorRefusalOf(error) ? 'refused' : 'unreachable'
      }
      session = opened
      if (closed) {
        await opened.stop().catch(() => undefined)
        return 'unreachable'
      }
      const granted = await selfGrant(opened, named)
      if (granted !== 'open') agent.config.logger.info(`${LOG_PREFIX} the pairing mediator account: ${granted}`)
      return granted
    },

    async send(document: SignedPairDocument) {
      if (!session || closed) return 'notSent'
      const message: DidCommV2PlaintextMessage = {
        typ: PLAIN,
        // A fresh envelope id on every send, the resend included: the signed document in the body is the same one, with
        // its own id (R2). The mailbox's delivery layer treats a repeated id with the same plaintext as a duplicate and
        // does not deliver it again, and a repeated id with a different plaintext (each send's created_time) as an id
        // reused; neither side reads the envelope id to match a reply (the agent reads the body, and this phone's
        // verdicts are matched by their issuer, proof, recipient and request id).
        id: `urn:uuid:${utils.uuid()}`,
        type: document.type,
        from: pairingKey,
        to: [document.recipient],
        created_time: Math.floor((deps.now ?? Date.now)() / 1000),
        body: { ...document },
      }
      try {
        await session.sendToSettled(document.recipient, message)
        return 'sent'
      } catch (error) {
        agent.config.logger.info(`${LOG_PREFIX} a pairing message did not go: ${errorName(error)}`)
        return 'notSent'
      }
    },

    onMessage(handler) {
      handlers.add(handler)
      return () => {
        handlers.delete(handler)
      }
    },

    async close() {
      closed = true
      handlers.clear()
      await session?.stop().catch(() => undefined)
      session = undefined
    },
  }
}
