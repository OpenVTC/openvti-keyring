/**
 * D63's "Waiting for the agent" row (mockup 35, frame D13; the screens brief, section 6), behind the D63 switch: a
 * "Not finished" row whose grant landed and that the agent has not taken up yet reads "Waiting for the agent", with
 * "Remove", for the ten minutes after the grant. It is a display only: the status stays "Not finished", so Remove,
 * the leftover sweep and My devices read it as before. With the switch off the row is today's, whatever made it.
 */
import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { testIdWithKey } from '../../../utils/testable'
import { AgentStatusChip, statusLabel } from '../components/AgentStatusChip'
import { setD63PairingEnabled } from '../d63Flag'
import { NOT_FINISHED_AFTER_MS } from '../pairing'
import AgentListView, { AgentRowData, rowActions } from '../screens/AgentListView'
import { statusOf, viewOf, waitingForAgent } from '../status'
import { agentRecord, FIXTURE_NOW } from '../testing/fixtures'
import type { AgentConnection } from '../types'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const id = (key: string) => testIdWithKey(key)
const GRANTED_AT = FIXTURE_NOW - 60_000

/** The pairing as the driver keeps it on the row the moment the grant lands (`recordWaiting`). */
const inFlight = (grantedAt = GRANTED_AT, phase = 'awaitingEnrolment') => ({
  phase,
  vtaDid: 'did:webvh:QmVtaScid:vta.example.org',
  grantedContexts: ['ctx-1'],
  grantedAt,
  subject: 'did:key:z6MkNotesHelperFixture',
  choice: { name: 'Notes helper', ownerPersonaDid: 'did:web:brook', memoryContexts: ['ctx-1'], purposes: [] },
  scope: {
    role: 'application',
    contexts: ['ctx-1'],
    purposes: [],
    expiresAt: new Date(grantedAt + 4 * 60 * 60 * 1000).toISOString(),
    label: 'Notes helper',
    consumerKind: 'ai-agent',
    capabilities: { scope: 'none' },
    keys: { scope: 'none' },
  },
})

const waitingRow = (over: Partial<AgentConnection> = {}): AgentConnection =>
  agentRecord({
    state: 'notFinished',
    createdAt: new Date(GRANTED_AT).toISOString(),
    pairingInFlight: inFlight(),
    ...over,
  })

afterEach(() => setD63PairingEnabled(false))

describe('which rows are waiting for their agent', () => {
  it('switch on, the grant landed a minute ago, the agent not there yet: waiting', () => {
    setD63PairingEnabled(true)
    expect(waitingForAgent(waitingRow(), FIXTURE_NOW)).toBe(true)
  })

  it('ten minutes after the grant: no longer waiting, today\'s "Not finished"', () => {
    setD63PairingEnabled(true)
    expect(waitingForAgent(waitingRow(), GRANTED_AT + NOT_FINISHED_AFTER_MS - 1)).toBe(true)
    expect(waitingForAgent(waitingRow(), GRANTED_AT + NOT_FINISHED_AFTER_MS)).toBe(false)
  })

  it('CONTROL: the switch off, the same row is not waiting', () => {
    setD63PairingEnabled(false)
    expect(waitingForAgent(waitingRow(), FIXTURE_NOW)).toBe(false)
  })

  it.each([
    ['a leftover with no pairing in flight', waitingRow({ pairingInFlight: undefined })],
    ['a pairing marked ended', waitingRow({ pairingInFlight: inFlight(GRANTED_AT, 'ended') })],
    ['a connected agent', waitingRow({ state: 'active' })],
    [
      'a grant time after now (a clock that moved back)',
      waitingRow({ pairingInFlight: inFlight(FIXTURE_NOW + 60_000) }),
    ],
  ])('%s: not waiting', (_name, record) => {
    setD63PairingEnabled(true)
    expect(waitingForAgent(record, FIXTURE_NOW)).toBe(false)
  })
})

describe('a display, not a status: Remove, the sweep and My devices read it as before', () => {
  it('the status stays "Not finished", and the row offers Remove alone', () => {
    setD63PairingEnabled(true)
    const record = waitingRow()
    expect(statusOf(record, FIXTURE_NOW)).toBe('notFinished')
    expect(
      rowActions({ id: record.id, name: record.name, status: 'notFinished', temporary: true, keyChanged: false })
    ).toEqual(['remove'])
  })

  it('the view marks it, and only while it waits', () => {
    setD63PairingEnabled(true)
    const view = (now: number) => viewOf(waitingRow(), { now, names: () => undefined })
    expect(view(FIXTURE_NOW)).toMatchObject({
      status: 'notFinished',
      waitingForAgent: true,
      waitingUntil: GRANTED_AT + NOT_FINISHED_AFTER_MS,
    })
    expect(view(GRANTED_AT + NOT_FINISHED_AFTER_MS)?.waitingUntil).toBeUndefined()
    expect(view(GRANTED_AT + NOT_FINISHED_AFTER_MS)?.waitingForAgent).toBeUndefined()
    setD63PairingEnabled(false)
    expect(view(FIXTURE_NOW)?.waitingForAgent).toBeUndefined()
  })
})

describe('the row, as the list draws it', () => {
  const row = (over: Partial<AgentRowData> = {}): AgentRowData => ({
    id: 'did:key:z6MkNotes',
    name: 'Notes helper',
    status: 'notFinished',
    temporary: true,
    keyChanged: false,
    ...over,
  })
  const list = (agents: AgentRowData[]) => {
    const props = {
      agents,
      onOpen: jest.fn(),
      onConnect: jest.fn(),
      onExtend: jest.fn(),
      onRemove: jest.fn(),
      onConnectAgain: jest.fn(),
    }
    return {
      props,
      tree: render(
        <BasicAppContext>
          <AgentListView {...props} />
        </BasicAppContext>
      ),
    }
  }

  it('waiting: "Waiting for the agent", with Remove, and no "didn\'t finish" line', () => {
    const { props, tree } = list([row({ waitingForAgent: true })])
    expect(tree.getByText('ConnectedAgents.StatusWaitingForAgent')).toBeTruthy()
    expect(tree.queryByText('ConnectedAgents.StatusNotFinished')).toBeNull()
    expect(tree.queryByText('ConnectedAgents.NotFinishedLine')).toBeNull()
    fireEvent.press(tree.getByTestId(id('AgentRowRemove')))
    expect(props.onRemove).toHaveBeenCalledWith('did:key:z6MkNotes')
  })

  it('CONTROL: not waiting (or the switch off), today\'s row: "Not finished", its line, and Remove', () => {
    const { props, tree } = list([row()])
    expect(tree.getByText('ConnectedAgents.StatusNotFinished')).toBeTruthy()
    expect(tree.getByText('ConnectedAgents.NotFinishedLine')).toBeTruthy()
    expect(tree.queryByText('ConnectedAgents.StatusWaitingForAgent')).toBeNull()
    fireEvent.press(tree.getByTestId(id('AgentRowRemove')))
    expect(props.onRemove).toHaveBeenCalledWith('did:key:z6MkNotes')
  })

  it('the chip says it, and only for "Not finished"', () => {
    const t = (key: string) => key
    expect(statusLabel(t, { status: 'notFinished', waiting: true })).toBe('ConnectedAgents.StatusWaitingForAgent')
    expect(statusLabel(t, { status: 'notFinished' })).toBe('ConnectedAgents.StatusNotFinished')
    expect(statusLabel(t, { status: 'expired', waiting: true })).toBe('ConnectedAgents.StatusExpired')
    const chip = render(
      <BasicAppContext>
        <AgentStatusChip status="notFinished" waiting />
      </BasicAppContext>
    )
    expect(chip.getByText('ConnectedAgents.StatusWaitingForAgent')).toBeTruthy()
  })
})
