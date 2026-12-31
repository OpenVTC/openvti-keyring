/**
 * Where setting up approvals goes next, from what the setup returned or threw (enrolFlow). It reuses the approve
 * flow's words for the errors the two share (resultOf): the agent, the key, the wallet's lock, the community's address.
 *
 * - A wrong claim code goes back to the invite step, with the plain line and the tries left (refusalLine).
 * - A link that isn't the community's own, or no claim code, goes back to the invite step with its line. Nothing was sent.
 * - A cancelled Face ID goes back to the warnings: not a refusal.
 * - The setup's own time running out ends it as "Setup took too long", with Start again.
 * - After sending began with no answer that can be checked, it "may have finished": never "not set up".
 *
 * @module trust-tasks/vtcApprover/screens/setupResultOf
 */
import type { EnrolResult } from '../enrolFlow'
import { NotEnrolled } from '../enrolFlow'
import { NotAllowed } from '../gate'
import { StatementError } from '../approverStatement'

import type { ApprovalCopyKey } from './copy'
import { refusalLineOf, SETUP_REFUSAL_CODE, type RefusalLine } from './refusalLine'
import { resultOfError } from './resultOf'

export type SetupResult =
  /** The community bound this phone's key: "This phone now approves". */
  | { kind: 'enrolled' }
  /** Back to the invite step, with a line under the fields. `theirWords`: the community's, when it refused. */
  | { kind: 'fixInvite'; line: RefusalLine; theirWords?: string }
  /** Face ID was cancelled: back to the warnings. */
  | { kind: 'cancelled' }
  /** Sending began and nothing can be checked. */
  | { kind: 'mayHaveFinished' }
  /** Not set up. `startAgain`: back to the invite step, the one way on besides Done. */
  | { kind: 'notSetUp'; line: RefusalLine; theirWords?: string; startAgain?: boolean }

const notSetUp = (key: ApprovalCopyKey, startAgain = false, theirWords?: string): SetupResult => ({
  kind: 'notSetUp',
  line: { key },
  ...(theirWords !== undefined ? { theirWords } : {}),
  ...(startAgain ? { startAgain } : {}),
})

/** The next screen for what the setup returned. */
export function setupResultOf(result: EnrolResult): SetupResult {
  switch (result.kind) {
    case 'enrolled':
      return { kind: 'enrolled' }
    case 'mayHaveGone':
      return { kind: 'mayHaveFinished' }
    case 'notAccepted': {
      const theirWords = result.theirWords
      const words = theirWords !== undefined ? { theirWords } : {}
      if (result.code === SETUP_REFUSAL_CODE.codeMismatch) {
        return { kind: 'fixInvite', line: refusalLineOf(result) ?? { key: 'setupCodeWrong' }, ...words }
      }
      const line = refusalLineOf(result)
      // Too long: the invite may still hold, so starting again is worth it.
      if (line)
        return { kind: 'notSetUp', line, ...words, ...(line.key === 'setupTookTooLong' ? { startAgain: true } : {}) }
      return { kind: 'notSetUp', line: { key: 'refusalNotAccepted' }, ...words }
    }
  }
}

/** The next screen for what the setup threw. */
export function setupResultOfError(error: unknown): SetupResult {
  if (error instanceof NotEnrolled) {
    if (error.reason === 'badLink') return { kind: 'fixInvite', line: { key: 'setupBadLink' } }
    if (error.reason === 'noClaimCode') return { kind: 'fixInvite', line: { key: 'setupNoClaimCode' } }
    return notSetUp('resultLinksUnread', true)
  }
  // The setup's own five minutes ran out (the gate), or the statement's window did.
  if (
    (error instanceof NotAllowed && error.reason === 'expired') ||
    (error instanceof StatementError && error.reason === 'expired')
  ) {
    return notSetUp('setupTookTooLong', true)
  }
  const shared = resultOfError(error)
  switch (shared.kind) {
    case 'cancelled':
      return { kind: 'cancelled' }
    case 'mayHaveGone':
      return { kind: 'mayHaveFinished' }
    case 'linksUnread':
      return notSetUp('resultLinksUnread', true)
    case 'refused':
      // Any next step the approve flow offers (try again, start again, set up again) is, here, starting again.
      return notSetUp(shared.words, shared.next !== undefined)
    default:
      return notSetUp('refusalOther')
  }
}
