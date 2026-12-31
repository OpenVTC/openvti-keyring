/**
 * Reading a community's reply to a document this phone sent: only a reply the community signed, to that very
 * document, for that identity, counts. Anything else is "can't tell", and the caller says it may have gone through.
 *
 * Every reply the community sends is signed for `authentication` (VTI 97fda9813, vtc-service `sign_response`). A
 * success is the sent type with `#response` (`replyType`); an error is a `trust-task-error`. Both name the sent document as their
 * `threadId`, the community as `issuer`, and the identity as `recipient` (trust-tasks-rs `respond_with`,
 * `reject_with`).
 *
 * @module trust-tasks/vtcApprover/communityReply
 */
import type { Agent } from '@credo-ts/core'

import { verifyDocumentProof } from '../documentProof'

import type { CommunityReader } from './communityPost'

const ERROR_TYPE_PREFIX = 'https://trusttasks.org/spec/trust-task-error/'

/**
 * The document this phone sent, as its reply is matched to it: the reply's type (the sent type with `#response`), the
 * sent document's own id, and its thread if it named one.
 */
export type SentDocument = { replyType: string; id: string; threadId?: string }

/** What a signed document's reply is matched to. Nothing for a document with no id, which no reply can name. */
export const sentDocument = (type: string, signed: Readonly<Record<string, unknown>>): SentDocument | undefined =>
  typeof signed.id === 'string'
    ? {
        replyType: `${type}#response`,
        id: signed.id,
        ...(typeof signed.threadId === 'string' ? { threadId: signed.threadId } : {}),
      }
    : undefined

export type CommunityReply =
  /** A signed success: its payload, and when the community signed it, in milliseconds, if it says. */
  | { kind: 'response'; payload: Record<string, unknown>; issuedAt?: number }
  /**
   * A signed refusal: its message, if it gave one; its code (`<task>:<name>`, as the task's spec lists them); and,
   * for a wrong claim code, how many tries are left before the invite is voided, when it says.
   */
  | { kind: 'error'; message?: string; code?: string; attemptsRemaining?: number }
  /** Nothing that can be checked. */
  | { kind: 'unknown' }

const UNKNOWN: CommunityReply = { kind: 'unknown' }

export const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined)

/** `details.attemptsRemaining` as `redeem/start:codeMismatch` defines it: a whole number from 0 to 4, else nothing. */
const attemptsRemainingOf = (details: unknown): number | undefined => {
  const value = isObject(details) ? details.attemptsRemaining : undefined
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 4 ? value : undefined
}

/** A signed refusal, read: only the members it has. */
function refusalOf(payload: Record<string, unknown>): CommunityReply {
  const message = text(payload.message)
  const code = text(payload.code)
  const attemptsRemaining = attemptsRemainingOf(payload.details)
  return {
    kind: 'error',
    ...(message !== undefined ? { message } : {}),
    ...(code !== undefined ? { code } : {}),
    ...(attemptsRemaining !== undefined ? { attemptsRemaining } : {}),
  }
}

/** The proof, held to the community's own document, read afresh. */
async function signedByCommunity(reply: Record<string, unknown>, communityDid: string, communities: CommunityReader) {
  const communityDocument = await communities.read(communityDid)
  if (communityDocument.id !== communityDid) return false
  const resolver = { dids: { resolveDidDocument: async () => communityDocument } } as unknown as Agent
  return verifyDocumentProof(resolver, reply, communityDid, { proofPurpose: 'authentication' })
}

/** Read a reply to `sent`, from `communityDid` to `identityDid`. Never throws. */
export async function readCommunityReply(
  reply: unknown,
  sent: SentDocument,
  { communityDid, identityDid }: { communityDid: string; identityDid: string },
  communities: CommunityReader
): Promise<CommunityReply> {
  try {
    if (!isObject(reply)) return UNKNOWN
    if (reply.threadId !== (sent.threadId ?? sent.id)) return UNKNOWN
    if (reply.issuer !== communityDid || reply.recipient !== identityDid) return UNKNOWN
    if (!(await signedByCommunity(reply, communityDid, communities))) return UNKNOWN
    if (!isObject(reply.payload)) return UNKNOWN
    if (typeof reply.type === 'string' && reply.type.startsWith(ERROR_TYPE_PREFIX)) {
      return refusalOf(reply.payload)
    }
    if (reply.type !== sent.replyType) return UNKNOWN
    const issuedAt = Date.parse(text(reply.issuedAt) ?? '')
    return { kind: 'response', payload: reply.payload, ...(Number.isFinite(issuedAt) ? { issuedAt } : {}) }
  } catch {
    return UNKNOWN
  }
}
