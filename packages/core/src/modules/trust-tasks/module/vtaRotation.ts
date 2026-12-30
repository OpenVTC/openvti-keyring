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
import { isInMemoryKeyId } from './vtaKeys'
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
  before: Record<string, string | undefined>
}

/** How a change ended for one identity. */
type KeyChangeEnd =
  /** `publicKeys`: the new ones, as far as known. `selfPublish`: the agent published them nowhere. */
  | { end: 'changed'; publicKeys: string[]; selfPublish: boolean; error?: unknown }
  | { end: 'refused'; reason: KeyChangeRefusal }
  /** `attempt` when the agent may still make the change, or may have. */
  | { end: 'failed'; error: unknown; attempt?: KeyChangeAttempt; unreached?: boolean }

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

/**
 * Point each record at the copies just fetched. Their ids stay the same through a key change, so a record saved
 * before it needs no saving after. A copy still in the wallet's store is noted for removal (vtaKeyMigration).
 */
async function recordCopies(store: RotationStore, records: VtiPersona[], copies: Copies): Promise<void> {
  for (const persona of records) {
    const keyAgreement = copies[persona.vtaKeyIds.keyAgreement].keyId
    const signing = copies[persona.vtaKeyIds.signing].keyId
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
 * late. So its keys are read before and after, and different ones mean the change was made. `earlier` is an attempt
 * whose end was not known: it is looked at first, and asked again under its own key, which the agent makes only once.
 */
export async function changeIdentityKeys(
  port: RotationPort,
  store: RotationStore,
  records: VtiPersona[],
  earlier?: KeyChangeAttempt,
  pauseMs = ASK_AGAIN_MS
): Promise<KeyChangeEnd> {
  const ids = vtaKeyIdsOf(records)
  const fetchCopies = async (): Promise<Copies> => {
    const got = await Promise.all(ids.map(async (id) => [id, await port.borrowKey(id)] as const))
    return Object.fromEntries(got)
  }
  const forgetCopies = () => Promise.all(ids.map((id) => port.forgetCopy?.(id)))
  const differ = (before: KeyChangeAttempt['before'], now: Copies) =>
    ids.some((id) => before[id] && now[id].publicKeyMultibase && before[id] !== now[id].publicKeyMultibase)

  let current: Copies
  try {
    current = await fetchCopies()
    await recordCopies(store, records, current)
  } catch (error) {
    const reason = keyChangeRefusalOf(error)
    if (reason) return { end: 'refused', reason }
    return { end: 'failed', error, attempt: earlier, unreached: mayStillRun(error) }
  }
  if (earlier && differ(earlier.before, current))
    return { end: 'changed', publicKeys: publicKeysIn(current), selfPublish: false }

  const attempt: KeyChangeAttempt = earlier ?? {
    idempotencyKey: `urn:uuid:${utils.uuid()}`,
    before: Object.fromEntries(ids.map((id) => [id, current[id].publicKeyMultibase])),
  }
  const payload = {
    did: records[0].did,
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
      // The change is made whether or not its copies came: without them the old ones go.
      if (!now) await forgetCopies()
      return {
        end: 'changed',
        publicKeys: now ? publicKeysIn(now) : publicKeysInEntry(answer?.newLogEntry),
        selfPublish: answer?.serverless === true,
      }
    } catch (error) {
      const reason = keyChangeRefusalOf(error)
      if (reason) return { end: 'refused', reason }
      const now = await fetchCopies().catch(() => undefined)
      if (now && differ(attempt.before, now))
        return { end: 'changed', publicKeys: publicKeysIn(now), selfPublish: false, error }
      const open = mayStillRun(error)
      if (open && now && ask < ASKS) {
        await new Promise((resolve) => setTimeout(resolve, pauseMs))
        continue
      }
      // A copy fetched now may be replaced on the agent a moment later.
      if (open || !now) await forgetCopies()
      return { end: 'failed', error, ...(open || !now ? { attempt } : {}) }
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
  /**
   * Worth trying again. Not changed, unless `unfinished`: changed on the agent but not published, or, with `attempt`,
   * not known to be changed.
   */
  failed: { did: string; error: unknown; unfinished?: true; attempt?: KeyChangeAttempt }[]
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
    const attempt = previous?.failed.find((f) => sameIdentity(f.did, did))?.attempt
    // An attempt that may have been made is looked into first, wherever its log goes.
    if (!attempt && isSelfPublished?.(did)) {
      run.refused.push({ did, reason: 'notPublished' })
      continue
    }
    if (unreached) {
      run.failed.push({ did, error: unreached.error, ...(attempt ? { unfinished: true, attempt } : {}) })
      continue
    }
    const ended = await changeIdentityKeys(port, store, records, attempt, pauseMs)
    if (ended.end === 'refused') run.refused.push({ did, reason: ended.reason })
    else if (ended.end === 'failed') {
      run.failed.push({
        did,
        error: ended.error,
        ...(ended.attempt ? { unfinished: true, attempt: ended.attempt } : {}),
      })
      if (ended.unreached) unreached = { error: ended.error }
    } else {
      const published = isPublished ? await isPublished(did, ended.publicKeys).catch(() => false) : true
      if (published) run.rotated.push(did)
      else if (ended.selfPublish || isSelfPublished?.(did)) run.needPublishing.push(did)
      // The agent said it failed after changing them, and they are not to be seen: it publishes them at the next change.
      else if (ended.error !== undefined && !mayStillRun(ended.error))
        run.failed.push({ did, error: ended.error, unfinished: true })
      else run.unpublished.push(did)
    }
  }
  return run
}
