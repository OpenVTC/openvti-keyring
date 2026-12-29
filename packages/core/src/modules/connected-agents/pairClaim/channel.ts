/**
 * The app's {@link PairChannel}: `K_p` on the link's mediator (bam-5 R4, R11). It names the mediator as the agent does
 * (the plugin's `pair_mailbox.rs`, `mediator_did_for`): the host's own did:webvh from its `/.well-known/did.jsonl`,
 * else `did:web:<host>`. It signs `K_p` in, switches on both forwarded flags with one signed
 * `messaging/account/update`, and counts the account open only when the answer shows both on, as the chat's
 * self-grant does (`chat/carrier.ts`). Each pairing message goes as the chat's documents do: a DIDComm plaintext whose
 * `type` is the document's and whose `body` is the signed document, which is what the agent reads (`body`).
 *
 * @module connected-agents/pairClaim/channel
 */
import { type Agent, utils } from '@credo-ts/core'
import type { DidCommV2PlaintextMessage } from '@credo-ts/didcomm'
import { signDocumentProof, wireTimestamp } from '@bifold/trust-tasks'

import {
  resolveVtiMediator,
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
  resolveMediator?: (agent: Agent, mediatorDid: string) => Promise<VtiMediatorEndpoints>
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

export async function fetchDidLog(host: string): Promise<DidLogRead> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), DID_LOG_TIMEOUT_MS)
  try {
    const response = await fetch(`https://${host}/.well-known/did.jsonl`, { signal: controller.signal })
    if (response.ok) return { read: 'ok', text: await response.text() }
    return response.status === 404 ? { read: 'none' } : { read: 'failed' }
  } catch {
    return { read: 'failed' }
  } finally {
    clearTimeout(timer)
  }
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
  const log = await readDidLog(host).catch((): DidLogRead => ({ read: 'failed' }))
  if (log.read === 'failed') return undefined
  return (log.read === 'ok' && webvhDidFromLog(host, log.text)) || `did:web:${host}`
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
      try {
        named = await pairMediatorDid(host, deps.readDidLog)
        if (named === undefined) {
          agent.config.logger.info(`${LOG_PREFIX} the pairing mediator's did.jsonl could not be read`)
          return 'unreachable'
        }
        const mediator = await (deps.resolveMediator ?? resolveVtiMediator)(agent, named)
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
        id: document.id,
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
