/**
 * A collection claim is released when nothing on the phone will listen as its identity again (VTI-NTF-084): when the
 * identity is deleted (every caller goes through `forgetPersona`, leaving a community among them), and when its agent
 * is unlinked, the current one or another linked one. The release goes over the agent's own session before the
 * unlink tells the agent anything else, and only for a claim this phone holds.
 */
import { setCurrentAgentDid } from '../module/currentAgent'
import { VtaAgentController } from '../module/vtaAgent'
import type { CollectionReleaseOutcome } from '../module/VtaClient'
import { collectionClaims, type ClaimTarget } from '../module/vtiCollectionClaims'
import { GenericRecordsIdentityStore, type VtiPersona } from '../module/VtiIdentityStore'

type Rec = { id: string; content: Record<string, unknown>; tags: Record<string, string>; createdAt: Date }

/** An agent whose generic records are kept in memory (identityPerAgent.test.ts). */
function fakeAgent() {
  const records: Rec[] = []
  let n = 0
  const matches = (r: Rec, q: Record<string, string>) => Object.entries(q).every(([k, v]) => r.tags[k] === v)
  return {
    genericRecords: {
      findAllByQuery: async (q: Record<string, string>) => records.filter((r) => matches(r, q)),
      save: async ({ content, tags }: { content: Record<string, unknown>; tags: Record<string, string> }) => {
        records.push({ id: `r${++n}`, content, tags, createdAt: new Date(Date.now() + n) })
      },
      update: async (r: Rec) => {
        records[records.findIndex((x) => x.id === r.id)] = r
      },
      delete: async (r: Rec) => {
        const i = records.findIndex((x) => x.id === r.id)
        if (i >= 0) records.splice(i, 1)
      },
      deleteById: async (id: string) => {
        const i = records.findIndex((x) => x.id === id)
        if (i >= 0) records.splice(i, 1)
      },
    },
  }
}

const WORK = 'did:webvh:QmWork:vta.example:work'
const HOME = 'did:webvh:QmHome:vta.example:home'
const persona = (vtaDid: string, name: string, communityDid = `did:webvh:QmC:vtc.example:${name}`): VtiPersona => ({
  did: `did:webvh:Qm${name}:vta.example:${name}`,
  communityDid,
  vtaDid,
  contextId: 'keyring',
  vtaKeyIds: { signing: 's', keyAgreement: 'k' },
  kmsKeyIds: { signing: 's', keyAgreement: 'k' },
  createdAt: '2026-12-23T00:00:00Z',
})

let log: string[]
let removeConnections: (() => void) | undefined
/** Claims running with an agent that grants every claim; the port's releases logged. */
function claimsRunning() {
  const release = jest.fn(async (t: ClaimTarget): Promise<CollectionReleaseOutcome> => {
    log.push(`port release ${t.did}`)
    return { kind: 'released', identifier: t.did }
  })
  collectionClaims.start({
    claim: async (t) => ({
      kind: 'granted',
      identifier: t.did,
      endsAt: new Date(Date.now() + 86_400_000).toISOString(),
      renewed: false,
    }),
    release,
  })
  removeConnections = collectionClaims.addConnections({
    holds: () => true,
    close: async (did) => void log.push(`close ${did}`),
  })
  return { release }
}
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve))
}

beforeEach(() => {
  log = []
})
afterEach(() => {
  removeConnections?.()
  removeConnections = undefined
  collectionClaims.stop()
  setCurrentAgentDid(undefined)
})

describe('an identity deleted', () => {
  it('its claim is released, after its connections close', async () => {
    const { release } = claimsRunning()
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const a = persona(WORK, 'a')
    await store.setPersona(a)
    await collectionClaims.ensure(a)
    await store.forgetPersona(a.communityDid, WORK)
    await settle()
    expect(release).toHaveBeenCalledWith({ did: a.did, vtaDid: WORK, contextId: 'keyring' })
    expect(log).toEqual([`close ${a.did}`, `port release ${a.did}`])
  })

  it('CONTROL: an identity kept again under its agent (a write, not a deletion) is not released', async () => {
    const { release } = claimsRunning()
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const a = persona(WORK, 'a')
    await store.setPersona(a)
    await collectionClaims.ensure(a)
    await store.setPersona({ ...a, label: 'renamed' })
    await settle()
    expect(release).not.toHaveBeenCalled()
  })

  it('CONTROL: another agent’s identity for the same community is not released with it', async () => {
    const { release } = claimsRunning()
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const work = persona(WORK, 'work', 'did:webvh:QmC:vtc.example:shared')
    const home = persona(HOME, 'home', 'did:webvh:QmC:vtc.example:shared')
    await store.setPersona(work)
    await store.setPersona(home)
    await collectionClaims.ensure(work)
    await collectionClaims.ensure(home)
    await store.forgetPersona(work.communityDid, WORK)
    await settle()
    expect(release.mock.calls.map(([t]) => t.did)).toEqual([work.did])
  })

  it('an identity kept for two communities is released only when neither record is left', async () => {
    const { release } = claimsRunning()
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const first = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:first')
    const second = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:second')
    await store.setPersona(first)
    await store.setPersona(second)
    await collectionClaims.ensure(first)

    await store.forgetPersona(second.communityDid, WORK)
    await settle()
    expect(log).toEqual([])
    await expect(collectionClaims.ensure(first)).resolves.toBe('held')

    await store.forgetPersona(first.communityDid, WORK)
    await settle()
    expect(release).toHaveBeenCalledTimes(1)
    expect(log).toEqual([`close ${first.did}`, `port release ${first.did}`])
  })

  it('the identities left cannot be read: the forgetting stands, nothing is released, and forgetPersona does not fail', async () => {
    const { release } = claimsRunning()
    const agent = fakeAgent()
    const store = new GenericRecordsIdentityStore(agent as never)
    const first = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:first')
    const second = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:second')
    await store.setPersona(first)
    await store.setPersona(second)
    await collectionClaims.ensure(first)
    // A listing (a query by kind, with no key) fails from here; a read by key still works.
    const find = agent.genericRecords.findAllByQuery
    agent.genericRecords.findAllByQuery = async (q) => {
      if (!('key' in q)) throw new Error('storage busy')
      return find(q)
    }
    await expect(store.forgetPersona(second.communityDid, WORK)).resolves.toBeUndefined()
    await settle()
    await expect(store.getPersona(second.communityDid, WORK)).resolves.toBeUndefined()
    // Not read as "nothing is left": the first community's record still names the identity, and its claim stays.
    expect(release).not.toHaveBeenCalled()
    expect(log).toEqual([])
    await expect(collectionClaims.ensure(first)).resolves.toBe('held')
  })
})

/*
 * Two forgets of one identity at once, each of its own community's record, under different key locks. Each lists what
 * is left only after its own removal, and the store reads its own writes (a delete awaited is gone from every later
 * query). For the first's list to see the second's record, the second's removal must come after the first's list,
 * which comes after the first's removal; the second's list then sees neither record. So at least one of them
 * releases, and a second release is dropped (`forgotten` keeps one release per claim held).
 */
describe('two forgets of one identity at once', () => {
  afterEach(() => jest.restoreAllMocks())

  const twoRecords = async () => {
    const claims = claimsRunning()
    const agent = fakeAgent()
    const store = new GenericRecordsIdentityStore(agent as never)
    const first = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:first')
    const second = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:second')
    await store.setPersona(first)
    await store.setPersona(second)
    await collectionClaims.ensure(first)
    return { ...claims, agent, store, first, second }
  }

  it('side by side: the claim is released once, and neither fails', async () => {
    const { release, store, first, second } = await twoRecords()
    const forgotten = jest.spyOn(collectionClaims, 'forgotten')
    await expect(
      Promise.all([store.forgetPersona(first.communityDid, WORK), store.forgetPersona(second.communityDid, WORK)])
    ).resolves.toEqual([undefined, undefined])
    await settle()
    expect(forgotten).toHaveBeenCalled()
    expect(release).toHaveBeenCalledTimes(1)
    expect(log).toEqual([`close ${first.did}`, `port release ${first.did}`])
  })

  it('the second’s removal held until the first has listed: the first sees it and keeps the claim, the second releases it', async () => {
    const { release, agent, store, first, second } = await twoRecords()
    const forgotten = jest.spyOn(collectionClaims, 'forgotten')
    let listed!: () => void
    const firstListed = new Promise<void>((resolve) => (listed = resolve))
    const find = agent.genericRecords.findAllByQuery
    agent.genericRecords.findAllByQuery = async (q) => {
      const found = await find(q)
      if (!('key' in q)) listed()
      return found
    }
    const remove = agent.genericRecords.delete
    agent.genericRecords.delete = async (r) => {
      if (r.content.communityDid === second.communityDid) await firstListed
      return remove(r)
    }
    await Promise.all([store.forgetPersona(first.communityDid, WORK), store.forgetPersona(second.communityDid, WORK)])
    await settle()
    expect(forgotten).toHaveBeenCalledTimes(1)
    expect(release).toHaveBeenCalledTimes(1)
    expect(log).toEqual([`close ${first.did}`, `port release ${first.did}`])
  })
})

/*
 * A forget reads what is left without the lock a write of another community's record takes, so the same identity can
 * be kept again after that read and before the release: the release must not go ahead on a read that missed it. And an
 * identity forgotten, then kept again in the same run (a re-join, Bring back), is claimed again.
 */
describe('an identity kept again while, or after, it is forgotten', () => {
  const raced = async (again: (first: VtiPersona) => VtiPersona) => {
    const claims = claimsRunning()
    const agent = fakeAgent()
    const store = new GenericRecordsIdentityStore(agent as never)
    const first = persona(WORK, 'a', 'did:webvh:QmC:vtc.example:first')
    await store.setPersona(first)
    await collectionClaims.ensure(first)
    // The forget's listing of what is left has been read; the other write lands before the forget decides.
    const find = agent.genericRecords.findAllByQuery
    let landed = false
    agent.genericRecords.findAllByQuery = async (q) => {
      const found = await find(q)
      if (!('key' in q) && !landed) {
        landed = true
        await store.setPersona(again(first))
      }
      return found
    }
    await store.forgetPersona(first.communityDid, WORK)
    await settle()
    return { ...claims, first, landed }
  }

  it('the same identity kept for another community after the forget read what is left: the claim and its connection stay', async () => {
    const { release, first, landed } = await raced((a) => ({ ...a, communityDid: 'did:webvh:QmC:vtc.example:second' }))
    expect(landed).toBe(true)
    expect(release).not.toHaveBeenCalled()
    expect(log).toEqual([])
    await expect(collectionClaims.ensure(first)).resolves.toBe('held')
  })

  it('the same record kept just before the forget removes it: removed with it, and the claim released', async () => {
    const { release } = claimsRunning()
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const a = persona(WORK, 'a')
    await store.setPersona(a)
    await collectionClaims.ensure(a)
    // The write takes the record's key lock first, so the forget removes what it wrote.
    const write = store.setPersona({ ...a, label: 'again' })
    const forget = store.forgetPersona(a.communityDid, WORK)
    await Promise.all([write, forget])
    await settle()
    await expect(store.getPersona(a.communityDid, WORK)).resolves.toBeUndefined()
    expect(release).toHaveBeenCalledTimes(1)
    expect(log).toEqual([`close ${a.did}`, `port release ${a.did}`])
  })

  it('CONTROL: another identity kept at that moment does not hold the release back', async () => {
    const { release, first, landed } = await raced(() => persona(WORK, 'b', 'did:webvh:QmC:vtc.example:second'))
    expect(landed).toBe(true)
    expect(release).toHaveBeenCalledTimes(1)
    expect(log).toEqual([`close ${first.did}`, `port release ${first.did}`])
  })

  it('kept again while a claim in flight is waited for: nothing closes and nothing is released', async () => {
    let grant!: () => void
    const granted = new Promise<void>((resolve) => (grant = resolve))
    const release = jest.fn(async (t: ClaimTarget): Promise<CollectionReleaseOutcome> => {
      log.push(`port release ${t.did}`)
      return { kind: 'released', identifier: t.did }
    })
    collectionClaims.start({
      claim: async (t) => {
        await granted
        return {
          kind: 'granted',
          identifier: t.did,
          endsAt: new Date(Date.now() + 86_400_000).toISOString(),
          renewed: false,
        }
      },
      release,
    })
    removeConnections = collectionClaims.addConnections({
      holds: () => true,
      close: async (did) => void log.push(`close ${did}`),
    })
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const a = persona(WORK, 'a')
    await store.setPersona(a)
    void collectionClaims.ensure(a)
    await store.forgetPersona(a.communityDid, WORK)
    await settle()
    await store.setPersona(a)
    grant()
    await settle()
    expect(release).not.toHaveBeenCalled()
    expect(log).toEqual([])
    await expect(collectionClaims.ensure(a)).resolves.toBe('held')
  })

  it('forgotten, then kept again: claimed again (control: forgotten and not kept, it is not)', async () => {
    const { release } = claimsRunning()
    const store = new GenericRecordsIdentityStore(fakeAgent() as never)
    const a = persona(WORK, 'a')
    await store.setPersona(a)
    await collectionClaims.ensure(a)
    await store.forgetPersona(a.communityDid, WORK)
    await settle()
    expect(release).toHaveBeenCalledTimes(1)
    await expect(collectionClaims.ensure(a)).resolves.toBe('notClaimable')
    await store.setPersona(a)
    await expect(collectionClaims.ensure(a)).resolves.toBe('held')
  })
})

/** A client the unlink uses: every task and release logged, in order. */
function fakeClient() {
  return {
    connect: async () => undefined,
    disconnect: async () => undefined,
    dropQueued: () => undefined,
    isConnected: true,
    task: jest.fn(async (type: string) => {
      log.push(`task ${type.replace('https://trusttasks.org/spec/', '')}`)
      return {}
    }),
    collectionRelease: jest.fn(async (request: { contextId: string; identifier: string }) => {
      log.push(`release ${request.identifier}`)
      return { kind: 'released', identifier: request.identifier }
    }),
  }
}

function controllerWith(client: ReturnType<typeof fakeClient>) {
  const controller = new VtaAgentController()
  controller.configure({
    lookClient: () => client as never,
    linkStore: () =>
      ({
        get: async () => undefined,
        list: async () => [],
        set: async () => undefined,
        clear: async () => undefined,
        remove: async () => undefined,
      }) as never,
    identityStore: () => ({ forgetManager: async () => undefined }) as never,
  })
  return controller
}

describe('an agent unlinked', () => {
  it('another linked agent: each claim held with it released over its session, before the agent is told anything else', async () => {
    const { release } = claimsRunning()
    const a = persona(WORK, 'a')
    const h = persona(HOME, 'h')
    await collectionClaims.ensure(a)
    await collectionClaims.ensure(h)
    const client = fakeClient()
    await controllerWith(client).unlinkAgent({} as never, WORK)
    expect(client.collectionRelease).toHaveBeenCalledWith({ contextId: 'keyring', identifier: a.did })
    const released = log.indexOf(`release ${a.did}`)
    expect(log.indexOf(`close ${a.did}`)).toBeLessThan(released)
    expect(log.findIndex((l) => l.startsWith('task '))).toBeGreaterThan(released)
    // The other agent's claim is kept, and the port's own release is not used.
    expect(client.collectionRelease).toHaveBeenCalledTimes(1)
    expect(collectionClaims.heldUntil(h.did)).toBeDefined()
    expect(release).not.toHaveBeenCalled()
    // Once the unlink is over its identities may be claimed again (relinked, say).
    await expect(collectionClaims.ensure(a)).resolves.toBe('held')
  })

  it("this phone's own agent, online: released over its session before it is told to stop waking the phone", async () => {
    claimsRunning()
    const a = persona(WORK, 'a')
    await collectionClaims.ensure(a)
    const client = fakeClient()
    const controller = controllerWith(client)
    const internals = controller as unknown as { set: (s: object) => void; current: unknown }
    internals.set({ link: { kind: 'linked', vtaDid: WORK, connection: { kind: 'online' } } })
    internals.current = { client, vtaDid: WORK, agent: {}, store: {} }
    await controller.unlink({} as never)
    expect(log.slice(0, 2)).toEqual([`close ${a.did}`, `release ${a.did}`])
    expect(log.slice(2).every((l) => l.startsWith('task '))).toBe(true)
    expect(log.length).toBeGreaterThan(2)
    expect(collectionClaims.heldUntil(a.did)).toBeUndefined()
  })

  it("this phone's own agent, offline: its claims are forgotten here and their connections closed, nothing sent", async () => {
    const { release } = claimsRunning()
    const a = persona(WORK, 'a')
    await collectionClaims.ensure(a)
    const client = fakeClient()
    const controller = controllerWith(client)
    const internals = controller as unknown as { set: (s: object) => void; current: unknown }
    internals.set({ link: { kind: 'linked', vtaDid: WORK, connection: { kind: 'offline' } } })
    internals.current = { client, vtaDid: WORK, agent: {}, store: {} }
    await controller.unlink({} as never)
    expect(log).toEqual([`close ${a.did}`])
    expect(client.collectionRelease).not.toHaveBeenCalled()
    expect(release).not.toHaveBeenCalled()
  })
})
