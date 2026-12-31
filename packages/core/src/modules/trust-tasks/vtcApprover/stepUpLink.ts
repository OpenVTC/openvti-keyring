/**
 * A `step-up` code, read on the phone before anything is signed or sent (VTI-LNK-125 – 131): the community's website
 * shows it when an act needs a step-up from a device the person holds, such as adding the browser plugin as an approver
 * device. The phone reads the step-up from the community with it (`requests/show`), signed as the person.
 *
 * `https://link.trustoverip.org/t#_from=<community DID>&_id=<handle>&_exp=<seconds>&_type=/vti/flow/step-up/0.1`, as
 * the community's console builds it (vtc-service 0.62.0, admin-ui `bound-step-up.ts` `stepUpLink`, byte for byte what
 * `vtc_client::step_up::link` builds). Those four members, each once, in any order; `_type` also in its absolute form.
 *
 * @module trust-tasks/vtcApprover/stepUpLink
 */

import { MAX_CLOCK_DIFFERENCE_MS } from './shownStepUp'

const PREFIX = 'https://link.trustoverip.org/t#'
const MEMBERS = ['_from', '_id', '_exp', '_type'] as const

/**
 * The `requests/show` version each flow version names: the hand-off still names 0.1 (vtc-service 0.62.0,
 * `step_up_handoff_tasks.rs`), so 0.1 is the one read.
 */
const SHOW_FOR_FLOW: Record<string, string> = {
  '/vti/flow/step-up/0.1': 'https://trusttasks.org/spec/auth/step-up/requests/show/0.1',
  'https://link.trustoverip.org/vti/flow/step-up/0.1': 'https://trusttasks.org/spec/auth/step-up/requests/show/0.1',
}

/** A step-up code, read: whose it is, the handle, until when, and the `requests/show` type to read it with. */
export type StepUpHandoff = {
  communityDid: string
  handle: string
  /** In milliseconds. */
  expiresAt: number
  showType: string
}

/** Why a code is not one. */
export type StepUpLinkProblem = 'notStepUp' | 'expired'

/**
 * The step-up a code names, or why not. `now` in milliseconds. Never throws. A flow version the phone does not know is
 * `notStepUp`: nothing is signed for a version it cannot read.
 */
export function readStepUpLink(text: string, now: number): { handoff: StepUpHandoff } | { problem: StepUpLinkProblem } {
  const trimmed = text.trim()
  if (!trimmed.startsWith(PREFIX)) return { problem: 'notStepUp' }
  const values: Record<string, string> = {}
  for (const part of trimmed.slice(PREFIX.length).split('&')) {
    const at = part.indexOf('=')
    if (at <= 0) return { problem: 'notStepUp' }
    const name = part.slice(0, at)
    if (!(MEMBERS as readonly string[]).includes(name) || name in values) return { problem: 'notStepUp' }
    let value: string
    try {
      value = decodeURIComponent(part.slice(at + 1))
    } catch {
      return { problem: 'notStepUp' }
    }
    values[name] = value
  }
  if (MEMBERS.some((name) => !(name in values))) return { problem: 'notStepUp' }
  const { _from: communityDid, _id: handle, _exp: exp, _type: type } = values
  const showType = Object.prototype.hasOwnProperty.call(SHOW_FOR_FLOW, type) ? SHOW_FOR_FLOW[type] : undefined
  if (!showType) return { problem: 'notStepUp' }
  if (!/^did:[a-z0-9]+:\S+$/.test(communityDid) || communityDid.length > 2048) return { problem: 'notStepUp' }
  if (handle.length < 22 || handle.length > 86 || !/^[A-Za-z0-9_-]+$/.test(handle)) return { problem: 'notStepUp' }
  if (!/^\d{1,12}$/.test(exp)) return { problem: 'notStepUp' }
  const expiresAt = Number(exp) * 1000
  // With the clock difference the shown step-up allows: a phone a little ahead is not told a live code expired. The
  // community decides in the end.
  if (expiresAt + MAX_CLOCK_DIFFERENCE_MS <= now) return { problem: 'expired' }
  return { handoff: { communityDid, handle, expiresAt, showType } }
}
