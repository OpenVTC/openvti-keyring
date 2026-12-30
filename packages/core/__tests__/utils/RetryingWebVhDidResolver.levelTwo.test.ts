/**
 * A level-2 did:webvh (VTI `vtc-key-roles.json`): separate attestation, operational and messaging keys, an ML-DSA-44
 * attestation key, `keyRoles`, and an update key with a committed successor (pre-rotation). It has to resolve
 * through the app's resolver with `keyRoles` kept, since sign-in reads it from the resolved document.
 */
import { DidDocument, TypedArrayEncoder } from '@credo-ts/core'
import { ed25519 } from '@noble/curves/ed25519.js'
import { createDID, deriveNextKeyHash, prepareDataForSigning } from 'didwebvh-ts'

import { RetryingWebVhDidResolver } from '../../src/utils/RetryingWebVhDidResolver'

/** A level-2 community's context, as vtc-service 0.58.0 writes it: terms defined in an object, after the URLs. */
const CONTEXT = [
  'https://www.w3.org/ns/did/v1',
  'https://w3id.org/security/multikey/v1',
  {
    keyAssurance: { '@id': 'https://w3id.org/vti#keyAssurance', '@type': '@json' },
    keyRoles: { '@container': '@index', '@id': 'https://w3id.org/vti#keyRoles', '@type': '@id' },
  },
]

const multikey = (codec: number[], key: Uint8Array) =>
  `z${TypedArrayEncoder.toBase58(new Uint8Array([...codec, ...key]))}`
const edKey = (fill: number) => multikey([0xed, 0x01], ed25519.getPublicKey(new Uint8Array(32).fill(fill)))

/** The DID before its SCID is known, as a did:webvh log's first entry is written. */
const PLACEHOLDER = 'did:webvh:{SCID}:vtc.example.org'

const verify = async (signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array) =>
  ed25519.verify(signature, message, publicKey)
const updateSecret = new Uint8Array(32).fill(1)
const signer = {
  getVerificationMethodId: () => `did:key:${edKey(1)}#${edKey(1)}`,
  sign: async (input: { document: unknown; proof: unknown }) => ({
    proofValue: `z${TypedArrayEncoder.toBase58(
      ed25519.sign(await prepareDataForSigning(input.document as never, input.proof as never), updateSecret)
    )}`,
  }),
}

const kms = {
  verify: async ({
    key,
    signature,
    data,
  }: {
    key: { publicJwk: { x: string } }
    signature: Uint8Array
    data: Uint8Array
  }) => ({ verified: ed25519.verify(signature, data, Buffer.from(key.publicJwk.x, 'base64url')) }),
}
const agentContext = {
  config: { logger: { debug: jest.fn(), error: jest.fn() } },
  dependencyManager: { resolve: () => kms },
} as never

const realFetch = global.fetch
afterAll(() => {
  global.fetch = realFetch
})

it('resolves a level-2 log with pre-rotation and keeps keyRoles and every relationship', async () => {
  const method = (fragment: string, publicKeyMultibase: string) => ({
    id: `${PLACEHOLDER}#${fragment}`,
    type: 'Multikey',
    controller: PLACEHOLDER,
    publicKeyMultibase,
  })
  const keyRoles = {
    attestation: ['#attestation-0', '#attestation-1'],
    operational: ['#operational-0'],
    messaging: ['#messaging-0'],
  }
  const created = await createDID({
    address: 'vtc.example.org',
    signer,
    verifier: { verify },
    updateKeys: [edKey(1)],
    nextKeyHashes: [await deriveNextKeyHash(edKey(2))],
    didDocument: {
      '@context': CONTEXT,
      id: PLACEHOLDER,
      verificationMethod: [
        method('attestation-0', edKey(3)),
        // ML-DSA-44, multicodec 0x1210: a key Credo cannot convert.
        method('attestation-1', multikey([0x90, 0x24], new Uint8Array(1312).fill(9))),
        method('operational-0', edKey(4)),
        method('messaging-0', multikey([0xec, 0x01], new Uint8Array(32).fill(5))),
      ],
      assertionMethod: [`${PLACEHOLDER}#attestation-0`, `${PLACEHOLDER}#attestation-1`],
      authentication: [`${PLACEHOLDER}#operational-0`],
      keyAgreement: [`${PLACEHOLDER}#messaging-0`],
      keyRoles,
      keyAssurance: { level: 2, minimum: 2 },
    } as never,
  })
  const log = created.log.map((entry) => JSON.stringify(entry)).join('\n')
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => log })) as never

  const result = await new RetryingWebVhDidResolver().resolve(agentContext, created.did)

  expect(result.didResolutionMetadata.message).toBeUndefined()
  expect(result.didResolutionMetadata.error).toBeUndefined()
  const document = result.didDocument!.toJSON()
  expect(document.keyRoles).toEqual(keyRoles)
  expect(document.keyAssurance).toEqual({ level: 2, minimum: 2 })
  expect(result.didDocument!.authentication).toEqual([`${created.did}#operational-0`])
  expect(result.didDocument!.assertionMethod).toHaveLength(2)
  // Credo takes only strings in @context, and reads its cached copy back the same way.
  expect(document['@context']).toEqual(CONTEXT.slice(0, 2))
  expect(() => DidDocument.fromJSON(document)).not.toThrow()
})
