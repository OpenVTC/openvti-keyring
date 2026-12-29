/**
 * D63's mailbox addresses (pairClaim/mediators.ts, pairClaim/channel.ts, pairClaim/localLabs.ts): a code's `_m` meets
 * the link host rules; the mailbox's DID files are used only when they came, unredirected, from the address asked for,
 * up to a size cap; its DID document is read from those files; and the addresses it gives are https and wss on its own
 * host. A development build may use a local lab; a release build cannot.
 */
import { resolveDIDFromLog } from 'didwebvh-ts'

import {
  DID_FILE_MAX_BYTES,
  type DidLogRead,
  mediatorPairChannel,
  pairEndpointsProblem,
  pairMailboxHostAllowed,
  pairMediatorDocument,
  readMailboxFile,
} from '../pairClaim/channel'
import { isLocalLabHost } from '../pairClaim/localLabs'
import { readMediator } from '../pairClaim/mediators'

jest.mock('didwebvh-ts', () => ({ resolveDIDFromLog: jest.fn() }))
const resolveFromLog = resolveDIDFromLog as jest.Mock

const HOST = 'mb.example'
const GOOD = {
  authEndpoint: 'https://mb.example/mediator/v1/authenticate',
  wsEndpoint: 'wss://mb.example/mediator/v1/ws',
}

describe("a code's mailbox (`_m`) meets the link host rules", () => {
  it.each([['mb.example'], ['mailbox.lab.example'], ['a-b.example']])('CONTROL: %s is a host, in either build', (m) => {
    expect(readMediator(m, false)).toEqual({ kind: 'host', host: m })
    expect(readMediator(m, true)).toEqual({ kind: 'host', host: m })
  })

  it.each([
    ['10.0.2.2'],
    ['127.0.0.1'],
    ['192.168.1.20'],
    ['172.16.0.9'],
    ['8.8.8.8'],
    ['printer.local'],
    ['a.localhost'],
  ])('%s: malformed in a release build, so no claim is sent', (m) => {
    expect(readMediator(m, false)).toEqual({ kind: 'malformed' })
  })

  it.each([['10.0.2.2'], ['127.0.0.1'], ['printer.local'], ['a.localhost']])(
    '%s: a local lab, a host only in a development build',
    (m) => {
      expect(readMediator(m, true)).toEqual({ kind: 'host', host: m })
    }
  )

  it.each([['MB.example'], ['mb.example.'], ['mb.example:443'], ['mb.exämple'], ['https://mb.example']])(
    '%s: refused on purpose, so the address asked for is never one the platform would write back differently',
    (m) => {
      expect(readMediator(m, false)).toEqual({ kind: 'malformed' })
      expect(pairMailboxHostAllowed(m, false)).toBe(false)
    }
  )

  it('a public IP address is no local lab: malformed in a development build too', () => {
    expect(readMediator('8.8.8.8', true)).toEqual({ kind: 'malformed' })
    expect(isLocalLabHost('8.8.8.8')).toBe(false)
    expect(isLocalLabHost('10.0.2.256')).toBe(false)
  })

  it('the channel refuses a host that breaks the rules before it reads anything', async () => {
    const readDidLog = jest.fn(async (): Promise<DidLogRead> => ({ read: 'none' }))
    const channel = mediatorPairChannel(
      { config: { logger: { info: jest.fn(), warn: jest.fn() } } } as never,
      'did:key:z6MkPhone',
      '10.0.2.2',
      { readDidLog, allowLocalLabs: false }
    )
    expect(await channel.open()).toBe('unreachable')
    expect(readDidLog).not.toHaveBeenCalled()
    expect(pairMailboxHostAllowed('10.0.2.2', false)).toBe(false)
    expect(pairMailboxHostAllowed('10.0.2.2', true)).toBe(true)
    expect(pairMailboxHostAllowed(HOST, false)).toBe(true)
  })
})

describe("the addresses a mailbox's DID document gives", () => {
  it('CONTROL: https and wss on its own host, or a name under it', () => {
    expect(pairEndpointsProblem(HOST, GOOD, false)).toBeUndefined()
    expect(
      pairEndpointsProblem(
        HOST,
        { authEndpoint: 'https://auth.mb.example/a', wsEndpoint: 'wss://WS.MB.EXAMPLE/w' },
        false
      )
    ).toBeUndefined()
  })

  it.each([
    ['http', { ...GOOD, authEndpoint: 'http://mb.example/a' }, 'an address that is not https'],
    ['ws', { ...GOOD, wsEndpoint: 'ws://mb.example/w' }, 'an address that is not wss'],
    ['another scheme', { ...GOOD, wsEndpoint: 'file:///etc/hosts' }, 'an address that is not wss'],
    ['another host', { ...GOOD, wsEndpoint: 'wss://elsewhere.example/w' }, 'an address on another host'],
    ['a name ending like it', { ...GOOD, wsEndpoint: 'wss://notmb.example/w' }, 'an address on another host'],
    ['its name under another', { ...GOOD, wsEndpoint: 'wss://mb.example.other.test/w' }, 'an address on another host'],
    ['a user name', { ...GOOD, authEndpoint: 'https://mb.example@other.test/a' }, 'an address with a user name'],
    ['a port', { ...GOOD, wsEndpoint: 'wss://mb.example:8443/w' }, 'an address with a port'],
    [
      'a private address',
      { ...GOOD, authEndpoint: 'https://10.0.2.2/a' },
      'an address whose host breaks the host rules',
    ],
    ['a local name', { ...GOOD, wsEndpoint: 'wss://mb.local/w' }, 'an address whose host breaks the host rules'],
    [
      'a backslash',
      { ...GOOD, authEndpoint: 'https://other.test\\mb.example/a' },
      'an address whose host breaks the host rules',
    ],
    ['no host', { ...GOOD, authEndpoint: 'https:///a' }, 'an address whose host breaks the host rules'],
  ])('%s: refused', (_name, endpoints, problem) => {
    expect(pairEndpointsProblem(HOST, endpoints, false)).toBe(problem)
  })

  it('a local lab in a development build may use http, ws and a port, on its own host only', () => {
    const lab = { authEndpoint: 'http://10.0.2.2:7037/mediator/v1/authenticate', wsEndpoint: 'ws://10.0.2.2:7037/ws' }
    expect(pairEndpointsProblem('10.0.2.2', lab, true)).toBeUndefined()
    expect(pairEndpointsProblem('10.0.2.2', lab, false)).toBe('an address that is not https')
    expect(pairEndpointsProblem('10.0.2.2', { ...lab, wsEndpoint: 'ws://10.0.2.3:7037/ws' }, true)).toBe(
      'an address on another host'
    )
    // A public mailbox gets nothing from the allowance.
    expect(pairEndpointsProblem(HOST, { ...GOOD, authEndpoint: 'http://mb.example/a' }, true)).toBe(
      'an address that is not https'
    )
  })
})

describe("the mailbox's DID files are used only from the address asked for, unredirected, and up to the cap", () => {
  const URL_ASKED = 'https://mb.example/.well-known/did.jsonl'
  const response = (over: Record<string, unknown> = {}) => ({
    ok: true,
    status: 200,
    url: URL_ASKED,
    redirected: false,
    headers: { get: () => null },
    text: jest.fn(async () => 'line'),
    ...over,
  })
  const fetching = (r: Record<string, unknown>) => jest.fn(async () => r) as unknown as typeof fetch

  it('CONTROL: an answer from the address asked for, within the cap: its text; fetch is told not to follow', async () => {
    const f = fetching(response())
    expect(await readMailboxFile(URL_ASKED, f)).toEqual({ read: 'ok', text: 'line' })
    expect((f as unknown as jest.Mock).mock.calls[0][1]).toMatchObject({ redirect: 'error' })
  })

  it.each([
    ['an empty address', response({ url: '' })],
    ['no address at all', response({ url: undefined })],
    ['the address asked for, in other letters', response({ url: URL_ASKED.toUpperCase() })],
    ['redirected', response({ redirected: true })],
    ['answered from another address', response({ url: 'https://other.test/x' })],
    ['a redirected 404', response({ ok: false, status: 404, url: 'https://other.test/x' })],
  ])('%s: failed', async (_name, r) => {
    expect(await readMailboxFile(URL_ASKED, fetching(r))).toEqual({ read: 'failed' })
  })

  it('a Content-Length over the cap: failed, and the body is never read', async () => {
    const r = response({
      headers: { get: (h: string) => (h === 'content-length' ? String(DID_FILE_MAX_BYTES + 1) : null) },
    })
    expect(await readMailboxFile(URL_ASKED, fetching(r))).toEqual({ read: 'failed' })
    expect(r.text).not.toHaveBeenCalled()
  })

  it('a body over the cap: failed; CONTROL: one at the cap is read', async () => {
    const over = response({ text: async () => 'x'.repeat(DID_FILE_MAX_BYTES + 1) })
    expect(await readMailboxFile(URL_ASKED, fetching(over))).toEqual({ read: 'failed' })
    const at = response({ text: async () => 'x'.repeat(DID_FILE_MAX_BYTES) })
    expect((await readMailboxFile(URL_ASKED, fetching(at))).read).toBe('ok')
  })

  it('the cap counts UTF-8 bytes, not characters', async () => {
    const r = response({ text: async () => 'é'.repeat(DID_FILE_MAX_BYTES / 2 + 1) })
    expect(await readMailboxFile(URL_ASKED, fetching(r))).toEqual({ read: 'failed' })
  })
})

describe("the mailbox's DID document comes from those reads, never the agent's resolver", () => {
  const agent = { context: {} } as never
  const webvh = 'did:webvh:QmMb:mb.example'
  const entry = (vm: string) => JSON.stringify({ state: { id: webvh }, proof: [{ verificationMethod: vm }] })
  const doc = { id: webvh, '@context': ['https://www.w3.org/ns/did/v1'] }
  beforeEach(() => resolveFromLog.mockReset())

  it('CONTROL: a log signed by a did:key is checked from the text already read, with no witness file fetched', async () => {
    resolveFromLog.mockResolvedValue({ did: webvh, doc, meta: { scid: 'QmMb' } })
    const read = await pairMediatorDocument(agent, HOST, { did: webvh, log: entry('did:key:z6Mk#z6Mk') })
    expect(read.id).toBe(webvh)
    expect(resolveFromLog.mock.calls[0][1]).toMatchObject({ witnessProofs: [] })
  })

  it('a log signed by a did:webvh (whose check would fetch another log): refused, and not checked', async () => {
    await expect(
      pairMediatorDocument(agent, HOST, { did: webvh, log: entry('did:webvh:QmK:keys.example#k') })
    ).rejects.toThrow('signed by something other than a did:key')
    expect(resolveFromLog).not.toHaveBeenCalled()
  })

  it("a log that is not the DID's own (another SCID): refused", async () => {
    resolveFromLog.mockResolvedValue({ did: webvh, doc, meta: { scid: 'QmOther' } })
    await expect(pairMediatorDocument(agent, HOST, { did: webvh, log: entry('did:key:z6Mk#z6Mk') })).rejects.toThrow(
      'does not belong'
    )
  })

  it("a did:web from its did.json, whose id must be the mailbox's own", async () => {
    const own = async (): Promise<DidLogRead> => ({ read: 'ok', text: JSON.stringify({ id: 'did:web:mb.example' }) })
    expect((await pairMediatorDocument(agent, HOST, { did: 'did:web:mb.example' }, own)).id).toBe('did:web:mb.example')
    const other = async (): Promise<DidLogRead> => ({ read: 'ok', text: JSON.stringify({ id: 'did:web:other.test' }) })
    await expect(pairMediatorDocument(agent, HOST, { did: 'did:web:mb.example' }, other)).rejects.toThrow('not its own')
    const none = async (): Promise<DidLogRead> => ({ read: 'failed' })
    await expect(pairMediatorDocument(agent, HOST, { did: 'did:web:mb.example' }, none)).rejects.toThrow(
      'no DID document'
    )
  })
})
