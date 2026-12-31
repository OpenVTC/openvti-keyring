/**
 * Where approvals start on a community's page (vtcApprover/screens/ApprovalsOnPhoneEntry): the row "Approvals on this
 * phone" and the one-time nudge, only for an admin by the role card, only while approvals are switched on. The row
 * reads this phone's own records, never the community's list.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import React from 'react'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { testIdWithKey } from '../../../utils/testable'
import type { ApproverRecord, ApproverRecordStore } from '../vtcApprover/approverRecords'
import { approvalText } from '../vtcApprover/screens/copy'
import ApprovalsOnPhoneEntry, { adminHere } from '../vtcApprover/screens/ApprovalsOnPhoneEntry'
import { setVtcApproverEnabled } from '../vtcApprover/vtcApproverFlag'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))
// Async, as the real one is (the shared mock answers at once and cannot be cleared).
jest.mock('@react-native-async-storage/async-storage', () => {
  const items = new Map<string, string>()
  return {
    __esModule: true,
    default: {
      getItem: async (key: string) => items.get(key) ?? null,
      setItem: async (key: string, value: string) => void items.set(key, value),
      clear: async () => items.clear(),
    },
  }
})
jest.mock('@bifold/react-hooks', () => ({ ...jest.requireActual('@bifold/react-hooks'), useAgent: () => ({}) }))

const id = (key: string) => testIdWithKey(key)
const en = (key: Parameters<typeof approvalText>[0], params?: Record<string, string>) => approvalText(key, 'en', params)

const COMMUNITY = 'did:webvh:QmC:riverside.example'
const ADA = 'did:webvh:QmA:wallet.example:ada'
const roleCard = (role: string) => ({
  type: ['VerifiableCredential', 'EndorsementCredential'],
  credentialSubject: { id: ADA, endorsement: { type: 'CommunityRole', role } },
})
const ADMIN = { role: 'admin', roleVec: roleCard('admin'), personaDid: ADA }

const store = (records: Partial<ApproverRecord>[] = []): ApproverRecordStore => ({
  list: async () =>
    records.map((r) => ({
      did: 'did:key:z6MkA',
      communityDid: COMMUNITY,
      identityDid: ADA,
      vtaDid: 'did:webvh:QmV:vta.example',
      state: 'enrolled',
      ...r,
    })),
  dids: async () => [],
  put: async () => undefined,
  remove: async () => undefined,
})

function show(props: { membership?: typeof ADMIN | Record<string, unknown>; records?: ApproverRecordStore } = {}) {
  const onOpen = jest.fn()
  const view = render(
    <BasicAppContext>
      <ApprovalsOnPhoneEntry
        communityDid={COMMUNITY}
        communityName="Riverside Makers"
        membership={(props.membership ?? ADMIN) as typeof ADMIN}
        onOpen={onOpen}
        records={props.records ?? store([])}
      />
    </BasicAppContext>
  )
  return { ...view, onOpen }
}

beforeEach(async () => {
  setVtcApproverEnabled(true)
  await AsyncStorage.clear()
})
afterEach(() => setVtcApproverEnabled(false))

describe('an admin, by the role card', () => {
  test('not set up here: the nudge once, and the row saying so', async () => {
    const view = show()
    await waitFor(() => expect(view.getByTestId(id('ApprovalsOnPhoneNudge'))).toBeTruthy())
    expect(view.getByText(en('onPhoneAdminNudge', { community: 'Riverside Makers' }))).toBeTruthy()
    expect(view.getByText(en('onPhoneTitle'))).toBeTruthy()
    expect(view.getByTestId(id('ApprovalsOnPhoneStatus')).props.children).toBe(en('setupNotSetUp'))
  })

  test('Set up opens Approvals on this phone, and the nudge never shows again', async () => {
    const view = show()
    await waitFor(() => expect(view.getByTestId(id('ApprovalsOnPhoneNudge'))).toBeTruthy())
    await act(async () => {
      fireEvent.press(view.getByTestId(id('ApprovalsOnPhoneNudgeSetUp')))
    })
    expect(view.onOpen).toHaveBeenCalledTimes(1)
    expect(view.queryByTestId(id('ApprovalsOnPhoneNudge'))).toBeNull()
    view.unmount()
    const again = show()
    await waitFor(() => expect(again.getByTestId(id('ApprovalsOnPhoneStatus'))).toBeTruthy())
    expect(again.queryByTestId(id('ApprovalsOnPhoneNudge'))).toBeNull()
  })

  test('Not now hides the nudge for good, and opens nothing', async () => {
    const view = show()
    await waitFor(() => expect(view.getByTestId(id('ApprovalsOnPhoneNudge'))).toBeTruthy())
    await act(async () => {
      fireEvent.press(view.getByTestId(id('ApprovalsOnPhoneNudgeNotNow')))
    })
    expect(view.onOpen).not.toHaveBeenCalled()
    expect(view.queryByTestId(id('ApprovalsOnPhoneNudge'))).toBeNull()
    view.unmount()
    const again = show()
    await waitFor(() => expect(again.getByTestId(id('ApprovalsOnPhoneStatus'))).toBeTruthy())
    expect(again.queryByTestId(id('ApprovalsOnPhoneNudge'))).toBeNull()
  })

  test('the row opens Approvals on this phone', async () => {
    const view = show()
    await waitFor(() => expect(view.getByTestId(id('ApprovalsOnPhoneStatus'))).toBeTruthy())
    fireEvent.press(view.getByTestId(id('ApprovalsOnPhoneRow')))
    expect(view.onOpen).toHaveBeenCalledTimes(1)
  })

  test('this phone approves here: the row says so, and no nudge', async () => {
    const view = show({ records: store([{ state: 'enrolled' }]) })
    await waitFor(() =>
      expect(view.getByTestId(id('ApprovalsOnPhoneStatus')).props.children).toBe(en('onPhoneStatusApproves'))
    )
    expect(view.queryByTestId(id('ApprovalsOnPhoneNudge'))).toBeNull()
  })

  test.each([
    ['another community', { communityDid: 'did:webvh:QmO:other.example' }],
    ['another identity', { identityDid: 'did:webvh:QmB:wallet.example:bo' }],
    ['a key only sent, not enrolled', { state: 'sent' as const }],
    ['a key that ended', { state: 'ended' as const }],
  ])('a record for %s does not count: not set up', async (_name, record) => {
    const view = show({ records: store([record]) })
    await waitFor(() => expect(view.getByTestId(id('ApprovalsOnPhoneStatus')).props.children).toBe(en('setupNotSetUp')))
  })
})

describe('CONTROL: nothing at all', () => {
  test.each([
    ['for a member', { role: 'member', roleVec: roleCard('member'), personaDid: ADA }],
    [
      'when the role card says member, whatever the membership says',
      { role: 'admin', roleVec: roleCard('member'), personaDid: ADA },
    ],
    ['for a vetter', { role: 'vetter', personaDid: ADA }],
  ])('%s', async (_name, membership) => {
    const view = show({ membership })
    await act(async () => undefined)
    expect(view.queryByTestId(id('ApprovalsOnPhoneRow'))).toBeNull()
    expect(view.queryByTestId(id('ApprovalsOnPhoneNudge'))).toBeNull()
  })

  test('while approvals are switched off', async () => {
    setVtcApproverEnabled(false)
    const view = show()
    await act(async () => undefined)
    expect(view.queryByTestId(id('ApprovalsOnPhoneRow'))).toBeNull()
  })
})

describe('adminHere', () => {
  test.each([
    ['the role card says admin', { role: 'member', roleVec: roleCard('admin') }, true],
    ['the role card says custom:admin', { role: 'member', roleVec: roleCard('custom:admin') }, true],
    ['no role card, the membership says admin', { role: 'admin' }, true],
    ['the role card says member', { role: 'admin', roleVec: roleCard('member') }, false],
    ['a role that only contains admin', { role: 'admin-helper' }, false],
  ])('%s: %s', (_name, membership, expected) => {
    expect(adminHere(membership)).toBe(expected)
  })
})
