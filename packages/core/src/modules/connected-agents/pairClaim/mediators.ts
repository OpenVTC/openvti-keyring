/**
 * The link's `_m` (bam-5 R10): a registry id or a host, read to the mediator host the phone signs in on and names in its
 * claim (R11). The registry is `../vectors/mediators.json`'s, which both sides share; a test holds this copy to it.
 *
 * @module connected-agents/pairClaim/mediators
 */

import { readHost } from '../../trust-tasks/module/hostRules'
import { isDevelopmentBuild, isLocalLabHost } from './localLabs'

/**
 * The registry, version 2: no ids. Version 1's one id named a mailbox that is being wound down, so version 2 retires it
 * (below), and a link names its mailbox by host. Adding or retiring an id changes the shared vector file too.
 */
export const MEDIATOR_REGISTRY: Readonly<Record<string, string>> = {}

/**
 * What version 2 retired: each id, with the host it named. A link naming either reads as an id this phone does not
 * know, so no claim is sent and the phone never signs in on that mailbox.
 */
export const RETIRED_MEDIATORS: Readonly<Record<string, string>> = {
  wm: 'mediator-v2.asml.berkmancenter.org',
}

export type MediatorReading =
  | { kind: 'host'; host: string }
  /** "This code uses a mediator your Keyring doesn't know. Update Keyring." No claim is sent. */
  | { kind: 'unknownId' }
  /** "This code can't be read." No claim is sent. */
  | { kind: 'malformed' }

/**
 * A value with a dot is a host (lowercase letters, digits, hyphens and dots); without one, an id of 1 to 4. A host must
 * also meet the link host rules (`readHost`: a public DNS name, never an IP address or a local name). A development
 * build may name a local lab (`localLabs.ts`); a release build cannot.
 */
export function readMediator(m: string, allowLocalLabs: boolean = isDevelopmentBuild()): MediatorReading {
  if (m.includes('.')) {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(m)) return { kind: 'malformed' }
    if (readHost(m) !== m && !(allowLocalLabs && isLocalLabHost(m))) return { kind: 'malformed' }
    return Object.values(RETIRED_MEDIATORS).includes(m) ? { kind: 'unknownId' } : { kind: 'host', host: m }
  }
  if (!/^[a-z0-9]{1,4}$/.test(m)) return { kind: 'malformed' }
  const host = m in RETIRED_MEDIATORS ? undefined : MEDIATOR_REGISTRY[m]
  return host ? { kind: 'host', host } : { kind: 'unknownId' }
}
