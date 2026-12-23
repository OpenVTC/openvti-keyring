# Post-quantum cryptography and level-2 identities — work with them first, then verify, sign and encrypt

**Status:** Draft. Nothing built. The first two steps are classical compatibility fixes that ship in their own pull request (§7.1, §7.2).
**Roadmap epic:** none yet.
**Scope:** Keyring works with level-2 communities and agents, verifies their post-quantum proofs, gives the keys it holds itself post-quantum signing and encryption keys, and sends hybrid TSP to peers, agents and communities that can read it.
**Companions:** [`post-quantum-plan/`](./post-quantum-plan/) — review index in §12
**Parent / related:** [`openvtc-integration-plan.md`](./openvtc-integration-plan.md), [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md), [`encrypted-key-custody-plan.md`](./encrypted-key-custody-plan.md), [`../CRYPTO_SUITE_FOLLOWUP.md`](../CRYPTO_SUITE_FOLLOWUP.md). Replaces the draft in berkmancenter/keyring-wallet#1624.

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

A person keeps joining communities, signing in by QR code and connecting with other people as they do today. Communities created on current software now use separate keys for separate jobs ("level 2"), and Keyring cannot fully talk to them: from reading the code, QR sign-in fails and some messages would be dropped. Those two fixes come first. After them, what people sign to each other and send each other gains protection meant to survive a future quantum computer, wherever both ends support it. (§1, §2)

```mermaid
flowchart LR
    A[Join a community] --> B[Sign in by QR code]
    B --> C[Connect with a person]
    C --> D[Exchange credentials]
    D --> E[Messages, protected where both ends can]
```
The journey is unchanged: no new screen is added. (§6)

**What it claims, and does not.** Wallet-to-wallet documents and messages gain post-quantum protection only when both wallets support it and have the switch on. Nothing already sent is protected. DIDComm messages, the credentials inside the exchange, hardware-held keys and community logs stay classical. A community's post-quantum signature shows the content was not altered; it does not by itself prove origin while the community's published record is signed classically. (§1.2, §9)

**How it works underneath**

```mermaid
flowchart LR
    W[Wallet] -->|hybrid TSP| M[Mediator 0.71.1+]
    M --> P[Other wallet]
    M --> V[Personal agent]
    M --> C[Community, level 2]
    V -->|signs community credentials| C
```
Post-quantum encryption travels over TSP, through a current mediator, to the other wallet, the person's agent or the community. (§3.6)

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Level-2 peers' messages are accepted and QR sign-in works | Unit tests with a level-2 document, then a fresh level-2 community | CI, then the local stack | Not built |
| A tampered post-quantum signature is refused | Tests on a real community status list | CI | Not built |
| Two wallets exchange post-quantum signed documents | Two-device runs with the switch on one side and both | Emulator and simulator, by hand | Not built |
| Hybrid TSP interoperates with other implementations | Specification vectors and Rust-made vectors | CI | Not built |
| Signing is fast enough on a phone | Timing probe | Physical iPhone and Android, by hand | Not measured |

**Where it stands:** draft, nothing built. Live post-quantum messaging with an agent or community waits on a mediator at 0.71.1 or later being deployed where testers connect, and on upstream settling provisional TSP code points. (§10)

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Which post-quantum signing key does a relationship identity carry? | One ML-DSA-65 key, because post-quantum TSP accepts only that size (§11 Q1) | Brendan | Before step 7.10 |
| Should DIDComm get post-quantum encryption too? | No: carry post-quantum traffic over TSP, rather than patch the DIDComm library (§11 Q2) | Brendan | Not blocking any step |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| A proof set passes when every suite Keyring implements verifies | Brendan | 2026-12-04 | Matches the community software |
| The wallet's own relationship identities sign post-quantum first | Brendan | 2026-12-04 | No dependency on an agent |
| One random seed per relationship, in the wallet store | Brendan | 2026-12-04 | Same custody and backup as today's keys |
| Peers learn the capability through discovery | Brendan | 2026-12-04 | Older wallets are unaffected |
| A published post-quantum key makes that signature required | Brendan | 2026-12-04 | Otherwise it can be stripped |
| Level-2 testing uses fresh communities; existing ones are not upgraded | Brendan | 2026-12-23 | No supported upgrade path was found |

**Not doing:** DIDComm post-quantum encryption, post-quantum hardware keys, post-quantum credentials through the JSON-LD signer, AnonCreds, and any compliance claim. (§1.2)

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

### 1.1 Scope

| Area | What Keyring does |
|---|---|
| Level-2 documents | Reads signing keys by verification relationship, speaks the operational sign-in exchange, checks key roles, is tested against fresh level-2 VTCs |
| Wallet to wallet | Verifies and signs ML-DSA sibling proofs under relationship DIDs; hybrid TSP when both publish hybrid keys |
| VTA | Verifies its replies and proof sets; hybrid TSP and ML-DSA for the DIDs whose keys the wallet holds; approval versions for a level-2 persona |
| VTC | Verifies ML-DSA on credentials, invitations and status lists; key-role checks; hybrid TSP |
| Transports | TSP hybrid suite in our codec; mediator floor; TLS inventory; DIDComm stays classical |
| Crypto agility | One registry of key types, KEMs and suites; a crypto inventory |

The plan has no tiers. Every step is in scope; §7.0 gives the order and what runs in parallel.

### 1.2 Non-goals and non-claims

- **Nothing retroactive.** Traffic recorded before a hybrid TSP message stays exposed to harvest-now-decrypt-later.
- **No post-quantum DIDComm** (§11 Q2). Credo packs DIDComm inside the patched `@credo-ts/didcomm`.
- **No PQ on credentials signed through Credo's JSON-LD signer** (the ceremony VRC, R-Card, legacy VRC offer, VWCs, the witness VP). The Trust Task documents around them carry the sibling.
- **No PQ for shared-connect relationships.** That path has no discovery exchange, so no capability carrier; its DIDs stay did:peer:0. Its receiver reads proof sets (§7.10).
- **No hardware-held PQ keys, and no hardware P-256 sibling proof.** `packages/core/src/hardware-signing/key.ts` keys are P-256; listing one in a relationship DID has not been investigated against the attestation flow.
- **No level-2 upgrade of existing VTCs** (Brendan, 2026-12-23). Tests mint fresh ones.
- **No PQ did:webvh log or update keys**, no level 3, no context-secrets 2.0, no ML-KEM-1024-P384, no SLH-DSA, no AnonCreds or OpenID/SD-JWT/mdoc profile.
- **No CNSA 2.0 claim.** CNSA 2.0 names ML-KEM-1024 and ML-DSA-87; the ecosystem uses ML-DSA-44/65 and MLKEM768-X25519.
- **No new user-facing screen** (§6).

### 1.3 Baseline

- Keyring: `OpenVTC/openvti-keyring` `main` `0aa75d30` (2026-12-23).
- Upstream, read through GitHub at these heads (newer than `scripts/openvtc/PINS.json`): `OpenVTC/verifiable-trust-infrastructure` `b68ff511e` (2026-12-23; releases `vta-service-v0.111.0`, `vtc-service-v0.58.0`); `affinidi/affinidi-tdk-rs` `237611e95` (2026-12-23); `affinidi/affinidi-messaging-mediator` `2bc21cda9` (2026-12-22; release v0.71.1); `OpenVTC/vta-browser-plugin` `050365b0c` (2026-12-23); `trustoverip/dtgwg-trust-tasks-tf` `1f9715b11` (2026-12-23).
- `@noble/post-quantum` is not installed. `@credo-ts/*` is the patched `0.7.1-pr-2704-20260909134930`; Askar is `0.6.0`. Neither has a post-quantum key type.

### 1.4 Words

- **Level 1 / level 2:** a level-1 DID document has one key for signing and authentication and one for agreement. A level-2 VTC lists separate keys and `keyRoles` / `keyAssurance`:

| Role | Keys | Relationship | Signs or does |
|---|---|---|---|
| attestation | Ed25519 + ML-DSA-44, held by the VTA | `assertionMethod` | credentials, invitations, status lists (proof set) |
| operational | Ed25519 | `authentication` | replies, sign-in answers, TSP |
| messaging | X25519 | `keyAgreement` | DIDComm and TSP decryption |
| update | Ed25519, pre-rotated | log only | did:webvh log |

  (VTI `vta-sdk/templates/vtc-key-roles.json`.) A default level-2 VTC is post-quantum only on attestation artefacts.
- **Proof set:** `proof` as an array of independent Data Integrity proofs, each over the document without `proof`.
- **Hybrid TSP:** MLKEM768-X25519 encryption and ML-DSA-65 signatures.
- **PQ relationship DID:** the did:peer:4 of §3.3. **Bootstrap DID:** the did:peer:0 announced when a connection completes.

## 2. Current state

### 2.1 Level-2 gaps (classical, read from code, not run on the app)

| Gap | Where | Effect |
|---|---|---|
| TSP resolver takes `assertionMethod` before `authentication` | `packages/core/src/modules/trust-tasks/module/vtiTsp.ts:71-72` (`createVtiVidResolver`) | A level-2 peer signs TSP with its `authentication` key (affinidi `crates/messaging/affinidi-tsp/src/vid/did_resolver.rs`), so frames fail to verify |
| Same, embedded methods only, then `verificationMethod[0]` | `packages/credo-tsp-adapter/src/vidResolver.ts:27-30`, used by `module/TspCarriage.ts:53` and `packages/witness-server/src/trustTasks/WitnessTaskSessions.ts:203` | Same failure; did:webvh lists string references |
| Sign-in stops at claim 0.2, prove/grant/respond 0.3, identify 0.1 | `module/oobSignIn.ts:36-67` | A level-2 VTC refuses the attested exchange with `unsupportedVersion` (VTI #3417): QR sign-in fails |
| Sign-in answers must be signed for `assertionMethod` | `module/oobSignIn.ts:516-517` | An operational answer is rejected |
| Join manifest reply checked with the default purpose | `module/joinLink.ts:251` | A reply signed for `authentication` would be dropped (inferred that it is so signed) |
| Keys picked by position | `module/VtiMediatorTransport.ts:434,562,587,611` (`keyAgreement?.[0]`); `module/signInSteps.ts:375` (`#key-0`) | Breaks if an ML-KEM key is listed first, or a persona is raised |

Nothing in Keyring reads `keyRoles` or `keyAssurance`.

### 2.2 Post-quantum gaps

- No source file implements ML-DSA or ML-KEM.
- `packages/trust-tasks/src/documentProof.ts`: `verifyDocumentProof` (`:403`) filters a proof set to `eddsa-jcs-2022` and ignores every other sibling (`:433-441`), so a tampered or stripped ML-DSA proof passes; `verifyTrustTaskProof` (`:538`) rejects any array (`:546`); `signDocumentProof` (`:233`) emits one `eddsa-jcs-2022` proof.
- Key types are fixed in place: `module/vtaKeys.ts` (multicodec table), `module/oobSignIn.ts:297-300`, `module/uvKey.ts:69-72`, `packages/trust-tasks/src/tsp/hpke.ts:38-40` (KEM `0x0020` only), `tsp/rev3.ts` (indexed Ed25519 only).
- Both TSP vector fixtures carry a PQ identity and `direct-hpke-base-pq` (`tsp-rev3-spec-vectors.json`, `tsp-v1-spec-vectors.json`); no test opens it.
- Relationship DIDs are did:peer:0 (`packages/core/src/modules/vrc/vrc-manager.ts:569-606`), announced by basic message (`:1467-1514`) whose parser truncates longer DIDs (`:155`).

### 2.3 What upstream does

- **Level 2** is the default for new VTCs; the VTA can raise its own identity in place (VTI #3342, #3420, #3432).
- **Sign-in:** the operational exchange is `claim/0.4`, `prove/0.6` (carrying `identify/0.2`), `respond/0.4` (carrying `grant/0.4`), served at every level; the attested one at level 1 only (VTI #3417). Approvals by a level-2 or level-3 identity use `grant/0.5`, `respond/0.5`, `auth/step-up/approve-response/0.8`, `task-consent/decision/0.3`, signed for `authentication` (VTI #3464).
- **Proof sets** are accepted and every implemented proof verified, including at VTA request intake, and a signer supplies each algorithm it publishes (VTI #3066, #3377; VTI-KEY-222).
- **Suites:** `mldsa44-jcs-2024`, `mldsa65-jcs-2024`, `mldsa87-jcs-2024` (VTI #3228, #3236). ML-DSA values and Multikeys appear as `z` or `u`.
- **Hybrid TSP** is in the SDK and mediator (affinidi-tdk-rs #1266, VTI #3433, #3435, mediator #449). A sender uses the hybrid key only if the recipient publishes one and signs ML-DSA-65 only toward a hybrid or pq receiver; a classical wallet stays classical. The CESR code `1AAQ` is provisional, and the published TSP KEM key codec (`0x300000`) differs from the merged multicodec `0x120e` (VTI #3317).
- **Hybrid DIDComm** (ML-KEM-1024) is opt-in (affinidi-tdk-rs #1217, #1239).
- **Client DIDs:** VTI's PQ client DID is a `did:peer:2` with ML-DSA-65 (VTI #3399). A `pq`-posture VTA demands an ML-DSA proof for posture changes and identity creation (VTI #3404).
- **TLS:** VTI prefers X25519MLKEM768 (VTI #3057, #3061).
- `vta-browser-plugin` `packages/tsp-js` is classical only; its `packages/core/src/did/key-assurance.ts` reads `keyRoles` and is the oracle for our port.
- **Lab observation** (VTI `62fbf618`, mediator 0.71.1, stand-in client, not the app): a level-2 VTC accepts a classical member's Ed25519 signatures and X25519 encryption. After raising the VTA's own DID, a TSP exchange with a did:peer site timed out; not root-caused (VTI-Q58). With mediator 0.57.0 a raise gives HTTP 403 for about 5.5 minutes.

## 3. Design

Principles: a PQ proof or key is always beside a classical one; the suite comes from the proof and the key type from the verification method; one registry; capability is advertised or published, never a new member of a signed document.

### 3.1 Choosing keys and checking roles

- A signing key that authenticates a message (TSP, operational replies) comes from `authentication`, falling back to `assertionMethod`, then (resolver only) `verificationMethod[0]`. String references are dereferenced.
- A key that attests (credentials, status lists, invitations) comes from `assertionMethod`.
- An encryption key is the first `keyAgreement` entry **of a type the caller supports**, by registry type, never `[0]`.
- A key is addressed by the id found in the document, never a literal `#key-0`.
- **Roles:** when a resolved document has `keyRoles`, a reply must be signed by an `operational` key and an attestation artefact by an `attestation` key; a mismatch fails as a bad proof (VTI-KEY-088). Without `keyRoles`, no role check.
- **Purpose by exchange version:** sign-in and approval versions listed in §2.3 as operational require `authentication`; the earlier ones keep `assertionMethod`.

### 3.2 Registry, verification and proof sets

`packages/trust-tasks/src/crypto/registry.ts` (no Node or RN imports) holds every entry:

| Id | Public / seed codec | Public, signature or encapsulation (bytes) | Names |
|---|---|---|---|
| Ed25519 | `0xed` / `0x1300` | 32, 64 | `eddsa-jcs-2022`, `EdDSA` |
| X25519 | `0xec` / `0x1302` | 32, 32 | HPKE `0x0020` |
| P-256 | `0x1200` / `0x1306` | 33, 64 | `ES256` |
| ML-DSA-44 | `0x1210` / `0x131a` | 1312, 2420 | `mldsa44-jcs-2024` |
| ML-DSA-65 | `0x1211` / `0x131b` | 1952, 3309 | `mldsa65-jcs-2024` |
| ML-DSA-87 | `0x1212` / `0x131c` | 2592, 4627 | decode only |
| MLKEM768-X25519 | `0x120e` and `0x300000` | 1216, 1120 | HPKE `0x647a` |

- It exports `decodeMultikey`, `encodeMultikey`, `decodeMultibase` (`z` or `u`), `cryptosuite(name)`, `kem(idOrHpkeId)` and `publicKeyFromVerificationMethod(vm)`. ML-DSA never goes through Credo's key conversion, which throws on `0x1210`.
- **Codes and names are never removed or renumbered.** They are drafts, and a did:peer:4 hashes them into its identity, so a final code is added as an alias.
- Keyring produces `z`. **Assumption:** upstream accepts `z` from us. Reason: its verifiers take both. Fallback: emit `u`, a registry change.
- **Proof sets** (both verifiers, one function): `[]` is malformed; every proof must be `DataIntegrityProof`; value length is checked before verifying; each proof's key must be listed under its `proofPurpose` and have the suite's key type; all proofs name one signer; the set passes when every implemented proof verifies and at least one does; a lone unimplemented proof fails; an unimplemented sibling is skipped (VTI `proof_set.rs`). A caller may require suites (`requireSuites`). A single `eddsa-jcs-2022` proof in `verifyDocumentProof` keeps today's behaviour.
- **Published algorithms are required** (VTI-KEY-222): if the signer's document lists a PQ key under the proof's purpose (under the `attestation` role at level 2), a verifying proof by that key type must be present. It applies to every attestation artefact and to every document from a did:peer:4 signer. **Assumption:** replies from a did:webvh signer are not held to it, because no capture shows a level-1 VTC signing every reply twice. Fallback: extend the rule once §7.3's captures show it does.
- A did:webvh document comes from an Ed25519-signed log, so this rule gives integrity, not post-quantum authenticity, for VTC and VTA signers.
- ML-DSA is pure FIPS 204 with an empty context, from `@noble/post-quantum` pinned exactly at `0.7.1` (or the release current then, recorded in the PR). Its `@noble/*` pins are shared with our workspaces. The library is self-audited and claims no constant time.
- Long-lived evidence (retained witness outcome evidence, community membership credentials) sets `requireSuites` to ML-DSA when its producer publishes a PQ key. The 7-day VRCs and VWCs do not.

### 3.3 PQ relationship DIDs and custody

A did:peer:4, built by Keyring and created with `agent.dids.create` (numalgo 4, with a `keys` mapping for the KMS keys):

| Id | Key | Listed under | Custody |
|---|---|---|---|
| `#key-1` | Ed25519 | `authentication`, `assertionMethod` | Askar KMS |
| `#key-2` | X25519 | `keyAgreement` (first) | Askar KMS |
| `#key-pq` | ML-DSA-65 | `authentication`, `assertionMethod` (after `#key-1`) | seed record |
| `#key-kem` | MLKEM768-X25519 | `keyAgreement` (second) | seed record |

- **Assumption:** one ML-DSA-65 key serves documents and TSP (§11 Q1). Reason: `mldsa65-jcs-2024` exists and affinidi TSP takes no other ML-DSA size. Fallback: ML-DSA-44 for documents plus ML-DSA-65 for TSP, which lengthens the DID.
- **Assumption:** the KEM key is encoded with the codec affinidi TSP reads when §7.10 lands; Keyring decodes both (VTI-Q55).
- The **long form** is the identifier everywhere, because the witness and later verifiers have no stored record. Estimated length about 6,500 characters, under upstream's 8,192; §7.10 measures it and must fail creation above 8,192.
- `did:peer:2` is not used: Credo converts every key in it and throws on ML-DSA.
- **Seeds:** one random 32-byte seed per PQ key per relationship, in a `PqSeedRepository` in the wallet's Askar store, so export and restore carry it. Never derived from another secret. Read per operation, zero-filled after use, never cached or logged; deleted with its relationship. It passes through the JS heap as a string that cannot be zeroed, unlike Ed25519 keys, which sign inside Askar.
- **Assumption:** no Credo path converts every verification method of a relationship DID (the throwing paths found are DIDComm envelope code acting on connection DIDs). Fallback: a `.yarn/patches/` guard that skips unconvertible methods.
- A did:peer:4 cannot rotate in place; a new key means a new ceremony.

### 3.4 Signing a sibling proof

- `signDocumentProof` takes `postQuantum?: { signer: PqSigner; verificationMethodId }`, where `PqSigner` is `{ keyType; publicKey; sign(message) }`. Both proofs are over the unsigned document; the Ed25519 proof comes first. Without the option, output is byte-identical to today's.
- It is added when the signing DID and the stored counterparty DID are both PQ relationship DIDs, through one helper at every `signDocumentProof` call that signs under `myRelationshipDid`: `confirmItsYou.ts`, `genericApproval.ts`, `witnessCeremony.ts`, `approverRole.ts`, `guardianEvidence.ts`, `ceremony.ts`, `module/sharedConnectCeremony.ts`, `module/sharedConnectCredential.ts` (the last two add nothing while their DIDs are did:peer:0).
- Once a PQ relationship DID exists, the sibling is sent even with the flag off, because peers require it.
- Flag `postQuantum`, off by default: a per-device Developer switch built like `enableTspCarriage`. It decides whether new PQ DIDs and keys are made.

### 3.5 Capability and when the DID is made

- A wallet with the flag on answers discovery with the `vrc/relationships/propose` entry as `{ type, offeredExt: ["https://keyring.id/ext/pq-relationship/0.1"] }`. A separate type URI would never match the query's slug filter (`ceremony.ts:227`).
- **Proposer:** in `openRelationshipExchange` (`ceremony.ts:477`), if the answer offers the extension, replace the bootstrap DID with a PQ relationship DID before proposing.
- **Responder:** in `acceptRelationshipProposal` (`ceremony.ts:1288`), on a first exchange, if the propose names a well-formed PQ relationship DID, do the same before responding.
- Replacement happens inside `getOrCreateRelationshipDid`'s per-counterparty serialisation, updates the repository and connection metadata together, is idempotent, and never happens on an upgrade exchange. The propose and response already overwrite the counterparty DID.
- With the flag on, the R-Card is issued after acceptance (`issueRCardForAcceptedExchange`), not at announcement, so nothing is signed under the bootstrap DID first.
- Older peers never receive a PQ DID or a proof array.

### 3.6 Transports

- **TSP codec.** `tsp/hpkePq.ts`: HPKE Base with KEM `0x647a` (ML-KEM-768 + X25519, the X-Wing construction, `ml_kem768_x25519` in `@noble/post-quantum`), KDF `0x0001`, AEAD `0x0003`. `rev3.ts` learns CESR `1AAQ` (ML-DSA-65). `ports.ts` gains a `KemDecapsulator`, and `ResolvedVidKeys` gains registry key types, defaulting to classical. The KEM codepoint's IANA name differs from its construction, so a decapsulation failure is first treated as a wrong KEM.
- **Selection**, as affinidi does: hybrid encryption when the recipient publishes a hybrid key; ML-DSA-65 signature when the receiver is hybrid and we publish an ML-DSA-65 key; otherwise classical.
- **We publish hybrid keys only once we can open hybrid frames**, because publishing changes what peers send us.
- **Wallet to wallet:** hybrid TSP between PQ relationship DIDs, on the route [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md) provides. Relationship traffic on DIDComm stays classical.
- **Wallet to VTA and VTC:** the DIDs whose keys the wallet holds (the DID it uses to manage its agent) move to a did:peer:4 with the §3.3 key set, with the agent's ACL moved by `acl/swap-key`. **Assumption:** VTI and the mediator accept a did:peer:4 with these keys as a client DID (VTI-Q56). Fallback: build the did:peer:2 string VTI uses, outside Credo's registrar; failing that, stay classical to the agent. A persona's keys are held by the VTA, so its posture is raised there, not by the wallet.
- **Mediator floor:** v0.71.1 for hybrid TSP and level-2 peers. An older mediator keeps classical traffic working with level-1 peers.
- **DIDComm:** X25519 (§11 Q2).
- **TLS:** the inventory records which endpoints negotiate X25519MLKEM768; enabling it is a server setting.

### 3.7 VTA and VTC interactions

| Interaction | Level 2 | Post-quantum |
|---|---|---|
| VTC credentials, invitations, status lists | attestation key, `assertionMethod` | verify both proofs; require ML-DSA when published |
| VTC and VTA replies, notices, approvals | operational key, `authentication` | proof sets accepted if sent |
| QR sign-in | operational exchange, falling back to the attested one only on `unsupportedVersion` | none |
| Wallet or persona proofs to a VTA or VTC | level-1 persona signs as today | accepted classically; a `pq` VTA's posture and identity-creation tasks get the ML-DSA sibling from the wallet DID of §3.6 |
| A persona raised to level 2 | approval versions of §2.3 | the VTA signs its own proof set |

`grant/0.4` carries the request's `purpose`, and a login grant has `sessionEndsAt` and no `aclScope`; `identify/0.2` shows 2 or 4 digits (VTI #3417). The VTA signs both (`vta-service` sign-in gate), so the person's agent needs a vta-service that includes VTI #3417 (`vta-service-v0.111.0` does). With an older agent, a level-1 community is signed in to by the attested exchange; a level-2 community reports that the agent needs an update.

**Do not raise the level of a persona DID in use until §7.4 ships.**

## 4. Constraints (cited)

- VTI-KEY-087/088: a level-2 community answers sign-in with its operational key; a reply signed by an attestation key is refused (dtgwg-vti-spec, as implemented by VTI #3417).
- VTI-KEY-089/234: level-2 approvals are verified under `authentication` and only under the operational role (VTI #3464).
- VTI-KEY-222: a signer supplies each published algorithm and a verifier requires it (VTI #3377).
- Trust Tasks framework 1.0: a consumer that does not implement a proof's `cryptosuite` **MUST** reject with `proofInvalid`; a recipient publishing an ML-DSA key is taken to verify ML-DSA; a task specification may require a quantum-resistant suite. It describes `proof` as one object and is silent on sets (VTI-Q57).
- FIPS 203 and 204. ML-DSA cryptosuites, HPKE PQ KEMs and the multicodec codes are drafts.
- `packages/trust-tasks` takes no Node-only or RN-only imports.

## 5. Decisions and rejected alternatives

- **Sibling proofs, not composite signatures:** composite is an unused draft; siblings are what communities send.
- **Verify and speak level 2 before any PQ work:** level 2 is classical and already the default for new communities.
- **Relationship DIDs first** (Brendan, 2026-12-04): they need no agent. A VTA-held persona's PQ keys are the VTA's to publish.
- **did:peer:4**, not did:peer:2, a second did:key, or did:web: Credo cannot build the first, the second splits the signer, the third publishes a pairwise document.
- **No Credo KMS patch:** signing goes through `PqSigner`, verification through the registry.
- **PQ confidentiality over TSP only:** hybrid DIDComm needs ML-KEM-1024 inside patched Credo.
- **Replace the bootstrap DID inside the exchange**, not defer it: older peers need the announcement.
- **Random seeds, not derivation:** a derivation is a permanent format and links relationships.
- **Fresh VTCs for level-2 tests** (Brendan, 2026-12-23): no supported way was found to raise an existing community, and upstream advises against rotating a VTC host DID.
- **No `@noble` alternative in native code:** revisit if §8's timing probe fails.

## 6. UX

Not applicable: no new screen or state. Sign-in keeps its screens and error copy. One Developer switch, "Post-quantum" (testID `TogglePostQuantum`), sits beside the TSP switch.

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Steps 7.1 and 7.2 ship together in one compatibility pull request, ahead of and separate from the rest.

| Lane | Owner | Steps |
|---|---|---|
| Compatibility | Keyring maintainers | 7.1, 7.2, 7.4, 7.14 |
| Verification | Keyring maintainers | 7.5, 7.6, 7.7 |
| Wallet to wallet | Keyring maintainers | 7.8, 7.10, 7.11, 7.12 |
| Transport | Keyring maintainers | 7.9, 7.13 |
| Lab | Keyring maintainers | 7.3, 7.15 |

```mermaid
flowchart LR
    S1[7.1 keys] --> S3[7.3 level-2 lab]
    S2[7.2 sign-in] --> S3
    S3 --> S4[7.4 roles]
    S5[7.5 registry] --> S6[7.6 ML-DSA]
    S6 --> S7[7.7 proof sets]
    S6 --> S8[7.8 signer]
    S5 --> S9[7.9 TSP codec]
    S6 --> S9
    S7 --> S10[7.10 PQ DIDs]
    S8 --> S10
    S9 --> S10
    S10 --> S11[7.11 siblings]
    S11 --> S12[7.12 witness]
    S10 --> S13[7.13 hybrid TSP live]
    S4 --> S13
    S4 --> S14[7.14 level-2 approvals]
    S11 --> S15[7.15 end-to-end proof]
    S12 --> S15
    S13 --> S15
    S14 --> S15
    linkStyle 3,7,10,13,18 stroke-width:4px
```
The thick edges from registry to ML-DSA, TSP codec, PQ DIDs, hybrid TSP and the final proof are the critical path. The compatibility lane, the registry lane and the TSP codec run in parallel.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| compatibility PR | 7.1, 7.2 | main | none |
| 1 of 13 | 7.3 | feat/post-quantum-plan | compatibility PR |
| 2 of 13 | 7.4 | PR 1 | PR 1 |
| 3 of 13 | 7.5 | feat/post-quantum-plan | none |
| 4 of 13 | 7.6 | PR 3 | PR 3 |
| 5 of 13 | 7.7 | PR 4 | PR 4 |
| 6 of 13 | 7.8 | PR 4 | PR 4 |
| 7 of 13 | 7.9 | PR 4 | PR 4 |
| 8 of 13 | 7.10 | PR 7 | PRs 5, 6, 7 |
| 9 of 13 | 7.11 | PR 8 | PR 8 |
| 10 of 13 | 7.12 | PR 9 | PR 9 |
| 11 of 13 | 7.13 | PR 8 | PRs 2, 8 |
| 12 of 13 | 7.14 | PR 2 | PR 2 |
| 13 of 13 | 7.15 | PR 11 | PRs 10, 11, 12 |

### 7.1 Peer signing keys (compatibility PR)

**Owner:** Keyring maintainers

Apply §3.1's authentication-first rule in `createVtiVidResolver` and `createCredoVidResolver`, dereferencing string references; check the join manifest reply under the purpose it declares.
Acceptance: a level-2-shaped did:webvh document resolves to the `authentication` key in both resolvers and a frame signed by it verifies, while one signed by the attestation key is refused; a level-1 document resolves as today; a level-2 did:webvh log with pre-rotation resolves through Credo and keeps `keyRoles` (first test written; if it fails, the fix is part of this step).

### 7.2 Operational sign-in exchange (compatibility PR)

**Owner:** Keyring maintainers

Add `claim/0.4`, `prove/0.6` with `identify/0.2`, `respond/0.4` with `grant/0.4` to `oobSignIn.ts` and `oobSignInAgent.ts`: try them first, fall back to the attested versions only on `unsupportedVersion`, require `authentication` on operational answers.
Acceptance: unit tests for each new document against the registry schemas; a mixed-purpose answer is refused; an agent that will not sign the new documents falls back to the attested exchange at a level-1 community; the fallback path keeps today's tests green; existing and new versions appear in the version table tests.

### 7.3 Level-2 lab

**Owner:** Keyring maintainers

Update `scripts/openvtc/local-vti-stack/up.sh`: VTI at `vtc-service-v0.58.0` or later; mediator built from `affinidi-messaging-mediator` v0.71.1 (the script builds it from `affinidi-tdk-rs`, which no longer holds it); `key_assurance_level = 2` in the VTC setup file; the VTA stays at level 1; check `pnm vta tasks --check vta/dids/attest/0.1`. Mint a fresh VTC.
Acceptance, recorded in the PR: the VTC document shows level 2, `keyRoles`, one `authentication` and two `assertionMethod` keys; DIDComm pass (join, membership credential, status list, notices, approvals, QR sign-in); TSP pass on a second VTC with `transports = ["tsp","didcomm"]`; one level-1 run as regression; captured documents committed as fixtures.

### 7.4 Roles and keys by type

**Owner:** Keyring maintainers

Implement the rest of §3.1 (roles, `keyAgreement` by type, no `#key-0` literals).
Acceptance: on the 7.3 fixtures a reply signed by an attestation key and a credential signed by the operational key are refused; a document listing an ML-KEM key first still yields X25519; a persona whose signing key is not `#key-0` can sign in.

### 7.5 Registry and crypto inventory

**Owner:** Keyring maintainers

This plan's §3.2 registry replaces the tables of this plan's §2.2. `docs/CRYPTO_INVENTORY.md` lists every sign, verify, encrypt and key-storage operation, and each TLS endpoint with whether it negotiates X25519MLKEM768, measured with `openssl s_client -groups X25519MLKEM768`.
Acceptance: round-trip of every entry in `z` and `u`; a guard test fails on a multicodec literal outside the registry or on a removed entry; existing suites pass.

### 7.6 ML-DSA verification

**Owner:** Keyring maintainers

Add `@noble/post-quantum`; wire ML-DSA-44 and -65 verifiers.
Acceptance: both proofs of `vtc-status-list-proof-set.json` verify; ML-DSA-65 verifies a VTI-made fixture; flipped bit and wrong length fail; a timing probe for keygen, sign and verify exists.

### 7.7 Proof-set policy in both verifiers

**Owner:** Keyring maintainers

§3.2's proof-set and published-algorithm rules and `requireSuites`.
Acceptance: a tampered ML-DSA proof fails (passes today); an ML-DSA-only set verifies; `verifyTrustTaskProof` accepts the captured set; empty set, wrong purpose, wrong key type and two signers fail; a did:peer:4 document stripped to Ed25519 fails; a status list stripped to Ed25519 from a signer publishing ML-DSA fails; all callers' suites stay green.

### 7.8 Seed custody and signer

**Owner:** Keyring maintainers

§3.3 seeds and §3.4's `PqSigner`.
Acceptance: two proofs each verify over the unsigned document; export and restore keep signing; nothing captured from loggers or `remote-logs` contains a seed; signing after lock fails; timing medians from one iPhone and one Android phone are in the PR. **Assumption:** under 250 ms per signature. Fallback: the flag stays off until a native module replaces the signer.

### 7.9 Hybrid TSP codec

**Owner:** Keyring maintainers

§3.6 codec and selection.
Acceptance: `direct-hpke-base-pq` from both fixtures opens, verifies and re-packs byte for byte; frames made by affinidi-tsp's `pq` feature open, and ours open there (committed vectors and the command that made them); tampering fails; with no hybrid recipient, output is unchanged.

### 7.10 PQ relationship DIDs and capability

**Owner:** Keyring maintainers

§3.3 and §3.5.
Acceptance: the DID resolves from its long form on a fresh agent; length is recorded and under 8,192; the real-order test (announce, discovery, propose, accept, response) ends with two PQ DIDs and no R-Card under a bootstrap DID; with either flag off, two did:peer:0 as today; a restart between replacement and propose resumes; DIDComm suites stay green.

### 7.11 Sibling proofs on relationship documents

**Owner:** Keyring maintainers

§3.4 at every call site; shared-connect's `proofOf` finds the Ed25519 proof anywhere in a set.
Acceptance: two proofs when both DIDs are PQ, one otherwise, two still after the flag is turned off; `yarn e2e:vrc` variants with the flag on one side and both, plus `yarn e2e:vrc:witnessed`; message sizes recorded.

### 7.12 Witness

**Owner:** Keyring maintainers

The witness verifies wallet sets (through §7.7) and signs its own replies with a sibling from a separate witness signing DID with its own ML-DSA seed in configuration, which the wallet learns from the session. Credo builds the witness's connection documents, which have no slot for a PQ key.
**Assumption:** a separate signing DID. Fallback: a Credo patch to the connection document builder.
Acceptance: a two-proof submit is accepted and a stripped one refused; the wallet verifies the witness's set; an older wallet still accepts the reply.

### 7.13 Hybrid TSP, live

**Owner:** Keyring maintainers

Wallet to wallet between PQ relationship DIDs, and the wallet's agent-management DID of §3.6 toward a hybrid-posture VTA and a VTC.
Acceptance, on the lab with mediator 0.71.1: frames between two wallets, wallet and VTA, wallet and VTC are hybrid in both directions (from mediator and server logs); a classical peer still works; after `acl/swap-key` the old DID is refused and the new one works; through an older mediator the wallet falls back or reports the failure rather than dropping messages.

### 7.14 Level-2 persona approvals

**Owner:** Keyring maintainers

`grant/0.5`, `respond/0.5`, `approve-response/0.8`, `decision/0.3` when the persona is level 2 or 3, signed for `authentication`; earlier versions otherwise.
Acceptance: per-version unit tests; a raised lab persona signs in and approves.

### 7.15 End-to-end proof

**Owner:** Keyring maintainers

Acceptance: the §8 matrix run and recorded, on physical phones where marked.

## 8. Testing

| Claim | Command or place | Negative cases | Gate |
|---|---|---|---|
| Keys, roles, sign-in, registry, proof sets, signer, DIDs | `cd packages/core && yarn test`; `packages/credo-tsp-adapter` and `packages/witness-server` `yarn test` | listed per step | CI |
| TSP hybrid | vector tests in `packages/core` | tamper, wrong KEM, wrong length | CI |
| Level 2 against a real VTC | 7.3 stack, by hand | level-1 regression | recorded in PR |
| Two-wallet PQ | `yarn e2e:vrc` and `:witnessed` with the flag on one side and both | one side off | by hand |
| Hybrid to VTA and VTC | 7.3 stack with a hybrid-posture VTA | classical peer, old mediator | by hand |
| Speed and hardware attestation unaffected | physical iPhone and Android, `yarn e2e:vrc:devices` | | attended |

Simulators cannot show attestation or real signing speed. The lab says nothing about hosted agents, which may run another version. No testing requirement came with the request beyond testing against a level-2 VTC (§7.3).

## 9. Security, privacy, migration and rollout

- **Harvest now, decrypt later:** addressed only for hybrid TSP traffic after both ends publish hybrid keys.
- **Forgery and stripping:** under a PQ relationship DID the ML-DSA proof is required. The exchange itself rests on classical DIDComm, so an attacker who breaks it in real time can substitute a DID.
- **Classical resolution:** did:webvh logs, did:peer:0, did:key and connection DIDs stay forgeable by a quantum attacker.
- **Seeds** are more exposed in use than Ed25519 keys (§3.3); backups are only as strong as the export password.
- **Size** grows by several kilobytes per document and DID; TSP's long frame form is exercised in 7.13.
- **Privacy:** pairwise DIDs and per-relationship seeds add no correlator. The discovery extension tells a peer the wallet's capability.
- **Migration:** no stored credential or existing relationship changes. New PQ DIDs apply to new relationships only.
- **Rollout:** compatibility fixes ship first; verification (7.7) ships in a release before any wallet turns the flag on; the flag is per device and off by default.
- **Rollback:** turning the flag off stops new PQ DIDs; existing ones keep signing both proofs.

## 10. Upstream asks and blocked on whom

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Settle the TSP ML-DSA CESR code and the KEM key codec, and publish PQ TSP vectors | VTI-Q55 | 7.9, 7.10 (stability, not start) | Decode both codecs; follow affinidi; flag off by default |
| Accept a did:peer:4 with ML-DSA-65 and MLKEM768-X25519 as a client DID at the VTA and mediator | VTI-Q56 | 7.13 | did:peer:2 string, else classical to the agent |
| State proof-set and `z`/`u` rules in the framework | VTI-Q57 | 7.7 (none) | VTI's behaviour |
| Explain TSP to a did:peer timing out after the VTA's DID is raised | VTI-Q58 | 7.3, 7.13 | Keep the VTA at level 1 for TSP to peers |

Upstream delivers its own parts. Also needed: a mediator at 0.71.1 or later wherever testers connect (whoever runs each mediator), physical phones for 7.8 and 7.15.

## 11. Open questions

**Q1. The signing key in a PQ relationship DID.** Decides: Brendan, before 7.10, since a DID cannot be changed afterwards.
- **Recommendation: one ML-DSA-65 key.** It signs both documents and TSP.
- ML-DSA-65: one key, TSP-capable; differs from the ML-DSA-44 communities use, so Keyring verifies both; 889 bytes more per signature than ML-DSA-44.
- ML-DSA-44 only: smaller; post-quantum TSP between wallets cannot be signed.
- Both: matches each use; DID length approaches the 8,192 limit.

**Q2. Post-quantum DIDComm.**
- **Recommendation: not doing it; move post-quantum traffic to TSP.**
- TSP only: no new patch in Credo; DIDComm traffic stays exposed to later decryption.
- Add the ML-KEM-1024 envelope: protects today's default carriage; a large, permanent patch to `@credo-ts/didcomm`.

## 12. Reviews

| Rev | Companion |
|---|---|
| 1 | [`2026-12-23-bam.md`](./post-quantum-plan/2026-12-23-bam.md) — what upstream overtook in the earlier draft, the format choice, and the precision check |
