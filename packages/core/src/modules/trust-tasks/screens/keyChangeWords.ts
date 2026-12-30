/**
 * What changing the keys of this phone's identities came to, in words: what was changed, what was not and why, and what
 * was never asked about. "Done" alone is said only when nothing is left out.
 *
 * @module trust-tasks/screens/keyChangeWords
 */
import type { KeyChangeReport } from '../module/vtaAgent'
import type { KeyChangeRefusal } from '../module/vtaRotation'

import type { KeyChangeSaid } from './LostPhoneCard'

const REFUSED_WORDS: Record<KeyChangeRefusal, string> = {
  agentsMediator: 'AgentKeys.RotateAgentsMediator',
  keyRoles: 'AgentKeys.RotateKeyRoles',
  otherOwner: 'AgentKeys.RotateOtherOwner',
  notPublished: 'AgentKeys.RotateNotPublished',
  refused: 'AgentKeys.RotateRefused',
}

export function keyChangeSaid(
  report: KeyChangeReport,
  t: (key: string, options?: Record<string, unknown>) => string
): KeyChangeSaid {
  const { rotated, unpublished, needPublishing, refused } = report.run
  const failed = report.failed.length
  const unfinished = report.run.failed.filter((f) => f.unfinished).length
  const changed = rotated.length + unpublished.length
  // A phone just linked holds no identity until they are brought back: nothing was asked of the agent.
  if (changed + needPublishing.length + refused.length + failed === 0)
    return { lines: [t('AgentKeys.RotateNone')], again: true, bringBack: true }

  const elsewhere = report.elsewhere ?? 0
  const lines: string[] = []
  if (changed > 0) {
    if (needPublishing.length + refused.length + failed > 0) lines.push(t('AgentKeys.RotatedSome', { count: changed }))
    else if (unpublished.length === 0)
      lines.push(t(elsewhere > 0 || report.elsewhere === undefined ? 'AgentKeys.RotatedHere' : 'AgentKeys.Rotated'))
    // Changed on the agent, but DID hosts serve cached documents for a few minutes: calm, and expected.
    if (unpublished.length > 0) lines.push(t('AgentKeys.RotateUnpublished'))
  }
  if (unfinished > 0) lines.push(t('AgentKeys.RotateUnfinished', { count: unfinished }))
  if (failed > unfinished) lines.push(t('AgentKeys.RotatePartial', { count: failed - unfinished }))
  if (needPublishing.length > 0) lines.push(t('AgentKeys.RotateNeedPublishing', { count: needPublishing.length }))
  for (const reason of Object.keys(REFUSED_WORDS) as KeyChangeRefusal[]) {
    const count = refused.filter((r) => r.reason === reason).length
    if (count > 0) lines.push(t(REFUSED_WORDS[reason], { count }))
  }
  if (elsewhere > 0) lines.push(t('AgentKeys.RotateElsewhere', { count: elsewhere }))
  if (report.elsewhere === undefined) lines.push(t('AgentKeys.RotateElsewhereUnknown'))
  return { lines, again: failed > 0, bringBack: elsewhere > 0 }
}
