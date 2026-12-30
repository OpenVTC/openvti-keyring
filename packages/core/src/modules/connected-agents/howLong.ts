/**
 * "How long?" (Alberto, 2026-12-21): one control in place of Extend and Keep it connected.
 * Three set lengths, counted from now as Extend counts its 4 hours, and "Until you revoke it", which is Keep it
 * connected. Seven days is the longest set length: it is also the longest a grant (VDC) lives, so the entry never
 * outlasts the grant the agent holds. The lengths are a list, not a date picker: the app carries no picker, and adding
 * one is a native change.
 *
 * @module connected-agents/howLong
 */
import { TEMPORARY_GRANT_MS } from './pairing'
import { VDC_MAX_VALIDITY_MS } from './vdc'

/** The choices, in the order the sheet draws them. The first is the one picked when the sheet opens. */
export const HOW_LONG_CHOICES = ['fourHours', 'oneDay', 'sevenDays', 'untilRevoked'] as const
export type HowLongChoice = (typeof HOW_LONG_CHOICES)[number]
/** A choice that sets an end time: everything but "Until you revoke it". */
export type HowLongTimed = Exclude<HowLongChoice, 'untilRevoked'>

/** How far from now each set length ends the agent's access. */
export const HOW_LONG_MS: Readonly<Record<HowLongTimed, number>> = {
  fourHours: TEMPORARY_GRANT_MS,
  oneDay: 24 * 60 * 60 * 1000,
  sevenDays: VDC_MAX_VALIDITY_MS,
}

/** The choice picked when the sheet opens. Never "Until you revoke it", which is never picked for the owner. */
export const HOW_LONG_DEFAULT: HowLongChoice = 'fourHours'

/** True for a length the How long sheet offers: Extend takes no other. */
export function isHowLongMs(ms: number): boolean {
  return (Object.values(HOW_LONG_MS) as number[]).includes(ms)
}

/** The choice's own words in the sheet. */
export const HOW_LONG_LABEL_KEY: Readonly<Record<HowLongChoice, string>> = {
  fourHours: 'ConnectedAgents.HowLongFourHours',
  oneDay: 'ConnectedAgents.HowLongOneDay',
  sevenDays: 'ConnectedAgents.HowLongSevenDays',
  untilRevoked: 'ConnectedAgents.HowLongUntilRevoked',
}
