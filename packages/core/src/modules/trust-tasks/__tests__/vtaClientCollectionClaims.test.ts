/**
 * `VtaClient.collectionClaim` and `collectionRelease` (vta/collection/{claim,release}/0.1, VTI-NTF-082 – 084), held to
 * the bundles the VTA validates them against, copied byte for byte from vta-service 0.110.0
 * (fixtures/collection-0.1): what is sent is the bundle's `schema`, what is read is its `responseSchema`, and each of
 * its `errorCodes` is read as itself. An agent that does not serve the tasks (older than vta-service 0.78.0) makes a
 * claim a quiet no-op. And a persona minted with claims running is claimed before `ensurePersona` answers.
 *
 * Only the wire is faked (`enqueue`, what sends one task and waits for its answer): `task()` itself runs.
 */
import Ajv from 'ajv/dist/2020'

import CLAIM_BUNDLE from './fixtures/collection-0.1/claim-0.1.bundle.json'
import RELEASE_BUNDLE from './fixtures/collection-0.1/release-0.1.bundle.json'
import { PHONE_SENDS } from '../module/approvalRules'
import { DISCOVERY_TASK, DISCOVERY_TASK_03 } from '../module/pcsVtaPayloads'
import { VTA_TASK, VtaClient, vtaTaskRefusal } from '../module/VtaClient'
import { VtiRefusal } from '../module/vtiAgent'
import { collectionClaims, NOT_CLAIMABLE_RECHECK_MS } from '../module/vtiCollectionClaims'

jest.mock('react-native-config', () => ({ __esModule: true, default: {} }))
jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const VTA = 'did:webvh:QmVta:dids.example:sams-agent'
const PERSONA = 'did:webvh:QmPersonaScid:dids.example:keyring-p1'
const CONTEXT = 'keyring'
const logger = { info: jest.fn(), warn: jest.fn(), debug: jest.fn(), error: jest.fn() }
const TASK_ERROR = 'https://trusttasks.org/spec/trust-task-error/0.1'
const isDiscovery = (type: string) => type === DISCOVERY_TASK_03 || type === DISCOVERY_TASK

type Wire = (type: string, payload: Record<string, unknown>) => unknown
/** What discovery answers: the types listed, or a refusal (an agent that lists nothing). */
type Discovery = string[] | 'refused'

/** A client whose wire is `answer`, discovery answered by `discovery`; each task sent is recorded. */
function client(answer: Wire, discovery: Discovery = [VTA_TASK.collectionClaim01, VTA_TASK.collectionRelease01]) {
  const vta = new VtaClient({ config: { logger } } as never, VTA, {} as never, { consentWaitMs: 0 })
  const internals = vta as unknown as Record<'enqueue' | 'sendTask', unknown>
  const sent: { type: string; payload: Record<string, unknown> }[] = []
  const wire = async (type: string, payload: Record<string, unknown>) => {
    sent.push({ type, payload })
    if (isDiscovery(type)) {
      if (discovery === 'refused') throw refusal(type, 'permissionDenied')
      return { supportedTypes: discovery }
    }
    return answer(type, payload)
  }
  jest.spyOn(internals as never, 'enqueue' as never).mockImplementation(wire as never)
  jest.spyOn(internals as never, 'sendTask' as never).mockImplementation(wire as never)
  const task = jest.spyOn(vta, 'task')
  const asked = () => sent.filter((s) => !isDiscovery(s.type))
  return { vta, sent, asked, task }
}

/** The refusal a VTA's trust-task-error document is, read as the client reads every answer. */
const refusal = (type: string, code: string) =>
  vtaTaskRefusal({ type: TASK_ERROR, payload: { code, message: `refused: ${code}` } }, type) as VtiRefusal

const ajv = new Ajv({ strict: false, allErrors: true, logger: false })
const claimRequest = ajv.compile(CLAIM_BUNDLE.schema as object)
const claimResponse = ajv.compile(CLAIM_BUNDLE.responseSchema as object)
const releaseRequest = ajv.compile(RELEASE_BUNDLE.schema as object)
const releaseResponse = ajv.compile(RELEASE_BUNDLE.responseSchema as object)

/** The VTA's grant (vta-service trust_tasks/collection.rs handle_claim): `renewed` only when true. */
const GRANT = { identifier: PERSONA, endsAt: '2026-12-24T10:00:00Z' }

afterEach(() => {
  jest.restoreAllMocks()
  collectionClaims.stop()
})

describe('the task URIs', () => {
  it('are the bundles’ own, written out', () => {
    expect(VTA_TASK.collectionClaim01).toBe('https://trusttasks.org/spec/vta/collection/claim/0.1')
    expect(VTA_TASK.collectionRelease01).toBe('https://trusttasks.org/spec/vta/collection/release/0.1')
    expect(VTA_TASK.collectionClaim01).toBe(CLAIM_BUNDLE.typeUri)
    expect(VTA_TASK.collectionRelease01).toBe(RELEASE_BUNDLE.typeUri)
  })

  it('are on the list of what the phone sends, so a rule set elsewhere on one is shown as holding the phone', () => {
    expect(PHONE_SENDS).toContain(VTA_TASK.collectionClaim01)
    expect(PHONE_SENDS).toContain(VTA_TASK.collectionRelease01)
  })
})

describe('collectionClaim', () => {
  it('sends the bundle’s payload: contextId, identifier and durationSeconds, in that order, and nothing else', async () => {
    const { vta, asked } = client(() => GRANT)
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA, durationSecs: 86_400 })
    expect(asked()).toEqual([
      {
        type: 'https://trusttasks.org/spec/vta/collection/claim/0.1',
        payload: { contextId: CONTEXT, identifier: PERSONA, durationSeconds: 86_400 },
      },
    ])
    expect(Object.keys(asked()[0].payload)).toEqual(
      CLAIM_BUNDLE.propertyOrder['/schema'].filter((k) => k in asked()[0].payload)
    )
    expect(claimRequest(asked()[0].payload)).toBe(true)
  })

  it('without a duration, sends none (the VTA grants its own default), not an undefined one', async () => {
    const { vta, asked } = client(() => GRANT)
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    expect(Object.keys(asked()[0].payload)).toEqual(['contextId', 'identifier'])
    expect(claimRequest(asked()[0].payload)).toBe(true)
  })

  it('CONTROL: the bundle refuses the wrong spelling and a duration out of its bounds', () => {
    expect(claimRequest({ contextId: CONTEXT, identifier: PERSONA, durationSecs: 86_400 })).toBe(false)
    expect(claimRequest({ contextId: CONTEXT, identifier: PERSONA, durationSeconds: 59 })).toBe(false)
    expect(claimRequest({ contextId: CONTEXT, identifier: PERSONA, durationSeconds: 2_592_001 })).toBe(false)
  })

  it('is never held waiting for consent: the phone’s own housekeeping', async () => {
    const { vta, task } = client(() => GRANT)
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    const call = task.mock.calls.find(([type]) => type === VTA_TASK.collectionClaim01)
    expect(call?.[5]).toEqual({ waitForConsent: false })
  })

  it('reads a new grant: its identifier and end, not renewed', async () => {
    expect(claimResponse(GRANT)).toBe(true)
    const { vta } = client(() => GRANT)
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'granted',
      identifier: PERSONA,
      endsAt: GRANT.endsAt,
      renewed: false,
    })
  })

  it('reads a renewal: `renewed: true`', async () => {
    const renewal = { ...GRANT, renewed: true }
    expect(claimResponse(renewal)).toBe(true)
    const { vta } = client(() => renewal)
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toMatchObject({
      kind: 'granted',
      renewed: true,
    })
  })

  it('throws on an answer the bundle would refuse (no end, an end that is not a time)', async () => {
    expect(claimResponse({ identifier: PERSONA })).toBe(false)
    await expect(
      client(() => ({ identifier: PERSONA })).vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    ).rejects.toThrow(/without an identifier and an end/)
    await expect(
      client(() => ({ identifier: PERSONA, endsAt: 'tomorrow' })).vta.collectionClaim({
        contextId: CONTEXT,
        identifier: PERSONA,
      })
    ).rejects.toThrow(/not a time/)
  })

  it.each(CLAIM_BUNDLE.errorCodes.map((e) => e.code))('reads the declared refusal %s as itself', async (code) => {
    const { vta } = client((type) => {
      throw refusal(type, code)
    })
    const name = code.split(':')[1]
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({ kind: name })
  })

  it('the three declared refusals are the ones the bundle declares, no more and no fewer', () => {
    expect(CLAIM_BUNDLE.errorCodes.map((e) => e.code).sort()).toEqual([
      'vta/collection/claim:claimHeld',
      'vta/collection/claim:claimNotRenewable',
      'vta/collection/claim:notCollectable',
    ])
  })

  it('CONTROL: any other refusal is thrown as the VTA sent it (no standing in the context)', async () => {
    const { vta } = client((type) => {
      throw refusal(type, 'permissionDenied')
    })
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).rejects.toMatchObject({
      code: 'permissionDenied',
    })
  })
})

describe('an agent that does not serve collection claims (before vta-service 0.78.0)', () => {
  it('its discovery answer lists no claim: nothing is sent, the claim is a quiet no-op, and discovery is asked once', async () => {
    const { vta, asked, sent } = client(() => GRANT, ['https://trusttasks.org/spec/vta/memory/put/0.3'])
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notServed',
    })
    await expect(vta.collectionRelease({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notServed',
    })
    expect(asked()).toEqual([])
    expect(sent.filter((s) => isDiscovery(s.type))).toHaveLength(1)
  })

  it('lists nothing, and refuses the claim as a type it does not serve: the same no-op, remembered', async () => {
    const { vta, asked } = client((type) => {
      throw refusal(type, 'unsupportedType')
    }, 'refused')
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notServed',
    })
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    expect(asked()).toHaveLength(1)
  })

  it('CONTROL: an agent that lists the claim is asked it', async () => {
    const { vta, asked } = client(() => GRANT)
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    expect(asked()).toHaveLength(1)
  })

  it('upgraded while the app stays open: asked again once the hour vtiCollectionClaims waits is over, and claimed', async () => {
    let clock = Date.parse('2026-12-23T10:00:00Z')
    jest.spyOn(Date, 'now').mockImplementation(() => clock)
    const listed = ['https://trusttasks.org/spec/vta/memory/put/0.3']
    const { vta, asked, sent } = client(() => GRANT, listed)
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notServed',
    })
    // The agent is upgraded; within the hour the no stands, and discovery is not asked again.
    listed.push(VTA_TASK.collectionClaim01, VTA_TASK.collectionRelease01)
    clock += NOT_CLAIMABLE_RECHECK_MS - 1
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notServed',
    })
    expect(sent.filter((s) => isDiscovery(s.type))).toHaveLength(1)
    clock += 1
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toMatchObject({
      kind: 'granted',
    })
    expect(asked()).toHaveLength(1)
  })

  it('refused as a type it does not serve, then upgraded: asked again after the hour', async () => {
    let clock = Date.parse('2026-12-23T10:00:00Z')
    jest.spyOn(Date, 'now').mockImplementation(() => clock)
    let upgraded = false
    const { vta, asked } = client((type) => {
      if (!upgraded) throw refusal(type, 'unsupportedType')
      return GRANT
    }, 'refused')
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notServed',
    })
    upgraded = true
    clock += NOT_CLAIMABLE_RECHECK_MS
    await expect(vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })).resolves.toMatchObject({
      kind: 'granted',
    })
    expect(asked()).toHaveLength(2)
  })

  it('CONTROL: a yes is kept: discovery is asked once, however long the client lives', async () => {
    let clock = Date.parse('2026-12-23T10:00:00Z')
    jest.spyOn(Date, 'now').mockImplementation(() => clock)
    const { vta, sent } = client(() => GRANT)
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    clock += 2 * NOT_CLAIMABLE_RECHECK_MS
    await vta.collectionClaim({ contextId: CONTEXT, identifier: PERSONA })
    expect(sent.filter((s) => isDiscovery(s.type))).toHaveLength(1)
  })
})

describe('collectionRelease', () => {
  it('sends the bundle’s payload, contextId and identifier only', async () => {
    const { vta, asked } = client(() => ({ identifier: PERSONA, endsAt: '2026-12-23T10:00:00Z' }))
    await vta.collectionRelease({ contextId: CONTEXT, identifier: PERSONA })
    expect(asked()).toEqual([
      {
        type: 'https://trusttasks.org/spec/vta/collection/release/0.1',
        payload: { contextId: CONTEXT, identifier: PERSONA },
      },
    ])
    expect(releaseRequest(asked()[0].payload)).toBe(true)
  })

  it('reads the claim’s end, and an answer with none (no claim was in force)', async () => {
    const ended = { identifier: PERSONA, endsAt: '2026-12-23T10:00:00Z' }
    const none = { identifier: PERSONA }
    expect(releaseResponse(ended)).toBe(true)
    expect(releaseResponse(none)).toBe(true)
    await expect(
      client(() => ended).vta.collectionRelease({ contextId: CONTEXT, identifier: PERSONA })
    ).resolves.toEqual({ kind: 'released', identifier: PERSONA, endsAt: ended.endsAt })
    await expect(
      client(() => none).vta.collectionRelease({ contextId: CONTEXT, identifier: PERSONA })
    ).resolves.toEqual({ kind: 'released', identifier: PERSONA })
  })

  it.each(RELEASE_BUNDLE.errorCodes.map((e) => e.code))('reads the declared refusal %s as itself', async (code) => {
    const { vta } = client((type) => {
      throw refusal(type, code)
    })
    await expect(vta.collectionRelease({ contextId: CONTEXT, identifier: PERSONA })).resolves.toEqual({
      kind: 'notCollectable',
    })
  })
})

describe('a persona minted while claims run', () => {
  function minting() {
    const store = {
      getPersona: jest.fn(async () => undefined),
      setPersona: jest.fn(async () => undefined),
      clearMintKey: jest.fn(async () => undefined),
    }
    const order: string[] = []
    const { vta, asked } = client((type, payload) => {
      order.push(`claim ${String(payload.identifier)}`)
      return { identifier: payload.identifier, endsAt: '2026-12-24T10:00:00Z' }
    })
    ;(vta as unknown as { store: unknown }).store = store
    jest.spyOn(vta, 'connect').mockResolvedValue(undefined)
    jest.spyOn(vta, 'listContexts').mockResolvedValue([{ id: CONTEXT }] as never)
    jest.spyOn(vta, 'listServers').mockResolvedValue([{ id: 'dids.example' }])
    jest.spyOn(vta, 'mintPersona').mockImplementation((async () => {
      order.push('mint')
      return { did: PERSONA, contextId: CONTEXT, signingKeyId: `${PERSONA}#key-0`, kaKeyId: `${PERSONA}#key-1` }
    }) as never)
    jest.spyOn(vta, 'borrowKey').mockResolvedValue({ keyId: 'kms-1', curve: 'Ed25519', publicKeyMultibase: 'z' })
    store.setPersona.mockImplementation(async () => void order.push('recorded'))
    return { vta, asked, order, store }
  }

  it('is claimed, over the session that minted it, for twenty-four hours, before ensurePersona answers', async () => {
    const port = { claim: jest.fn(), release: jest.fn() }
    collectionClaims.start(port as never)
    const { vta, asked, order } = minting()
    const persona = await vta.ensurePersona({ communityDid: 'did:webvh:c:host:community', label: 'x' })
    order.push('answered')
    expect(order).toEqual(['mint', 'recorded', `claim ${PERSONA}`, 'answered'])
    expect(asked().map((s) => s.payload)).toEqual([
      { contextId: CONTEXT, identifier: PERSONA, durationSeconds: 86_400 },
    ])
    expect(port.claim).not.toHaveBeenCalled()
    expect(collectionClaims.heldUntil(persona.did)).toBeDefined()
  })

  it('CONTROL: with claims not running, nothing is claimed', async () => {
    const { vta, asked } = minting()
    await vta.ensurePersona({ communityDid: 'did:webvh:c:host:community', label: 'x' })
    expect(asked()).toEqual([])
  })

  it('a claim that fails never fails the mint', async () => {
    collectionClaims.start({ claim: jest.fn(), release: jest.fn() } as never)
    const { vta } = minting()
    jest.spyOn(vta, 'collectionClaim').mockRejectedValue(new Error('agentUnreachable'))
    await expect(vta.ensurePersona({ communityDid: 'did:webvh:c:host:community', label: 'x' })).resolves.toMatchObject({
      did: PERSONA,
    })
  })
})
