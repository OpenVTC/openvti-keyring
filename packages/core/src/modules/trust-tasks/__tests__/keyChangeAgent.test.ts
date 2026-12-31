/**
 * Changing the keys of this phone's identities, through the agent controller: which identities the agent has that this
 * phone does not, which it publishes nowhere, and what is still to change after some are brought back.
 */
import { fakeVault, membershipCard } from '../../../../__tests__/helpers/cardVault'
import { VtaAgentController } from '../module/vtaAgent'
import { VtaClient } from '../module/VtaClient'
import { forgetCardReads } from '../module/vtiCardVault'
import { checkDeliveredCard } from '../module/vtiDeliveredCheck'
import { ROTATE_KEYS_TASK } from '../module/vtaRotation'
import { VtiRefusal } from '../module/vtiAgent'
import { EPHEMERAL_KMS_BACKEND, inMemoryKeyId } from '../module/vtaKeys'
import type { VtiPersona } from '../module/VtiIdentityStore'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))
jest.mock('../module/vtiDeliveredCheck', () => ({
  ...jest.requireActual('../module/vtiDeliveredCheck'),
  checkDeliveredCard: jest.fn(async () => undefined),
}))

jest.mock('../module/vtaDevices', () => ({
  ...jest.requireActual('../module/vtaDevices'),
  removeAgentDevice: jest.fn(async () => ({ mode: 'revoked' })),
}))

beforeEach(() => forgetCardReads())

const VTA = 'did:webvh:QmVta:agent.example'
const COMMUNITY = 'did:webvh:QmCommunity:c.example'
const did = (name: string) => `did:webvh:Qm${name}:dids.example:${name}`

const persona = (name: string): VtiPersona => ({
  communityDid: `${COMMUNITY}:${name}`,
  vtaDid: VTA,
  did: did(name),
  contextId: 'ctx',
  vtaKeyIds: { signing: `${did(name)}#key-0`, keyAgreement: `${did(name)}#key-1` },
  kmsKeyIds: {
    signing: inMemoryKeyId(VTA, `${did(name)}#key-0`),
    keyAgreement: inMemoryKeyId(VTA, `${did(name)}#key-1`),
  },
  createdAt: '2026-09-01T00:00:00Z',
})

// As the agent lists a did:webvh identity: nothing says which of them are a service's.
const listed = (name: string, extra: object = {}) => ({
  did: did(name),
  contextId: 'ctx',
  scid: `Qm${name}`,
  signingKeyId: '',
  kaKeyId: '',
  serverId: 'host',
  ...extra,
})

/** A membership card about `name`, from the community of `from`. */
const cardOf = (name: string, from = name) => ({
  ...membershipCard,
  id: `urn:uuid:${name}`,
  issuer: `${COMMUNITY}:${from}`,
  credentialSubject: { id: did(name) },
})

function phone(personas: VtiPersona[], dids: () => Promise<unknown>, vault = fakeVault()) {
  const logger = { info: jest.fn(), warn: jest.fn(), debug: jest.fn(), error: jest.fn() }
  const version: Record<string, number> = {}
  const deleted: string[] = []
  const kms = {
    backend: EPHEMERAL_KMS_BACKEND,
    deleteKey: async (_ctx: unknown, { keyId }: { keyId: string }) => void deleted.push(keyId),
  }
  const keyOf = (id: string) => `z-${id}-v${version[id.split('#')[0]] ?? 1}`
  const agent = {
    config: { logger },
    dependencyManager: { resolve: () => ({ backends: [kms] }) },
    dids: {
      resolve: async (d: string) => ({
        didDocument: { verificationMethod: [0, 1].map((n) => ({ publicKeyMultibase: keyOf(`${d}#key-${n}`) })) },
      }),
    },
  } as never
  const task = jest.fn(async (type: string, payload: Record<string, unknown>): Promise<unknown> => {
    if (type !== ROTATE_KEYS_TASK) return vault.task(type, payload)
    const d = payload.did as string
    version[d] = (version[d] ?? 1) + 1
    return {}
  })
  const controller = new VtaAgentController()
  controller.configure({
    confirmOwner: async () => ({ ok: true }),
    identityStore: () => ({ listPersonas: async () => personas, setPersona: async () => undefined }),
  } as never)
  const client = {
    task,
    listDids: dids,
    borrowKey: async (id: string) => ({
      keyId: inMemoryKeyId(VTA, id),
      curve: 'Ed25519',
      publicKeyMultibase: keyOf(id),
    }),
  } as unknown as VtaClient
  const inside = controller as unknown as { signedIn: () => Promise<VtaClient>; linkedAgent: () => string }
  jest.spyOn(inside, 'signedIn').mockResolvedValue(client)
  jest.spyOn(inside, 'linkedAgent').mockReturnValue(VTA)
  return {
    agent,
    controller,
    task,
    deleted,
    changed: () => task.mock.calls.filter(([type]) => type === ROTATE_KEYS_TASK).map(([, p]) => p.did),
  }
}

describe("changing this phone's identities' keys", () => {
  /** The agent's vault, with these cards kept. */
  const vaultWith = async (...cards: Record<string, unknown>[]) => {
    const vault = fakeVault()
    for (const credential of cards)
      await vault.task('https://trusttasks.org/spec/vault/credentials/receive/0.1', { credential })
    return vault
  }

  it('counts the identities Bring back would take on: not its own, nor a service, nor those here', async () => {
    const h = phone(
      [persona('al')],
      async () => [listed('al'), listed('old'), listed('host'), { ...listed('x'), did: VTA }],
      await vaultWith(cardOf('al'), cardOf('old'))
    )
    const report = await h.controller.rotateAllPersonaKeys(h.agent)
    expect(report).toMatchObject({ run: { rotated: [did('al')] }, failed: [], elsewhere: 1 })
  })

  it('is done when what else the agent lists has no community card, or one for a community already here', async () => {
    const h = phone(
      [persona('al')],
      async () => [listed('al'), listed('host'), listed('other')],
      await vaultWith(cardOf('al'), cardOf('other', 'al'))
    )
    expect(await h.controller.rotateAllPersonaKeys(h.agent)).toMatchObject({ elsewhere: 0 })
  })

  it('leaves out an identity whose card does not hold up, and counts one whose card could not be checked', async () => {
    const h = phone(
      [persona('al')],
      async () => [listed('al'), listed('ended'), listed('unsure')],
      await vaultWith(cardOf('ended'), cardOf('unsure'))
    )
    jest.mocked(checkDeliveredCard).mockImplementation(async (_agent, card) => {
      if (card.id === 'urn:uuid:ended') return 'expired' as never
      throw new Error('no status list')
    })
    expect(await h.controller.rotateAllPersonaKeys(h.agent)).toMatchObject({ elsewhere: 1 })
    jest.mocked(checkDeliveredCard).mockImplementation(async () => undefined)
  })

  it('does not read the cards when every identity is here, and says nothing of the rest when they cannot be read', async () => {
    const vault = fakeVault({ offline: true })
    const all = phone([persona('al')], async () => [listed('al')], vault)
    expect(await all.controller.rotateAllPersonaKeys(all.agent)).toMatchObject({ elsewhere: 0 })
    expect(vault.calls).toEqual([])
    const some = phone([persona('al')], async () => [listed('al'), listed('old')], vault)
    const report = await some.controller.rotateAllPersonaKeys(some.agent)
    expect(report.run.rotated).toEqual([did('al')])
    expect(report).not.toHaveProperty('elsewhere')
  })

  it('carries on what an earlier change left open, whoever asks, and starts over once it is settled', async () => {
    const h = phone([persona('al'), persona('bo')], async () => [listed('al'), listed('bo')])
    const task = h.task.getMockImplementation()!
    h.task.mockImplementation(async (type, payload) => {
      if (payload.did === did('bo')) throw new VtiRefusal('internalError', 'could not')
      return task(type, payload)
    })
    expect((await h.controller.rotateAllPersonaKeys(h.agent)).run).toMatchObject({
      rotated: [did('al')],
      failed: [{ did: did('bo') }],
    })
    h.task.mockClear()
    h.task.mockImplementation(task)
    // As from a screen opened anew, which has no earlier report to pass.
    expect((await h.controller.rotateAllPersonaKeys(h.agent)).run.rotated).toEqual([did('al'), did('bo')])
    expect(h.changed()).toEqual([did('bo')])
    await h.controller.rotateAllPersonaKeys(h.agent)
    expect(h.changed()).toHaveLength(3)
  })

  it('starts over after a device is removed, whatever was left open', async () => {
    const h = phone([persona('al'), persona('bo')], async () => [listed('al'), listed('bo')])
    const task = h.task.getMockImplementation()!
    h.task.mockImplementation(async (type, payload) => {
      if (payload.did === did('bo')) throw new VtiRefusal('internalError', 'could not')
      return task(type, payload)
    })
    await h.controller.rotateAllPersonaKeys(h.agent)
    h.task.mockClear()
    h.task.mockImplementation(task)
    jest.spyOn(h.controller as unknown as { phoneKeys: () => Promise<string[]> }, 'phoneKeys').mockResolvedValue([])
    await h.controller.removeAgentDevice(h.agent, { did: 'did:key:lost' } as never)
    await h.controller.rotateAllPersonaKeys(h.agent)
    expect(h.changed()).toEqual([did('al'), did('bo')])
  })

  it('goes on without the list, and does not say how many are elsewhere', async () => {
    const h = phone([persona('al')], async () => Promise.reject(new Error('no list')))
    const report = await h.controller.rotateAllPersonaKeys(h.agent)
    expect(report.run.rotated).toEqual([did('al')])
    expect(report).not.toHaveProperty('elsewhere')
  })

  it('leaves alone an identity the agent publishes nowhere', async () => {
    const h = phone([persona('al'), persona('bo')], async () => [
      listed('al', { serverId: 'serverless' }),
      listed('bo'),
    ])
    const report = await h.controller.rotateAllPersonaKeys(h.agent)
    expect(h.changed()).toEqual([did('bo')])
    expect(report.run.refused).toEqual([{ did: did('al'), reason: 'notPublished' }])
  })

  it('changes only an identity brought back since, when carried on', async () => {
    const here = [persona('al')]
    const h = phone(here, async () => [listed('al'), listed('old')])
    const first = await h.controller.rotateAllPersonaKeys(h.agent)
    await expect(h.controller.hasKeysToChange(h.agent, first)).resolves.toBe(false)
    here.push(persona('old'))
    await expect(h.controller.hasKeysToChange(h.agent, first)).resolves.toBe(true)
    const second = await h.controller.rotateAllPersonaKeys(h.agent, first)
    expect(h.changed()).toEqual([did('al'), did('old')])
    expect(second).toMatchObject({ run: { rotated: [did('al'), did('old')] }, elsewhere: 0 })
    // With nothing to carry on, every one is changed again.
    await h.controller.rotateAllPersonaKeys(h.agent)
    expect(h.changed()).toHaveLength(4)
  })
})

describe('a change whose end is not known', () => {
  it('has its copies fetched afresh when a session next opens, once', async () => {
    const h = phone([persona('al')], async () => [listed('al')])
    h.task.mockResolvedValue({})
    const inside = h.controller as unknown as {
      keysUnsure: Set<string>
      client: () => unknown
      holdPersonaKeys: (agent: unknown, vtaDid: string) => Promise<void>
    }
    const hold = jest.fn(async () => true)
    jest.spyOn(inside, 'client').mockReturnValue({ holdPersonaKeys: hold })
    inside.keysUnsure.add(did('al'))
    await inside.holdPersonaKeys(h.agent, VTA)
    expect(h.deleted.sort()).toEqual(Object.values(persona('al').kmsKeyIds!).sort())
    expect(hold).toHaveBeenCalledTimes(1)
    await inside.holdPersonaKeys(h.agent, VTA)
    expect(h.deleted).toHaveLength(2)
  })
})
