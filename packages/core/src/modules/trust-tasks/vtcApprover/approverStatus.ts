/**
 * Whether this phone approves for an identity at a community, checked against the community's own list of approvers.
 * "Approvals on this phone" calls it (`readApprovers`), behind the approvals switch.
 *
 * A key wrongly deleted locks the person out: the community would count an approver nobody holds, and their ordinary
 * passkeys would no longer approve. So a key is deleted only when all of this is certain, and kept otherwise:
 * - the community signed the list, as a reply to this request, and it is a whole list as `list/0.1` defines it;
 * - the key is not on it;
 * - the key is as it was before the request left: a setup that finished meanwhile may be newer than the list;
 * - a key whose setup never finished was sent at least {@link SETTLED_AFTER_MS} before the community's reply, by the
 *   time the community signed: a `redeem/finish` that seemed lost can arrive late, but no invite lives longer.
 *
 * What the list says (VTI 97fda9813, vtc-service `step_up_approver::list`): every live approver of the identity, at
 * most five, never a page of them, and never a revoked one.
 *
 * @module trust-tasks/vtcApprover/approverStatus
 */
import type { Agent } from '@credo-ts/core'

import type { PersonaSignInIdentity } from '../module/signInSteps'

import type { ApproverKeys } from './approverKey'
import { sendToTheCommunity, type CommunityReader } from './communityPost'
import { isObject, readCommunityReply, sentDocument } from './communityReply'
import { ENROL_TYPE, listRequest } from './enrolRequest'
import { withIdentityAgent } from './identitySignature'
import { readHolds } from './linkReads'

/** The longest an invite lives (vtc-service `MAX_INVITE_TTL_SECS`). One setup under it lives five minutes. */
export const SETTLED_AFTER_MS = 24 * 60 * 60 * 1000

/** The most approvers a community keeps for one identity (vtc-service `MAX_PER_SUBJECT`). */
const MOST_APPROVERS = 5
const LIST_MEMBERS = ['approvers', 'ext']
const APPROVER_MEMBERS = ['approverDid', 'subject', 'enrolledAt', 'enrolledVia', 'label', 'lastUsedAt']

export type Checking = {
  agent: Agent
  identity: Pick<PersonaSignInIdentity, 'vtaDid' | 'did' | 'contextId' | 'entryId'>
  communityDid: string
  keys: ApproverKeys
  communities: CommunityReader
  clock?: () => number
}

export type ApproverStatus = {
  /** This phone holds a key the community has bound, as far as this phone knows. */
  approves: boolean
  /** The community's list was read for it just now, or there was nothing to ask. */
  checked: boolean
}

/** One approver on the community's list, as a person reads it. Only text the list gives as text is kept. */
export type ListedApprover = {
  approverDid: string
  label?: string
  /** When the community bound it, as it says. */
  enrolledAt?: string
  /** This phone's own key. */
  thisPhone: boolean
}

/** The status, and the community's list as it signed it just now: nothing when it could not be read. */
export type ApproverList = ApproverStatus & { approvers?: ListedApprover[] }

/**
 * The approvers a list names, by DID, or nothing when it is not a whole `list/0.1` list for this identity. A member
 * that version does not have could say that the list is one page, or that an approver is revoked: nothing is read past
 * it.
 */
function listedApprovers(
  payload: Record<string, unknown>,
  identityDid: string
): Map<string, Record<string, unknown>> | undefined {
  const { approvers } = payload
  if (!Object.keys(payload).every((name) => LIST_MEMBERS.includes(name))) return undefined
  if (!Array.isArray(approvers) || approvers.length > MOST_APPROVERS) return undefined
  const listed = new Map<string, Record<string, unknown>>()
  for (const approver of approvers) {
    if (!isObject(approver) || !Object.keys(approver).every((name) => APPROVER_MEMBERS.includes(name))) return undefined
    if (typeof approver.approverDid !== 'string' || approver.subject !== identityDid) return undefined
    listed.set(approver.approverDid, approver)
  }
  return listed
}

/**
 * Ask the community, and settle this phone's keys by its answer. The list, when a whole, signed one was read;
 * otherwise nothing, and nothing changed.
 */
async function settle({ agent, identity, communityDid, keys, communities, clock = Date.now }: Checking) {
  if (!(await readHolds(agent, keys))) return undefined
  const place = { communityDid, identityDid: identity.did }
  return withIdentityAgent(agent, communityDid, identity, { keys, clock }, async (signOne) => {
    // As they are before the request leaves: a later change is newer than the list may be.
    const seen = await keys.unsettledAt(place)
    const signed = await signOne(listRequest(place, clock()))
    const sent = sentDocument(ENROL_TYPE.list, signed)
    if (!sent) return undefined
    const answer = await sendToTheCommunity(signed, { communities, keys, clock })
    const reply = await readCommunityReply(answer, sent, place, communities)
    const listed = reply.kind === 'response' ? listedApprovers(reply.payload, identity.did) : undefined
    if (reply.kind !== 'response' || !listed) return undefined
    for (const key of seen) {
      if (listed.has(key.did)) {
        if (key.state === 'sent') await keys.settleAs(key, 'enrolled')
      } else if (key.state === 'enrolled' || longSent(key.sentAt, reply.issuedAt)) {
        await keys.settleAs(key, 'gone')
      }
    }
    return listed
  })
}

/** Whether a key was sent so long before the community signed that nothing sent with it can still bind it. */
const longSent = (sentAt: unknown, signedAt: number | undefined): boolean =>
  typeof sentAt === 'number' && signedAt !== undefined && signedAt - sentAt >= SETTLED_AFTER_MS

/**
 * Check this phone's approver with the community, then say whether it approves. When the community can't be asked, or
 * its answer can't be checked, nothing changes and the answer is what this phone knew.
 */
export async function checkApproverStatus(checking: Checking): Promise<ApproverStatus> {
  const { identity, communityDid, keys } = checking
  const place = { communityDid, identityDid: identity.did }
  const checked =
    !(await keys.unsettledAt(place)).length || (await settle(checking).catch(() => undefined)) !== undefined
  return { approves: (await keys.enrolledAt(place)) !== undefined, checked }
}

const textOf = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined)

/**
 * The community's list of approvers for the identity, read now, with this phone's keys settled by it as
 * {@link checkApproverStatus} settles them. Unlike that, it asks even when this phone has no key there, since the list
 * is what is shown. When the list can't be read, nothing changes and no list is given.
 */
export async function readApprovers(checking: Checking): Promise<ApproverList> {
  const { identity, communityDid, keys } = checking
  const place = { communityDid, identityDid: identity.did }
  const listed = await settle(checking).catch(() => undefined)
  const mine = await keys.enrolledAt(place)
  const status = { approves: mine !== undefined, checked: listed !== undefined }
  if (!listed) return status
  const approvers = [...listed.values()].map((entry) => {
    const approverDid = entry.approverDid as string
    const label = textOf(entry.label)
    const enrolledAt = textOf(entry.enrolledAt)
    return {
      approverDid,
      ...(label !== undefined ? { label } : {}),
      ...(enrolledAt !== undefined ? { enrolledAt } : {}),
      thisPhone: approverDid === mine,
    }
  })
  return { ...status, approvers }
}
