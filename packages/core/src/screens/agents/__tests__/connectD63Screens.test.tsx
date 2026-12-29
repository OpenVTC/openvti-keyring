/**
 * D63 pairing's screens behind its switch (the screens brief of 2026-12-02, frames D1 to D12; bam-5 R4, R10), in the
 * app's own English: the wait for the terminal, the six-digit number, Approve's names line, and each end's own line.
 * With the switch off and on a 0.1 code, the base pairing's screens are unchanged.
 */
import { NavigationContainer } from '@react-navigation/native'
import { createStackNavigator } from '@react-navigation/stack'
import { act, fireEvent, render } from '@testing-library/react-native'
import i18next from 'i18next'
import React from 'react'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import en from '../../../localization/en/en.json'
import type { PickerMemory } from '../../../modules/connected-agents/types'
import { type MyAgentStackParams, Screens } from '../../../types/navigators'
import { setAgentConnectEnabled } from '../../../modules/connected-agents/agentConnectFlag'
import { setD63PairingEnabled } from '../../../modules/connected-agents/d63Flag'
import { pairingLinkFromTrigger } from '../../../modules/connected-agents/pairing'
import { AGENT_CONNECT_FLOW, readTrigger, type TriggerAccept } from '../../../modules/trust-tasks/module/triggerLink'
import { didFingerprint } from '../../../modules/connected-agents/pairClaim/fingerprint'
import ConnectFailureView from '../../../modules/connected-agents/screens/ConnectFailureView'
import { testIdWithKey } from '../../../utils/testable'
import ConnectAgentScreen, { refusedScanEnd } from '../ConnectAgentScreen'

const i18n = i18next.createInstance()
const mockT = (key: string, options?: Record<string, unknown>) => String(i18n.t(key, options))
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: mockT, i18n: { language: 'en', t: mockT } }),
}))
jest.unmock('@react-navigation/native')
jest.unmock('@react-navigation/core')
jest.mock('@bifold/credo-tsp-adapter', () => ({}))
jest.mock('../../../components/misc/ScanCamera', () => ({ __esModule: true, default: () => null }))
jest.mock('react-native-permissions', () => ({
  PERMISSIONS: { IOS: { CAMERA: 'camera' }, ANDROID: { CAMERA: 'camera' } },
  RESULTS: { GRANTED: 'granted' },
  request: jest.fn(async () => 'denied'),
}))
jest.mock('../../../modules/trust-tasks/module/ownerConfirm', () => ({
  confirmOwner: jest.fn(async () => ({ ok: false, reason: 'cancelled' })),
  ownerLockKind: jest.fn(async () => 'faceId'),
}))
jest.mock('../../../modules/connected-agents/usePersonaNames', () => ({
  usePersonaNames: () => ({
    ready: true,
    failed: false,
    displaysOf: () => [],
    displayOf: () => undefined,
    vtaOf: () => undefined,
    refresh: () => undefined,
  }),
}))
jest.mock('../../../modules/connected-agents/chat/useAgentChat', () => ({
  ...jest.requireActual('../../../modules/connected-agents/chat/useAgentChat'),
  useAgentChatService: () => undefined,
}))

// The pairing at Approve, and the memories as the picker's listing reads them from the VTA: set by each test.
const mockState: { pairing: object; memories: PickerMemory[] } = { pairing: {}, memories: [] }
const mockRerenders = new Set<() => void>()
const mockPairing = () => ({
  state: mockState.pairing,
  start: async () => mockState.pairing,
  scan: async () => mockState.pairing,
  enterNumber: async () => ({ sent: true }),
  approve: async () => mockState.pairing,
  cancel: async () => mockState.pairing,
})
/** The pairing moves on: every screen reading it renders again. */
const moveTo = (pairing: object) =>
  act(() => {
    mockState.pairing = pairing
    mockRerenders.forEach((rerender) => rerender())
  })
jest.mock('../../../modules/connected-agents/ConnectedAgentsProvider', () => ({
  ...jest.requireActual('../../../modules/connected-agents/ConnectedAgentsProvider'),
  // Re-renders when a test moves the pairing on, as the real hook does on each transition.
  useAgentPairing: () => {
    const { useEffect, useReducer } = jest.requireActual('react')
    const [, rerender] = useReducer((n: number) => n + 1, 0)
    useEffect(() => {
      mockRerenders.add(rerender)
      return () => void mockRerenders.delete(rerender)
    }, [])
    return mockPairing()
  },
  useConnectGuard: () => 'ok',
  useKeepConnectedOffered: () => false,
  useMemories: () => ({
    memories: mockState.memories,
    loading: false,
    failed: false,
    refresh: async () => undefined,
    create: async () => ({ ok: false, code: 'failed' }),
  }),
  usePersonaList: () => ({ personas: [], loading: false, failed: false, refresh: async () => undefined }),
  useConnectedAgentsServices: () => ({ listConnections: async () => [], clock: () => Date.now() }),
}))

beforeAll(async () => {
  await i18n.init({ lng: 'en', fallbackLng: false, resources: { en: { translation: en } } })
})

const K_T = 'did:key:z6MkvqZfFzjjGUqJUmvqQ1UPvdrAayc3xtWAmTmvbV6TdRtm'
const GRANTER = 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK'
const choice = { name: 'Notes helper', ownerPersonaDid: 'did:web:brook', memoryContexts: [], purposes: [] }
const d63 = { kind: 'd63', agentDid: K_T, requestId: 'req-1', exp: 0, mediatorHost: 'mb.example' }
const fallback = { kind: 'fallback', agentDid: K_T, requestId: 'req-1', exp: 0 }
const pending = (link: object) => ({
  choice,
  link,
  vtaDid: 'did:web:vta',
  requestId: 'req-1',
  deadline: Date.now() + 60_000,
})

const Stack = createStackNavigator<MyAgentStackParams>()
const show = () =>
  render(
    <BasicAppContext>
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name={Screens.ConnectAgent} component={ConnectAgentScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </BasicAppContext>
  )

afterEach(() => setD63PairingEnabled(false))

describe('D63 pairing, step by step', () => {
  it('D3: "Waiting for your computer.", with nothing to press', () => {
    mockState.pairing = { phase: 'awaitingTerminal', ...pending(d63) }
    const view = show()
    expect(view.getByLabelText('Waiting for your computer.')).toBeTruthy()
    expect(view.queryByText('Cancel')).toBeNull()
    expect(view.queryByText('Continue')).toBeNull()
  })

  it('D4: six cells and the six-digit body', () => {
    mockState.pairing = { phase: 'awaitingNumber', ...pending(d63) }
    const view = show()
    expect(view.getByText('Enter the number shown on your computer')).toBeTruthy()
    expect(view.getByText('Type the six digits your computer shows. You get one try.')).toBeTruthy()
    expect(view.getAllByTestId(testIdWithKey('ConnectNumberCell'), { includeHiddenElements: true })).toHaveLength(6)
    // The field, for a screen reader: the count, and the words above it again (the body, then the own-name line).
    const field = view.getByTestId(testIdWithKey('ConnectNumberField'))
    expect(field.props.accessibilityValue).toEqual({ text: '0 of 6 digits' })
    expect(field.props.accessibilityLabel).toBe('Number shown on your computer')
    expect(field.props.accessibilityHint).toMatch(/^Type the six digits your computer shows\. You get one try\. \S/)
    expect(field.props.maxLength).toBeUndefined()
  })

  it('CONTROL: the base pairing keeps its two cells and its words', () => {
    mockState.pairing = {
      phase: 'awaitingNumber',
      ...pending({ kind: 'oob', vtaDid: 'did:web:vta', requestId: 'req-1', exp: 0 }),
    }
    const view = show()
    expect(view.getByText('Type the two digits your terminal shows. You get one try.')).toBeTruthy()
    expect(view.getAllByTestId(testIdWithKey('ConnectNumberCell'), { includeHiddenElements: true })).toHaveLength(2)
    const field = view.getByTestId(testIdWithKey('ConnectNumberField'))
    expect(field.props.accessibilityValue).toEqual({ text: '0 of 2 digits' })
    expect(field.props.accessibilityHint).toBe('Type the two digits your terminal shows. You get one try.')
    // The base pairing keeps its own words.
    expect(view.getByText('Enter the number from your terminal')).toBeTruthy()
    expect(field.props.accessibilityLabel).toBe('Number from your terminal')
  })

  it("D5: Approve with the VTA's host and the granter's fingerprint, as the terminal prints them", () => {
    const granter = didFingerprint(GRANTER)
    mockState.pairing = {
      phase: 'awaitingApproval',
      ...pending(d63),
      subject: K_T,
      names: { vta: 'vta.example.org', granter },
    }
    const view = show()
    expect(
      view.getByText(`Check that your computer shows the same: VTA vta.example.org, approved by ${granter}.`)
    ).toBeTruthy()
    // No "Run by you" row on D63 (the phone can't know it), and the warning in D63's words.
    expect(view.queryByText('Run by you, from your own terminal.')).toBeNull()
    expect(
      view.getByText('Only continue if you created this code yourself, on your own computer, just now.')
    ).toBeTruthy()
    expect(view.queryByText('Only continue if you ran the command in your own terminal just now.')).toBeNull()
    // The check line is drawn with a laptop, not a terminal.
    expect(view.UNSAFE_queryAllByProps({ name: 'laptop' }).length).toBeGreaterThan(0)
    expect(view.UNSAFE_queryAllByProps({ name: 'console' })).toHaveLength(0)
  })

  it("CONTROL: the fallback's Approve has no names line", () => {
    mockState.pairing = { phase: 'awaitingApproval', ...pending(fallback), subject: K_T }
    const view = show()
    expect(view.getByText('Connect "Notes helper"?')).toBeTruthy()
    expect(view.queryByText(/shows the same: VTA/)).toBeNull()
    // The base pairing keeps its "Run by you" row and its own warning.
    expect(view.getByText('Run by you, from your own terminal.')).toBeTruthy()
    expect(view.getByText('Only continue if you ran the command in your own terminal just now.')).toBeTruthy()
    expect(view.UNSAFE_queryAllByProps({ name: 'console' }).length).toBeGreaterThan(0)
    expect(view.UNSAFE_queryAllByProps({ name: 'laptop' })).toHaveLength(0)
  })

  it.each([
    ['terminal-unreachable', "Couldn't reach your computer. Get a new code there and scan it."],
    ['too-late', 'It took too long, so nothing was connected. Get a new code on your computer.'],
    ['pin-mismatch', 'This agent is already connected to another VTA or administrator. Check your computer.'],
    ['could-not-pair', 'Something went wrong. Nothing was connected.'],
    // CONTROL: an end shared with the base pairing, with no D63 code seen, keeps the base words.
    ['spent', 'This code was already used. Run the command again.'],
  ])('D7 to D12: %s says its own line, with Close and no Try again', (reason, line) => {
    mockState.pairing = { phase: 'failed', reason }
    const view = show()
    expect(view.getByText(line)).toBeTruthy()
    expect(view.getByText('Close')).toBeTruthy()
    expect(view.queryByText('Try again')).toBeNull()
  })

  it('a wrong number keeps all six typed cells under its line', () => {
    mockState.pairing = { phase: 'awaitingNumber', ...pending(d63) }
    const view = show()
    fireEvent.changeText(view.getByTestId(testIdWithKey('ConnectNumberField')), '004217')
    fireEvent.press(view.getByTestId(testIdWithKey('ConnectNumberContinue')))
    moveTo({ phase: 'failed', reason: 'wrong-number' })
    expect(view.getByText("That isn't the number shown on your computer. Nothing was connected.")).toBeTruthy()
    expect(view.getAllByTestId(testIdWithKey('ConnectNumberCell'), { includeHiddenElements: true })).toHaveLength(6)
    expect(view.getByText('7', { includeHiddenElements: true })).toBeTruthy()
  })
})

describe("ends shared with the base pairing, after a D63 code: D63's words", () => {
  it.each([
    [{ phase: 'failed', reason: 'spent' }, 'This code was already used. Get a new one on your computer.'],
    [{ phase: 'expired' }, 'This code has expired. Get a new one on your computer.'],
  ])('%o', (end, line) => {
    mockState.pairing = { phase: 'awaitingNumber', ...pending(d63) }
    const view = show()
    moveTo(end)
    expect(view.getByText(line)).toBeTruthy()
    expect(view.queryByText(/Run the command again/)).toBeNull()
  })

  it('CONTROL: after a base code, the base words', () => {
    mockState.pairing = { phase: 'awaitingNumber', ...pending(fallback) }
    const view = show()
    moveTo({ phase: 'expired' })
    expect(view.getByText('This code has expired. Run the command again.')).toBeTruthy()
  })
})

describe('the scan step says "your computer" and where the code comes from, with the switch on', () => {
  it('switch on: its title and the line under it', () => {
    setD63PairingEnabled(true)
    mockState.pairing = { phase: 'awaitingScan', choice }
    const view = show()
    expect(view.getByText('Scan the code shown on your computer')).toBeTruthy()
    expect(view.getByTestId(testIdWithKey('ConnectScanWhereCode'))).toBeTruthy()
    expect(
      view.getByText(/^On the computer where your agent runs, start connecting it to .+\. The code appears there\.$/)
    ).toBeTruthy()
  })

  it('CONTROL: switch off, the base title and no line', () => {
    setD63PairingEnabled(false)
    mockState.pairing = { phase: 'awaitingScan', choice }
    const view = show()
    expect(view.getByText('Scan the code in your terminal')).toBeTruthy()
    expect(view.queryByTestId(testIdWithKey('ConnectScanWhereCode'))).toBeNull()
  })

  it("a code version the phone doesn't read: D63's line with the switch on, the base one with it off", () => {
    const line = (d63: boolean) =>
      render(
        <BasicAppContext>
          <ConnectFailureView end="unsupported" d63={d63} onClose={() => undefined} />
        </BasicAppContext>
      )
    expect(
      line(true).getByText(
        /^This version of .+ can't read this code\. Update .+, then get a new code on your computer\.$/
      )
    ).toBeTruthy()
    expect(line(false).getByText(/^This version of .+ and the plugin can't connect yet\./)).toBeTruthy()
  })
})

describe('D1 and D2: with the switch on, the scan step has no Share row', () => {
  it('switch on: no command row', () => {
    setD63PairingEnabled(true)
    mockState.pairing = { phase: 'awaitingScan', choice }
    const view = show()
    expect(view.queryByTestId(testIdWithKey('PairCommandRow'))).toBeNull()
  })

  it('CONTROL: switch off, the row is there as before', () => {
    setD63PairingEnabled(false)
    mockState.pairing = { phase: 'awaitingScan', choice }
    const view = show()
    expect(view.getByTestId(testIdWithKey('PairCommandRow'))).toBeTruthy()
  })
})

describe("a code whose mediator this phone can't use (bam-5 R10, R4): its own line, and nothing is sent", () => {
  it.each([
    ['unknown-mediator', 'mediator-unknown'],
    ['bad-mediator', 'code-unreadable'],
    ['missing-mediator', 'code-unreadable'],
    ['expired', 'expired'],
    ['not-agent-connect', 'not-a-pairing-code'],
  ])('a link refused for %s ends as %s', (reason, end) => {
    expect(refusedScanEnd(reason)).toBe(end)
  })

  it.each([
    ['mediator-unknown', /^This code uses a mediator your .+ doesn't know\. Update .+\.$/],
    ['code-unreadable', /^This code can't be read\.$/],
    ['mediator-refused', /^This mediator doesn't let .+ connect\.$/],
  ] as const)('%s', (end, line) => {
    const view = render(
      <BasicAppContext>
        <ConnectFailureView end={end} onClose={() => undefined} />
      </BasicAppContext>
    )
    expect(view.getByText(line)).toBeTruthy()
    expect(view.queryByText(/{{appName}}/)).toBeNull()
  })
})

describe("bam-5 R10: the agent's own name, on the number step and on Approve, never as checked", () => {
  const NOW = 1791460800
  /** A D63 code read as the scanner reads it, with `_n` as given (already encoded). */
  const scanned = (n?: string) => {
    setAgentConnectEnabled(true)
    setD63PairingEnabled(true)
    const text = [
      `https://link.trustoverip.org/t#_from=${K_T}`,
      '_id=Q7m2X9k4Lr8Vd1nT3pW6sA',
      `_exp=${NOW + 120}`,
      `_type=${AGENT_CONNECT_FLOW}/0.2`,
      '_m=mb.example',
      ...(n === undefined ? [] : [`_n=${n}`]),
    ].join('&')
    const read = readTrigger(text, { now: NOW }) as TriggerAccept
    expect(read.outcome).toBe('accept')
    const link = pairingLinkFromTrigger(read)
    expect(link?.kind).toBe('d63')
    return link as object
  }
  const onNumber = (link: object) => {
    mockState.pairing = { phase: 'awaitingNumber', ...pending(link) }
    return show()
  }
  const onApprove = (link: object) => {
    mockState.pairing = {
      phase: 'awaitingApproval',
      ...pending(link),
      subject: K_T,
      names: { vta: 'vta.example.org', granter: 'k3f9a-2pq7d' },
    }
    return show()
  }

  it('present: "It calls itself" its name, on both screens', () => {
    const link = scanned(encodeURIComponent('Notes helper'))
    expect(onNumber(link).getByText('It calls itself "Notes helper".')).toBeTruthy()
    expect(onApprove(link).getByText('It calls itself "Notes helper".')).toBeTruthy()
  })

  it('absent: "An agent", on both screens', () => {
    const link = scanned()
    expect(onNumber(link).getByText('An agent, with no name of its own.')).toBeTruthy()
    expect(onApprove(link).getByText('An agent, with no name of its own.')).toBeTruthy()
  })

  it('too long: cut to 20 characters', () => {
    // 26 characters, within the code's 251 bytes (bam-4 finding 3), past the 20 the phone shows.
    const long = 'NotesHelperForTheWholeTeam'
    const view = onNumber(scanned(long))
    const line = view.getByText(/^It calls itself "/)
    const name = /"(.*)"/.exec(String(line.props.children))?.[1] ?? ''
    expect([...name].length).toBeLessThanOrEqual(20)
    expect(name.length).toBeGreaterThan(0)
    expect(long.startsWith(name.replace(/…$/, ''))).toBe(true)
  })

  it('with control characters: they are dropped, never drawn', () => {
    const view = onNumber(scanned(`Notes${encodeURIComponent('\u0007\u001b')}helper`))
    const line = view.getByText(/^It calls itself "/)
    const drawn = String(line.props.children)
    expect([...drawn].filter((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)).toEqual([])
    expect(String(line.props.children)).toMatch(/Notes.*helper/)
  })

  it('CONTROL: a 0.1 code names nothing: no own-name line on either screen', () => {
    expect(onNumber(fallback).queryByText(/It calls itself|with no name of its own/)).toBeNull()
    expect(onApprove(fallback).queryByText(/It calls itself|with no name of its own/)).toBeNull()
  })

  afterAll(() => setAgentConnectEnabled(false))
})
