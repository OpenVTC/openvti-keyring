/**
 * The documents of an approver's enrolment, and the reading of a step-up by its code, as an identity sends them:
 * unsigned, for its agent to sign. None of them is an approval.
 *
 * @module trust-tasks/vtcApprover/enrolRequest
 */
import { utils } from '@credo-ts/core'

import { wireTimestamp } from '../documentProof'

import { StatementError, takeEnrolmentOf } from './approverStatement'
import { outgoing, type About, type Outgoing } from './outgoing'

const APPROVER = 'https://trusttasks.org/spec/auth/step-up/approver'

/**
 * 0.1, which every community serves (vtc-service 0.12.0 to 0.62.0, beside 0.2 from 0.49.0). 0.2 only lets the DID
 * members run to 4,096 characters, for a post-quantum `did:key`; an identity or approver this phone has is far shorter,
 * and a community before 0.49.0 would refuse 0.2.
 */
export const ENROL_TYPE = {
  redeemStart: `${APPROVER}/redeem/start/0.1`,
  redeemFinish: `${APPROVER}/redeem/finish/0.1`,
  list: `${APPROVER}/list/0.1`,
} as const

type Place = { communityDid: string; identityDid: string }

function request(type: string, about: About & Place, payload: Record<string, unknown>, now: number): Outgoing {
  return outgoing(
    {
      id: `urn:uuid:${utils.uuid()}`,
      type,
      issuer: about.identityDid,
      recipient: about.communityDid,
      issuedAt: wireTimestamp(new Date(Math.floor(now / 1000) * 1000)),
      payload,
    },
    about
  )
}

/** Open the enrolment an invite is for. */
export const redeemStartRequest = (
  { communityDid, identityDid }: Place,
  { token, claimCode }: { token: string; claimCode: string },
  now: number = Date.now()
) => request(ENROL_TYPE.redeemStart, { communityDid, identityDid }, { token, claimCode }, now)

/** Which approvers the community has for the identity. */
export const listRequest = ({ communityDid, identityDid }: Place, now: number = Date.now()) =>
  request(ENROL_TYPE.list, { communityDid, identityDid }, { subject: identityDid }, now)

/**
 * Read a step-up from the community by a code's handle (`requests/show`, at the version the code names). Signed as the
 * identity for `authentication`, as every one of these is: the community answers a handle only to a reading signed by
 * the step-up's own subject that way (VTI-LNK-126, VTI-LNK-129). Not an approval: the answer comes after, from the
 * approve flow.
 */
export const showStepUpRequest = (
  { communityDid, identityDid }: Place,
  handoff: { handle: string; showType: string; expiresAt: number },
  now: number = Date.now()
) =>
  // Its `expiresAt` is the code's: the gate refuses to send it after that.
  request(
    handoff.showType,
    { communityDid, identityDid, expiresAt: handoff.expiresAt },
    { handle: handoff.handle },
    now
  )

/** Finish an enrolment, only with the statement signed for it, once. */
export function redeemFinishRequest(statement: Record<string, unknown>, label?: string, now: number = Date.now()) {
  const enrolment = takeEnrolmentOf(statement)
  if (!enrolment) throw new StatementError('otherStatement')
  const { communityDid, subject: identityDid, enrollmentId, approverDid, expiresAt } = enrolment
  return request(
    ENROL_TYPE.redeemFinish,
    { communityDid, identityDid, expiresAt, approver: { did: approverDid, use: 'enrol' } },
    { enrollmentId, approverDid, statement, ...(label ? { label } : {}) },
    now
  )
}
