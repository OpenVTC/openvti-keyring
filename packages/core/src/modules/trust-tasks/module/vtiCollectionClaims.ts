/**
 * Collection claims: telling the agent "this phone collects for this identity, you don't".
 *
 * A message sent to one of this phone's identities (a community persona, a did:webvh its agent minted) waits at the
 * mediator that identity's DID document names, and reaches whoever holds that identity's connection there. The
 * mediator keeps ONE connection per DID: a second one evicts the first. The phone holds one for every identity it
 * has: the shared session signed in as one (`vtiAgent`), and a listen-only socket for each of the others
 * (`vtiIdentityListeners`).
 *
 * From vta-service 0.78.0 the agent collects too, by default, for every identity of its principal that no client has
 * claimed (VTI-NTF-080, VTI-NTF-094), and it refuses there anything that is not a notification (VTI-NTF-087). So the
 * phone and its own agent took turns evicting each other from every identity's inbox, and whatever arrived while the
 * agent held it was refused: a community's credential-exchange messages on a join, among them, which left the join
 * waiting on a decision the phone never heard.
 *
 * The agent's answer to that is a claim, a lease (docs/02-vta/collection.md, "Claims"):
 *
 * - VTI-NTF-082: `vta/collection/claim/0.1` makes the claimant the identity's one collector until a stated end. The
 *   agent stops collecting and closes its own connection before it answers. A claim by its holder renews it.
 * - VTI-NTF-083: the client claims BEFORE it connects, asks for twenty-four hours, renews at half-time, and closes its
 *   connection before the end, less its own clock skew, unless it renewed.
 * - VTI-NTF-084: the claimant, having stopped collecting, releases the claim, and the agent collects again at once.
 *
 * This module keeps the phone's claims, their timers and nothing else. Whoever is about to connect as an identity
 * asks `ensure` first and waits for it: the listeners before each opens, the shared session's sign-in guard, and a
 * new persona as it is minted (`VtaClient.ensurePersona`). Only an identity the phone is about to connect as is ever
 * claimed: claiming one it does not listen for would stop the agent collecting with nobody collecting instead.
 *
 * When there is no claim to be had the phone connects as it always did:
 *
 * - an agent older than 0.78.0 serves no claims, and never collects for an identity: nothing to agree on
 *   (`notServed`, kept for an hour per agent);
 * - an identity the agent does not collect for (`notCollectable`, kept for an hour);
 * - another client's claim in force (`claimHeld`: another device of the same person, or this phone before it was set
 *   up again), tried again later;
 * - and an agent that does not answer within {@link CLAIM_WAIT_BEFORE_CONNECT_MS}: the phone connects anyway and keeps
 *   trying in the background. A missing claim is what every phone had before this module, and refusing to connect
 *   would leave the phone deaf whenever its agent is unreachable, which an older agent that is merely slow would also
 *   look like. The claim, once it comes, is in force for the connection already open.
 *
 * A claim held is renewed at half-time, and when the app comes back to the foreground. A renewal that does not come
 * through by the end, less {@link CLAIM_SKEW_MS} (upstream's own `clock_skew_secs`), closes every connection the phone
 * holds as that identity (VTI-NTF-083); whatever reconnects then asks for a new claim first. Only an identity the phone
 * connects as is renewed, on either path. At half-time one it no longer connects as (its listener closed in the
 * background, or an identity of an agent it has switched away from) is released instead, so the agent collects for it
 * meanwhile; in the foreground it is left to its half-time. An identity deleted, a community left with its identity,
 * and an agent unlinked release their claims, after the connections close.
 *
 * What is kept here is in memory only: after a lock or a restart every identity is claimed again as it reconnects,
 * which the agent answers as a renewal.
 *
 * @module trust-tasks/module/vtiCollectionClaims
 */
import { didPrefix } from './didPrefix'
import { sameIdentity } from './didScid'
import { releaseWarn } from './releaseLog'
import type { CollectionClaimOutcome, CollectionReleaseOutcome } from './VtaClient'
import type { VtiPersona } from './VtiIdentityStore'

/** What the phone asks for: twenty-four hours (VTI-NTF-083). */
export const CLAIM_DURATION_SECS = 86_400
/** Closed this long before a claim's end: upstream's `clock_skew_secs` default. */
export const CLAIM_SKEW_MS = 60_000
/** The longest a connect waits for a claim before it goes ahead without one. The claim goes on being asked. */
export const CLAIM_WAIT_BEFORE_CONNECT_MS = 10_000
/** An unclaimed identity is asked again after this, doubling up to {@link CLAIM_RETRY_MAX_MS}. */
export const CLAIM_RETRY_MS = 60_000
export const CLAIM_RETRY_MAX_MS = 30 * 60_000
/** A renewal not answered is asked again after this, until the claim's end. */
export const RENEW_RETRY_MS = 5 * 60_000
/** Back in the foreground, a claim older than this is renewed. */
export const FOREGROUND_RENEW_AFTER_MS = 15 * 60_000
/** Back in the foreground, renewals wait this long: the listeners closed for the background are opening again. */
export const FOREGROUND_RENEW_SETTLE_MS = 30_000
/** An agent that serves no claims, or an identity it does not collect for, is asked again after this. */
export const NOT_CLAIMABLE_RECHECK_MS = 60 * 60_000
/** The longest a release, or a claim it waits for, is waited on. */
export const RELEASE_WAIT_MS = 5_000

/** What a claim names: the identity, its agent, and the agent's context it lives in. */
export type ClaimTarget = Pick<VtiPersona, 'did' | 'vtaDid' | 'contextId'>

/** How claims reach the agent. Each throws when the agent does not answer. */
export interface ClaimPort {
  claim(target: ClaimTarget): Promise<CollectionClaimOutcome>
  release(target: ClaimTarget): Promise<CollectionReleaseOutcome>
}

/** Something that holds connections as identities: the listeners, the shared session. */
export interface ClaimConnections {
  /** Whether it holds a connection as `did` now. */
  holds(did: string): boolean
  /** Close its connection as `did`, if it holds one, and wait for that. */
  close(did: string): Promise<void>
}

/**
 * What `ensure` found: `held`, a claim in force; `unclaimed`, none (no answer in time, or another client's), so the
 * caller connects as before; `notClaimable`, nothing to claim; `off`, claims are not running.
 */
export type EnsureResult = 'held' | 'unclaimed' | 'notClaimable' | 'off'

interface Held {
  target: ClaimTarget
  /** When it was asked for, by this phone's clock. */
  grantedAt: number
  /** Its half-time and the moment its connections close unless renewed, by this phone's clock. */
  renewAt: number
  lapseAt: number
  /** Released by another party: ends at its end, never renewed (VTI-NTF-084). */
  notRenewable?: boolean
  renewing?: boolean
  renewTimer?: ReturnType<typeof setTimeout>
  lapseTimer?: ReturnType<typeof setTimeout>
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** `work`, or `fallback` after `ms`; the work itself goes on. */
function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

export class CollectionClaims {
  private port?: ClaimPort
  /** Moves at every start and stop: an answer that comes back across one is dropped. */
  private generation = 0
  private readonly connections = new Set<ClaimConnections>()
  private readonly held = new Map<string, Held>()
  private readonly inFlight = new Map<string, Promise<EnsureResult>>()
  private readonly retries = new Map<
    string,
    { target: ClaimTarget; fails: number; until: number; timer: ReturnType<typeof setTimeout> }
  >()
  /** `agent <did>` (serves no claims) and `identity <did>` (not collected for), until when. */
  private readonly notClaimable = new Map<string, number>()
  /** Agents being unlinked: nothing of theirs is claimed until the unlink is over. */
  private readonly leaving = new Set<string>()
  /** Identities deleted while this ran: not claimed again, unless one is kept again ({@link identityKept}). */
  private readonly gone = new Set<string>()
  /** Each identity kept while this ran, and at which count of writes: a forget that read before that keeps its claim. */
  private readonly keptAt = new Map<string, number>()
  private writes = 0
  /** The foreground's renewals, once the listeners have had their time to open again. */
  private foregroundTimer?: ReturnType<typeof setTimeout>
  private readonly now: () => number

  constructor(options: { now?: () => number } = {}) {
    this.now = options.now ?? (() => Date.now())
  }

  /** Whether claims are running (a port is set). */
  get running(): boolean {
    return this.port !== undefined
  }

  /** Start with `port`; returns the function that stops. Starting again first stops what ran. */
  start(port: ClaimPort): () => void {
    this.stop()
    this.port = port
    return () => {
      if (this.port === port) this.stop()
    }
  }

  /** Forget every claim and timer. The agent's claims end by themselves; the next connect claims again. */
  stop(): void {
    this.generation++
    this.port = undefined
    for (const kept of this.held.values()) this.clearTimers(kept)
    for (const retry of this.retries.values()) clearTimeout(retry.timer)
    clearTimeout(this.foregroundTimer)
    this.foregroundTimer = undefined
    this.held.clear()
    this.inFlight.clear()
    this.retries.clear()
    this.notClaimable.clear()
    this.leaving.clear()
    this.gone.clear()
    this.keptAt.clear()
  }

  /** Register what holds connections as identities; returns the function that unregisters it. */
  addConnections(connections: ClaimConnections): () => void {
    this.connections.add(connections)
    return () => {
      this.connections.delete(connections)
    }
  }

  /** The end, by this phone's clock less the skew, of a claim in force for `did`; undefined when none is held. */
  heldUntil(did: string): number | undefined {
    const kept = this.held.get(did)
    return kept && this.now() < kept.lapseAt ? kept.lapseAt : undefined
  }

  /**
   * Before connecting as `target`: a claim in force, made now if none is, waited for at most
   * {@link CLAIM_WAIT_BEFORE_CONNECT_MS}. Never throws: whatever it answers, the caller connects. `via` asks over a
   * session the caller already has (a persona just minted) instead of the port's.
   */
  async ensure(identity: ClaimTarget, via?: Pick<ClaimPort, 'claim'>): Promise<EnsureResult> {
    const port = this.port
    // What a claim names, and nothing else of the identity's record.
    const target: ClaimTarget = { did: identity.did, vtaDid: identity.vtaDid, contextId: identity.contextId }
    if (!port) return 'off'
    if (this.gone.has(target.did)) return 'notClaimable'
    // Its agent is being unlinked, and its claims are released or about to be. The listeners stop for the whole unlink,
    // but a sign-in of the shared session inside that window still goes ahead unclaimed: vtiAgent's guards cannot
    // refuse one. The unlink ends the window.
    if (this.leaving.has(target.vtaDid)) return 'unclaimed'
    const now = this.now()
    const kept = this.held.get(target.did)
    if (kept && now < kept.lapseAt) return 'held'
    if (this.isNotClaimable(target, now)) return 'notClaimable'
    const retry = this.retries.get(target.did)
    if (retry && now < retry.until) return 'unclaimed'
    const running =
      this.inFlight.get(target.did) ?? this.attempt(target, via ? (t) => via.claim(t) : (t) => port.claim(t))
    return within(running, CLAIM_WAIT_BEFORE_CONNECT_MS, 'unclaimed')
  }

  /**
   * Back in the foreground: claims past their end close now; the others, if older than a while, are renewed after
   * {@link FOREGROUND_RENEW_SETTLE_MS}, each only if the phone then connects as its identity (`renew`).
   *
   * Not at once: the app's return reopens the listeners closed for the background, and at this moment those hold no
   * connection yet, so a check made now cannot tell an identity the phone is about to listen as from one it never will
   * again. Renewing them all regardless renews forever the claims of an agent the phone has switched away from, each
   * return pushing their half-time out again; releasing what is not held now releases every listener's claim at each
   * return. After the wait one still not held is left alone, not released: its half-time stands, and releases it then
   * if nothing connects as it by that time. A listener slower than the wait costs only this early renewal.
   */
  foreground(): void {
    const now = this.now()
    for (const kept of [...this.held.values()]) if (now >= kept.lapseAt) void this.lapse(kept.target.did)
    clearTimeout(this.foregroundTimer)
    const generation = this.generation
    this.foregroundTimer = setTimeout(() => {
      this.foregroundTimer = undefined
      if (generation !== this.generation) return
      const at = this.now()
      for (const kept of [...this.held.values()]) {
        if (at >= kept.lapseAt) void this.lapse(kept.target.did)
        else if (!kept.notRenewable && (at >= kept.renewAt || at - kept.grantedAt >= FOREGROUND_RENEW_AFTER_MS))
          void this.renew(kept.target.did, 'foreground')
      }
    }, FOREGROUND_RENEW_SETTLE_MS)
  }

  /** Where the identities' writes stand: a forget takes it before it reads what is left, and hands it to {@link forgotten}. */
  mark(): number {
    return this.writes
  }

  /**
   * An identity's record was written (kept, or kept again: a re-join, Bring back, another community's record of it):
   * it may be claimed again, and a forget that read what is left before this write does not release it.
   */
  identityKept(did: string): void {
    this.keptAt.set(did, ++this.writes)
    for (const g of [...this.gone]) if (sameIdentity(g, did)) this.gone.delete(g)
  }

  /**
   * An identity was deleted: its connections close, then its claim is released. With `mark` (taken before the caller
   * read what is left), not when the same identity was kept since: that write is one the caller's read did not see.
   */
  async forgotten(target: ClaimTarget, mark?: number): Promise<void> {
    if (!this.port) return
    if (this.keptSince(target.did, mark)) return
    this.gone.add(target.did)
    this.cancelRetry(target.did)
    const running = this.inFlight.get(target.did)
    if (running) await within(running, RELEASE_WAIT_MS, 'unclaimed')
    // Kept again while the claim in flight was waited for: identityKept took it out of `gone`, and nothing closes.
    if (this.keptSince(target.did, mark)) return
    const kept = this.held.get(target.did)
    const port = this.port
    if (!kept || !port) return
    await this.releaseHeld(kept, (t) => port.release(t), 'its identity was deleted')
  }

  /**
   * An agent is being unlinked: nothing of its is claimed again until {@link agentBack}, and each claim held with it
   * is released, after its connections close. `release` undefined: the agent cannot be reached, so the claims are
   * only forgotten here, and end at their ends.
   */
  async releaseAgent(vtaDid: string, release?: ClaimPort['release']): Promise<void> {
    this.leaving.add(vtaDid)
    for (const [did, retry] of [...this.retries]) if (retry.target.vtaDid === vtaDid) this.cancelRetry(did)
    const mine = [...this.held.values()].filter((kept) => kept.target.vtaDid === vtaDid)
    await Promise.all(mine.map((kept) => this.releaseHeld(kept, release, 'its agent is being unlinked')))
  }

  /** The unlink of `vtaDid` is over, done or not: its identities may be claimed again. */
  agentBack(vtaDid: string): void {
    this.leaving.delete(vtaDid)
  }

  // ---------------------------------------------------------------------------

  private keptSince(did: string, mark: number | undefined): boolean {
    return mark !== undefined && [...this.keptAt].some(([d, at]) => at > mark && sameIdentity(d, did))
  }

  private isNotClaimable(target: ClaimTarget, now: number): boolean {
    return [`agent ${target.vtaDid}`, `identity ${target.did}`].some((key) => now < (this.notClaimable.get(key) ?? 0))
  }

  private holdsConnection(did: string): boolean {
    // Nothing registered says what it holds: the phone is taken to hold it, and the claim kept.
    if (this.connections.size === 0) return true
    return [...this.connections].some((c) => c.holds(did))
  }

  private async closeConnections(did: string): Promise<void> {
    for (const c of [...this.connections]) await c.close(did).catch(() => undefined)
  }

  private clearTimers(kept: Held): void {
    clearTimeout(kept.renewTimer)
    clearTimeout(kept.lapseTimer)
    kept.renewTimer = undefined
    kept.lapseTimer = undefined
  }

  private drop(did: string): void {
    const kept = this.held.get(did)
    if (kept) this.clearTimers(kept)
    this.held.delete(did)
  }

  private cancelRetry(did: string): void {
    const retry = this.retries.get(did)
    if (retry) clearTimeout(retry.timer)
    this.retries.delete(did)
  }

  /** Not claimed this time: asked again later, sooner the first times, by its own timer. */
  private scheduleRetry(target: ClaimTarget, why: string): void {
    const fails = (this.retries.get(target.did)?.fails ?? 0) + 1
    this.cancelRetry(target.did)
    const wait = Math.min(CLAIM_RETRY_MS * 2 ** (fails - 1), CLAIM_RETRY_MAX_MS)
    const generation = this.generation
    const timer = setTimeout(() => {
      if (generation !== this.generation || this.retries.get(target.did)?.timer !== timer) return
      const retry = this.retries.get(target.did)
      if (retry) retry.until = 0
      const port = this.port
      if (port && !this.inFlight.has(target.did) && !this.leaving.has(target.vtaDid) && !this.gone.has(target.did))
        void this.attempt(target, (t) => port.claim(t))
    }, wait)
    this.retries.set(target.did, { target, fails, until: this.now() + wait, timer })
    if (fails === 1)
      releaseWarn(
        `[VTI] collection claim for ${didPrefix(target.did)}: none (${why}); connecting without one, asked again in ${Math.round(wait / 1000)} s`
      )
  }

  /** One claim asked, its answer kept. Never rejects. */
  private attempt(target: ClaimTarget, claim: ClaimPort['claim']): Promise<EnsureResult> {
    const generation = this.generation
    const sentAt = this.now()
    const work = (async (): Promise<EnsureResult> => {
      let outcome: CollectionClaimOutcome
      try {
        outcome = await claim(target)
      } catch (error) {
        if (generation !== this.generation) return 'off'
        if (this.gone.has(target.did)) return 'notClaimable'
        this.scheduleRetry(target, `no answer from its agent: ${message(error)}`)
        return 'unclaimed'
      }
      if (generation !== this.generation) return 'off'
      // Deleted while it was asked: a claim granted for it is given back at once (nothing connects as it now).
      if (this.gone.has(target.did)) {
        const port = this.port
        if (outcome.kind === 'granted' && port) void port.release(target).catch(() => undefined)
        return 'notClaimable'
      }
      return this.settle(target, outcome, sentAt)
    })().finally(() => {
      if (this.inFlight.get(target.did) === work) this.inFlight.delete(target.did)
    })
    this.inFlight.set(target.did, work)
    return work
  }

  /** What an answer to a claim, first or renewal, changes. */
  private settle(target: ClaimTarget, outcome: CollectionClaimOutcome, sentAt: number): EnsureResult {
    const now = this.now()
    const who = didPrefix(target.did)
    switch (outcome.kind) {
      case 'granted': {
        this.cancelRetry(target.did)
        this.drop(target.did)
        // The end the agent stated, read on this phone's clock, but never later than the end asked for counted from
        // when it was asked: a phone clock running behind the agent's would otherwise hold on past the real end. One
        // so far off that the stated end is already past counts from the asking alone.
        const stated = Date.parse(outcome.endsAt)
        const asked = sentAt + CLAIM_DURATION_SECS * 1000
        const end = stated > now ? Math.min(stated, asked) : asked
        const kept: Held = {
          target,
          grantedAt: sentAt,
          renewAt: sentAt + (end - sentAt) / 2,
          lapseAt: end - CLAIM_SKEW_MS,
        }
        this.held.set(target.did, kept)
        this.armTimers(kept)
        releaseWarn(
          `[VTI] collection claim for ${who}: ${outcome.renewed ? 'renewed' : 'granted'} until ${outcome.endsAt}`
        )
        return 'held'
      }
      case 'notServed':
        this.drop(target.did)
        this.cancelRetry(target.did)
        this.notClaimable.set(`agent ${target.vtaDid}`, now + NOT_CLAIMABLE_RECHECK_MS)
        return 'notClaimable'
      case 'notCollectable':
        this.drop(target.did)
        this.cancelRetry(target.did)
        this.notClaimable.set(`identity ${target.did}`, now + NOT_CLAIMABLE_RECHECK_MS)
        releaseWarn(`[VTI] collection claim for ${who}: its agent does not collect for it; nothing to claim`)
        return 'notClaimable'
      case 'claimNotRenewable': {
        const kept = this.held.get(target.did)
        if (kept && now < kept.lapseAt) {
          // Ours, released by another party: it stands to its end, and closes then (lapse).
          kept.notRenewable = true
          clearTimeout(kept.renewTimer)
          kept.renewTimer = undefined
          releaseWarn(`[VTI] collection claim for ${who}: released by another party; it ends unrenewed`)
          return 'held'
        }
        this.drop(target.did)
        this.scheduleRetry(target, 'this phone’s claim was released by another party')
        return 'unclaimed'
      }
      case 'claimHeld':
        this.drop(target.did)
        this.scheduleRetry(target, 'another client holds a claim for it')
        return 'unclaimed'
    }
  }

  private armTimers(kept: Held): void {
    const now = this.now()
    const did = kept.target.did
    kept.renewTimer = setTimeout(() => void this.renew(did, 'half-time'), Math.max(0, kept.renewAt - now))
    kept.lapseTimer = setTimeout(() => void this.lapse(did), Math.max(0, kept.lapseAt - now))
  }

  /**
   * Renew a claim held, only while the phone holds a connection as its identity. At half-time (and a retry of it) one
   * it holds none as is released instead: nothing here collects for it, so the agent may. In the foreground one it
   * holds none as is left to its half-time (`foreground` says why).
   */
  private async renew(did: string, why: 'half-time' | 'retry' | 'foreground'): Promise<void> {
    const kept = this.held.get(did)
    const port = this.port
    if (!kept || !port || kept.notRenewable || kept.renewing) return
    if (!this.holdsConnection(did)) {
      if (why !== 'foreground') await this.releaseHeld(kept, (t) => port.release(t), 'no connection as it is open')
      return
    }
    kept.renewing = true
    const generation = this.generation
    const sentAt = this.now()
    try {
      const outcome = await port.claim(kept.target)
      if (generation !== this.generation || this.held.get(did) !== kept) return
      this.settle(kept.target, outcome, sentAt)
    } catch (error) {
      if (generation !== this.generation || this.held.get(did) !== kept) return
      // Asked again in a while, never past the end: at the end its connections close (lapse).
      const next = this.now() + RENEW_RETRY_MS
      releaseWarn(
        `[VTI] collection claim for ${didPrefix(did)}: not renewed (${message(error)}); ${
          next < kept.lapseAt ? `asked again in ${RENEW_RETRY_MS / 1000} s` : 'its connections close at its end'
        }`
      )
      clearTimeout(kept.renewTimer)
      kept.renewTimer =
        next < kept.lapseAt ? setTimeout(() => void this.renew(did, 'retry'), RENEW_RETRY_MS) : undefined
    } finally {
      kept.renewing = false
    }
  }

  /** The end less the skew, unrenewed: every connection as it closes (VTI-NTF-083). What reconnects claims first. */
  private async lapse(did: string): Promise<void> {
    const kept = this.held.get(did)
    if (!kept) return
    this.drop(did)
    releaseWarn(`[VTI] collection claim for ${didPrefix(did)}: ends unrenewed; its connections close`)
    await this.closeConnections(did)
  }

  /** Stop collecting for it, then release (VTI-NTF-084). `release` undefined: only forgotten here. */
  private async releaseHeld(kept: Held, release: ClaimPort['release'] | undefined, why: string): Promise<void> {
    const did = kept.target.did
    this.drop(did)
    await this.closeConnections(did)
    if (!release) {
      releaseWarn(`[VTI] collection claim for ${didPrefix(did)}: not released (${why}; agent not reachable)`)
      return
    }
    // No answer in time is said as such; the release may still arrive, and the claim ends at its end either way.
    const outcome = await within<CollectionReleaseOutcome | string>(
      release(kept.target),
      RELEASE_WAIT_MS,
      'no answer'
    ).catch((error: unknown) => `failed: ${message(error)}`)
    releaseWarn(
      `[VTI] collection claim for ${didPrefix(did)}: ${
        typeof outcome === 'object' && outcome.kind === 'released'
          ? 'released'
          : `not released (${typeof outcome === 'object' ? outcome.kind : outcome}); it ends at its end`
      } (${why})`
    )
  }
}

/** The phone's one set of claims. */
export const collectionClaims = new CollectionClaims()
