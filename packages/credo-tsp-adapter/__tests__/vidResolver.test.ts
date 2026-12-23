/**
 * createCredoVidResolver: the signing key a peer signs TSP with is the one under `authentication`, and a
 * did:webvh lists its relationships as string references, which have to be followed.
 */
import { DidDocument, JsonTransformer, TypedArrayEncoder } from '@credo-ts/core'

import { createCredoVidResolver } from '../src/vidResolver'

const multikey = (codec: number[], fill: number) =>
  `z${TypedArrayEncoder.toBase58(new Uint8Array([...codec, ...new Uint8Array(32).fill(fill)]))}`
const key = (fill: number) => new Uint8Array(32).fill(fill)
const ED = [0xed, 0x01]
const X = [0xec, 0x01]
const DID = 'did:webvh:QmScid:vtc.example.com'

const method = (fragment: string, publicKeyMultibase: string) => ({
  id: `${DID}#${fragment}`,
  type: 'Multikey',
  controller: DID,
  publicKeyMultibase,
})

const resolve = (document: Record<string, unknown>) =>
  createCredoVidResolver({
    dids: { resolveDidDocument: async () => JsonTransformer.fromJSON(document, DidDocument) },
  } as never).resolve(DID)

const levelTwo = {
  id: DID,
  verificationMethod: [
    method('attestation-0', multikey(ED, 1)),
    method('operational-0', multikey(ED, 2)),
    method('messaging-0', multikey(X, 9)),
  ],
  assertionMethod: [`${DID}#attestation-0`],
  authentication: [`${DID}#operational-0`],
  keyAgreement: [`${DID}#messaging-0`],
}

describe('createCredoVidResolver', () => {
  it('follows references and takes the authentication key of a level-2 document', async () => {
    const keys = await resolve(levelTwo)
    expect(keys.signingPublicKey).toEqual(key(2))
    expect(keys.encryptionPublicKey).toEqual(key(9))
  })

  it('takes embedded methods as before (level 1, one key for both)', async () => {
    const signing = method('key-1', multikey(ED, 3))
    const keys = await resolve({
      id: DID,
      authentication: [signing],
      assertionMethod: [signing],
      keyAgreement: [method('key-2', multikey(X, 4))],
    })
    expect(keys.signingPublicKey).toEqual(key(3))
    expect(keys.encryptionPublicKey).toEqual(key(4))
  })

  it('falls back to assertionMethod, then the first verification method', async () => {
    const { authentication: _a, ...noAuthentication } = levelTwo
    expect((await resolve(noAuthentication)).signingPublicKey).toEqual(key(1))
    const { assertionMethod: _b, ...neither } = noAuthentication
    expect((await resolve(neither)).signingPublicKey).toEqual(key(1))
  })
})
