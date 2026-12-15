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
import type { VtiPersona } from './VtiIdentityStore'

export const ROTATE_KEYS_TASK = 'https://trusttasks.org/spec/vta/webvh/dids/rotate-keys/1.0'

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

/** `vta/restore/status/0.1`: the agent's software version (vta-service since #1790). Administrators only. */
export const RESTORE_STATUS_TASK = 'https://trusttasks.org/spec/vta/restore/status/0.1'

/**
 * The agent's version, asked of the agent itself over the transport this phone
 * already uses to reach it (the mediator), through `vta/restore/status/0.1`.
 * No REST endpoint is read: a private agent (vtafarm 0.25.0 and later) has none
 * in its DID document. The task is for administrators; an agent that refuses
 * this phone, does not serve the task (before #1790) or answers without a
 * version gives undefined — never guessed, never thrown.
 */
export async function agentVersion(port: VersionPort): Promise<string | undefined> {
  try {
    // A read this phone sends about itself, so it is on PHONE_SENDS (approvalRules.ts) and never waits for consent: a
    // rule that held it would otherwise ask the rule's approvers each time the Devices screen or the Developer row
    // reads the version. Held, it is refused at once and reads as undefined.
    type Answer = { version?: unknown } | undefined
    const answer = await port.task<Answer>(RESTORE_STATUS_TASK, {}, undefined, {}, undefined, { waitForConsent: false })
    const version = answer?.version
    return typeof version === 'string' && version.trim() ? version.trim() : undefined
  } catch {
    return undefined
  }
}

/**
 * What reading the version needs from the agent client: its task call, with the client's send options.
 * A VtaClient satisfies it.
 */
export interface VersionPort {
  task<T = unknown>(
    type: string,
    payload: Record<string, unknown>,
    timeoutMs?: number,
    documentExtras?: Record<string, unknown>,
    onSent?: () => void,
    sendOptions?: { waitForConsent?: boolean }
  ): Promise<T>
}

/** What rotation needs from the agent client. A VtaClient satisfies it. */
export interface RotationPort {
  task<T = unknown>(type: string, payload: Record<string, unknown>): Promise<T>
  borrowKey(vtaKeyId: string): Promise<{ keyId: string; curve: 'Ed25519' | 'X25519'; publicKeyMultibase?: string }>
}

/**
 * Rotate `persona`'s keys on the agent, then take fresh copies under the same
 * key ids for this phone and save them on the persona. Until signing moves to
 * the agent this phone still signs and decrypts with copies, and the old ones
 * stop working the moment the agent rotates. A refusal leaves the persona as
 * it was. Answers the new public keys, so a caller can check they were
 * published.
 */
export async function rotatePersonaKeys(
  port: RotationPort,
  store: { setPersona(persona: VtiPersona): Promise<void> },
  persona: VtiPersona
): Promise<{ persona: VtiPersona; publicKeys: string[] }> {
  await port.task(ROTATE_KEYS_TASK, { did: persona.did, label: 'Keys rotated from OpenVTI Keyring after a lost phone' })
  const [keyAgreement, signing] = await Promise.all([
    port.borrowKey(persona.vtaKeyIds.keyAgreement),
    port.borrowKey(persona.vtaKeyIds.signing),
  ])
  const rotated: VtiPersona = {
    ...persona,
    kmsKeyIds: { keyAgreement: keyAgreement.keyId, signing: signing.keyId },
  }
  await store.setPersona(rotated)
  const publicKeys = [keyAgreement.publicKeyMultibase, signing.publicKeyMultibase].filter((k): k is string => !!k)
  return { persona: rotated, publicKeys }
}

/**
 * Whether `did` now resolves with every one of `publicKeys`. The agent writes
 * the new DID log, but peers see it only once the DID host serves it — on a
 * host whose serving side missed the update the persona would sign with keys
 * nobody can find — so a rotation is not reported done until it resolves.
 */
export type PublishedCheck = (did: string, publicKeys: string[]) => Promise<boolean>

/**
 * Rotate each of `personas` in turn — one at a time, so the agent never has
 * two updates in flight — carrying on past a refusal so one identity the agent
 * will not rotate does not strand the rest. `rotated` resolve with their new
 * keys; `unpublished` were rotated on the agent but do not resolve with the
 * new keys yet; `failed` were refused, with the error.
 */
export async function rotateEachPersona(
  port: RotationPort,
  store: { setPersona(persona: VtiPersona): Promise<void> },
  personas: VtiPersona[],
  isPublished?: PublishedCheck
): Promise<{ rotated: string[]; unpublished: string[]; failed: { did: string; error: unknown }[] }> {
  const rotated: string[] = []
  const unpublished: string[] = []
  const failed: { did: string; error: unknown }[] = []
  for (const persona of personas) {
    let publicKeys: string[]
    try {
      publicKeys = (await rotatePersonaKeys(port, store, persona)).publicKeys
    } catch (error) {
      failed.push({ did: persona.did, error })
      continue
    }
    const published = isPublished ? await isPublished(persona.did, publicKeys).catch(() => false) : true
    ;(published ? rotated : unpublished).push(persona.did)
  }
  return { rotated, unpublished, failed }
}
