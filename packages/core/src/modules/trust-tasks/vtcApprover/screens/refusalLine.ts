/**
 * The plain line shown above a community's own words when it refuses a setup, read from its refusal code. Only the
 * codes a person can act on get one; any other code, and a refusal with none, gets no line, and the community's words
 * stand alone, as before.
 *
 * The codes are the ones `auth/step-up/approver/redeem/{start,finish}` list (vtc-service 0.62.0, the same at 0.1 and
 * 0.2). A code is matched whole, task and name, so another task's code of the same name never borrows a line.
 *
 * @module trust-tasks/vtcApprover/screens/refusalLine
 */
import type { ApprovalCopyKey } from './copy'

const REDEEM = 'auth/step-up/approver/redeem'

export const SETUP_REFUSAL_CODE = {
  codeMismatch: `${REDEEM}/start:codeMismatch`,
  inviteExpired: `${REDEEM}/start:inviteExpired`,
  inviteVoided: `${REDEEM}/start:inviteVoided`,
  tooManyApprovers: `${REDEEM}/finish:tooManyApprovers`,
  enrollmentExpired: `${REDEEM}/finish:enrollmentExpired`,
} as const

/** A line to show: its words' key, and the `{name}` parts it needs beyond `{community}` and `{page}`. */
export type RefusalLine = { key: ApprovalCopyKey; params?: Record<string, string> }

const LINE: Record<string, ApprovalCopyKey> = {
  [SETUP_REFUSAL_CODE.inviteExpired]: 'setupInviteExpired',
  [SETUP_REFUSAL_CODE.inviteVoided]: 'setupInviteVoided',
  [SETUP_REFUSAL_CODE.tooManyApprovers]: 'setupTooMany',
  [SETUP_REFUSAL_CODE.enrollmentExpired]: 'setupTookTooLong',
}

/**
 * The line for a refusal's code, or nothing. A wrong claim code says how many tries are left when the community said:
 * "1 try left", "{count} tries left", or no count at all (none said, or none left, when the next refusal is the voided
 * invite's own).
 */
export function refusalLineOf(refusal: { code?: string; attemptsRemaining?: number }): RefusalLine | undefined {
  const { code, attemptsRemaining } = refusal
  if (code === undefined) return undefined
  if (code === SETUP_REFUSAL_CODE.codeMismatch) {
    if (attemptsRemaining === 1) return { key: 'setupCodeWrongOneTry' }
    if (attemptsRemaining !== undefined && attemptsRemaining > 1) {
      return { key: 'setupCodeWrongTries', params: { count: String(attemptsRemaining) } }
    }
    return { key: 'setupCodeWrong' }
  }
  const key = Object.prototype.hasOwnProperty.call(LINE, code) ? LINE[code] : undefined
  return key === undefined ? undefined : { key }
}
