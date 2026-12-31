/**
 * Setting up approvals, Set up 1 to 5 (vtcApprover/screens/SetupApprovalsFlow), with the setup itself faked: which
 * frame shows, what it keeps, and where each answer the setup can give leads. Nothing here signs or sends.
 */
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import React from 'react'
import type { ReactTestInstance } from 'react-test-renderer'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { testIdWithKey } from '../../../utils/testable'
import { ApproverKeyError } from '../vtcApprover/approverKey'
import { NotEnrolled, type EnrolResult } from '../vtcApprover/enrolFlow'
import { NotAllowed } from '../vtcApprover/gate'
import { approvalText } from '../vtcApprover/screens/copy'
import { SETUP_REFUSAL_CODE } from '../vtcApprover/screens/refusalLine'
import SetupApprovalsFlow from '../vtcApprover/screens/SetupApprovalsFlow'
import { setupResultOfError } from '../vtcApprover/screens/setupResultOf'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const id = (key: string) => testIdWithKey(key)
const NAMES = { identity: 'Ada (Riverside)', community: 'Riverside Makers' }
const en = (key: Parameters<typeof approvalText>[0], params?: Record<string, string>) =>
  approvalText(key, 'en', { ...NAMES, ...params })
const LINK = 'https://vtc.riverside.example/admin/enrol-approver#token=abc'

/** Every string drawn under a node, joined: what a person could read there. */
const readable = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map((child) => readable(child)).join('')

type Invite = { link: string; claimCode: string }
type Enrol = jest.Mock<Promise<EnrolResult>, [Invite, string]>
/** A faked setup: what it gives back, or throws. */
const fake = (impl: () => Promise<EnrolResult>): Enrol => jest.fn<Promise<EnrolResult>, [Invite, string]>(impl)

function setUp(enrol: Enrol, extra: { onAddAnother?: () => void; readClipboard?: () => Promise<string> } = {}) {
  const onClose = jest.fn()
  const view = render(
    <BasicAppContext>
      <SetupApprovalsFlow
        identityName={NAMES.identity}
        communityName={NAMES.community}
        enrol={enrol}
        onClose={onClose}
        {...extra}
      />
    </BasicAppContext>
  )
  return { ...view, onClose }
}

/** From Set up 1 to the warnings, with the link and code given. */
function toWarnings(view: ReturnType<typeof render>, code = '7Q4-K2M') {
  fireEvent.press(view.getByTestId(id('SetupIntroContinue')))
  fireEvent.changeText(view.getByTestId(id('SetupInviteLink')), LINK)
  fireEvent.changeText(view.getByTestId(id('SetupInviteClaimCode')), code)
  fireEvent.press(view.getByTestId(id('SetupInviteContinue')))
  expect(view.getByTestId(id('SetupWarnings'))).toBeTruthy()
}

async function setUpApprovals(view: ReturnType<typeof render>) {
  await act(async () => {
    fireEvent.press(view.getByTestId(id('SetupWarningsSetUp')))
  })
}

const refused = (code: string, theirWords?: string, attemptsRemaining?: number): EnrolResult => ({
  kind: 'notAccepted',
  code,
  ...(theirWords ? { theirWords } : {}),
  ...(attemptsRemaining !== undefined ? { attemptsRemaining } : {}),
})

describe('Set up 1 to 5', () => {
  test('the frames in order, the setup asked once with the invite and the Face ID words, then this phone approves', async () => {
    const enrol: Enrol = fake(async () => ({ kind: 'enrolled', approverDid: 'did:key:z6MkNew' }))
    const view = setUp(enrol)
    expect(view.getByText(en('setupStaysTitle'))).toBeTruthy()
    expect(view.getByText(en('setupAfterSetup'))).toBeTruthy()
    // After setup, never before it: a second device is added once this phone approves.
    expect(view.getByText(`${en('setupLostPhone')} ${en('setupAddAnotherLong')}`)).toBeTruthy()
    fireEvent.press(view.getByTestId(id('SetupIntroContinue')))
    expect(view.getByText(en('setupWhoSends'))).toBeTruthy()
    fireEvent.changeText(view.getByTestId(id('SetupInviteLink')), LINK)
    fireEvent.changeText(view.getByTestId(id('SetupInviteClaimCode')), '7Q4-K2M')
    fireEvent.press(view.getByTestId(id('SetupInviteContinue')))
    // The drawn warning words, one string.
    expect(view.getByText(en('setupWarningPasskeys'))).toBeTruthy()
    expect(view.getByText(`${en('setupWarningFaceId')} ${en('setupAddAnotherShort')}`)).toBeTruthy()
    expect(enrol).not.toHaveBeenCalled()
    await setUpApprovals(view)
    expect(enrol).toHaveBeenCalledTimes(1)
    expect(enrol).toHaveBeenCalledWith({ link: LINK, claimCode: '7Q4-K2M' }, en('setupFaceIdReason'))
    expect(view.getByText(en('setupDoneTitle'))).toBeTruthy()
    expect(view.queryByTestId(id('SetupDoneAddAnother'))).toBeNull()
    fireEvent.press(view.getByTestId(id('SetupDoneDone')))
    expect(view.onClose).toHaveBeenCalledWith(true)
  })

  test('while it sets up: the setting-up frame, and its words', async () => {
    let finish: (result: EnrolResult) => void = () => undefined
    const enrol: Enrol = fake(() => new Promise<EnrolResult>((resolve) => (finish = resolve)))
    const view = setUp(enrol)
    toWarnings(view)
    await setUpApprovals(view)
    expect(view.getByTestId(id('SetupWorking'))).toBeTruthy()
    expect(view.getByText(en('setupSettingUpHow'))).toBeTruthy()
    await act(async () => finish({ kind: 'enrolled', approverDid: 'did:key:z6MkNew' }))
    expect(view.getByTestId(id('SetupDone'))).toBeTruthy()
  })

  test('Add another device shows on Set up 5 when there is somewhere to go', async () => {
    const onAddAnother = jest.fn()
    const view = setUp(
      fake(async () => ({ kind: 'enrolled' as const, approverDid: 'did:key:z6MkNew' })),
      { onAddAnother }
    )
    toWarnings(view)
    await setUpApprovals(view)
    fireEvent.press(view.getByTestId(id('SetupDoneAddAnother')))
    expect(onAddAnother).toHaveBeenCalled()
  })

  test('Paste puts the clipboard’s link in, trimmed', async () => {
    const view = setUp(jest.fn(), { readClipboard: async () => `  ${LINK}\n` })
    fireEvent.press(view.getByTestId(id('SetupIntroContinue')))
    await act(async () => {
      fireEvent.press(view.getByTestId(id('SetupInvitePaste')))
    })
    expect(view.getByTestId(id('SetupInviteLink')).props.value).toBe(LINK)
  })

  test('Not now ends it, not set up; Cancel on the warnings goes back to the invite, link and code kept', () => {
    const enrol: Enrol = jest.fn()
    const view = setUp(enrol)
    toWarnings(view)
    fireEvent.press(view.getByTestId(id('SetupWarningsCancel')))
    expect(view.getByTestId(id('SetupInviteLink')).props.value).toBe(LINK)
    expect(view.getByTestId(id('SetupInviteClaimCode')).props.value).toBe('7Q4-K2M')
    fireEvent.press(view.getByTestId(id('SetupInviteBack')))
    fireEvent.press(view.getByTestId(id('SetupIntroNotNow')))
    expect(view.onClose).toHaveBeenCalledWith(false)
    expect(enrol).not.toHaveBeenCalled()
  })
})

describe('the invite step', () => {
  test.each([
    ['no claim code', LINK, '  ', 'setupNoClaimCode'],
    ['no link', '', '7Q4-K2M', 'setupBadLink'],
  ] as const)('CONTROL: %s: its line, no warnings, and nothing is set up', (_name, link, code, key) => {
    const enrol: Enrol = jest.fn()
    const view = setUp(enrol)
    fireEvent.press(view.getByTestId(id('SetupIntroContinue')))
    fireEvent.changeText(view.getByTestId(id('SetupInviteLink')), link)
    fireEvent.changeText(view.getByTestId(id('SetupInviteClaimCode')), code)
    fireEvent.press(view.getByTestId(id('SetupInviteContinue')))
    expect(readable(view.getByTestId(id('SetupInviteLine')))).toBe(en(key))
    expect(view.queryByTestId(id('SetupWarnings'))).toBeNull()
    expect(enrol).not.toHaveBeenCalled()
  })

  test('a wrong claim code: back to the invite, with the tries left and their words; the code is cleared, the link kept', async () => {
    const view = setUp(fake(async () => refused(SETUP_REFUSAL_CODE.codeMismatch, 'claim code mismatch', 2)))
    toWarnings(view)
    await setUpApprovals(view)
    expect(readable(view.getByTestId(id('SetupInviteLine')))).toBe('That claim code is wrong. 2 tries left.')
    expect(view.getByTestId(id('SetupTheirWords'))).toBeTruthy()
    expect(view.getByTestId(id('SetupInviteClaimCode')).props.value).toBe('')
    expect(view.getByTestId(id('SetupInviteLink')).props.value).toBe(LINK)
  })

  test('a link the setup finds is not this community’s: back to the invite with its line, the code kept', async () => {
    const view = setUp(
      fake(async () => {
        throw new NotEnrolled('badLink')
      })
    )
    toWarnings(view)
    await setUpApprovals(view)
    expect(readable(view.getByTestId(id('SetupInviteLine')))).toBe(en('setupBadLink'))
    expect(view.getByTestId(id('SetupInviteClaimCode')).props.value).toBe('7Q4-K2M')
  })

  test('a cancelled Face ID goes back to the warnings, not a refusal', async () => {
    const view = setUp(
      fake(async () => {
        throw new ApproverKeyError('cancelled')
      })
    )
    toWarnings(view)
    await setUpApprovals(view)
    expect(view.getByTestId(id('SetupWarnings'))).toBeTruthy()
    expect(view.queryByTestId(id('SetupResult'))).toBeNull()
  })
})

describe('Not set up', () => {
  test.each([
    [SETUP_REFUSAL_CODE.inviteExpired, en('setupInviteExpired')],
    [SETUP_REFUSAL_CODE.inviteVoided, en('setupInviteVoided')],
    [
      SETUP_REFUSAL_CODE.tooManyApprovers,
      'Five devices already approve for you at Riverside Makers, the most it allows. Remove one on its website, under My passkeys › Approver devices, then try again.',
    ],
    ['auth/step-up/approver/redeem/finish:statementInvalid', "Riverside Makers didn't accept it."],
  ])('%s: the line, their words, and Done only', async (code, line) => {
    const view = setUp(fake(async () => refused(code, 'their own reason')))
    toWarnings(view)
    await setUpApprovals(view)
    expect(readable(view.getByTestId(id('SetupResultTitle')))).toBe(en('setupNotSetUp'))
    expect(readable(view.getByTestId(id('SetupResultLine')))).toBe(line)
    expect(view.getByTestId(id('SetupTheirWords'))).toBeTruthy()
    expect(view.queryByTestId(id('SetupResultStartAgain'))).toBeNull()
    fireEvent.press(view.getByTestId(id('SetupResultDone')))
    expect(view.onClose).toHaveBeenCalledWith(false)
  })

  test.each([
    ['the setup’s own time ran out', () => new NotAllowed('expired')],
    ['the community’s ceremony expired', () => refused(SETUP_REFUSAL_CODE.enrollmentExpired)],
  ])('%s: took too long, and Start again goes back to the invite with the code cleared', async (_name, outcome) => {
    const view = setUp(
      fake(async () => {
        const result = outcome()
        if (result instanceof Error) throw result
        return result
      })
    )
    toWarnings(view)
    await setUpApprovals(view)
    expect(readable(view.getByTestId(id('SetupResultLine')))).toBe(en('setupTookTooLong'))
    fireEvent.press(view.getByTestId(id('SetupResultStartAgain')))
    expect(view.getByTestId(id('SetupInvite'))).toBeTruthy()
    expect(view.getByTestId(id('SetupInviteClaimCode')).props.value).toBe('')
  })

  test('sent with no answer that can be checked: it may have finished, never "not set up"', async () => {
    const view = setUp(fake(async () => ({ kind: 'mayHaveGone' as const })))
    toWarnings(view)
    await setUpApprovals(view)
    expect(readable(view.getByTestId(id('SetupResultTitle')))).toBe(en('setupMayHaveFinished'))
    expect(view.queryByText(en('setupNotSetUp'))).toBeNull()
    expect(view.queryByTestId(id('SetupResultStartAgain'))).toBeNull()
  })

  test('errors the approve flow shares keep its words; one with a next step offers Start again', () => {
    expect(setupResultOfError(new ApproverKeyError('lost'))).toEqual({
      kind: 'notSetUp',
      line: { key: 'refusalKeyLost' },
      startAgain: true,
    })
    expect(setupResultOfError(new NotAllowed('notAvailable'))).toEqual({
      kind: 'notSetUp',
      line: { key: 'refusalIphoneOnly' },
    })
    expect(setupResultOfError(new Error('anything else'))).toEqual({ kind: 'notSetUp', line: { key: 'refusalOther' } })
  })

  test('Set up approvals starts the setup once, however often it is tapped', async () => {
    const enrol: Enrol = fake(() => new Promise<EnrolResult>(() => undefined))
    const view = setUp(enrol)
    toWarnings(view)
    const button = view.getByTestId(id('SetupWarningsSetUp'))
    await act(async () => {
      fireEvent.press(button)
      fireEvent.press(button)
    })
    await waitFor(() => expect(view.getByTestId(id('SetupWorking'))).toBeTruthy())
    expect(enrol).toHaveBeenCalledTimes(1)
  })
})
