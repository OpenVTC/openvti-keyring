/**
 * Rotating a persona's keys after a lost phone (#10, plan part D).
 *
 * A phone that held copies of a persona's keys keeps them after its access is
 * removed; only rotating the keys on the agent cancels them. The agent's
 * `vta/webvh/dids/rotate-keys/1.0` replaces every verification method's key.
 * From VTI 83492acf (#1734) it keeps each method's id and puts the new key
 * under the same key record; before that it renumbered the methods, which
 * breaks every relationship that names them. That fix first shipped in
 * vta-service 0.43.0; 0.42.0 spans it, so an agent reporting 0.42.x cannot be
 * told apart and rotation is not offered as safe.
 *
 * @module trust-tasks/module/vtaRotation
 */
import { utils, type Agent } from '@credo-ts/core'

import { sameIdentity } from './didScid'
import { StepUpDeclined } from './stepUp'
import { servedVersionsOf } from './taskVersions'
import { inMemoryKeyId, isInMemoryKeyId } from './vtaKeys'
import { deviceRefusalOf } from './vtaOwner'
import { VtiRefusal } from './vtiAgent'
import type { VtiPersona } from './VtiIdentityStore'

export const ROTATE_KEYS_TASK = 'https://trusttasks.org/spec/vta/webvh/dids/rotate-keys/1.0'

/**
 * How long the agent has to answer. It publishes the change to the DID host before it answers, which can take longer
 * than a task's usual 30 s (as a mint's does, VtaClient MINT_TIMEOUT_MS).
 */
export const ROTATE_TIMEOUT_MS = 120_000

/** Asked again under the same idempotency key when nothing says how the first ask ended. */
const ASKS = 2
const ASK_AGAIN_MS = 3000

/** The acknowledgement agents from vta-service 0.110.0 take with this change. An older agent ignores it. */
const HOLDERS_LOSE_THEIR_COPY = { 'org.openvtc.holder-break': { acknowledge: true } }

export type RotationSupport = 'yes' | 'unknown' | 'agentTooOld'

/** Whether an agent at `version` rotates keys in place: from vta-service 0.43.0. */
export function rotationSupport(version: string | undefined): RotationSupport {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version ?? '')
  if (!m) return 'unknown'
  const [major, minor] = [Number(m[1]), Number(m[2])]
  if (major > 0 || minor >= 43) return 'yes'
  if (minor === 42) return 'unknown'
  return 'agentTooOld'
}

/**
 * The agent's version, from its own REST description (`VTARest` in its DID
 * document, then `/openapi.json`'s `info.version`). Undefined when the agent
 * does not say — never guessed.
 */
export async function agentVersion(
  agent: Agent,
  vtaDid: string,
  fetchImpl: typeof fetch = fetch
): Promise<string | undefined> {
  try {
    const doc = await agent.dids.resolveDidDocument(vtaDid)
    const service = (doc.service ?? []).find((s) => s.type === 'VTARest')
    const base = typeof service?.serviceEndpoint === 'string' ? service.serviceEndpoint : undefined
    if (!base) return undefined
    const response = await fetchImpl(`${base.replace(/\/+$/, '')}/openapi.json`, { method: 'GET' })
    if (!response.ok) return undefined
    const body = (await response.json()) as { info?: { version?: unknown } }
    return typeof body?.info?.version === 'string' ? body.info.version : undefined
  } catch {
    return undefined
  }
}

/** What rotation needs from the agent client. */
export interface RotationPort {
  task<T = unknown>(
    type: string,
    payload: Record<string, unknown>,
    timeoutMs?: number,
    documentExtras?: Record<string, unknown>
  ): Promise<T>
  /** Fetch the agent's key now, over this phone's copy of it. */
  borrowKey(vtaKeyId: string): Promise<{ keyId: string; curve: 'Ed25519' | 'X25519'; publicKeyMultibase?: string }>
  /** Drop this phone's in-memory copy of the agent's key, so its next use fetches the current one. Never throws. */
  forgetCopy?(vtaKeyId: string): Promise<void>
}

type RotationStore = { setPersona(persona: VtiPersona): Promise<void> }

/**
 * Why the agent will not change an identity's keys from here, however often it is asked:
 *
 * - `agentsMediator`: the agent's own messages go through it (`wouldStrandTransport`).
 * - `keyRoles`: it keeps a key per role, which this task does not change.
 * - `otherOwner`: another party changes its keys (VTI-KEY-226).
 * - `notPublished`: no DID host the agent publishes to holds it, so nobody would see new keys. Not asked.
 * - `refused`: any other refusal that asking again does not change.
 */
export type KeyChangeRefusal = 'agentsMediator' | 'keyRoles' | 'otherOwner' | 'notPublished' | 'refused'

/** {@link KeyChangeRefusal} for a refusal asking again cannot change; undefined for one that may end otherwise. */
export function keyChangeRefusalOf(error: unknown): KeyChangeRefusal | undefined {
  if (!(error instanceof VtiRefusal)) return undefined
  const says = (what: string) => error.code.endsWith(what) || error.message.includes(what)
  if (says('wouldStrandTransport')) return 'agentsMediator'
  if (says('notOwner') || says('VTI-KEY-226')) return 'otherOwner'
  // The agent answers a key-role identity as a version this task cannot serve, naming none that would. One that names
  // its versions has dropped this one, for every identity.
  if (error.code === 'unsupportedVersion' && servedVersionsOf(error).length === 0) return 'keyRoles'
  if (['unsupportedVersion', 'unsupportedType'].includes(error.code) || says('heldElsewhere')) return 'refused'
  const { reason } = deviceRefusalOf(error)
  if (reason === 'notPermitted' || reason === 'beyondOwnAccess' || reason === 'notFound') return 'refused'
  return reason === 'refused' && error.code === 'malformedRequest' ? 'refused' : undefined
}

/** A change whose end is not known: the key it was asked under, and the public keys the agent had before it. */
export interface KeyChangeAttempt {
  idempotencyKey: string
  /** Without a key the agent would not hand over: with none of them, keys read later do not say whether it was made. */
  before: Record<string, string | undefined>
}

/** What is left open of a change: carried from run to run until the identity is settled. */
export interface KeyChangeOpen {
  /** Changed on the agent but not published, or not known to be changed. */
  unfinished?: true
  /** The agent did change the keys: only their publishing is left. */
  changed?: true
  /** Set while the agent may still be making the change, or may have: it is asked again under the same key. */
  attempt?: KeyChangeAttempt
}

/** How a change ended for one identity. */
type KeyChangeEnd =
  /** `published`: seen to be. `selfPublish`: the agent published them nowhere. */
  | { end: 'changed'; published: boolean; selfPublish: boolean }
  | { end: 'refused'; reason: KeyChangeRefusal }
  | { end: 'failed'; error: unknown; open?: KeyChangeOpen; unreached?: boolean }

type Copies = Record<string, { keyId: string; publicKeyMultibase?: string }>

const vtaKeyIdsOf = (records: VtiPersona[]): string[] => [
  ...new Set(records.flatMap((p) => [p.vtaKeyIds.keyAgreement, p.vtaKeyIds.signing])),
]

const publicKeysIn = (copies: Copies): string[] =>
  Object.values(copies)
    .map((c) => c.publicKeyMultibase)
    .filter((k): k is string => !!k)

/** The public keys the DID log entry in the agent's answer publishes; none when it cannot be read. */
function publicKeysInEntry(entry: unknown): string[] {
  try {
    const { state } = JSON.parse(String(entry)) as {
      state?: { verificationMethod?: { publicKeyMultibase?: unknown }[] }
    }
    return (state?.verificationMethod ?? [])
      .map((m) => m.publicKeyMultibase)
      .filter((k): k is string => typeof k === 'string')
  } catch {
    return []
  }
}

/** Whether the agent may still be making the change: nothing said how it ended. */
const mayStillRun = (error: unknown): boolean =>
  error instanceof VtiRefusal ? error.code === 'unavailable' : !(error instanceof StepUpDeclined)

/** VtaClient's errors for an ask that got no answer or was not sent, and the session's for a connection that is not up. */
const NOT_REACHED =
  /did not answer|not connected|no open session|session stopped|socket|replies are not reaching|dropped before it was sent/

/** Whether `error` says the agent could not be reached, as opposed to an answer, or something that failed on this phone. */
export const agentNotReached = (error: unknown): boolean =>
  error instanceof Error && !(error instanceof VtiRefusal) && NOT_REACHED.test(error.message)

/** Stopped before the task ran, by a person or by this phone's access, and it may be let through another time. */
const notLetThrough = (error: unknown): boolean =>
  [
    'stepUpDeclined',
    'stepUpRequired',
    'notConfirmed',
    'awaitingApproval',
    'notApproved',
    'accessRevoked',
    'phoneClock',
  ].includes(deviceRefusalOf(error).reason)

/** The agent will not hand a key over. That says nothing about whether it will change it. */
const exportRefused = (error: unknown): boolean =>
  error instanceof VtiRefusal && !['unavailable', 'internalError'].includes(error.code) && !notLetThrough(error)

/**
 * Point each record at this phone's in-memory copies. Their ids stay the same through a key change, so a record saved
 * before it needs no saving after. A copy still in the wallet's store is noted for removal (vtaKeyMigration).
 */
async function recordCopies(store: RotationStore, records: VtiPersona[]): Promise<void> {
  for (const persona of records) {
    const keyAgreement = inMemoryKeyId(persona.vtaDid, persona.vtaKeyIds.keyAgreement)
    const signing = inMemoryKeyId(persona.vtaDid, persona.vtaKeyIds.signing)
    const had = persona.kmsKeyIds
    if (had?.keyAgreement === keyAgreement && had.signing === signing) continue
    const stored = Object.values(had ?? {}).some((id) => !!id && !isInMemoryKeyId(id))
    const legacyKmsKeyIds = persona.legacyKmsKeyIds ?? (stored ? { ...had } : undefined)
    await store.setPersona({
      ...persona,
      kmsKeyIds: { keyAgreement, signing },
      ...(legacyKmsKeyIds ? { legacyKmsKeyIds } : {}),
    })
  }
}

/**
 * Rotate one identity's keys on the agent and take fresh copies for this phone. `records` are all this phone keeps of
 * it, one per community. Until signing moves to the agent this phone still signs and decrypts with copies, and the old
 * ones stop working the moment the agent rotates.
 *
 * An error does not say the keys are unchanged: the agent can change them and then fail to publish, or answer too
 * late. So its keys are read before and after, and different ones mean the change was made. An agent that will not
 * hand the keys over is asked for the change all the same; then only its answer says whether it was made.
 *
 * `earlier` is what an earlier run left open. Keys it is known to have changed are looked for where the identity is
 * published first, and are done if they are there. Otherwise the agent is asked again: under the same key when nothing
 * said how the first ask ended, which the agent makes only once; else under a new one, since an agent that failed to
 * publish a change does so only with the next.
 */
async function changeIdentityKeys(
  port: RotationPort,
  store: RotationStore,
  records: VtiPersona[],
  options: { earlier?: KeyChangeOpen; isPublished?: PublishedCheck; pauseMs?: number }
): Promise<KeyChangeEnd> {
  const { earlier, isPublished, pauseMs = ASK_AGAIN_MS } = options
  const { did } = records[0]
  const ids = vtaKeyIdsOf(records)
  const fetchCopies = async (): Promise<Copies> => {
    const got = await Promise.all(ids.map(async (id) => [id, await port.borrowKey(id)] as const))
    return Object.fromEntries(got)
  }
  const forgetCopies = () => Promise.all(ids.map((id) => port.forgetCopy?.(id)))
  const differ = (before: KeyChangeAttempt['before'], now: Copies) =>
    ids.some((id) => before[id] && now[id].publicKeyMultibase && before[id] !== now[id].publicKeyMultibase)
  const seen = async (publicKeys: string[]) =>
    isPublished ? await isPublished(did, publicKeys).catch(() => false) : true

  let current: Copies | undefined
  try {
    current = await fetchCopies()
    await recordCopies(store, records)
  } catch (error) {
    if (!exportRefused(error)) return { end: 'failed', error, open: earlier, unreached: agentNotReached(error) }
  }
  let changed =
    earlier?.changed === true || (!!earlier?.attempt && !!current && differ(earlier.attempt.before, current))
  if (changed && current && (await seen(publicKeysIn(current))))
    return { end: 'changed', published: true, selfPublish: false }

  // One that may have been changed before its keys could be read: what they are now is not what they were before.
  const unread = !!earlier?.unfinished && !earlier.attempt && !changed
  const attempt: KeyChangeAttempt = earlier?.attempt ?? {
    idempotencyKey: `urn:uuid:${utils.uuid()}`,
    before: Object.fromEntries(ids.map((id) => [id, unread ? undefined : current?.[id].publicKeyMultibase])),
  }
  const beforeKnown = Object.values(attempt.before).some(Boolean)
  const payload = {
    did,
    label: 'Keys rotated from OpenVTI Keyring after a lost phone',
    ext: HOLDERS_LOSE_THEIR_COPY,
  }
  for (let ask = 1; ; ask++) {
    try {
      const answer = await port.task<{ serverless?: unknown; newLogEntry?: unknown } | undefined>(
        ROTATE_KEYS_TASK,
        payload,
        ROTATE_TIMEOUT_MS,
        { idempotencyKey: attempt.idempotencyKey }
      )
      const now = await fetchCopies()
        .catch(fetchCopies)
        .catch(() => undefined)
      // The change is made whether or not its copies came: without them the old ones go, and no record names a stored one.
      if (!current) await recordCopies(store, records).catch(() => undefined)
      if (!now) await forgetCopies()
      return {
        end: 'changed',
        published: await seen(now ? publicKeysIn(now) : publicKeysInEntry(answer?.newLogEntry)),
        selfPublish: answer?.serverless === true,
      }
    } catch (error) {
      const reason = keyChangeRefusalOf(error)
      const saidNo: KeyChangeEnd | undefined = reason
        ? { end: 'refused', reason }
        : notLetThrough(error)
          ? { end: 'failed', error }
          : undefined
      if (saidNo && ask === 1 && !earlier?.unfinished) return saidNo
      const now = await fetchCopies().catch(() => undefined)
      const running = mayStillRun(error)
      changed ||= !!now && differ(attempt.before, now)
      if (changed) {
        if (now && (await seen(publicKeysIn(now)))) return { end: 'changed', published: true, selfPublish: false }
        if (!now) await forgetCopies()
        return { end: 'failed', error, open: { unfinished: true, changed, ...(running ? { attempt } : {}) } }
      }
      const unchanged = !!now && beforeKnown
      if (saidNo && unchanged) return saidNo
      if (running && unchanged && ask < ASKS) {
        await new Promise((resolve) => setTimeout(resolve, pauseMs))
        continue
      }
      if (!running && unchanged) return { end: 'failed', error }
      // A copy fetched now may be replaced on the agent a moment later.
      await forgetCopies()
      return {
        end: 'failed',
        error,
        open: { unfinished: true, ...(running || (!now && beforeKnown) ? { attempt } : {}) },
      }
    }
  }
}

/**
 * Whether `did` now resolves with every one of `publicKeys`. The agent writes
 * the new DID log, but peers see it only once the DID host serves it — on a
 * host whose serving side missed the update the persona would sign with keys
 * nobody can find — so a rotation is not reported done until it resolves.
 */
export type PublishedCheck = (did: string, publicKeys: string[]) => Promise<boolean>

/** What a run did, each identity named once however many communities it is kept for. */
export interface KeyChangeRun {
  /** Changed, and seen to be. */
  rotated: string[]
  /** Changed on the agent, but not resolving with the new keys yet. */
  unpublished: string[]
  /** Changed on the agent, which publishes them nowhere: whoever runs it must. */
  needPublishing: string[]
  /** Not changed, and asking again will not help. */
  refused: { did: string; reason: KeyChangeRefusal }[]
  /** Worth trying again. Not changed, unless `unfinished`. */
  failed: ({ did: string; error: unknown } & KeyChangeOpen)[]
}

/** The DIDs a run settled: changed, or refused for good. The rest are what Try again asks for. */
export const settledDids = (
  run: Pick<KeyChangeRun, 'rotated' | 'unpublished' | 'needPublishing' | 'refused'>
): string[] => [...run.rotated, ...run.unpublished, ...run.needPublishing, ...run.refused.map((r) => r.did)]

/** `personas` by identity: one kept for several communities is one identity, with one set of keys. */
export function byIdentity(personas: VtiPersona[]): VtiPersona[][] {
  const groups: VtiPersona[][] = []
  for (const persona of personas) {
    const group = groups.find(([first]) => sameIdentity(first.did, persona.did))
    if (group) group.push(persona)
    else groups.push([persona])
  }
  return groups
}

/**
 * Rotate each identity of `personas` in turn — one at a time, so the agent
 * never has two updates in flight — carrying on past a refusal so one identity
 * the agent will not rotate does not strand the rest. Stops asking once the
 * agent does not answer at all: the rest are failed with the same error.
 *
 * `previous` is the run this one carries on: what it settled is kept and not
 * asked for again.
 */
export async function rotateEachPersona(
  port: RotationPort,
  store: RotationStore,
  personas: VtiPersona[],
  options: {
    isPublished?: PublishedCheck
    /** Whether the agent publishes this identity to no DID host. */
    isSelfPublished?: (did: string) => boolean
    previous?: KeyChangeRun
    pauseMs?: number
  } = {}
): Promise<KeyChangeRun> {
  const { isPublished, isSelfPublished, previous, pauseMs } = options
  const run: KeyChangeRun = {
    rotated: [...(previous?.rotated ?? [])],
    unpublished: [...(previous?.unpublished ?? [])],
    needPublishing: [...(previous?.needPublishing ?? [])],
    refused: [...(previous?.refused ?? [])],
    failed: [],
  }
  const settled = settledDids(run)
  let unreached: { error: unknown } | undefined
  for (const records of byIdentity(personas)) {
    const { did } = records[0]
    if (settled.some((s) => sameIdentity(s, did))) continue
    const last = previous?.failed.find((f) => sameIdentity(f.did, did))
    const earlier: KeyChangeOpen = {
      ...(last?.unfinished ? { unfinished: true } : {}),
      ...(last?.changed ? { changed: true } : {}),
      ...(last?.attempt ? { attempt: last.attempt } : {}),
    }
    // One that may have been changed is looked into first, wherever its log goes.
    if (!earlier.unfinished && isSelfPublished?.(did)) {
      run.refused.push({ did, reason: 'notPublished' })
      continue
    }
    if (unreached) {
      run.failed.push({ did, error: unreached.error, ...earlier })
      continue
    }
    const ended = await changeIdentityKeys(port, store, records, { earlier, isPublished, pauseMs })
    if (ended.end === 'refused') run.refused.push({ did, reason: ended.reason })
    else if (ended.end === 'changed') {
      if (ended.published) run.rotated.push(did)
      else if (ended.selfPublish || isSelfPublished?.(did)) run.needPublishing.push(did)
      else run.unpublished.push(did)
    } else {
      if (ended.unreached) unreached = { error: ended.error }
      if (ended.open?.changed && !ended.unreached && isSelfPublished?.(did)) run.needPublishing.push(did)
      else run.failed.push({ did, error: ended.error, ...ended.open })
    }
  }
  return run
}
