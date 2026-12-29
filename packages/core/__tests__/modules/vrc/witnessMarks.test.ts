import { W3cCredentialRecord } from '@credo-ts/core'
import {
  DidCommBasicMessageEventTypes,
  DidCommBasicMessageRole,
  DidCommCredentialEventTypes,
  DidCommCredentialRole,
  DidCommCredentialState,
} from '@credo-ts/didcomm'

import {
  hideContactWitnessOffers,
  reconcileWitnessMarks,
  UNMATCHED_WITNESS_OFFER_METADATA,
  WITNESS_EXCHANGE_TAG,
  WITNESS_SESSION_METADATA,
} from '../../../src/modules/vrc/utils/witnessMatch'
import { WITNESS_IN_PERSON_TAG, WITNESS_VERIFIED_TAG } from '../../../src/modules/vrc/utils/witnessCredentialUtils'
import {
  registerWitnessConnectionDetectedCallback,
  setupVrcConnectionHandler,
} from '../../../src/modules/vrc/vrc-manager'
import { witnessStatusStore } from '../../../src/modules/vrc/witnessStatusStore'

jest.mock('../../../src/modules/trust-tasks/ceremony', () => ({
  resumeInterruptedExchanges: jest.fn(async () => undefined),
  maybeOpenRelationshipExchange: jest.fn(async () => undefined),
  deliverAfterAcceptance: jest.fn(),
}))

const MY_DID = 'did:peer:0zMine'
const PEER_DID = 'did:peer:0zPeer'
const WITNESS = 'did:example:witness'
const INVENTED = 'did:key:z6MkInvented'

function metadataOf(initial: Record<string, unknown> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    get: (k: string) => map.get(k) ?? null,
    set: (k: string, v: unknown) => void map.set(k, v),
    delete: (k: string) => void map.delete(k),
  }
}

const vwcJson = (issuer: string, subject: string) => ({
  '@context': ['https://www.w3.org/2018/credentials/v1'],
  type: ['VerifiableCredential', 'DTGCredential', 'WitnessCredential'],
  issuer,
  issuanceDate: '2026-08-19T00:00:00Z',
  credentialSubject: { id: subject },
  proof: {
    type: 'Ed25519Signature2018',
    created: '2026-08-19T00:00:00Z',
    verificationMethod: `${issuer}#key-1`,
    proofPurpose: 'assertionMethod',
    jws: 'x..y',
  },
})

function vwcRecord(issuer: string, subject: string, tags: Record<string, string> = {}) {
  const record = new W3cCredentialRecord({
    credentialInstances: [{ credential: vwcJson(issuer, subject) as never }],
  })
  record.setTags(tags as never)
  return record
}
const verified = (record: W3cCredentialRecord) => (record.getTags() as Record<string, unknown>)[WITNESS_VERIFIED_TAG]

function fakeAgent(options: { records?: W3cCredentialRecord[]; exchanges?: unknown[]; offered?: unknown } = {}) {
  const handlers = new Map<string, Array<(e: unknown) => unknown>>()
  const relationship = {
    connectionId: 'contact',
    myRelationshipDid: MY_DID,
    counterpartyRelationshipDid: PEER_DID,
  }
  const connections: Record<string, { id: string; outOfBandId: string; metadata: ReturnType<typeof metadataOf> }> = {
    contact: {
      id: 'contact',
      outOfBandId: 'oob-contact',
      metadata: metadataOf({ [WITNESS_SESSION_METADATA]: { witnessConnectionId: 'witness' } }),
    },
    witness: { id: 'witness', outOfBandId: 'oob-witness', metadata: metadataOf() },
  }
  const credentials = {
    getFormatData: jest.fn(async () => ({ offer: { jsonld: { credential: options.offered } } })),
    acceptOffer: jest.fn(async () => undefined),
    update: jest.fn(async () => undefined),
    getAll: jest.fn(async () => options.exchanges ?? []),
  }
  const repository = {
    getAll: async () => [relationship],
    findByQuery: async (_c: unknown, q: { counterpartyRelationshipDid: string }) =>
      q.counterpartyRelationshipDid === PEER_DID ? [relationship] : [],
    findByConnectionDid: async () => relationship,
    update: jest.fn(async () => undefined),
  }
  const agent = {
    config: { logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } },
    context: {},
    events: {
      on: (type: string, fn: (e: unknown) => unknown) => handlers.set(type, [...(handlers.get(type) ?? []), fn]),
      off: jest.fn(),
    },
    dependencyManager: { resolve: () => repository },
    w3cCredentials: { getAll: async () => options.records ?? [] },
    modules: {
      didcomm: {
        credentials,
        connections: {
          getById: async (id: string) => connections[id],
          findById: async (id: string) => connections[id],
          getAll: async () => [],
        },
        oob: {
          findById: async (id: string) => ({
            id,
            outOfBandInvitation: {
              goalCode: id === 'oob-contact' ? 'relationship.credential.bidirectional' : undefined,
            },
          }),
        },
      },
    },
  }
  const emit = async (type: string, payload: unknown) => {
    for (const fn of handlers.get(type) ?? []) await fn({ payload })
  }
  return { agent: agent as never, credentials, emit, repository }
}

function exchange(connectionId: string, state: DidCommCredentialState, w3cRecordId?: string) {
  return {
    id: `exchange-${connectionId}`,
    connectionId,
    state,
    role: DidCommCredentialRole.Holder,
    credentials: w3cRecordId ? [{ credentialRecordType: 'w3c', credentialRecordId: w3cRecordId }] : [],
    metadata: metadataOf(),
  }
}

const offer = async (from: string, issuer: string) => {
  const f = fakeAgent({ offered: vwcJson(issuer, PEER_DID) })
  setupVrcConnectionHandler(f.agent)
  const record = exchange(from, DidCommCredentialState.OfferReceived)
  await f.emit(DidCommCredentialEventTypes.DidCommCredentialStateChanged, { credentialExchangeRecord: record })
  return { ...f, record }
}

describe('case 26', () => {
  test('case 27', async () => {
    const { credentials, record } = await offer('witness', WITNESS)
    expect(credentials.acceptOffer).toHaveBeenCalledTimes(1)
    expect(record.metadata.get(UNMATCHED_WITNESS_OFFER_METADATA)).toBeNull()
  })

  test('case 28', async () => {
    const { credentials, record } = await offer('contact', INVENTED)
    expect(credentials.acceptOffer).not.toHaveBeenCalled()
    expect(record.metadata.get(UNMATCHED_WITNESS_OFFER_METADATA)).toBeTruthy()
    expect(record.metadata.get('offerClassifying')).toBeNull()
  })

  const done = async (from: string) => {
    const stored = vwcRecord(from === 'witness' ? WITNESS : INVENTED, PEER_DID)
    const f = fakeAgent({ records: [stored] })
    setupVrcConnectionHandler(f.agent)
    const addStatus = jest.spyOn(witnessStatusStore, 'addStatus')
    addStatus.mockClear()
    const record = exchange(from, DidCommCredentialState.Done, stored.id)
    await f.emit(DidCommCredentialEventTypes.DidCommCredentialStateChanged, { credentialExchangeRecord: record })
    return { stored, record, addStatus }
  }

  test('case 29', async () => {
    const { stored, addStatus } = await done('witness')
    expect(stored.metadata.get('witnessCredentialRouting')).toMatchObject({ displayInConnectionId: 'contact' })
    expect(addStatus).toHaveBeenCalledWith('contact', expect.objectContaining({ status: 'witness-complete' }))
  })

  test('case 30', async () => {
    const { stored, record, addStatus } = await done('contact')
    expect(stored.metadata.get('witnessCredentialRouting')).toBeFalsy()
    expect(addStatus).not.toHaveBeenCalled()
    expect(record.metadata.get(UNMATCHED_WITNESS_OFFER_METADATA)).toBeTruthy()
  })
})

describe('case 31', () => {
  const announce = async (connectionId: string) => {
    const f = fakeAgent()
    const detected = jest.fn()
    registerWitnessConnectionDetectedCallback(detected)
    setupVrcConnectionHandler(f.agent)
    await f.emit(DidCommBasicMessageEventTypes.DidCommBasicMessageStateChanged, {
      basicMessageRecord: {
        role: DidCommBasicMessageRole.Receiver,
        connectionId,
        content: JSON.stringify({ type: 'witness-announcement', witness: { name: 'W', did: WITNESS } }),
      },
    })
    return detected
  }

  test('case 32', async () => {
    expect(await announce('witness')).toHaveBeenCalledTimes(1)
  })

  test('case 33', async () => {
    expect(await announce('contact')).not.toHaveBeenCalled()
  })
})

describe('case 34', () => {
  const marked = { [WITNESS_VERIFIED_TAG]: 'true' }

  test('case 35', async () => {
    const theirs = vwcRecord(INVENTED, PEER_DID, marked)
    const ours = vwcRecord(WITNESS, MY_DID, marked)
    await reconcileWitnessMarks(fakeAgent({ records: [theirs, ours] }).agent)
    expect(verified(theirs)).toBe('false')
    expect(verified(ours)).toBe('true')
  })

  test('case 36', async () => {
    const theirs = vwcRecord(WITNESS, PEER_DID, marked)
    await reconcileWitnessMarks(fakeAgent({ records: [theirs] }).agent)
    expect(verified(theirs)).toBe('false')
  })

  test('case 37', async () => {
    const theirs = vwcRecord(WITNESS, PEER_DID, marked)
    const ours = vwcRecord(WITNESS, MY_DID, marked)
    await reconcileWitnessMarks(fakeAgent({ records: [theirs, ours] }).agent)
    expect(verified(theirs)).toBe('true')
  })

  test('case 38', async () => {
    const theirs = vwcRecord(WITNESS, PEER_DID, { [WITNESS_EXCHANGE_TAG]: 'exchange-2' })
    const ours = vwcRecord(WITNESS, MY_DID, { ...marked, [WITNESS_EXCHANGE_TAG]: 'exchange-1' })
    await reconcileWitnessMarks(fakeAgent({ records: [theirs, ours] }).agent)
    expect(verified(theirs)).toBeUndefined()
  })

  test('case 39', async () => {
    const fromContact = vwcRecord(INVENTED, PEER_DID)
    const fromWitness = vwcRecord(WITNESS, PEER_DID)
    for (const r of [fromContact, fromWitness]) {
      r.metadata.set('witnessCredentialRouting', { displayInConnectionId: 'contact' })
    }
    const bad = exchange('contact', DidCommCredentialState.Done, fromContact.id)
    const good = exchange('witness', DidCommCredentialState.Done, fromWitness.id)
    await hideContactWitnessOffers(fakeAgent({ records: [fromContact, fromWitness], exchanges: [bad, good] }).agent)
    expect(bad.metadata.get(UNMATCHED_WITNESS_OFFER_METADATA)).toBeTruthy()
    expect(fromContact.metadata.get('witnessCredentialRouting')).toBeFalsy()
    expect(good.metadata.get(UNMATCHED_WITNESS_OFFER_METADATA)).toBeNull()
    expect(fromWitness.metadata.get('witnessCredentialRouting')).toBeTruthy()
  })
})

describe('case 40', () => {
  const located = (subject: string, confirmed: boolean, tags: Record<string, string>) => {
    const record = new W3cCredentialRecord({
      credentialInstances: [
        {
          credential: {
            ...vwcJson(WITNESS, subject),
            credentialSubject: { id: subject, localityConfirmed: confirmed },
          } as never,
        },
      ],
    })
    record.setTags({ [WITNESS_EXCHANGE_TAG]: 'exchange-1', ...tags } as never)
    return record
  }
  const inPerson = (record: W3cCredentialRecord) => (record.getTags() as Record<string, unknown>)[WITNESS_IN_PERSON_TAG]

  test.each([
    ['row 1', true, true, 'true'],
    ['row 2', true, false, 'false'],
    ['row 3', false, true, 'false'],
  ])('case 41 %s', async (_name, own, peer, expected) => {
    const theirs = located(PEER_DID, peer, {})
    const ours = located(MY_DID, own, { [WITNESS_VERIFIED_TAG]: 'true' })
    await reconcileWitnessMarks(fakeAgent({ records: [theirs, ours] }).agent)
    expect(verified(theirs)).toBe('true')
    expect(inPerson(theirs) ?? 'false').toBe(expected)
  })

  test('case 42', async () => {
    const theirs = located(PEER_DID, true, { [WITNESS_VERIFIED_TAG]: 'true', [WITNESS_IN_PERSON_TAG]: 'true' })
    const ours = located(MY_DID, false, { [WITNESS_VERIFIED_TAG]: 'true' })
    await reconcileWitnessMarks(fakeAgent({ records: [theirs, ours] }).agent)
    expect(inPerson(theirs)).toBe('false')
  })
})
