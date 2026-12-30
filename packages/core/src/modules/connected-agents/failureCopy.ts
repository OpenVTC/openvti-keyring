import type { PairingFailure } from './pairing'

/**
 * Why a connect ended, as the screens say it: every pairing failure the logic reports (`PairingFailure`), the
 * connect guard's refusals, and the three §6 failures that reach the phone from elsewhere (a closed mediator, the
 * terminal refusing, a lockout). The logic gives codes only; the words are the screens' (plan §6, "Failure, ...").
 *
 * @module connected-agents/failureCopy
 */
export type ConnectEnd =
  | PairingFailure
  | 'notAdministrator'
  | 'vtaTooOld'
  | 'mediator-closed'
  | 'terminal-refused'
  | 'locked'

/**
 * The ConnectedAgents.* key for each end. "locked" takes a count of minutes (`count`).
 */
export const CONNECT_END_KEY: Record<ConnectEnd, string> = {
  expired: 'ConnectedAgents.FailExpired',
  spent: 'ConnectedAgents.FailSpent',
  'wrong-number': 'ConnectedAgents.FailWrongNumber',
  'foreign-vta': 'ConnectedAgents.FailForeignVta',
  'not-a-pairing-code': 'ConnectedAgents.FailNotAPairingCode',
  'vta-unreachable': 'ConnectedAgents.FailUnreachable',
  'grant-refused': 'ConnectedAgents.FailGrantRefused',
  unsupported: 'ConnectedAgents.VersionMismatch',
  'rotation-lost-limits': 'ConnectedAgents.FailRotationLostLimits',
  'handle-collision': 'ConnectedAgents.FailHandleCollision',
  'invalid-choice': 'ConnectedAgents.FailGeneric',
  'memory-held-for-approval': 'ConnectedAgents.MemoryHeldForApproval',
  // D63 (the screens brief of 2026-12-02, frames D9 to D12; bam-5 R4 and R10). An unreadable verdict is the generic line.
  'terminal-unreachable': 'ConnectedAgents.FailNoComputer',
  'too-late': 'ConnectedAgents.FailTooLate',
  'pin-mismatch': 'ConnectedAgents.FailPinMismatch',
  'could-not-pair': 'ConnectedAgents.FailGeneric',
  'mediator-refused': 'ConnectedAgents.FailMediatorRefused',
  'mediator-unknown': 'ConnectedAgents.FailMediatorUnknown',
  'code-unreadable': 'ConnectedAgents.FailCodeUnreadable',
  notAdministrator: 'ConnectedAgents.NotAnAdministrator',
  vtaTooOld: 'ConnectedAgents.VtaTooOld',
  'mediator-closed': 'ConnectedAgents.FailMediatorClosed',
  'terminal-refused': 'ConnectedAgents.TerminalRefused',
  locked: 'ConnectedAgents.FailLocked',
}

/** The clock for a code that ran out; the warning sign for everything else (canvas frames 18 and K23). */
/**
 * D63's words for the ends it shares with the base pairing, shown while the D63 switch is on (Alberto, 2026-12-29):
 * the code comes from "your computer" (a terminal or a local app), not only a terminal. Every other end's words are
 * D63's own already, or say nothing about where the code came from.
 */
export const D63_END_KEY: Partial<Record<ConnectEnd, string>> = {
  expired: 'ConnectedAgents.D63FailExpired',
  spent: 'ConnectedAgents.D63FailSpent',
  'wrong-number': 'ConnectedAgents.D63FailWrongNumber',
  // A code whose version this phone doesn't read, refused at the scan (UI-UX, 12-29): with D63 on the phone reads
  // 0.1 and 0.2, so it is a newer code and updating is the way on. The chat's own VersionMismatch is unchanged.
  unsupported: 'ConnectedAgents.D63VersionMismatch',
}

/** The words for `end`: D63's where it has its own (`d63`, the switch on), else the base pairing's. */
export const connectEndKey = (end: ConnectEnd, d63 = false): string =>
  (d63 ? D63_END_KEY[end] : undefined) ?? CONNECT_END_KEY[end]

export const connectEndIcon = (end: ConnectEnd): string =>
  end === 'expired' || end === 'spent' ? 'clock-outline' : 'alert-outline'
