/**
 * The phone's half of one D63 pairing, from the scan to Approve (docs/plans/agent-connect-plan/2026-12-01-bam-4.md
 * finding 2 steps 3 to 8; 2026-12-02-bam-5.md R1 to R12). It signs `K_p` in on the link's mediator, claims the code,
 * takes the number once, and reads the agent's verdicts; Approve itself (the `acl/grant`) is the screen's, and only
 * after `proceed` with time left ({@link PairSession.approveTimeLeft}).
 *
 * Every send gets one identical resend at {@link RESEND_AFTER_MS} and the wait ends at {@link ANSWER_WAIT_MS} (R3). A
 * resend is the first signed message again, never a rebuilt one (R2). A verdict is acted on only in the phase that
 * expects it (R9); the first `proceed` or `refused` wins and a later different one is ignored. The countdown is the
 * agent's own `graceEndsAt` minus its `issuedAt`, from the first `proceed` received, counted on this phone's clock from
 * the moment it arrived (R3); this phone's clock is never compared with the agent's.
 *
 * Behind the D63 developer switch: nothing here runs unless the screen was handed a 0.2 code, which the link reader
 * gives only while the switch is on.
 *
 * @module connected-agents/pairClaim/session
 */
import type { Agent } from '@credo-ts/core'

import {
  PAIR_TYPE,
  claimPayload,
  numberPayload,
  readVerdict,
  signPairMessage,
  type PairLink,
  type PhoneIdentity,
  type SignedPairDocument,
  type VerdictCode,
  type VerdictReading,
} from './messages'
import { numberToSend } from './numberEntry'
import { createPairingKey } from './pairingKey'

/** One identical resend of a claim or a number this long after it was sent (R3). */
export const RESEND_AFTER_MS = 10_000
/** No answer this long after a send ends the pairing: "Couldn't reach your computer." (R3). */
export const ANSWER_WAIT_MS = 20_000
/** Approve does not start with less than this left of the agent's grace (R3). */
export const APPROVE_MIN_LEFT_MS = 10_000

/** What the session needs of the link's mediator, as `K_p`: the app's is `mediatorPairChannel`, a fake in tests. */
export interface PairChannel {
  /**
   * Sign `K_p` in on the mediator and switch on both forwarded flags, then read them back (R4). `refused`: the
   * mediator answered and would not (sign-up closed, a flag refused); `unreachable`: no answer (offline, a timeout).
   */
  open(): Promise<'open' | 'refused' | 'unreachable'>
  /** Forward one signed message to the agent's `K_t`. A send that did not go is answered by the wait (R3). */
  send(document: SignedPairDocument): Promise<'sent' | 'notSent'>
  /** Every message received for `K_p`: the DIDComm body, the signed document as the agent sent it. */
  onMessage(handler: (body: unknown) => void): () => void
  close(): Promise<void>
}

export interface PairSessionDeps {
  agent: Agent
  /** The channel for `K_p` on the link's mediator host. */
  channelFor(pairingKey: string, mediatorHost: string): PairChannel
  /** The VTA and administrator this phone asserts in its number (R5), as it stores them. */
  phoneIdentity(): Promise<PhoneIdentity>
  /** Keyring's lockout counts a received `numberMismatch`, and nothing else (R12). */
  recordWrongNumber(): Promise<void>
  makePairingKey?: (agent: Agent) => Promise<string>
  sign?: typeof signPairMessage
  read?: typeof readVerdict
  now?: () => number
}

/** Why a pairing ended: each maps to one line on the screen. */
export type PairEnd =
  /** R4: the mediator answered and would not let `K_p` in. "This mediator doesn't let {{appName}} connect." */
  | 'mediatorRefused'
  /** R3, and a link mediator that cannot be reached before the claim: "Couldn't reach your computer." */
  | 'unreachable'
  /** A verdict this phone can't read (R6): "Could not pair. Try again." */
  | 'couldNotPair'
  /** R3: under {@link APPROVE_MIN_LEFT_MS} left: "It took too long, so nothing was connected." */
  | 'tooLate'
  | 'cancelled'
  | VerdictCode

export type PairState =
  | { phase: 'signingIn' }
  /** The claim is sent; waiting for `waiting` (R1). */
  | { phase: 'claiming' }
  /** `waiting` arrived: the number-entry screen. */
  | { phase: 'awaitingNumber' }
  /** The number is sent; waiting for the verdict. */
  | { phase: 'numberSent' }
  /** `proceed`: Approve, until `deadline` on this phone's clock (ms). */
  | { phase: 'proceed'; deadline: number; identity: PhoneIdentity }
  | { phase: 'ended'; end: PairEnd }

type Sent = {
  document: SignedPairDocument
  resend?: ReturnType<typeof setTimeout>
  giveUp?: ReturnType<typeof setTimeout>
}

/** One pairing, one scan. Make a new one for a new scan: `K_p` is never used twice. */
export class PairSession {
  private current: PairState = { phase: 'signingIn' }
  private readonly listeners = new Set<(state: PairState) => void>()
  private channel?: PairChannel
  private unsubscribe?: () => void
  private pairingKey?: string
  private identity?: PhoneIdentity
  private sent?: Sent

  public constructor(
    private readonly deps: PairSessionDeps,
    private readonly link: PairLink
  ) {}

  public get state(): PairState {
    return this.current
  }

  public subscribe(listener: (state: PairState) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private get now(): number {
    return (this.deps.now ?? Date.now)()
  }

  private set(state: PairState): void {
    this.current = state
    for (const listener of [...this.listeners]) listener(state)
  }

  private get ended(): boolean {
    return this.current.phase === 'ended'
  }

  /** After the scan: make `K_p`, sign in on the link's mediator (R4), and send the claim (R1). */
  public async start(): Promise<void> {
    if (this.channel || this.ended) return
    let key: string
    try {
      key = await (this.deps.makePairingKey ?? createPairingKey)(this.deps.agent)
    } catch {
      // No pairing key, so nothing can be sent: the pairing ends here rather than waiting on nothing.
      return this.end('couldNotPair')
    }
    this.pairingKey = key
    const channel = this.deps.channelFor(key, this.link.mediatorHost)
    this.channel = channel
    this.unsubscribe = channel.onMessage((body) => void this.received(body))
    let opened: Awaited<ReturnType<PairChannel['open']>>
    try {
      opened = await channel.open()
    } catch {
      opened = 'unreachable'
    }
    if (this.ended) return
    if (opened !== 'open') return this.end(opened === 'refused' ? 'mediatorRefused' : 'unreachable')
    const claim = await this.signMessage(PAIR_TYPE.claim, claimPayload(this.link, key))
    if (this.ended) return
    this.set({ phase: 'claiming' })
    await this.send(claim)
  }

  /**
   * The number as the person typed it. Sent once, only in `awaitingNumber` and only when it is six digits (R8);
   * anything else is not sent and changes nothing. Answers whether it was sent.
   */
  public async submitNumber(typed: string): Promise<boolean> {
    if (this.current.phase !== 'awaitingNumber' || !this.pairingKey) return false
    const number = numberToSend(typed)
    if (number === undefined) return false
    this.set({ phase: 'numberSent' })
    try {
      this.identity = await this.deps.phoneIdentity()
      const document = await this.signMessage(
        PAIR_TYPE.number,
        numberPayload(this.link, this.pairingKey, number, this.identity)
      )
      if (this.ended) return true
      await this.send(document)
    } catch {
      this.end('couldNotPair')
    }
    return true
  }

  /**
   * Time left to approve, in ms, or undefined when not in `proceed`. Under {@link APPROVE_MIN_LEFT_MS} the pairing
   * ends `tooLate` and answers undefined: Approve sends nothing (R3).
   */
  public approveTimeLeft(): number | undefined {
    if (this.current.phase !== 'proceed') return undefined
    const left = this.current.deadline - this.now
    if (left < APPROVE_MIN_LEFT_MS) {
      this.end('tooLate')
      return undefined
    }
    return left
  }

  /** The person left, or the screen went away. Sends nothing. */
  public cancel(): Promise<void> {
    return this.end('cancelled')
  }

  /** After Approve's grant was sent (or not), the session has nothing more to do: sign `K_p` out. */
  public async close(): Promise<void> {
    this.clearTimers()
    this.unsubscribe?.()
    this.unsubscribe = undefined
    await this.channel?.close().catch(() => undefined)
  }

  private async end(end: PairEnd): Promise<void> {
    if (this.ended) return
    this.set({ phase: 'ended', end })
    await this.close()
  }

  /** A claim or a number, signed by this pairing's own `K_p`, never by any other key. */
  private signMessage(
    type: typeof PAIR_TYPE.claim | typeof PAIR_TYPE.number,
    payload: Record<string, unknown>
  ): Promise<SignedPairDocument> {
    const pairingKey = this.pairingKey as string
    return (this.deps.sign ?? signPairMessage)(
      this.deps.agent,
      type,
      pairingKey,
      this.link,
      payload,
      new Date(this.now)
    )
  }

  /** Send, then resend the identical message once at 10 s, and give up at 20 s (R2, R3). */
  private async send(document: SignedPairDocument): Promise<void> {
    this.clearTimers()
    const sent: Sent = { document }
    this.sent = sent
    sent.resend = setTimeout(() => {
      if (this.sent === sent && !this.ended) void this.channel?.send(document).catch(() => 'notSent')
    }, RESEND_AFTER_MS)
    sent.giveUp = setTimeout(() => {
      if (this.sent === sent) void this.end('unreachable')
    }, ANSWER_WAIT_MS)
    // A send that did not go is not retried here: the resend and the wait answer it.
    await this.channel?.send(document).catch(() => 'notSent')
  }

  private clearTimers(): void {
    if (this.sent?.resend) clearTimeout(this.sent.resend)
    if (this.sent?.giveUp) clearTimeout(this.sent.giveUp)
    this.sent = undefined
  }

  /** A message for `K_p`: acted on only if it is a verdict for this pairing, in the phase that expects it (R9). */
  private async received(body: unknown): Promise<void> {
    if (this.ended || !this.pairingKey) return
    let reading: VerdictReading
    try {
      reading = await (this.deps.read ?? readVerdict)(this.deps.agent, body, {
        pairingKey: this.pairingKey,
        link: this.link,
      })
    } catch {
      return
    }
    const receivedAt = this.now
    const phase = this.current.phase
    // Nothing is expected before the claim is sent, or once a proceed or refused has won.
    if (phase !== 'claiming' && phase !== 'awaitingNumber' && phase !== 'numberSent') return
    switch (reading.kind) {
      case 'ignore':
        return
      case 'waiting':
        // A repeat of `waiting` (a resent claim's answer) changes nothing.
        if (phase !== 'claiming') return
        this.clearTimers()
        this.set({ phase: 'awaitingNumber' })
        return
      case 'proceed':
        // Only after the number was sent (R9).
        if (phase !== 'numberSent' || !this.identity) return
        this.clearTimers()
        this.set({ phase: 'proceed', deadline: receivedAt + reading.remainingMs, identity: this.identity })
        return
      case 'refused':
        if (reading.code === 'numberMismatch') {
          // Only a number that was sent can be wrong; the lockout counts this and nothing else (R12).
          if (phase !== 'numberSent') return
          await this.deps.recordWrongNumber().catch(() => undefined)
        }
        return this.end(reading.code)
      case 'unknown':
        return this.end('couldNotPair')
    }
  }
}
