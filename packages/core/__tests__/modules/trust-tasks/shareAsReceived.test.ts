import '../../helpers/realAskar'

jest.mock('@credo-ts/core', () =>
  jest.requireActual(
    require.resolve('@credo-ts/core', { paths: [require('path').resolve(__dirname, '../../../../..')] })
  )
)

import { AskarModule } from '@credo-ts/askar'
import { Agent, PeerDidNumAlgo, SignatureSuiteRegistry, TypedArrayEncoder, W3cCredentialsModule } from '@credo-ts/core'
import { agentDependencies } from '@credo-ts/node'
import { askarNodeJS as askar } from '@openwallet-foundation/askar-nodejs'
import { createPublicKey, verify } from 'crypto'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

import { createVrcDocumentLoader } from '../../../src/modules/vrc/createVrcDocumentLoader'
import { DataIntegritySuiteModule } from '../../../src/modules/vrc/module/DataIntegritySuiteModule'
import { buildChallengeBoundVp } from '../../../src/modules/trust-tasks/ceremony'
import { signDocumentProof } from '../../../src/modules/trust-tasks/documentProof'
import {
  issueSharedConnectVrc,
  verifySharedConnectVrc,
} from '../../../src/modules/trust-tasks/module/sharedConnectCredential'
import { SHARED_CONNECT_VRC_PROFILE } from '../../../src/modules/trust-tasks/module/sharedConnectDecisions'
import { assembleVwcPresentation } from '../../../src/modules/trust-tasks/outcomeEvidence'
import { TrustTasksService } from '../../../src/modules/trust-tasks/services/TrustTasksService'
import { removeStoreDir } from '../../helpers/storeDir'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const jsigs = require('@digitalcredentials/jsonld-signatures')

type Json = Record<string, unknown>

async function relationshipDid(agent: Agent): Promise<string> {
  const result = await agent.dids.create({
    method: 'peer',
    options: { numAlgo: PeerDidNumAlgo.InceptionKeyWithoutDoc, createKey: { type: { kty: 'OKP', crv: 'Ed25519' } } },
  } as never)
  if (!result.didState.did) throw new Error(`test setup: ${JSON.stringify(result.didState)}`)
  return result.didState.did
}

const inner = (vp: Json) => (vp.verifiableCredential as Json[])[0]

describe('case 2', () => {
  let agent: Agent
  let mine: string
  let theirs: string
  let verificationMethodId: string
  const storeDir = mkdtempSync(join(tmpdir(), 'share-as-received-'))

  beforeAll(async () => {
    jest.spyOn(Date, 'now').mockRestore()
    agent = new Agent({
      config: {},
      dependencies: agentDependencies,
      modules: {
        dataIntegrity: new DataIntegritySuiteModule(),
        w3cCredentials: new W3cCredentialsModule({ documentLoader: createVrcDocumentLoader }),
        askar: new AskarModule({
          askar,
          store: {
            id: `share-as-received-${process.pid}-${Math.random().toString(36).slice(2)}`,
            key: 'test-key',
            database: { type: 'sqlite', config: { path: join(storeDir, 'sqlite.db') } },
          },
        }),
      },
    })
    await agent.initialize()
    mine = await relationshipDid(agent)
    theirs = await relationshipDid(agent)
    const didDocument = await agent.dids.resolveDidDocument(mine)
    verificationMethodId = didDocument.verificationMethod?.[0]?.id as string
  }, 60000)

  afterAll(async () => {
    jest.restoreAllMocks()
    await agent?.shutdown()
    removeStoreDir(storeDir)
  })

  async function presentationProofVerifies(vp: Json, challenge: string, domain: string): Promise<boolean> {
    const registry = agent.dependencyManager.resolve(SignatureSuiteRegistry)
    const { suiteClass: Suite } = registry.getByProofType('Ed25519Signature2018')
    const LDKeyClass = {
      from: async ({ publicKeyBase58 }: { publicKeyBase58: string }) => ({
        verifier: () => ({
          verify: async ({ data, signature }: { data: Uint8Array; signature: Uint8Array }) => {
            const x = Buffer.from(TypedArrayEncoder.fromBase58(publicKeyBase58)).toString('base64url')
            const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' })
            return verify(null, data, key, signature)
          },
        }),
      }),
    }
    const result = await jsigs.verify(JSON.parse(JSON.stringify(vp)), {
      suite: new (Suite as never as new (options: unknown) => unknown)({ LDKeyClass }),
      purpose: new jsigs.purposes.AuthenticationProofPurpose({ challenge, domain }),
      documentLoader: createVrcDocumentLoader(agent.context),
    })
    return result.verified
  }

  test('case 3', async () => {
    const vc = await issueSharedConnectVrc(agent, theirs, mine)
    const asReceived = JSON.stringify(vc)
    const vp = await buildChallengeBoundVp(agent, vc, verificationMethodId, 'nonce-1', 'did:example:verifier')

    expect(JSON.stringify(inner(vp))).toBe(asReceived)
    expect((inner(vp).proof as Json)['@context']).toBeDefined()
    expect(await verifySharedConnectVrc(agent, inner(vp))).toBe(true)
    expect(await presentationProofVerifies(vp, 'nonce-1', 'did:example:verifier')).toBe(true)
    expect(
      await presentationProofVerifies(
        { ...vp, verifiableCredential: [{ ...vc, issuer: mine }] },
        'nonce-1',
        'did:example:verifier'
      )
    ).toBe(false)
    expect(JSON.stringify(vc)).toBe(asReceived)
  })

  test('case 4', async () => {
    const {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      proof: _own,
      ...unsecured
    } = await issueSharedConnectVrc(agent, theirs, mine)
    const vwc = await signDocumentProof(agent, { ...unsecured, taskContext: 'urn:uuid:task-1' }, theirs, {
      carryContext: true,
    })
    jest.spyOn(TrustTasksService.prototype, 'getOutcomeEvidencePair').mockResolvedValue({
      initiating: { document: { id: 'urn:uuid:task-1' } },
      terminal: { document: { threadId: 'urn:uuid:task-1' } },
    } as never)

    const { presentation } = await assembleVwcPresentation(agent, {
      vwc,
      verificationMethodId,
      challenge: 'exchange-1',
      domain: 'vrc:witness-share',
    })

    expect(JSON.stringify(inner(presentation))).toBe(JSON.stringify(vwc))
    expect(await verifySharedConnectVrc(agent, inner(presentation))).toBe(true)
    expect(await presentationProofVerifies(presentation, 'exchange-1', 'vrc:witness-share')).toBe(true)
  })

  test('case 5', async () => {
    const vc = await issueSharedConnectVrc(agent, theirs, mine, {
      ...SHARED_CONNECT_VRC_PROFILE,
      suite: 'eddsa-rdfc-2022',
    })
    const vp = await buildChallengeBoundVp(agent, vc, verificationMethodId, 'nonce-2', 'did:example:verifier')

    expect(inner(vp)).toEqual(vc)
    expect(await presentationProofVerifies(vp, 'nonce-2', 'did:example:verifier')).toBe(true)
  })
})
