import { useAgent } from '@bifold/react-hooks'
import type { W3cCredentialRecord } from '@credo-ts/core'
import { renderHook, waitFor } from '@testing-library/react-native'

import { useWitnessFeedback } from '../../../src/modules/vrc/hooks/useWitnessFeedback'
import { RelationshipDidRepository } from '../../../src/modules/vrc/repositories/RelationshipDidRepository'
import { WITNESS_IN_PERSON_TAG, WITNESS_VERIFIED_TAG } from '../../../src/modules/vrc/utils/witnessCredentialUtils'
import {
  CONTACT_SHARE_GRACE_MS,
  loadOwnWitnessSessions,
  OWN_SESSION_GRACE_MS,
  witnessFeedback,
  type OwnWitnessSession,
} from '../../../src/modules/vrc/utils/witnessFeedback'

jest.mock('@bifold/react-hooks')

const MINE = 'did:peer:0zMine'
const CONTACT = 'did:peer:0zContact'
const WITNESS = 'did:example:witness'
const NOW = Date.parse('2026-10-20T12:00:00Z')
const LATER = NOW + CONTACT_SHARE_GRACE_MS + 1

const session = (over: Partial<OwnWitnessSession> = {}): OwnWitnessSession => ({
  sessionId: 's1',
  exchangeId: 'x1',
  myDid: MINE,
  contactDid: CONTACT,
  startedAt: NOW,
  over: false,
  ...over,
})

const vwc = (
  subject: string,
  options: { verified?: boolean; near?: boolean; inPerson?: boolean; issuer?: string; task?: string } = {}
) => {
  const { verified = true, near = false, inPerson = false, issuer = WITNESS, task = 's1' } = options
  return {
    id: `vwc-${subject}-${issuer}`,
    getTags: () => ({
      ...(verified ? { [WITNESS_VERIFIED_TAG]: 'true' } : {}),
      ...(inPerson ? { [WITNESS_IN_PERSON_TAG]: 'true' } : {}),
    }),
    encoded: {
      type: ['VerifiableCredential', 'WitnessCredential'],
      issuer,
      taskContext: task,
      credentialSubject: { id: subject, witnessContext: { localityConfirmed: near } },
    },
  } as unknown as W3cCredentialRecord
}

const forged = vwc(CONTACT, { verified: false, near: true, issuer: 'did:key:z6MkInvented' })

const say = (sessions: OwnWitnessSession[], records: W3cCredentialRecord[], now = LATER) =>
  witnessFeedback(sessions, records, now).message

describe('case 12', () => {
  test('case 13', () => {
    expect(witnessFeedback([session()], [], NOW + 1000)).toEqual({ dueAt: NOW + OWN_SESSION_GRACE_MS })
    expect(say([session()], [], NOW + OWN_SESSION_GRACE_MS)).toBe('unfinished')
  })

  test('case 14', () => {
    expect(say([session({ over: true })], [], NOW + 1000)).toBe('unfinished')
  })

  test('case 15', () => {
    expect(witnessFeedback([], [vwc(CONTACT), vwc(MINE), forged], LATER)).toEqual({})
  })

  test('case 16', () => {
    const second = session({ sessionId: 's2', exchangeId: 'x2', startedAt: NOW + 1 })
    expect(say([session(), second], [vwc(MINE), vwc(CONTACT, { inPerson: true })])).toBe('unfinished')
  })

  test('case 17', () => {
    expect(witnessFeedback([session()], [vwc(MINE)], NOW + 1000)).toEqual({ dueAt: NOW + CONTACT_SHARE_GRACE_MS })
    expect(say([session()], [vwc(MINE)])).toBe('contactUnconfirmed')
  })

  test('case 18', () => {
    expect(say([session()], [vwc(MINE), vwc(CONTACT)])).toBe('nearnessUnchecked')
  })

  test('case 19', () => {
    expect(say([session()], [vwc(MINE, { near: true }), vwc(CONTACT)])).toBe('nearnessOneSide')
  })

  test('case 20', () => {
    expect(say([session()], [vwc(MINE, { near: true }), vwc(CONTACT, { near: true, inPerson: true })])).toBeUndefined()
  })

  test.each([
    ['row 1', [] as W3cCredentialRecord[]],
    ['row 2', [vwc(MINE)]],
    ['row 3', [vwc(MINE, { near: true })]],
    ['row 4', [vwc(MINE), vwc(CONTACT)]],
  ])('case 21 %s', (_name, records) => {
    for (const now of [NOW + 1000, LATER]) {
      expect(witnessFeedback([session()], [...records, forged], now)).toEqual(
        witnessFeedback([session()], records, now)
      )
      expect(witnessFeedback([], [...records, forged], now)).toEqual({})
    }
  })
})

describe('case 22', () => {
  const doc = (connectionId: string | undefined, over: Record<string, unknown> = {}) => ({
    connectionId,
    document: {
      id: 's1',
      issuer: 'did:peer:witness-side',
      issuedAt: new Date(NOW).toISOString(),
      parentThreadId: 'x1',
      payload: { parties: [MINE, CONTACT] },
      ...over,
    },
  })
  const agentWith = (sessions: unknown[], issues: unknown[] = []) => {
    const relationships = {
      getAll: async () => [{ connectionId: 'contact', myRelationshipDid: MINE, counterpartyRelationshipDid: CONTACT }],
    }
    const documents = {
      findByQuery: async (_c: unknown, q: { connectionId?: string }) => (q.connectionId ? issues : sessions),
    }
    return {
      context: {},
      dependencyManager: {
        resolve: (cls: unknown) => (cls === RelationshipDidRepository ? relationships : documents),
      },
      modules: { didcomm: { connections: { findById: async () => ({ did: 'did:peer:me' }) } } },
    } as never
  }

  test('case 23', async () => {
    expect(await loadOwnWitnessSessions(agentWith([doc('witness')]), [CONTACT])).toEqual([session()])
    const sent = [{ document: { threadId: 'x1', issuer: 'did:peer:me' } }]
    expect(await loadOwnWitnessSessions(agentWith([doc('witness')], sent), [CONTACT])).toEqual([
      session({ over: true }),
    ])
  })

  test('case 24', async () => {
    const theirs = [doc('contact'), doc(undefined)]
    expect(await loadOwnWitnessSessions(agentWith(theirs), [CONTACT])).toEqual([])
  })

  test('case 25', async () => {
    const agent = agentWith([doc('witness', { issuedAt: '2020-01-01T00:00:00Z' })])
    ;(useAgent as jest.Mock).mockReturnValue({ agent })
    const records = [forged]
    const { result } = renderHook(() => useWitnessFeedback([CONTACT], records))
    await waitFor(() => expect(result.current).toBe('unfinished'))
  })
})
