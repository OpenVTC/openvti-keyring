/**
 * A real Credo-backed `VidResolver` (`@bifold/trust-tasks`'s `tsp` module):
 * resolves a VID through `agent.dids.resolveDidDocument` — the same public
 * Credo API `@bifold/trust-tasks`'s `documentProof.ts` already calls in
 * production to resolve a signing key — and extracts both the signing key
 * (authentication, else assertionMethod, else the first verification method)
 * and the keyAgreement key from the resolved document.
 *
 * TypeScript port of `tsp-reference/ref-11-vidresolver-port/credo-adapter.mjs`
 * — see that rung's README for the four-level proof this is built against.
 *
 * @module credo-tsp-adapter/vidResolver
 */
import {
  getPublicJwkFromVerificationMethod,
  type Agent,
  type DidDocument,
  type VerificationMethod,
} from '@credo-ts/core'
import { tsp } from '@bifold/trust-tasks'

type Relationship = 'authentication' | 'assertionMethod' | 'keyAgreement'

/** A relationship's first method, embedded or referenced by id (as a did:webvh lists them). */
function firstListed(document: DidDocument, relationship: Relationship): VerificationMethod | undefined {
  for (const entry of document[relationship] ?? []) {
    if (typeof entry !== 'string') return entry
    return document.dereferenceKey(entry, [relationship])
  }
  return undefined
}

export function createCredoVidResolver(agent: Agent): tsp.VidResolver {
  return {
    async resolve(vid) {
      const didDocument = await agent.dids.resolveDidDocument(vid)

      // A peer signs frames with its `authentication` key (affinidi-tsp `vid/did_resolver.rs`). At key assurance
      // level 2 `assertionMethod` holds the attestation keys, which sign no message.
      const signingVm =
        firstListed(didDocument, 'authentication') ??
        firstListed(didDocument, 'assertionMethod') ??
        didDocument.verificationMethod?.[0]
      if (!signingVm) {
        throw new Error(`credo-tsp-adapter: no signing verification method resolvable on ${vid}`)
      }

      const keyAgreementVm = firstListed(didDocument, 'keyAgreement')
      if (!keyAgreementVm) {
        throw new Error(`credo-tsp-adapter: no keyAgreement verification method resolvable on ${vid}`)
      }

      // publicJwk.publicKey's type is a union across all Credo-supported key
      // types, most of which (e.g. RSA) have no `publicKey` field at all —
      // same controlled assertion @bifold/trust-tasks's documentProof.ts uses
      // for the identical reason.
      return {
        signingPublicKey: (getPublicJwkFromVerificationMethod(signingVm).publicKey as { publicKey: Uint8Array })
          .publicKey,
        encryptionPublicKey: (getPublicJwkFromVerificationMethod(keyAgreementVm).publicKey as { publicKey: Uint8Array })
          .publicKey,
      }
    },
  }
}
