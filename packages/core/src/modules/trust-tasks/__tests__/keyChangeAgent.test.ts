/**
 * Changing the keys of this phone's identities, through the agent controller: which identities the agent has that this
 * phone does not, which it publishes nowhere, and what is still to change after some are brought back.
 */
import { VtaAgentController } from '../module/vtaAgent'
import { VtaClient } from '../module/VtaClient'
import { EPHEMERAL_KMS_BACKEND, inMemoryKeyId } from '../module/vtaKeys'
import type { VtiPersona } from '../module/VtiIdentityStore'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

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

const listed = (name: string, extra: object = {}) => ({
  did: did(name),
  contextId: 'ctx',
  scid: `Qm${name}`,
  signingKeyId: '',
  kaKeyId: '',
  serverId: 'host',
  ...extra,
})

function phone(personas: VtiPersona[], dids: () => Promise<unknown>) {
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
  const task = jest.fn(async (_type: string, payload: Record<string, unknown>) => {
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
  return { agent, controller, task, deleted, changed: () => task.mock.calls.map(([, p]) => p.did) }
}

describe("changing this phone's identities' keys", () => {
  it('counts the identities only the agent has: not its own, nor a service, nor those here', async () => {
    const h = phone([persona('al')], async () => [
      listed('al'),
      listed('old'),
      listed('host', { didClass: 'service' }),
      { ...listed('x'), did: VTA },
    ])
    const report = await h.controller.rotateAllPersonaKeys(h.agent)
    expect(report).toMatchObject({ run: { rotated: [did('al')] }, failed: [], elsewhere: 1 })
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
