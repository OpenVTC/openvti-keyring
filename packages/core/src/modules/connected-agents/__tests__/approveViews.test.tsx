/**
 * Agent connect, the second half of the connect flow as views (plan §6 "Approve", "Done"; canvas frames 5 and 5b):
 * Approve with HCP's checklist on the base path and its face-or-fingerprint check, the wait while the agent enrols,
 * and Done. Views only: the routes and hooks are wired in a later PR.
 */
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { testIdWithKey } from '../../../utils/testable'
import ApproveView, { ApproveViewProps } from '../screens/ApproveView'
import ConnectedView, {
  CONNECT_AVATAR_SIZE,
  CONNECTING_STILL_WAITING_MS,
  ConnectingView,
} from '../screens/ConnectedView'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const id = (key: string) => testIdWithKey(key)
const show = (node: React.ReactElement) => render(<BasicAppContext>{node}</BasicAppContext>)

describe('ApproveView', () => {
  const approve = (over: Partial<ApproveViewProps> = {}) => {
    const props: ApproveViewProps = {
      name: 'Notes helper',
      memoryNames: ['Education', 'Healthcare'],
      purposes: ['personalisation', 'taskExecution'],
      until: '14:30',
      confirm: jest.fn(async () => true),
      onApproved: jest.fn(),
      ...over,
    }
    return { props, tree: show(<ApproveView {...props} />) }
  }
  const press = (tree: ReturnType<typeof show>) => fireEvent.press(tree.getByTestId(id('ConnectApproveButton')))

  it("shows the plan's lines in its order, with no room sentence in P0 and nothing that elects persistence", () => {
    const { tree } = approve()
    const keys = [
      'ApproveTitle',
      'ApproveRunBy',
      'ApproveChat',
      'ApproveMemories',
      'ApprovePurposes',
      'PurposePersonalisation',
      'PurposeTaskExecution',
      'ApproveUntil',
      'ApproveNotSignIn',
      'ApproveOwnTerminal',
    ].map((k) => `ConnectedAgents.${k}`)
    const shown = tree
      .getAllByText(/^ConnectedAgents\./)
      .map((node) => node.props.children as string)
      .filter((text) => keys.includes(text))
    expect(shown).toEqual(keys)
    // Nothing on Approve elects persistence (D42): neither How long nor its "Until you revoke it".
    expect(tree.queryByText('ConnectedAgents.HowLong')).toBeNull()
    expect(tree.queryByText('ConnectedAgents.HowLongUntilRevoked')).toBeNull()
    expect(tree.queryByText(/room/i)).toBeNull()
    expect(tree.queryByText('ConnectedAgents.ApproveNoMemory')).toBeNull()
  })

  it("says it won't be able to use any of your memories, and leaves the purposes out, when no memory was picked", () => {
    const { tree } = approve({ memoryNames: [] })
    expect(tree.getByText('ConnectedAgents.ApproveNoMemory')).toBeTruthy()
    expect(tree.queryByText('ConnectedAgents.ApproveMemories')).toBeNull()
    expect(tree.queryByTestId(id('ConnectApprovePurposes'))).toBeNull()
  })

  it('shows the requester as its claim and the network signal only when known; a different network warns', () => {
    const plain = approve().tree
    expect(plain.queryByTestId(id('ConnectApproveRequester'))).toBeNull()
    expect(plain.queryByTestId(id('ConnectApproveSameNetwork'))).toBeNull()
    expect(plain.queryByTestId(id('ConnectApproveOtherNetwork'))).toBeNull()

    const same = approve({ requester: 'Claude Code on a laptop', sameNetwork: true }).tree
    expect(same.getByText('ConnectedAgents.ApproveRequester')).toBeTruthy()
    expect(same.getByTestId(id('ConnectApproveSameNetwork'))).toBeTruthy()
    expect(same.queryByTestId(id('ConnectApproveOtherNetwork'))).toBeNull()

    const other = approve({ sameNetwork: false }).tree
    expect(other.getByTestId(id('ConnectApproveOtherNetwork')).props.accessibilityLabel).toBe(
      'ConnectedAgents.ApproveOtherNetwork'
    )
    expect(other.queryByTestId(id('ConnectApproveSameNetwork'))).toBeNull()
  })

  it('approves only after the face or fingerprint check passes', async () => {
    const { props, tree } = approve()
    press(tree)
    await waitFor(() => expect(props.onApproved).toHaveBeenCalledTimes(1))
    expect(props.confirm).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the check is declined', async () => false],
    ['the check fails with an error', async () => Promise.reject(new Error('no biometrics'))],
    ['the check answers something other than true', async () => 'confirmed' as unknown as boolean],
  ])('never approves when %s', async (_, confirm) => {
    const { props, tree } = approve({ confirm: jest.fn(confirm) })
    press(tree)
    await waitFor(() => expect(props.confirm).toHaveBeenCalledTimes(1))
    await act(async () => undefined)
    expect(props.onApproved).not.toHaveBeenCalled()
    // And the person can try the check again.
    expect(tree.getByTestId(id('ConnectApproveButton')).props.accessibilityState.disabled).toBe(false)
  })

  it('approves once: after a passed check, Approve is spent', async () => {
    const { props, tree } = approve()
    press(tree)
    await waitFor(() => expect(props.onApproved).toHaveBeenCalledTimes(1))
    expect(tree.getByTestId(id('ConnectApproveButton')).props.accessibilityState.disabled).toBe(true)
    press(tree)
    await act(async () => undefined)
    expect(props.confirm).toHaveBeenCalledTimes(1)
    expect(props.onApproved).toHaveBeenCalledTimes(1)
  })

  it('asks once while a check is open', async () => {
    let answer: (value: boolean) => void = () => undefined
    const confirm = jest.fn(() => new Promise<boolean>((resolve) => (answer = resolve)))
    const { props, tree } = approve({ confirm })
    press(tree)
    press(tree)
    expect(confirm).toHaveBeenCalledTimes(1)
    await act(async () => answer(true))
    expect(props.onApproved).toHaveBeenCalledTimes(1)
  })
})

describe('ConnectingView', () => {
  it('says it is connecting, busy, with nothing to press', () => {
    const tree = show(<ConnectingView name="Notes helper" />)
    const view = tree.getByTestId(id('ConnectConnecting'))
    expect(view.props.accessibilityLabel).toBe('ConnectedAgents.Connecting')
    expect(view.props.accessibilityState).toEqual({ busy: true })
    expect(tree.queryAllByRole('button')).toHaveLength(0)
  })

  // After a minute it says what it waits for; the button is drawn only when the screen gives somewhere to go.
  describe('after a minute', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('adds the line and "Wait in the background", outside the busy step', () => {
      const onWait = jest.fn()
      const tree = show(<ConnectingView name="Notes helper" onWaitInBackground={onWait} />)
      act(() => jest.advanceTimersByTime(CONNECTING_STILL_WAITING_MS - 1))
      expect(tree.queryByTestId(id('ConnectStillWaiting'))).toBeNull()
      act(() => jest.advanceTimersByTime(1))
      const line = tree.getByTestId(id('ConnectStillWaiting'))
      expect(line).toHaveTextContent('ConnectedAgents.ConnectingStillWaiting')
      expect(within(tree.getByTestId(id('ConnectConnecting'))).queryByTestId(id('ConnectStillWaiting'))).toBeNull()
      fireEvent.press(tree.getByTestId(id('ConnectWaitInBackground')))
      expect(onWait).toHaveBeenCalledTimes(1)
    })

    it('on an iPhone, VoiceOver is told the line as it appears (a live region is Android only)', () => {
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
      const os = Platform.OS
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' })
      try {
        // Counted from this tree's mount: an earlier test's tree may still be mounted when the spy is set.
        show(<ConnectingView name="Notes helper" />)
        announce.mockClear()
        act(() => jest.advanceTimersByTime(CONNECTING_STILL_WAITING_MS - 1))
        expect(announce).not.toHaveBeenCalled()
        act(() => jest.advanceTimersByTime(1))
        expect(announce).toHaveBeenCalledWith('ConnectedAgents.ConnectingStillWaiting')
      } finally {
        Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os })
        announce.mockRestore()
      }
    })

    it('CONTROL: with nowhere to go, the line alone and still nothing to press', () => {
      const tree = show(<ConnectingView name="Notes helper" />)
      act(() => jest.advanceTimersByTime(CONNECTING_STILL_WAITING_MS))
      expect(tree.getByTestId(id('ConnectStillWaiting'))).toBeTruthy()
      expect(tree.queryAllByRole('button')).toHaveLength(0)
    })
  })

  // Run 2 on a phone (12-01): the robot read small. It leads the step, at the size the connected step uses too.
  it('draws the robot large, then the words, then the spinner', () => {
    const tree = show(<ConnectingView name="Notes helper" />)
    const avatar = tree.getByTestId(id('AgentAvatar'), { includeHiddenElements: true })
    expect(StyleSheet.flatten(avatar.props.style)).toMatchObject({
      width: CONNECT_AVATAR_SIZE,
      height: CONNECT_AVATAR_SIZE,
    })
    expect(CONNECT_AVATAR_SIZE).toBeGreaterThanOrEqual(120)
    type Node = { type: string; props: { testID?: string }; children: Node[] | null }
    const find = (n: Node): Node | undefined =>
      n.props.testID === id('ConnectConnecting') ? n : (n.children ?? []).map(find).find(Boolean)
    const step = find(tree.toJSON() as unknown as Node)
    expect(step?.children?.map((c) => c.props.testID ?? c.type)).toEqual([
      id('AgentAvatar'),
      'Text',
      'ActivityIndicator',
    ])
  })
})

describe('ConnectedView', () => {
  it('scrolls the robot and its lines above the buttons, so a short phone or a long name does not push them under', () => {
    const tree = show(<ConnectedView name="Notes helper" until="14:30" onSeeDetails={jest.fn()} />)
    const scroll = tree.getByTestId(id('ConnectConnectedScroll'))
    expect(scroll.type).toBe('RCTScrollView')
    expect(scroll).toHaveTextContent(/ConnectedAgents\.ConnectedUntilSentence/)
    // The button stays outside the scroll, pinned at the bottom.
    expect(within(scroll).queryByTestId(id('ConnectSeeDetails'))).toBeNull()
    expect(tree.getByTestId(id('ConnectSeeDetails'))).toBeTruthy()
  })

  it("draws the robot at the connecting step's size, so it does not jump when the agent connects", () => {
    const tree = show(<ConnectedView name="Notes helper" until="14:30" onSeeDetails={jest.fn()} />)
    expect(
      StyleSheet.flatten(tree.getByTestId(id('AgentAvatar'), { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      width: CONNECT_AVATAR_SIZE,
    })
  })

  it('says the agent is connected until when, with the mark, and offers "See details" until the chat exists', () => {
    const onSeeDetails = jest.fn()
    const tree = show(<ConnectedView name="Notes helper" until="14:30" onSeeDetails={onSeeDetails} />)
    expect(tree.getByText('ConnectedAgents.IsConnected')).toBeTruthy()
    expect(tree.getByText('Rooms.AgentBadge')).toBeTruthy()
    expect(tree.getByText('ConnectedAgents.ConnectedUntilSentence')).toBeTruthy()
    expect(tree.queryByTestId(id('ConnectOpenChat'))).toBeNull()
    fireEvent.press(tree.getByTestId(id('ConnectSeeDetails')))
    expect(onSeeDetails).toHaveBeenCalledTimes(1)
    // "Keep it connected" is not offered until step 7.28 passes it in.
    expect(tree.queryByTestId(id('ConnectKeepConnected'))).toBeNull()
  })

  it('offers "Open chat" in place of "See details" once there is a chat, and "Keep it connected" when offered', () => {
    const onOpenChat = jest.fn()
    const onKeepConnected = jest.fn()
    const tree = show(
      <ConnectedView
        name="Notes helper"
        until="14:30"
        onOpenChat={onOpenChat}
        onSeeDetails={jest.fn()}
        onKeepConnected={onKeepConnected}
      />
    )
    expect(tree.queryByTestId(id('ConnectSeeDetails'))).toBeNull()
    fireEvent.press(tree.getByTestId(id('ConnectOpenChat')))
    fireEvent.press(tree.getByTestId(id('ConnectKeepConnected')))
    expect(onOpenChat).toHaveBeenCalledTimes(1)
    expect(onKeepConnected).toHaveBeenCalledTimes(1)
  })
  // A site's Done (12-06): on a phone the robot there read as "an AI agent connected"; a connection known to be a site
  // (`kind: 'site'`) draws the globe and "Website", as its details page does.
  const HIDDEN = { includeHiddenElements: true }
  it.each([
    ["kind 'site'", { kind: 'site' as const }],
    ["kind 'site', showAgentTag false", { kind: 'site' as const, showAgentTag: false }],
  ])('a site (%s) shows the globe and "Website", never the robot or "AI agent"', (_, over) => {
    const tree = show(<ConnectedView name="Lincoln High School" onSeeDetails={jest.fn()} {...over} />)
    expect(StyleSheet.flatten(tree.getByTestId(id('SiteAvatar'), HIDDEN).props.style)).toMatchObject({
      width: CONNECT_AVATAR_SIZE,
    })
    expect(within(tree.getByTestId(id('SiteTag'))).getByText('SignIn.Website')).toBeTruthy()
    expect(tree.queryByTestId(id('AgentAvatar'), HIDDEN)).toBeNull()
    expect(tree.queryByTestId(id('AgentTag'))).toBeNull()
    expect(tree.queryByText('Rooms.AgentBadge')).toBeNull()
  })

  // control: an agent, by default or named, still draws the robot and "AI agent", and no globe.
  it.each([
    ['default', {}],
    ["kind 'agent'", { kind: 'agent' as const }],
  ])('control: an agent (%s) still shows the robot and "AI agent", no globe', (_, over) => {
    const tree = show(<ConnectedView name="Notes helper" until="14:30" onSeeDetails={jest.fn()} {...over} />)
    expect(tree.getByTestId(id('AgentAvatar'), HIDDEN)).toBeTruthy()
    expect(tree.getByTestId(id('AgentTag'))).toBeTruthy()
    expect(tree.queryByTestId(id('SiteAvatar'), HIDDEN)).toBeNull()
    expect(tree.queryByTestId(id('SiteTag'))).toBeNull()
  })

  // control: `showAgentTag` false with no `kind` (a memory reader not known to be a site) or `kind: 'agent'` is the robot
  // with no mark, as the memory-access Done drew before: a reader is never shown as a website unless known to be one.
  it.each([
    ['showAgentTag false, no kind', { showAgentTag: false }],
    ["kind 'agent', showAgentTag false", { kind: 'agent' as const, showAgentTag: false }],
  ])('control: %s keeps the robot and draws no mark', (_, over) => {
    const tree = show(<ConnectedView name="Notes helper" onSeeDetails={jest.fn()} {...over} />)
    expect(tree.getByTestId(id('AgentAvatar'), HIDDEN)).toBeTruthy()
    expect(tree.queryByTestId(id('AgentTag'))).toBeNull()
    expect(tree.queryByTestId(id('SiteAvatar'), HIDDEN)).toBeNull()
    expect(tree.queryByTestId(id('SiteTag'))).toBeNull()
  })
})
