/**
 * Add another device (vtcApprover/screens/AddApproverDevice), with the phone's reads and answers faked and the camera
 * replaced: which screen shows, that a code is checked on the phone before anything is read, that a good one is read
 * once and put to the person, and where each answer leads. Nothing here signs or sends.
 */
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import React from 'react'
import { Pressable } from 'react-native'
import type { ReactTestInstance } from 'react-test-renderer'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { testIdWithKey } from '../../../utils/testable'
import type { PersonaSignInIdentity } from '../module/signInSteps'
import type { ApproverList } from '../vtcApprover/approverStatus'
import { StepUpRefused, type ShownStepUp } from '../vtcApprover/shownStepUp'
import type { StepUpHandoff } from '../vtcApprover/stepUpLink'
import AddApproverDevice, { type AddDeviceDeps } from '../vtcApprover/screens/AddApproverDevice'
import { ApprovalsOnPhoneFor, type ApprovalsOnPhoneDeps } from '../vtcApprover/screens/ApprovalsOnPhone'
import { approvalText, WEBSITE_APPROVER_DEVICES_PAGE } from '../vtcApprover/screens/copy'
import type { ApprovalResult } from '../vtcApprover/screens/resultOf'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const id = (key: string) => testIdWithKey(key)
const NAMES = { identity: 'Ada (Riverside)', community: 'Riverside Makers' }
const en = (key: Parameters<typeof approvalText>[0], params?: Record<string, string>) =>
  approvalText(key, 'en', { ...NAMES, ...params })
const readable = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map((child) => readable(child)).join('')

const NOW = Date.parse('2026-12-30T18:00:00Z')
const VTC = 'did:webvh:QmC:riverside.example'
const HANDLE = 'Hk2pQ9xV4mT7rW1sZ8yN3A'
const code = (changes: Record<string, string> = {}) => {
  const parts = { _from: VTC, _id: HANDLE, _exp: String(NOW / 1000 + 240), _type: '/vti/flow/step-up/0.1', ...changes }
  return `https://link.trustoverip.org/t#${Object.entries(parts)
    .map(([name, value]) => `${name}=${value}`)
    .join('&')}`
}
// The screen only reads these from a step-up; the real ones come from checkShownStepUp, which the flow test covers.
const SHOWN = {
  communityDid: VTC,
  subject: 'did:webvh:QmA:wallet.example:ada',
  reason: 'Add this browser as an approver device',
  operation: {
    type: 'https://trusttasks.org/spec/auth/step-up/approver/enroll/0.2',
    payload: { approverDid: 'did:key:z6MkPlugin', label: 'Work laptop' },
  },
  expiresAt: NOW + 240_000,
} as unknown as ShownStepUp

function fakes() {
  return {
    readHandoff: jest.fn<Promise<ShownStepUp>, [StepUpHandoff]>(async () => SHOWN),
    approve: jest.fn<Promise<ApprovalResult>, [ShownStepUp, string]>(async () => ({ kind: 'approved' })),
    decline: jest.fn<Promise<ApprovalResult>, [ShownStepUp]>(async () => ({ kind: 'declined' })),
  }
}

/** A camera that is a button: pressing it scans `scanned`. */
let scanned = code()
const camera = (onLink: (link: string) => void) => (
  <Pressable testID={testIdWithKey('FakeCamera')} onPress={() => onLink(scanned)} />
)

function show(deps: AddDeviceDeps, devices = 1, readClipboard?: () => Promise<string>) {
  const onDone = jest.fn()
  const view = render(
    <BasicAppContext>
      <AddApproverDevice
        communityDid={VTC}
        identityName={NAMES.identity}
        communityName={NAMES.community}
        devices={devices}
        deps={deps}
        onDone={onDone}
        camera={camera}
        readClipboard={readClipboard}
        clock={() => NOW}
      />
    </BasicAppContext>
  )
  return { ...view, onDone }
}

const toScan = (view: ReturnType<typeof render>) => {
  fireEvent.press(view.getByTestId(id('AddDevicePlugin')))
  fireEvent.press(view.getByTestId(id('AddDevicePluginScan')))
}
const scan = async (view: ReturnType<typeof render>, text: string) => {
  scanned = text
  await act(async () => {
    fireEvent.press(view.getByTestId(id('FakeCamera')))
  })
}

beforeEach(() => {
  scanned = code()
})

describe('choosing', () => {
  test('the person’s own devices, never another person’s, up to five', () => {
    const view = show(fakes())
    expect(view.getByText(en('addAnotherNotAPerson'))).toBeTruthy()
    expect(view.getByText(en('devicesUpToFive'))).toBeTruthy()
    expect(view.getByTestId(id('AddDevicePlugin'))).toBeTruthy()
    expect(view.getByTestId(id('AddDevicePhone'))).toBeTruthy()
  })

  test('five already: why, and no way on', () => {
    const view = show(fakes(), 5)
    expect(view.getByTestId(id('AddDeviceFull'))).toBeTruthy()
    expect(view.queryByTestId(id('AddDevicePlugin'))).toBeNull()
    expect(view.queryByTestId(id('AddDevicePhone'))).toBeNull()
  })

  test('another phone: its three steps, by a new invite, and nothing read or sent here', () => {
    const deps = fakes()
    const view = show(deps)
    fireEvent.press(view.getByTestId(id('AddDevicePhone')))
    expect(view.getByText(en('phoneStepInvite'))).toBeTruthy()
    expect(view.getByText(en('phoneStepSetUp'))).toBeTruthy()
    fireEvent.press(view.getByTestId(id('AddDevicePhoneDone')))
    expect(view.onDone).toHaveBeenCalled()
    expect(deps.readHandoff).not.toHaveBeenCalled()
  })

  test('the browser plugin: its three steps, naming the website’s page', () => {
    const view = show(fakes())
    fireEvent.press(view.getByTestId(id('AddDevicePlugin')))
    expect(view.getByText(en('pluginStepSignIn'))).toBeTruthy()
    expect(view.getByText(`Go to ${WEBSITE_APPROVER_DEVICES_PAGE}, and add this browser.`)).toBeTruthy()
    expect(view.getByText(en('pluginStepScan'))).toBeTruthy()
  })
})

describe('the step-up code', () => {
  test('scanned: read once, at the version it names, then put to the person', async () => {
    const deps = fakes()
    const view = show(deps)
    toScan(view)
    await scan(view, code())
    expect(deps.readHandoff).toHaveBeenCalledTimes(1)
    expect(deps.readHandoff).toHaveBeenCalledWith({
      communityDid: VTC,
      handle: HANDLE,
      expiresAt: NOW + 240_000,
      showType: 'https://trusttasks.org/spec/auth/step-up/requests/show/0.1',
    })
    await waitFor(() => expect(view.getByTestId(id('ApproveRequest'))).toBeTruthy())
    expect(readable(view.getByTestId(id('ApprovalSentence')))).toBe('Add a device that approves for Ada (Riverside).')
  })

  test('pasted works the same way', async () => {
    const deps = fakes()
    const view = show(deps, 1, async () => `  ${code()}\n`)
    toScan(view)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('AddDeviceScanPaste')))
    })
    expect(deps.readHandoff).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['not a step-up code', 'https://example.com/whatever', 'scanNotStepUp'],
    ['another community’s code', code({ _from: 'did:webvh:QmO:other.example' }), 'scanNotStepUp'],
    ['a flow version the phone does not know', code({ _type: '/vti/flow/step-up/0.2' }), 'scanNotStepUp'],
    ['a code that expired', code({ _exp: String(NOW / 1000 - 120) }), 'refusalExpired'],
  ] as const)('CONTROL: %s: said on the scan screen, and nothing read', async (_name, text, line) => {
    const deps = fakes()
    const view = show(deps)
    toScan(view)
    await scan(view, text)
    expect(readable(view.getByTestId(id('AddDeviceScanLine')))).toBe(en(line))
    expect(deps.readHandoff).not.toHaveBeenCalled()
  })

  test('the community refuses the code: not approved, with its words', async () => {
    const deps = fakes()
    deps.readHandoff.mockRejectedValueOnce(new StepUpRefused('expired'))
    const view = show(deps)
    toScan(view)
    await scan(view, code())
    await waitFor(() => expect(view.getByTestId(id('ApprovalResult'))).toBeTruthy())
    expect(view.getByText(en('refusalExpired'))).toBeTruthy()
    expect(deps.approve).not.toHaveBeenCalled()
  })

  test('a read that failed after sending is never "may have gone through": nothing was approved', async () => {
    const deps = fakes()
    const { OutcomeUnknown } = jest.requireActual('../vtcApprover/communityPost')
    deps.readHandoff.mockRejectedValueOnce(new OutcomeUnknown(new Error('timeout')))
    const view = show(deps)
    toScan(view)
    await scan(view, code())
    await waitFor(() => expect(view.getByTestId(id('ApprovalResult'))).toBeTruthy())
    expect(view.queryByText(en('resultMayHaveGone'))).toBeNull()
    expect(view.getByText(en('refusalOther'))).toBeTruthy()
  })
})

describe('answering', () => {
  const toRequest = async (deps: ReturnType<typeof fakes>) => {
    const view = show(deps)
    toScan(view)
    await scan(view, code())
    await waitFor(() => expect(view.getByTestId(id('ApproveRequest'))).toBeTruthy())
    return view
  }

  test('Approve: the community got the yes, and back to the website to finish', async () => {
    const deps = fakes()
    const view = await toRequest(deps)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('ApprovalApprove')))
    })
    expect(deps.approve).toHaveBeenCalledWith(SHOWN, en('approveTitle'))
    expect(view.getByText(en('resultApproved'))).toBeTruthy()
    expect(readable(view.getByTestId(id('ApprovalResultNote')))).toBe(en('pluginGoBack'))
  })

  test('Decline: said, and no note to go on', async () => {
    const deps = fakes()
    const view = await toRequest(deps)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('ApprovalDecline')))
    })
    expect(deps.decline).toHaveBeenCalledWith(SHOWN)
    expect(view.getByText(en('resultDeclined'))).toBeTruthy()
    expect(view.queryByTestId(id('ApprovalResultNote'))).toBeNull()
  })

  test('a cancelled Face ID goes back to the request, not a result', async () => {
    const deps = fakes()
    deps.approve.mockResolvedValueOnce({ kind: 'cancelled' })
    const view = await toRequest(deps)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('ApprovalApprove')))
    })
    expect(view.getByTestId(id('ApproveRequest'))).toBeTruthy()
    expect(view.queryByTestId(id('ApprovalResult'))).toBeNull()
  })
})

describe('from Approvals on this phone', () => {
  const ADA: PersonaSignInIdentity = {
    vtaDid: 'did:webvh:QmV:vta.example',
    agentName: 'Personal',
    current: true,
    did: 'did:webvh:QmA:wallet.example:ada',
    contextId: 'ctx',
    label: NAMES.identity,
    source: 'thisPhone',
  }

  test('Add another device opens it, as this identity, and Done reads the list again', async () => {
    const add = fakes()
    const read = jest.fn<Promise<ApproverList>, [PersonaSignInIdentity]>(async () => ({
      approves: true,
      checked: true,
      approvers: [{ approverDid: 'did:key:z6MkPhone', thisPhone: true }],
    }))
    const addDevice = jest.fn((_identity: PersonaSignInIdentity) => add)
    const deps: ApprovalsOnPhoneDeps = {
      enabled: () => true,
      available: () => true,
      findIdentity: async () => ADA,
      read,
      enrol: jest.fn(),
      addDevice,
    }
    const view = render(
      <BasicAppContext>
        <ApprovalsOnPhoneFor communityDid={VTC} communityName={NAMES.community} deps={deps} />
      </BasicAppContext>
    )
    await waitFor(() => expect(view.getByTestId(id('ApprovalsAddAnother'))).toBeTruthy())
    fireEvent.press(view.getByTestId(id('ApprovalsAddAnother')))
    expect(view.getByTestId(id('AddDevice'))).toBeTruthy()
    expect(addDevice).toHaveBeenCalledWith(ADA)
    await act(async () => {
      fireEvent.press(view.getByTestId(id('AddDeviceBack')))
    })
    expect(read).toHaveBeenCalledTimes(2)
    expect(view.getByTestId(id('ApprovalsOnPhone'))).toBeTruthy()
  })
})
