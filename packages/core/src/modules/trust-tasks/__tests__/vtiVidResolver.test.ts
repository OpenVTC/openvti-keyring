/**
 * The TSP signing key of a peer: the one it lists under `authentication` (affinidi-tsp `vid/did_resolver.rs`), not
 * the one it attests with. At key assurance level 1 they are the same key; a level-2 community or agent lists the
 * attestation keys under `assertionMethod` and an operational key under `authentication`.
 */
import { DidDocument, JsonTransformer, TypedArrayEncoder } from '@credo-ts/core'
import { tsp } from '@bifold/trust-tasks'
import { ed25519, x25519 } from '@noble/curves/ed25519.js'

import { createVtiVidResolver } from '../module/vtiTsp'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const multikey = (codec: number[], key: Uint8Array) =>
  `z${TypedArrayEncoder.toBase58(new Uint8Array([...codec, ...key]))}`
const edKey = (key: Uint8Array) => multikey([0xed, 0x01], key)
const xKey = (key: Uint8Array) => multikey([0xec, 0x01], key)

const attestationSk = new Uint8Array(32).fill(1)
const operationalSk = new Uint8Array(32).fill(2)
const agreementSk = new Uint8Array(32).fill(3)
const peerSk = new Uint8Array(32).fill(4)
const peerAgreementSk = new Uint8Array(32).fill(5)

const VTC = 'did:webvh:QmScid:vtc.example.com'
const PEER = 'did:webvh:QmPeer:dids.example.com:member'

const method = (did: string, fragment: string, publicKeyMultibase: string) => ({
  id: `${did}#${fragment}`,
  type: 'Multikey',
  controller: did,
  publicKeyMultibase,
})

/** A level-2 community's document, its methods referenced by id as a did:webvh lists them (vtc-key-roles.json). */
const levelTwo = {
  id: VTC,
  verificationMethod: [
    method(VTC, 'attestation-0', edKey(ed25519.getPublicKey(attestationSk))),
    // ML-DSA-44 (multicodec 0x1210): listed for attestation, never a TSP signing key here.
    method(VTC, 'attestation-1', multikey([0x90, 0x24], new Uint8Array(1312).fill(9))),
    method(VTC, 'operational-0', edKey(ed25519.getPublicKey(operationalSk))),
    method(VTC, 'messaging-0', xKey(x25519.getPublicKey(agreementSk))),
  ],
  assertionMethod: [`${VTC}#attestation-0`, `${VTC}#attestation-1`],
  authentication: [`${VTC}#operational-0`],
  keyAgreement: [`${VTC}#messaging-0`],
}

const levelOne = (did: string, signing: Uint8Array, agreement: Uint8Array) => ({
  id: did,
  verificationMethod: [
    method(did, 'key-0', edKey(ed25519.getPublicKey(signing))),
    method(did, 'key-1', xKey(x25519.getPublicKey(agreement))),
  ],
  assertionMethod: [`${did}#key-0`],
  authentication: [`${did}#key-0`],
  keyAgreement: [`${did}#key-1`],
})

const agentFor = (documents: Record<string, unknown>[]) =>
  ({
    dids: {
      resolveDidDocument: async (did: string) =>
        JsonTransformer.fromJSON(
          documents.find((d) => d.id === did),
          DidDocument
        ),
    },
  }) as never

const ports = (signingSk: Uint8Array, encryptionSk: Uint8Array): tsp.TspIdentity => ({
  signingKey: { publicKey: ed25519.getPublicKey(signingSk), sign: async (m) => ed25519.sign(m, signingSk) },
  keyAgreement: {
    publicKey: x25519.getPublicKey(encryptionSk),
    agree: async (peer) => x25519.getSharedSecret(encryptionSk, peer),
  },
})

const peerDocument = levelOne(PEER, peerSk, peerAgreementSk)

describe('createVtiVidResolver and key assurance level', () => {
  it('takes a level-2 peer’s TSP signing key from authentication', async () => {
    const keys = await createVtiVidResolver(agentFor([levelTwo])).resolve(VTC)
    expect(keys.signingPublicKey).toEqual(ed25519.getPublicKey(operationalSk))
    expect(keys.encryptionPublicKey).toEqual(x25519.getPublicKey(agreementSk))
  })

  it.each([
    ['operational', operationalSk, true],
    ['attestation', attestationSk, false],
  ])('a frame signed by the level-2 %s key verifies: %s', async (_role, signingSk, accepted) => {
    const resolver = createVtiVidResolver(agentFor([levelTwo, peerDocument]))
    const packed = await tsp
      .createTspCodec()
      .pack(new TextEncoder().encode('hello'), VTC, PEER, ports(signingSk, agreementSk), resolver)
    const opened = tsp.createTspCodec().unpack(packed.bytes, ports(peerSk, peerAgreementSk), resolver)
    if (accepted) await expect(opened).resolves.toBeDefined()
    else await expect(opened).rejects.toThrow()
  })

  it('reads a level-1 document as before', async () => {
    const keys = await createVtiVidResolver(agentFor([peerDocument])).resolve(PEER)
    expect(keys.signingPublicKey).toEqual(ed25519.getPublicKey(peerSk))
  })

  it('falls back to assertionMethod for a document with no authentication', async () => {
    const { authentication: _omitted, ...document } = peerDocument
    const keys = await createVtiVidResolver(agentFor([document])).resolve(PEER)
    expect(keys.signingPublicKey).toEqual(ed25519.getPublicKey(peerSk))
  })
})
