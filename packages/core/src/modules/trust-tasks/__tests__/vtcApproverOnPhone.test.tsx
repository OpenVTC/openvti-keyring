/**
 * "Approvals on this phone" (vtcApprover/screens/ApprovalsOnPhone), with what it asks of the phone faked: what it
 * shows for each answer, the n-of-5 list, setting up from it, and "Check now". The list is read only on an iPhone, for
 * an identity this phone has at the community.
 */
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import React from 'react'
import type { ReactTestInstance } from 'react-test-renderer'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { Screens } from '../../../types/navigators'
import { testIdWithKey } from '../../../utils/testable'
import type { PersonaSignInIdentity } from '../module/signInSteps'
import type { ApproverList, ListedApprover } from '../vtcApprover/approverStatus'
import type { EnrolResult } from '../vtcApprover/enrolFlow'
import { ApprovalsOnPhoneFor, type ApprovalsOnPhoneDeps } from '../vtcApprover/screens/ApprovalsOnPhone'
import { APPROVALS_ON_PHONE_SCREEN } from '../vtcApprover/screens/ApprovalsOnPhoneEntry'
import { approvalText } from '../vtcApprover/screens/copy'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const id = (key: string) => testIdWithKey(key)
const NAMES = { identity: 'Ada (Riverside)', community: 'Riverside Makers' }
const en = (key: Parameters<typeof approvalText>[0], params?: Record<string, string>) =>
  approvalText(key, 'en', { ...NAMES, ...params })
const readable = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map((child) => readable(child)).join('')

const ADA: PersonaSignInIdentity = {
  vtaDid: 'did:webvh:QmV:vta.example',
  agentName: 'Personal',
  current: true,
  did: 'did:webvh:QmA:wallet.example:ada',
  contextId: 'ctx',
  label: NAMES.identity,
  source: 'thisPhone',
}
const device = (n: number, changes: Partial<ListedApprover> = {}): ListedApprover => ({
  approverDid: `did:key:z6MkDevice${n}`,
  label: `Device ${n}`,
  enrolledAt: '2026-12-01T00:00:00Z',
  thisPhone: false,
  ...changes,
})

function deps(changes: Partial<ApprovalsOnPhoneDeps> = {}) {
  const read = jest.fn<Promise<ApproverList>, [PersonaSignInIdentity]>(async () => ({
    approves: false,
    checked: true,
    approvers: [],
  }))
  const enrol = jest.fn<Promise<EnrolResult>, [PersonaSignInIdentity, { link: string; claimCode: string }, string]>(
    async () => ({ kind: 'enrolled', approverDid: 'did:key:z6MkNew' })
  )
  return Object.assign({ available: () => true, findIdentity: async () => ADA, read, enrol }, changes)
}

function show(given: ApprovalsOnPhoneDeps, onAddAnother?: (identity: PersonaSignInIdentity) => void) {
  return render(
    <BasicAppContext>
      <ApprovalsOnPhoneFor communityName={NAMES.community} deps={given} onAddAnother={onAddAnother} />
    </BasicAppContext>
  )
}

describe('where it is registered', () => {
  test('the community page opens the very screen registered here', () => {
    expect(APPROVALS_ON_PHONE_SCREEN).toBe(Screens.VtcApprovalsOnPhone)
    expect(Screens.VtcApprovalsOnPhone).toBe('VtcApprovalsOnPhone')
  })
})

describe('what it shows', () => {
  test('not set up: says so, offers Set up approvals, and lists the devices that do approve', async () => {
    const given = deps()
    given.read.mockResolvedValue({ approves: false, checked: true, approvers: [device(1)] })
    const view = show(given)
    await waitFor(() => expect(view.getByTestId(id('ApprovalsStatus'))).toBeTruthy())
    expect(view.getByText(en('onPhoneDoesNotApprove'))).toBeTruthy()
    expect(view.getByTestId(id('ApprovalsSetUp'))).toBeTruthy()
    expect(readable(view.getByTestId(id('ApprovalsDevicesCount')))).toBe('1 of 5')
    expect(given.read).toHaveBeenCalledWith(ADA)
  })

  test('set up: says so, for whom, this phone marked on the list, and Remove on the website', async () => {
    const given = deps()
    given.read.mockResolvedValue({
      approves: true,
      checked: true,
      approvers: [device(1, { thisPhone: true, label: 'Ada’s phone' }), device(2, { label: 'Work laptop' })],
    })
    const view = show(given, jest.fn())
    await waitFor(() => expect(view.getByText(en('onPhoneApproves'))).toBeTruthy())
    expect(view.getByText(en('onPhoneFor'))).toBeTruthy()
    expect(view.queryByTestId(id('ApprovalsSetUp'))).toBeNull()
    expect(readable(view.getByTestId(id('ApprovalsDevicesCount')))).toBe('2 of 5')
    expect(view.getAllByTestId(id('ApprovalsDevice'))).toHaveLength(2)
    expect(view.getAllByTestId(id('ApprovalsDeviceThisPhone'))).toHaveLength(1)
    expect(view.getByText(en('devicesRemoveOnWebsite'))).toBeTruthy()
    expect(view.getByTestId(id('ApprovalsAddAnother'))).toBeTruthy()
  })

  test('five devices already: no Add another device, and why', async () => {
    const given = deps()
    given.read.mockResolvedValue({
      approves: true,
      checked: true,
      approvers: [1, 2, 3, 4, 5].map((n) => device(n, { thisPhone: n === 1 })),
    })
    const view = show(given, jest.fn())
    await waitFor(() => expect(view.getByTestId(id('ApprovalsDevicesFull'))).toBeTruthy())
    expect(view.queryByTestId(id('ApprovalsAddAnother'))).toBeNull()
  })

  test('the list not read: this phone’s own word, and Check now reads it again', async () => {
    const given = deps()
    given.read.mockResolvedValueOnce({ approves: true, checked: false })
    const view = show(given)
    await waitFor(() => expect(view.getByTestId(id('ApprovalsNotChecked'))).toBeTruthy())
    expect(view.getByText(en('onPhoneApproves'))).toBeTruthy()
    await act(async () => {
      fireEvent.press(view.getByTestId(id('ApprovalsCheckNow')))
    })
    expect(given.read).toHaveBeenCalledTimes(2)
  })

  test('CONTROL: not an iPhone: says approvals only work there, and asks the community nothing', async () => {
    const given = deps({ available: () => false })
    const view = show(given)
    await waitFor(() => expect(view.getByTestId(id('ApprovalsIphoneOnly'))).toBeTruthy())
    expect(given.read).not.toHaveBeenCalled()
  })

  test('CONTROL: no identity of this phone’s at the community: nothing to set up, and nothing asked', async () => {
    const given = deps({ findIdentity: async () => undefined })
    const view = show(given)
    await waitFor(() => expect(view.getByTestId(id('ApprovalsUnknownCommunity'))).toBeTruthy())
    expect(given.read).not.toHaveBeenCalled()
  })
})

describe('setting up from it', () => {
  const toWarnings = (view: ReturnType<typeof render>) => {
    fireEvent.press(view.getByTestId(id('SetupIntroContinue')))
    fireEvent.changeText(view.getByTestId(id('SetupInviteLink')), 'https://vtc.example/admin/enrol-approver#token=a')
    fireEvent.changeText(view.getByTestId(id('SetupInviteClaimCode')), '7Q4-K2M')
    fireEvent.press(view.getByTestId(id('SetupInviteContinue')))
  }

  test('Set up approvals runs the setup for this identity, then reads the list again', async () => {
    const given = deps()
    const view = show(given)
    await waitFor(() => expect(view.getByTestId(id('ApprovalsSetUp'))).toBeTruthy())
    fireEvent.press(view.getByTestId(id('ApprovalsSetUp')))
    toWarnings(view)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('SetupWarningsSetUp')))
    })
    expect(given.enrol).toHaveBeenCalledWith(
      ADA,
      { link: 'https://vtc.example/admin/enrol-approver#token=a', claimCode: '7Q4-K2M' },
      en('setupFaceIdReason')
    )
    await act(async () => {
      fireEvent.press(view.getByTestId(id('SetupDoneDone')))
    })
    expect(given.read).toHaveBeenCalledTimes(2)
    expect(view.getByTestId(id('ApprovalsOnPhone'))).toBeTruthy()
  })

  test('may have finished: Check now leaves the setup and reads the list', async () => {
    const given = deps({ enrol: jest.fn(async () => ({ kind: 'mayHaveGone' as const })) })
    const view = show(given)
    await waitFor(() => expect(view.getByTestId(id('ApprovalsSetUp'))).toBeTruthy())
    fireEvent.press(view.getByTestId(id('ApprovalsSetUp')))
    toWarnings(view)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('SetupWarningsSetUp')))
    })
    expect(view.getByTestId(id('SetupResultCheckNow'))).toBeTruthy()
    await act(async () => {
      fireEvent.press(view.getByTestId(id('SetupResultCheckNow')))
    })
    expect(given.read).toHaveBeenCalledTimes(2)
    expect(view.getByTestId(id('ApprovalsOnPhone'))).toBeTruthy()
  })
})
