/**
 * After a lost phone (#10, plan part D): rotate the persona's keys on the
 * agent, which cancels any copy the lost phone still holds — offered only on an
 * agent that keeps the keys' method ids when it rotates (VTI 83492acf, first in
 * vta-service 0.43.0), since an older one renumbers them and breaks every
 * relationship that names them.
 */
import {
  agentNotReached,
  agentVersion,
  keyChangeRefusalOf,
  ROTATE_KEYS_TASK,
  ROTATE_TIMEOUT_MS,
  rotateEachPersona,
  rotationSupport,
  type KeyChangeRun,
} from '../module/vtaRotation'
import { StepUpDeclined } from '../module/stepUp'
import { inMemoryKeyId } from '../module/vtaKeys'
import { VtiRefusal } from '../module/vtiAgent'
import type { VtiPersona } from '../module/VtiIdentityStore'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const VTA = 'did:webvh:QmVta:agent.example'

describe('whether the agent can rotate without breaking relationships', () => {
  it.each([
    ['0.45.0', 'yes'],
    ['0.43.0', 'yes'],
    ['0.42.0', 'unknown'],
    ['0.41.9', 'agentTooOld'],
    ['not a version', 'unknown'],
    [undefined, 'unknown'],
  ])('version %s → %s', (version, answer) => {
    expect(rotationSupport(version)).toBe(answer)
  })

  it("reads the version from the agent's own REST description", async () => {
    const agent = {
      dids: {
        resolveDidDocument: async () => ({
          service: [{ id: `${VTA}#vta-rest`, type: 'VTARest', serviceEndpoint: 'https://agent.example' }],
        }),
      },
    } as never
    const urls: string[] = []
    const fetchImpl = (async (url: string) => {
      urls.push(url)
      return { ok: true, json: async () => ({ info: { version: '0.44.0' } }) }
    }) as unknown as typeof fetch
    await expect(agentVersion(agent, VTA, fetchImpl)).resolves.toBe('0.44.0')
    expect(urls).toEqual(['https://agent.example/openapi.json'])
  })

  it('says nothing, rather than guessing, when the agent does not say', async () => {
    const noRest = { dids: { resolveDidDocument: async () => ({ service: [] }) } } as never
    await expect(agentVersion(noRest, VTA, (async () => ({})) as never)).resolves.toBeUndefined()
    const down = {
      dids: {
        resolveDidDocument: async () => ({ service: [{ type: 'VTARest', serviceEndpoint: 'https://agent.example' }] }),
      },
    } as never
    const failing = (async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    await expect(agentVersion(down, VTA, failing)).resolves.toBeUndefined()
  })
})

const A = 'did:webvh:Qa:x:a'
const B = 'did:webvh:Qb:x:b'
const C = 'did:webvh:Qc:x:c'

const persona = (did: string, extra: Partial<VtiPersona> = {}): VtiPersona => ({
  communityDid: 'did:webvh:QmCommunity:c.example',
  vtaDid: VTA,
  did,
  contextId: 'ctx',
  vtaKeyIds: { signing: `${did}#key-0`, keyAgreement: `${did}#key-1` },
  kmsKeyIds: { signing: inMemoryKeyId(VTA, `${did}#key-0`), keyAgreement: inMemoryKeyId(VTA, `${did}#key-1`) },
  createdAt: '2026-09-01T00:00:00Z',
  ...extra,
})

const noAnswer = () => new Error('the VTA did not answer rotate-keys within 120 s')

type Ask = { did: string; key: unknown; timeoutMs?: number; payload: Record<string, unknown> }

/**
 * An agent holding a version of each identity's keys, and this phone's copies of them. `onAsk` runs in place of the
 * agent's answer; `change` makes the change, as the agent does before it answers or fails.
 */
function agentAndPhone(onAsk: (ask: Ask, change: () => void, nth: number) => unknown = (_a, change) => change()) {
  const version: Record<string, number> = {}
  const copies: Record<string, string> = {}
  const asks: Ask[] = []
  const saved: VtiPersona[] = []
  const published = new Set<string>()
  const keyOf = (id: string) => `z-${id}-v${version[id.split('#')[0]] ?? 1}`
  const h = {
    asks,
    copies,
    saved,
    published,
    keyOf,
    exports: 0,
    /** Set to make the agent's key exports fail. */
    exportFails: undefined as ((n: number) => Error | undefined) | undefined,
    port: {
      task: async (type: string, payload: Record<string, unknown>, timeoutMs?: number, extras?: object) => {
        expect(type).toBe(ROTATE_KEYS_TASK)
        const did = payload.did as string
        const ask = { did, key: (extras as { idempotencyKey?: string })?.idempotencyKey, timeoutMs, payload }
        asks.push(ask)
        const result = onAsk(
          ask,
          () => {
            version[did] = (version[did] ?? 1) + 1
            published.add(did)
          },
          asks.length
        )
        if (result instanceof Error) throw result
        return result as never
      },
      borrowKey: async (id: string) => {
        const failed = h.exportFails?.(++h.exports)
        if (failed) throw failed
        copies[id] = keyOf(id)
        return { keyId: inMemoryKeyId(VTA, id), curve: 'Ed25519' as const, publicKeyMultibase: keyOf(id) }
      },
      forgetCopy: async (id: string) => void delete copies[id],
    },
    store: { setPersona: async (p: VtiPersona) => void saved.push(p) },
    run: (personas: VtiPersona[], previous?: KeyChangeRun, isSelfPublished?: (did: string) => boolean) =>
      rotateEachPersona(h.port, h.store, personas, {
        isPublished: async (did, keys) =>
          published.has(did) && keys.length > 0 && keys.every((k) => k.endsWith(`v${version[did]}`)),
        isSelfPublished,
        previous,
        pauseMs: 0,
      }),
  }
  return h
}

describe('changing an identity’s keys', () => {
  it('asks the agent, then holds fresh copies under the same key ids', async () => {
    const h = agentAndPhone()
    const run = await h.run([persona(A)])
    expect(run).toEqual({ rotated: [A], unpublished: [], needPublishing: [], refused: [], failed: [] })
    expect(h.asks[0].payload).toMatchObject({
      did: A,
      ext: { 'org.openvtc.holder-break': { acknowledge: true } },
    })
    expect(h.asks[0].timeoutMs).toBe(ROTATE_TIMEOUT_MS)
    expect(h.copies).toEqual({ [`${A}#key-0`]: `z-${A}#key-0-v2`, [`${A}#key-1`]: `z-${A}#key-1-v2` })
    // Its record names the same copies as before, so nothing had to be saved.
    expect(h.saved).toEqual([])
  })

  it('points a record at the in-memory copies before asking, and notes a stored one for removal', async () => {
    const stored = { signing: 'kms-old-sign', keyAgreement: 'kms-old-ka' }
    const savedAtAsk: number[] = []
    const h = agentAndPhone((_a, change) => {
      savedAtAsk.push(h.saved.length)
      change()
    })
    await h.run([persona(A, { kmsKeyIds: stored })])
    expect(savedAtAsk).toEqual([1])
    expect(h.saved).toEqual([persona(A, { legacyKmsKeyIds: stored })])
  })

  it('asks nothing when its record cannot be saved', async () => {
    const h = agentAndPhone()
    h.store.setPersona = async () => Promise.reject(new Error('store closed'))
    const run = await h.run([persona(A, { kmsKeyIds: undefined })])
    expect(h.asks).toEqual([])
    expect(run.failed).toMatchObject([{ did: A }])
  })

  it('one kept for two communities is changed once, counted once, and both records are kept right', async () => {
    const h = agentAndPhone()
    const second = persona(A, { communityDid: 'did:webvh:QmOther:c.example', kmsKeyIds: undefined })
    const run = await h.run([persona(A), second, persona(B)])
    expect(h.asks.map((a) => a.did)).toEqual([A, B])
    expect(run.rotated).toEqual([A, B])
    expect(h.saved).toEqual([{ ...second, kmsKeyIds: persona(A).kmsKeyIds }])
  })
})

describe('a change whose answer does not say it was made', () => {
  it('an answer that never came: the keys the agent has now are read, and new ones mean it was made', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      return noAnswer()
    })
    const run = await h.run([persona(A)])
    expect(run).toMatchObject({ rotated: [A], failed: [] })
    expect(h.asks).toHaveLength(1)
    expect(h.copies[`${A}#key-0`]).toBe(h.keyOf(`${A}#key-0`))
  })

  it('keys still the same are asked for once more, under the same idempotency key', async () => {
    const h = agentAndPhone((_a, change, nth) => (nth === 1 ? noAnswer() : change()))
    const run = await h.run([persona(A)])
    expect(run.rotated).toEqual([A])
    expect(h.asks).toHaveLength(2)
    expect(h.asks[0].key).toMatch(/^urn:uuid:/)
    expect(h.asks[1]).toEqual(h.asks[0])
  })

  it('one still unknown keeps no copy, and Try again finds it was made instead of changing the keys again', async () => {
    let late: () => void = () => undefined
    const h = agentAndPhone((_a, change) => {
      late = change
      return noAnswer()
    })
    const first = await h.run([persona(A)])
    expect(first.failed).toMatchObject([{ did: A, unfinished: true, attempt: { idempotencyKey: h.asks[0].key } }])
    expect(h.copies).toEqual({})
    late()
    const again = await h.run([persona(A)], first)
    expect(again).toMatchObject({ rotated: [A], failed: [] })
    expect(h.asks).toHaveLength(2)
    expect(h.copies[`${A}#key-0`]).toBe(`z-${A}#key-0-v2`)
  })

  it('one still unknown and not made is asked again under its first key', async () => {
    const h = agentAndPhone((_a, change, nth) => (nth <= 2 ? noAnswer() : change()))
    const first = await h.run([persona(A)])
    const again = await h.run([persona(A)], first)
    expect(again.rotated).toEqual([A])
    expect(new Set(h.asks.map((a) => a.key)).size).toBe(1)
  })

  it('made, but its new copies cannot be fetched: said as changed, and the old copies are dropped', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      return {
        serverless: false,
        newLogEntry: JSON.stringify({
          state: { verificationMethod: [{ publicKeyMultibase: h.keyOf(`${A}#key-0`) }] },
        }),
      }
    })
    h.exportFails = (n) => (n > 2 ? noAnswer() : undefined)
    const run = await h.run([persona(A)])
    expect(run).toMatchObject({ rotated: [A], failed: [] })
    expect(h.copies).toEqual({})
  })

  it('made, but the agent failed to publish it: worth trying again, under a new key', async () => {
    const h = agentAndPhone((_a, change, nth) => {
      change()
      if (nth > 1) return undefined
      h.published.clear()
      return new VtiRefusal('internalError', 'the consumer could not complete this task')
    })
    const first = await h.run([persona(A)])
    expect(first).toMatchObject({ rotated: [], unpublished: [], failed: [{ did: A, unfinished: true }] })
    expect(first.failed[0].attempt).toBeUndefined()
    // This phone holds what the agent has, not what it had.
    expect(h.copies[`${A}#key-0`]).toBe(h.keyOf(`${A}#key-0`))
    const again = await h.run([persona(A)], first)
    expect(again.rotated).toEqual([A])
    expect(h.asks[1].key).not.toBe(h.asks[0].key)
  })

  it('a step-up the person declined is not asked again', async () => {
    const h = agentAndPhone(() => new StepUpDeclined())
    const run = await h.run([persona(A)])
    expect(h.asks).toHaveLength(1)
    expect(run.failed).toEqual([{ did: A, error: expect.any(StepUpDeclined) }])
  })
})

describe('a change made whose publishing failed or was not seen', () => {
  const failedToPublish = () => new VtiRefusal('internalError', 'the consumer could not complete this task')

  it('is still not finished when the next try fails too, though the keys did not change again', async () => {
    const h = agentAndPhone((_a, change, nth) => {
      if (nth === 1) change()
      h.published.clear()
      return failedToPublish()
    })
    const first = await h.run([persona(A)])
    const again = await h.run([persona(A)], first)
    expect(h.asks).toHaveLength(2)
    expect(again).toMatchObject({ rotated: [], failed: [{ did: A, unfinished: true, changed: true }] })
  })

  it('is done, with no second change, once the DID resolves with the new keys', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      h.published.clear()
      return failedToPublish()
    })
    const first = await h.run([persona(A)])
    h.published.add(A)
    expect(await h.run([persona(A)], first)).toMatchObject({ rotated: [A], failed: [] })
    expect(h.asks).toHaveLength(1)
  })

  it('stays open when the agent is not reached the next time', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      h.published.clear()
      return failedToPublish()
    })
    const first = await h.run([persona(B), persona(A)])
    h.exportFails = () => noAnswer()
    const again = await h.run([persona(B), persona(A)], first)
    expect(again.failed).toMatchObject([
      { did: B, unfinished: true, changed: true },
      { did: A, unfinished: true, changed: true },
    ])
  })

  it('an answer lost while publishing can be tried again, under the same key, and is changed once', async () => {
    const h = agentAndPhone((_a, change, nth) => {
      if (nth === 1) {
        change()
        h.published.clear()
        return noAnswer()
      }
      // The agent answers the first ask's outcome again.
      h.published.add(A)
      return undefined
    })
    const first = await h.run([persona(A)])
    expect(first).toMatchObject({ unpublished: [], failed: [{ did: A, unfinished: true, changed: true }] })
    const again = await h.run([persona(A)], first)
    expect(again).toMatchObject({ rotated: [A], failed: [] })
    expect(h.asks[1].key).toBe(h.asks[0].key)
    expect(h.copies[`${A}#key-0`]).toBe(`z-${A}#key-0-v2`)
  })

  it('an ask the agent is still working on stays open under its key', async () => {
    const h = agentAndPhone((_a, change, nth) => {
      if (nth === 1) change()
      h.published.clear()
      return nth === 1 ? noAnswer() : new VtiRefusal('unavailable', 'still running')
    })
    const again = await h.run([persona(A)], await h.run([persona(A)]))
    expect(again.failed).toMatchObject([{ did: A, changed: true, attempt: { idempotencyKey: h.asks[0].key } }])
  })
})

describe('an agent that will not hand the keys over', () => {
  const notExportable = () => new VtiRefusal('permissionDenied', 'key is marked non-exportable')
  const answered = (h: ReturnType<typeof agentAndPhone>) => ({
    newLogEntry: JSON.stringify({
      state: { verificationMethod: [{ publicKeyMultibase: h.keyOf(`${A}#key-0`) }] },
    }),
  })

  it('is asked to change them all the same; the change stands and no stored copy is named any more', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      return answered(h)
    })
    h.exportFails = notExportable
    const stored = { signing: 'kms-old-sign', keyAgreement: 'kms-old-ka' }
    const run = await h.run([persona(A, { kmsKeyIds: stored })])
    expect(h.asks).toHaveLength(1)
    expect(run).toMatchObject({ rotated: [A], refused: [], failed: [] })
    expect(h.copies).toEqual({})
    expect(h.saved).toEqual([persona(A, { legacyKmsKeyIds: stored })])
  })

  it('and will not change them either: that refusal is said, and the records and copies stay', async () => {
    const h = agentAndPhone(() => new VtiRefusal('permissionDenied', 'needs more rights'))
    h.copies[`${A}#key-0`] = 'held'
    h.exportFails = notExportable
    const run = await h.run([persona(A, { kmsKeyIds: { signing: 'kms-a', keyAgreement: 'kms-b' } })])
    expect(run).toMatchObject({ refused: [{ did: A, reason: 'refused' }], failed: [] })
    expect(h.saved).toEqual([])
    expect(h.copies).toEqual({ [`${A}#key-0`]: 'held' })
  })

  it('a failure then does not say the keys are unchanged', async () => {
    const h = agentAndPhone(() => new VtiRefusal('internalError', 'could not'))
    h.exportFails = notExportable
    expect((await h.run([persona(A)])).failed).toEqual([{ did: A, error: expect.any(VtiRefusal), unfinished: true }])
  })

  it('and still does not once they can be read, since they may have changed before', async () => {
    const h = agentAndPhone(() => new VtiRefusal('internalError', 'could not'))
    h.exportFails = notExportable
    const first = await h.run([persona(A)])
    h.exportFails = undefined
    expect((await h.run([persona(A)], first)).failed).toMatchObject([{ did: A, unfinished: true }])
  })

  it('after a change whose end is not known: not said as refused, and asked again under its key', async () => {
    const h = agentAndPhone((_a, _change, nth) =>
      nth <= 2 ? noAnswer() : new VtiRefusal('permissionDenied', 'needs more rights')
    )
    const first = await h.run([persona(A)])
    h.exportFails = notExportable
    const again = await h.run([persona(A)], first)
    expect(again).toMatchObject({ refused: [], failed: [{ did: A, unfinished: true }] })
    expect(again.failed[0].attempt).toEqual(first.failed[0].attempt)
    expect(new Set(h.asks.map((a) => a.key)).size).toBe(1)
  })
})

describe('changing every identity on this phone', () => {
  const personas = [A, B, C].map((did) => persona(did))

  it('one at a time, carrying on past a failure', async () => {
    let inFlight = 0
    let most = 0
    const h = agentAndPhone()
    const task = h.port.task
    h.port.task = (async (...args: Parameters<typeof task>) => {
      most = Math.max(most, ++inFlight)
      await new Promise((resolve) => setTimeout(resolve, 1))
      inFlight--
      if (args[1].did === B) throw new VtiRefusal('internalError', 'could not')
      return task(...args)
    }) as typeof task
    const run = await h.run(personas)
    expect(most).toBe(1)
    expect(run.rotated).toEqual([A, C])
    expect(run.failed.map((f) => f.did)).toEqual([B])
  })

  it('not called done until the DID resolves with the new keys', async () => {
    const h = agentAndPhone((ask, change) => {
      change()
      if (ask.did === B) h.published.delete(B)
    })
    expect(await h.run([persona(A), persona(B)])).toMatchObject({ rotated: [A], unpublished: [B], failed: [] })
  })

  it('Try again asks only for what failed, keeping what the first run did', async () => {
    const h = agentAndPhone((ask, change, nth) => {
      if (ask.did === B && nth <= 3) return new VtiRefusal('internalError', 'could not')
      change()
      if (ask.did === C) h.published.delete(C)
    })
    const first = await h.run(personas)
    expect(first).toMatchObject({ rotated: [A], unpublished: [C], failed: [{ did: B }] })
    const again = await h.run([...personas, persona('did:webvh:Qd:x:d')], first)
    expect(h.asks.map((a) => a.did)).toEqual([A, B, C, B, 'did:webvh:Qd:x:d'])
    expect(again).toMatchObject({ rotated: [A, B, 'did:webvh:Qd:x:d'], unpublished: [C], failed: [] })
  })

  it.each([
    ['its key cannot be read', 'vtaKeys: cannot read a 1568-byte key'],
    ['its copy cannot be kept', 'the key store is closed'],
  ])('one that fails on this phone (%s) does not hold up the rest', async (_what, message) => {
    const h = agentAndPhone()
    const borrowKey = h.port.borrowKey
    h.port.borrowKey = async (id) => {
      if (id.startsWith(A)) throw new Error(message)
      return borrowKey(id)
    }
    expect(await h.run(personas)).toMatchObject({ rotated: [B, C], failed: [{ did: A }] })
  })

  it.each([
    ['[VTA] the VTA did not answer keys/export-secret within 30 s', true],
    ['[VTA] not connected', true],
    ['[VTI] socket is not open', true],
    ['[VTA] keys/export-secret not sent; replies are not reaching this phone', true],
    ['vtaKeys: public (Ed25519) and private (X25519) halves disagree', false],
  ])('%s: agent not reached, %s', (message, notReached) => {
    expect(agentNotReached(new Error(message))).toBe(notReached)
  })

  it('an agent that does not answer at all is not asked about each in turn', async () => {
    const h = agentAndPhone()
    h.exportFails = () => noAnswer()
    const run = await h.run(personas)
    expect(run.failed.map((f) => f.did)).toEqual([A, B, C])
    expect(h.exports).toBe(2)
    expect(h.asks).toEqual([])
  })
})

describe('an identity the agent publishes nowhere', () => {
  it('is left as it is when the agent says so beforehand', async () => {
    const h = agentAndPhone()
    const run = await h.run([persona(A), persona(B)], undefined, (did) => did === A)
    expect(h.asks.map((a) => a.did)).toEqual([B])
    expect(run).toMatchObject({ rotated: [B], refused: [{ did: A, reason: 'notPublished' }] })
  })

  it('is said to need publishing when only the answer says so and the new keys are not to be seen', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      h.published.clear()
      return { serverless: true, newLogEntry: '{}' }
    })
    expect(await h.run([persona(A)])).toMatchObject({ needPublishing: [A], unpublished: [], failed: [] })
  })

  it('is done when someone does publish it', async () => {
    const h = agentAndPhone((_a, change) => {
      change()
      return { serverless: true, newLogEntry: '{}' }
    })
    expect(await h.run([persona(A)])).toMatchObject({ rotated: [A], needPublishing: [] })
  })
})

describe('refusals that asking again does not change', () => {
  // The agent's own words (vta-service holder_guard.rs, holder_record.rs, trust_tasks/webvh.rs).
  const conflict = (message: string) => new VtiRefusal('taskFailed', message, { reason: 'conflict' })
  it.each(
    [
      [conflict('vta/webvh:wouldStrandTransport: did:x is the mediator this VTA connects through'), 'agentsMediator'],
      [new VtiRefusal('vta/webvh:wouldStrandTransport', 'it is the mediator'), 'agentsMediator'],
      [
        new VtiRefusal('unsupportedVersion', 'unsupported version: … is a key-role identity', { requestedType: 'x' }),
        'keyRoles',
      ],
      [new VtiRefusal('unsupportedVersion', 'unsupported version', { servedVersions: ['x/1.1'] }), 'refused'],
      [
        conflict("did:x's keys are changed by someone, not by this VTA (VTI-KEY-226): make the change there"),
        'otherOwner',
      ],
      [new VtiRefusal('permissionDenied', 'needs more rights'), 'refused'],
      [new VtiRefusal('taskFailed', 'no DID by that identifier', { reason: 'not_found' }), 'refused'],
      [new VtiRefusal('malformedRequest', 'nothing it can rotate'), 'refused'],
      [conflict('concurrent update'), undefined],
      [new VtiRefusal('internalError', 'could not complete'), undefined],
      [new VtiRefusal('unavailable', 'still running'), undefined],
      [noAnswer(), undefined],
    ].map(([error, reason]) => ({ error: error as Error, said: (error as Error).message, reason }))
  )('$said → $reason', ({ error, reason }) => {
    expect(keyChangeRefusalOf(error)).toBe(reason)
  })

  it('are kept apart from failures and not asked for again', async () => {
    const h = agentAndPhone((ask, change) =>
      ask.did === A ? conflict('vta/webvh:wouldStrandTransport: no') : change()
    )
    const first = await h.run([persona(A), persona(B)])
    expect(first).toMatchObject({ rotated: [B], refused: [{ did: A, reason: 'agentsMediator' }], failed: [] })
    await h.run([persona(A), persona(B)], first)
    expect(h.asks).toHaveLength(2)
  })
})
