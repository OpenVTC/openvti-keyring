/**
 * The phone's collection claims (vtiCollectionClaims; VTI-NTF-082 – 084, docs/02-vta/collection.md "Claims" at
 * vta-service 0.110.0): asked for twenty-four hours before a connect, renewed at half-time and in the foreground,
 * the connections closed before the end less the skew when a renewal does not come through, released after the
 * connections close when an identity goes, and a quiet no-op where the agent serves no claims. Only the agent is
 * faked (the port); the clock is jest's.
 */
import {
  CLAIM_DURATION_SECS,
  CLAIM_RETRY_MS,
  CLAIM_SKEW_MS,
  CLAIM_WAIT_BEFORE_CONNECT_MS,
  CollectionClaims,
  FOREGROUND_RENEW_AFTER_MS,
  FOREGROUND_RENEW_SETTLE_MS,
  NOT_CLAIMABLE_RECHECK_MS,
  RENEW_RETRY_MS,
  type ClaimTarget,
} from '../module/vtiCollectionClaims'
import type { CollectionClaimOutcome, CollectionReleaseOutcome } from '../module/VtaClient'

const VTA = 'did:webvh:QmVta:vta.example:agent'
const OTHER_VTA = 'did:webvh:QmOther:vta.example:other'
const target = (name: string, vtaDid = VTA): ClaimTarget => ({
  did: `did:webvh:Qm${name}:vta.example:${name}`,
  vtaDid,
  contextId: 'keyring',
})
const A = target('a')
const B = target('b')

const HOUR = 3_600_000
const DAY = 24 * HOUR
const T0 = Date.parse('2026-12-23T10:00:00Z')
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z')
/** The agent grants what the phone asks: twenty-four hours from when it answers. */
const GRANT = 'grant'

type Answer = CollectionClaimOutcome | Error | 'never' | typeof GRANT
/** An agent answering each claim from `answers` in turn (the last again after that); every ask and close recorded. */
function world(...answers: Answer[]) {
  const log: string[] = []
  const claims = new CollectionClaims()
  const queue = [...answers]
  const claim = jest.fn(async (t: ClaimTarget): Promise<CollectionClaimOutcome> => {
    log.push(`claim ${t.did}`)
    const answer = queue.length > 1 ? queue.shift()! : queue[0]
    if (answer === 'never') return new Promise<never>(() => undefined)
    if (answer instanceof Error) throw answer
    if (answer === GRANT)
      return {
        kind: 'granted',
        identifier: t.did,
        endsAt: iso(Date.now() + CLAIM_DURATION_SECS * 1000),
        renewed: false,
      }
    return answer
  })
  const release = jest.fn(async (t: ClaimTarget): Promise<CollectionReleaseOutcome> => {
    log.push(`release ${t.did}`)
    return { kind: 'released', identifier: t.did, endsAt: iso(Date.now()) }
  })
  const open = new Set<string>()
  const close = jest.fn(async (did: string) => {
    log.push(`close ${did}`)
    open.delete(did)
  })
  claims.start({ claim, release })
  claims.addConnections({ holds: (did) => open.has(did), close })
  return { claims, claim, release, close, open, log }
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(T0)
})
afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

describe('a claim before a connect', () => {
  it('is asked for twenty-four hours and held until its end less the skew; a second connect asks nothing', async () => {
    const w = world(GRANT)
    await expect(w.claims.ensure(A)).resolves.toBe('held')
    expect(w.claim).toHaveBeenCalledTimes(1)
    expect(CLAIM_DURATION_SECS).toBe(86_400)
    expect(CLAIM_SKEW_MS).toBe(60_000)
    expect(w.claims.heldUntil(A.did)).toBe(T0 + DAY - CLAIM_SKEW_MS)
    await expect(w.claims.ensure(A)).resolves.toBe('held')
    expect(w.claim).toHaveBeenCalledTimes(1)
  })

  it('not started: nothing is asked, and the connect goes on', async () => {
    const claims = new CollectionClaims()
    await expect(claims.ensure(A)).resolves.toBe('off')
  })

  it('an agent that does not answer: the connect goes on after the wait, and the claim is asked again later', async () => {
    const w = world('never')
    const ensuring = w.claims.ensure(A)
    await jest.advanceTimersByTimeAsync(CLAIM_WAIT_BEFORE_CONNECT_MS - 1)
    let settled: string | undefined
    void ensuring.then((r) => (settled = r))
    await Promise.resolve()
    expect(settled).toBeUndefined()
    await jest.advanceTimersByTimeAsync(1)
    await expect(ensuring).resolves.toBe('unclaimed')
  })

  it('an agent that refuses to answer (an error): unclaimed now, asked again after the retry wait, then held', async () => {
    const w = world(new Error('agentUnreachable'), GRANT)
    await expect(w.claims.ensure(A)).resolves.toBe('unclaimed')
    // Asked again by its own timer, not by the next connect: one inside the wait asks nothing.
    await expect(w.claims.ensure(A)).resolves.toBe('unclaimed')
    expect(w.claim).toHaveBeenCalledTimes(1)
    await jest.advanceTimersByTimeAsync(CLAIM_RETRY_MS)
    expect(w.claim).toHaveBeenCalledTimes(2)
    expect(w.claims.heldUntil(A.did)).toBeDefined()
    await expect(w.claims.ensure(A)).resolves.toBe('held')
  })

  it('another client holds it (claimHeld): unclaimed, so the phone connects as before, and asked again later', async () => {
    const w = world({ kind: 'claimHeld' }, GRANT)
    await expect(w.claims.ensure(A)).resolves.toBe('unclaimed')
    expect(w.claims.heldUntil(A.did)).toBeUndefined()
    await jest.advanceTimersByTimeAsync(CLAIM_RETRY_MS)
    expect(w.claims.heldUntil(A.did)).toBeDefined()
  })

  it('this phone’s claim released by another party (claimNotRenewable), none held here: unclaimed, asked later', async () => {
    const w = world({ kind: 'claimNotRenewable' })
    await expect(w.claims.ensure(A)).resolves.toBe('unclaimed')
    expect(w.claims.heldUntil(A.did)).toBeUndefined()
  })
})

describe('an agent with nothing to claim', () => {
  it('serves no claims (older than 0.78): a quiet no-op, and none of its identities is asked again for an hour', async () => {
    const w = world({ kind: 'notServed' }, GRANT)
    await expect(w.claims.ensure(A)).resolves.toBe('notClaimable')
    await expect(w.claims.ensure(B)).resolves.toBe('notClaimable')
    expect(w.claim).toHaveBeenCalledTimes(1)
    // CONTROL: an identity of another agent is still asked.
    await w.claims.ensure(target('c', OTHER_VTA))
    expect(w.claim).toHaveBeenCalledTimes(2)
    jest.setSystemTime(T0 + NOT_CLAIMABLE_RECHECK_MS)
    await w.claims.ensure(A)
    expect(w.claim).toHaveBeenCalledTimes(3)
  })

  it('does not collect for this identity (notCollectable): that identity alone is left alone for an hour', async () => {
    const w = world({ kind: 'notCollectable' }, GRANT)
    await expect(w.claims.ensure(A)).resolves.toBe('notClaimable')
    await expect(w.claims.ensure(A)).resolves.toBe('notClaimable')
    await expect(w.claims.ensure(B)).resolves.toBe('held')
    expect(w.claim).toHaveBeenCalledTimes(2)
  })
})

describe('renewal', () => {
  it('at half-time, and again at the next half-time; nothing closes', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    await jest.advanceTimersByTimeAsync(12 * HOUR - 1)
    expect(w.claim).toHaveBeenCalledTimes(1)
    await jest.advanceTimersByTimeAsync(1)
    expect(w.claim).toHaveBeenCalledTimes(2)
    expect(w.claims.heldUntil(A.did)).toBe(T0 + 12 * HOUR + DAY - CLAIM_SKEW_MS)
    await jest.advanceTimersByTimeAsync(12 * HOUR)
    expect(w.claim).toHaveBeenCalledTimes(3)
    expect(w.close).not.toHaveBeenCalled()
  })

  it('a renewal that never comes through: asked again every few minutes, and its connections close before the end less the skew', async () => {
    const w = world(GRANT, new Error('agentUnreachable'))
    w.open.add(A.did)
    await w.claims.ensure(A)
    await jest.advanceTimersByTimeAsync(12 * HOUR)
    expect(w.claim).toHaveBeenCalledTimes(2)
    await jest.advanceTimersByTimeAsync(RENEW_RETRY_MS)
    expect(w.claim).toHaveBeenCalledTimes(3)
    // Up to a moment before the end less the skew: still open.
    await jest.advanceTimersByTimeAsync(T0 + DAY - CLAIM_SKEW_MS - 1 - Date.now())
    expect(w.close).not.toHaveBeenCalled()
    expect(w.open.has(A.did)).toBe(true)
    await jest.advanceTimersByTimeAsync(1)
    expect(w.close).toHaveBeenCalledWith(A.did)
    expect(Date.now()).toBe(T0 + DAY - CLAIM_SKEW_MS)
    expect(Date.now()).toBeLessThan(T0 + DAY)
    expect(w.claims.heldUntil(A.did)).toBeUndefined()
    // What reconnects asks for a new claim first.
    const asked = w.claim.mock.calls.length
    await w.claims.ensure(A)
    expect(w.claim).toHaveBeenCalledTimes(asked + 1)
  })

  it('CONTROL: a renewal that comes through closes nothing at the old end', async () => {
    const w = world(GRANT, new Error('agentUnreachable'), GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    await jest.advanceTimersByTimeAsync(12 * HOUR + RENEW_RETRY_MS)
    await jest.advanceTimersByTimeAsync(DAY)
    expect(w.close).not.toHaveBeenCalled()
  })

  it('released by another party (claimNotRenewable at a renewal): never renewed again, and closed before its end', async () => {
    const w = world(GRANT, { kind: 'claimNotRenewable' })
    w.open.add(A.did)
    await w.claims.ensure(A)
    await jest.advanceTimersByTimeAsync(12 * HOUR)
    expect(w.claim).toHaveBeenCalledTimes(2)
    await jest.advanceTimersByTimeAsync(12 * HOUR - CLAIM_SKEW_MS - 1)
    expect(w.claim).toHaveBeenCalledTimes(2)
    expect(w.close).not.toHaveBeenCalled()
    await jest.advanceTimersByTimeAsync(1)
    expect(w.close).toHaveBeenCalledWith(A.did)
  })

  it('at half-time, an identity the phone holds no connection as is released, not renewed', async () => {
    const w = world(GRANT)
    await w.claims.ensure(A)
    await jest.advanceTimersByTimeAsync(12 * HOUR)
    expect(w.claim).toHaveBeenCalledTimes(1)
    expect(w.release).toHaveBeenCalledWith(A)
    expect(w.claims.heldUntil(A.did)).toBeUndefined()
  })

  it('back in the foreground: a claim older than a while is renewed, one just made is not', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    w.claims.foreground()
    await jest.advanceTimersByTimeAsync(FOREGROUND_RENEW_SETTLE_MS)
    expect(w.claim).toHaveBeenCalledTimes(1)
    jest.setSystemTime(T0 + FOREGROUND_RENEW_AFTER_MS)
    w.claims.foreground()
    await jest.advanceTimersByTimeAsync(FOREGROUND_RENEW_SETTLE_MS)
    expect(w.claim).toHaveBeenCalledTimes(2)
  })

  it('back in the foreground, an identity nothing connects as (an agent switched away from) is not renewed, and its half-time releases it', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    // The phone switches to another agent: nothing connects as this one's identity any more.
    w.open.delete(A.did)
    // Back in the foreground every six hours for three days: a field run saw 13 renewals and no release.
    for (let i = 0; i < 12; i++) {
      await jest.advanceTimersByTimeAsync(6 * HOUR)
      w.claims.foreground()
    }
    await jest.advanceTimersByTimeAsync(FOREGROUND_RENEW_SETTLE_MS)
    expect(w.claim).toHaveBeenCalledTimes(1)
    expect(w.release).toHaveBeenCalledTimes(1)
    expect(w.release).toHaveBeenCalledWith(A)
    expect(w.claims.heldUntil(A.did)).toBeUndefined()
  })

  it('back in the foreground, a listener still opening again is neither renewed nor released until the wait is over; then renewed', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    // Closed for the background; the return to the foreground opens it again a moment later.
    w.open.delete(A.did)
    await jest.advanceTimersByTimeAsync(6 * HOUR)
    w.claims.foreground()
    await jest.advanceTimersByTimeAsync(1_000)
    expect(w.claim).toHaveBeenCalledTimes(1)
    expect(w.release).not.toHaveBeenCalled()
    w.open.add(A.did)
    await jest.advanceTimersByTimeAsync(FOREGROUND_RENEW_SETTLE_MS)
    expect(w.claim).toHaveBeenCalledTimes(2)
    expect(w.release).not.toHaveBeenCalled()
  })

  it('back in the foreground, a listener slower than the wait is not released: its half-time renews it once it is open', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    w.open.delete(A.did)
    await jest.advanceTimersByTimeAsync(6 * HOUR)
    w.claims.foreground()
    await jest.advanceTimersByTimeAsync(FOREGROUND_RENEW_SETTLE_MS)
    expect(w.claim).toHaveBeenCalledTimes(1)
    expect(w.release).not.toHaveBeenCalled()
    w.open.add(A.did)
    await jest.advanceTimersByTimeAsync(T0 + 12 * HOUR - Date.now())
    expect(w.claim).toHaveBeenCalledTimes(2)
    expect(w.release).not.toHaveBeenCalled()
  })

  it('back in the foreground past the end (timers held in the background): its connections close at once', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    jest.setSystemTime(T0 + DAY)
    w.claims.foreground()
    await jest.advanceTimersByTimeAsync(0)
    expect(w.close).toHaveBeenCalledWith(A.did)
  })
})

describe('the end, read on this phone’s clock', () => {
  it('a phone clock behind the agent’s: never held past the end asked for, counted from the asking', async () => {
    // The agent's clock is an hour ahead: its end reads an hour later here.
    const w = world({ kind: 'granted', identifier: A.did, endsAt: iso(T0 + HOUR + DAY), renewed: false })
    await w.claims.ensure(A)
    expect(w.claims.heldUntil(A.did)).toBe(T0 + DAY - CLAIM_SKEW_MS)
  })

  it('an end shorter than asked (the agent’s maximum) is the one kept', async () => {
    const w = world({ kind: 'granted', identifier: A.did, endsAt: iso(T0 + 2 * HOUR), renewed: false })
    await w.claims.ensure(A)
    expect(w.claims.heldUntil(A.did)).toBe(T0 + 2 * HOUR - CLAIM_SKEW_MS)
  })
})

describe('release', () => {
  it('an identity deleted: its connections close first, then its claim is released (VTI-NTF-084)', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    await w.claims.forgotten(A)
    expect(w.log).toEqual([`claim ${A.did}`, `close ${A.did}`, `release ${A.did}`])
    // Never claimed again.
    await expect(w.claims.ensure(A)).resolves.toBe('notClaimable')
    expect(w.claim).toHaveBeenCalledTimes(1)
  })

  it('CONTROL: an identity this phone holds no claim for is never released (that would end another client’s)', async () => {
    const w = world({ kind: 'claimHeld' })
    await w.claims.ensure(A)
    await w.claims.forgotten(A)
    await w.claims.forgotten(B)
    expect(w.release).not.toHaveBeenCalled()
  })

  it('an agent unlinked: each of its claims released after its connections close; another agent’s kept', async () => {
    const w = world(GRANT)
    const C = target('c', OTHER_VTA)
    await w.claims.ensure(A)
    await w.claims.ensure(B)
    await w.claims.ensure(C)
    const releasedVia = jest.fn(async (t: ClaimTarget): Promise<CollectionReleaseOutcome> => {
      w.log.push(`release-via ${t.did}`)
      return { kind: 'released', identifier: t.did }
    })
    await w.claims.releaseAgent(VTA, releasedVia)
    expect(releasedVia.mock.calls.map(([t]) => t.did).sort()).toEqual([A.did, B.did].sort())
    for (const t of [A, B]) expect(w.log.indexOf(`close ${t.did}`)).toBeLessThan(w.log.indexOf(`release-via ${t.did}`))
    expect(w.claims.heldUntil(C.did)).toBeDefined()
    // Not claimed again while the unlink runs; again once it is over.
    await expect(w.claims.ensure(A)).resolves.toBe('unclaimed')
    w.claims.agentBack(VTA)
    await expect(w.claims.ensure(A)).resolves.toBe('held')
  })

  it('an agent unlinked while unreachable: its claims are forgotten and their connections closed, nothing sent', async () => {
    const w = world(GRANT)
    await w.claims.ensure(A)
    await w.claims.releaseAgent(VTA, undefined)
    expect(w.close).toHaveBeenCalledWith(A.did)
    expect(w.release).not.toHaveBeenCalled()
    expect(w.claims.heldUntil(A.did)).toBeUndefined()
  })
})

describe('stopping', () => {
  it('forgets every claim and timer: nothing is renewed or closed after it', async () => {
    const w = world(GRANT)
    w.open.add(A.did)
    await w.claims.ensure(A)
    w.claims.stop()
    await jest.advanceTimersByTimeAsync(2 * DAY)
    expect(w.claim).toHaveBeenCalledTimes(1)
    expect(w.close).not.toHaveBeenCalled()
    await expect(w.claims.ensure(A)).resolves.toBe('off')
  })
})
