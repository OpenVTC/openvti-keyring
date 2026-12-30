/**
 * A connect and a key-swap settlement that overlap leave one session, not two: through the real VtaClient and the real
 * VtiMediatorSession. Each took the same session as the one it replaced, each opened a new one, and the first of the
 * two kept running beside the second (its socket open, its renewal timer set), the client's session no longer.
 */
jest.mock('@bifold/trust-tasks', () => ({
  TRUST_TASK_V2_ENVELOPE_TYPE: 'https://trusttasks.org/binding/didcomm/0.1/envelope',
  tsp: { CODEC_FORMS_RELATIONSHIPS: false },
  signDocumentProof: jest.fn(async (_a: unknown, doc: Record<string, unknown>) => doc),
  signCompactJws: jest.fn(async () => 'header.payload.sig'),
}))
jest.mock('../module/tspCapability', () => ({ chooseCarriage: jest.fn(async () => 'didcomm') }))
jest.mock('../module/vtiTsp', () => ({
  tspSessionForManager: jest.fn(async () => {
    throw new Error('no TSP in this test')
  }),
  packTrustTaskForPeer: jest.fn(),
  unpackTrustTaskFromPeer: jest.fn(),
}))
// The real session, with the mediator found without a network.
jest.mock('../module/VtiMediatorTransport', () => ({
  ...jest.requireActual('../module/VtiMediatorTransport'),
  createVtiClientDid: jest.fn(async () => 'did:peer:2.phone'),
  resolveVtiMediator: jest.fn(async (_a: unknown, did: string) => ({
    did,
    authEndpoint: 'https://mediator.example/mediator/v1',
    wsEndpoint: 'wss://mediator.example/mediator/v1/ws',
    publicJwk: {},
    kid: `${did}#key-1`,
  })),
  resolveDidDocumentRetrying: jest.fn(async () => ({
    service: [{ type: 'DIDCommMessaging', serviceEndpoint: 'did:peer:2.mediator' }],
  })),
  vtiClientIdentityFromDid: jest.fn(async (_a: unknown, did: string) => ({ did, kid: `${did}#key-2`, senderKey: {} })),
}))

import { REPLACED_SESSION_STOPS } from '../module/replacedSessionSwitch'
import { VtaClient } from '../module/VtaClient'
import { VtiMediatorSession } from '../module/VtiMediatorTransport'

const VTA = 'did:webvh:vta'
const PHONE = 'did:peer:2.phone'

/** A WebSocket that opens 10 ms after it is made. */
class OpeningSocket {
  static made: OpeningSocket[] = []
  readyState = 0
  closed = false
  onmessage?: unknown
  private listeners: Record<string, Array<(e?: unknown) => void>> = {}
  constructor() {
    OpeningSocket.made.push(this)
    setTimeout(() => {
      if (this.closed) return
      this.readyState = 1
      for (const fn of [...(this.listeners.open ?? [])]) fn()
    }, 10)
  }
  addEventListener(type: string, fn: (e?: unknown) => void) {
    this.listeners[type] = [...(this.listeners[type] ?? []), fn]
  }
  removeEventListener(type: string, fn: (e?: unknown) => void) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn)
  }
  close() {
    this.closed = true
    this.readyState = 3
  }
}

type SessionInternals = {
  accessToken?: string
  ensureAccessToken: () => Promise<void>
  startLiveDelivery: () => Promise<void>
}
const proto = VtiMediatorSession.prototype as unknown as SessionInternals
const real = { ensureAccessToken: proto.ensureAccessToken, startLiveDelivery: proto.startLiveDelivery }

const logger = { warn: jest.fn(), info: jest.fn(), debug: jest.fn(), error: jest.fn() }
const store = { getManager: jest.fn(async () => ({ vtaDid: VTA, did: PHONE, createdAt: 't' })) }
const newClient = () => new VtaClient({ config: { logger } } as never, VTA, store as never, { connectDrainMs: 0 })
const outcomeOf = (p: Promise<void>) =>
  p.then(
    () => 'connected',
    (e: Error) => e.message
  )

let warn: jest.SpyInstance
let loginGate: Promise<void>
let loggedIn: () => void
const realWebSocket = global.WebSocket
beforeEach(() => {
  jest.useFakeTimers()
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  OpeningSocket.made = []
  ;(global as unknown as { WebSocket: unknown }).WebSocket = OpeningSocket
  loginGate = new Promise<void>((resolve) => (loggedIn = resolve))
  // The login waits for the test; the live-delivery ask is answered at once.
  proto.ensureAccessToken = async function (this: SessionInternals) {
    await loginGate
    this.accessToken = 'x.e30.y'
  }
  proto.startLiveDelivery = async () => undefined
})
afterEach(() => {
  proto.ensureAccessToken = real.ensureAccessToken
  proto.startLiveDelivery = real.startLiveDelivery
  ;(global as unknown as { WebSocket: unknown }).WebSocket = realWebSocket
  warn.mockRestore()
  jest.useRealTimers()
})

const PHONE_RECORD = { vtaDid: VTA, did: PHONE, createdAt: 't' }
const openSockets = () => OpeningSocket.made.filter((s) => !s.closed)

describe('a connect and a swap settlement at the same time', () => {
  afterEach(() => {
    REPLACED_SESSION_STOPS.on = true
    REPLACED_SESSION_STOPS.remoteOff = false
  })

  it('take turns: one socket opens, and the client is connected on it', async () => {
    const client = newClient()
    const connecting = outcomeOf(client.connect())
    await jest.advanceTimersByTimeAsync(1)
    const settling = client.resolvePendingSwap(PHONE_RECORD)
    await jest.advanceTimersByTimeAsync(1)
    loggedIn()
    await jest.advanceTimersByTimeAsync(50)
    expect(await connecting).toBe('connected')
    expect(await settling).toBe(PHONE)
    expect(OpeningSocket.made).toHaveLength(1)
    expect(openSockets()).toHaveLength(1)
    expect(client.isConnected).toBe(true)
    await client.disconnect()
    expect(openSockets()).toHaveLength(0)
  })

  it('the settlement first: the connect keeps the session it opened, and opens no second one', async () => {
    const client = newClient()
    const settling = client.resolvePendingSwap(PHONE_RECORD)
    await jest.advanceTimersByTimeAsync(1)
    const connecting = outcomeOf(client.connect())
    await jest.advanceTimersByTimeAsync(1)
    loggedIn()
    await jest.advanceTimersByTimeAsync(50)
    expect(await settling).toBe(PHONE)
    expect(await connecting).toBe('connected')
    expect(OpeningSocket.made).toHaveLength(1)
    await client.disconnect()
    expect(openSockets()).toHaveLength(0)
  })

  it('CONTROL, switch off: the two overlap, and a socket stays open after the disconnect (the old leak)', async () => {
    REPLACED_SESSION_STOPS.remoteOff = true
    const client = newClient()
    const connecting = outcomeOf(client.connect())
    await jest.advanceTimersByTimeAsync(1)
    const settling = client.resolvePendingSwap(PHONE_RECORD)
    await jest.advanceTimersByTimeAsync(1)
    loggedIn()
    await jest.advanceTimersByTimeAsync(50)
    expect(await connecting).toBe('connected')
    expect(await settling).toBe(PHONE)
    expect(OpeningSocket.made).toHaveLength(2)
    await client.disconnect()
    expect(openSockets()).toHaveLength(1)
  })

  it('CONTROL: a connect alone opens one socket', async () => {
    const client = newClient()
    loggedIn()
    const connecting = outcomeOf(client.connect())
    await jest.advanceTimersByTimeAsync(50)
    expect(await connecting).toBe('connected')
    expect(OpeningSocket.made).toHaveLength(1)
    await client.disconnect()
  })
})
