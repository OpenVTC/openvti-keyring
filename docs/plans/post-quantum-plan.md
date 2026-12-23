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

A person keeps joining communities, signing in by QR code and connecting with other people as they do today. Communities created on current software now use separate keys for separate jobs ("level 2"), and Keyring cannot fully talk to them: from reading the code, QR sign-in fails and some messages would be dropped. Those two fixes come first. After them, what people sign to each other and send each other gains protection meant to survive a future quantum computer, where both ends support it. (§1, §2)

```mermaid
flowchart LR
    A[Join a community] --> B[Sign in by QR code]
    B --> C[Connect with a person]
    C --> D[Exchange credentials]
    D --> E[Messages, protected where both ends can]
```
The journey is unchanged: no new screen is added. (§6)

**What it claims, and does not.** The documents two wallets exchange gain post-quantum signatures and encryption only when both wallets support it and have the switch on. Requests to the person's agent gain both; the agent's answers gain encryption, and communities get neither yet. Chat and the contact card stay classical. Nothing already sent is protected. A relay can still see who is connected and when. DIDComm messages, the credentials' own signatures, hardware-held keys and community logs stay classical. A community's post-quantum signature shows the content was not altered; it does not by itself prove origin while the community's published record is signed classically. (§1.2, §9)

**How it works underneath**

```mermaid
flowchart LR
    W[Wallet] <-->|hybrid, inside the existing connection| P[Other wallet]
    W <-->|hybrid, through a current mediator| V[Personal agent]
    W <-->|classical| C[Community, level 2]
    V -->|holds the keys that sign credentials| C
```
Between wallets, the protected message travels inside the connection they already have. To the agent it goes through a mediator at 0.71.1 or later. Communities cannot receive it yet. (§3.6)

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Level-2 peers' messages are accepted and QR sign-in works | Unit tests with a level-2 document, then a fresh level-2 community | CI, then the local stack | Not built |
| A tampered post-quantum signature is refused | Tests on a real community status list | CI | Not built |
| Two wallets exchange post-quantum signed documents | Two-device runs with the switch on one side and both | Emulator and simulator, by hand | Not built |
| Signatures and hybrid messages interoperate with other implementations | Specification vectors, and vectors made in both directions with the Rust libraries | CI | Not built |
| Wallet and agent exchange hybrid messages | A lab agent raised to `hybrid` | Local stack, by hand | Not built |
| Signing is fast enough on a phone | Timing probe | Physical iPhone and Android, by hand | Not measured |

**Where it stands:** draft, nothing built. The wallet-to-wallet part waits on nobody. Post-quantum messaging with an agent needs a mediator at 0.71.1 or later where testers connect and an agent raised to `hybrid`; with a community it waits on upstream. The TSP code points are provisional. (§10)

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Which post-quantum signing key does a relationship identity carry? | One ML-DSA-65 key, because post-quantum TSP accepts only that size and two keys would not fit (§11 Q1) | Brendan | Before step 7.10 |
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
| Wallet to wallet | Verifies and signs ML-DSA sibling proofs under relationship DIDs; hybrid TSP between those DIDs, inside the existing DIDComm connection |
| VTA | Verifies its replies and proof sets at level 2; hybrid TSP and ML-DSA proof sets for the DID the wallet manages its agent with; approval versions for a level-2 persona |
| VTC | Verifies ML-DSA on credentials, invitations and status lists; key-role checks; classical transport until a VTC can open hybrid TSP (VTI-Q59) |
| Transports | TSP hybrid suite in our codec; mediator floor; TLS inventory; DIDComm stays classical |
| Crypto agility | One registry of key types, KEMs and suites; a crypto inventory |

The plan has no tiers. Every step is in scope; §7.0 gives the order and what runs in parallel.

### 1.2 Non-goals and non-claims

- **Nothing retroactive.** Traffic recorded before a hybrid TSP message stays exposed to harvest-now-decrypt-later.
- **No post-quantum DIDComm** (§11 Q2). Credo packs DIDComm inside the patched `@credo-ts/didcomm`.
- **No PQ on credentials signed through Credo's JSON-LD signer** (the ceremony VRC, R-Card, legacy VRC offer, VWCs, the witness VP). The Trust Task documents around them carry the sibling.
- **No PQ for shared-connect relationships.** That path has no discovery exchange, so no capability carrier; its DIDs stay did:peer:0. Its receiver reads proof sets (§7.10).
- **No PQ for persona DIDs from the wallet.** Their keys are the VTA's; the wallet borrows only Ed25519 and X25519 copies (§3.7).
- **Classical, and unchanged by this plan:** the R-Card (contact details), chat messages and the legacy basic-message exchange (DIDComm), wallet-to-witness transport, the contact continuity check (a box sealed to an X25519 key derived from the relationship DID's Ed25519 key, `vrc/contacts/continuityCrypto.ts`), agent-connect pairing and chat keys, room and MLS encryption, KERI/ACDC cards, and the lock key of a sign-in link (upstream accepts only an Ed25519 `did:key`).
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
- **Hybrid TSP:** encryption to an MLKEM768-X25519 key. The signature on the frame is chosen separately (§3.6) and may still be Ed25519; where this plan means both, it says so.
- **Posture:** `classical`, `hybrid` or `pq`, declared in a DID document as `cryptoPosture`. Upstream computes an **effective posture**: the declared one, capped at what the listed keys and services support.
- **Manager DID:** the DID whose keys this phone holds and uses to manage its agent (`createVtiClientDid`), a did:peer:2.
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

| Agent and community answers must be for `assertionMethod`, or a single proof | `connected-agents/services.ts:1087`, `connected-agents/carriage.ts:55`, `connected-agents/pairClaim/messages.ts:149`, `vtcApprover/identitySignature.ts:142` (one proof, and `#key-0` at `:195`), `module/consentCheck.ts:91` | A VTA raised to level 2 answers for `authentication`, and at `hybrid` with a proof set: both refused |
| Persona keys adopted by position | `module/vtiAdoptIdentities.ts:82-84` (first `assertionMethod`, first `keyAgreement`); `connected-agents/driver.ts:103` (`#key-0`) | For a level-2 persona this borrows an attestation key |
| Own-key lookup by position | `module/vtiTsp.ts:134` (`tspSessionForManager`, which also uses one Ed25519 key for both ports); `credo-tsp-adapter/src/identity.ts` (`firstSigningVerificationMethod`); `witness-server/src/WitnessService.ts:916,1057,1083,1125,1166` | Breaks once a DID lists more than one signing key or a separate X25519 key |
| Key conversion inside a scan | `packages/trust-tasks/src/v2Binding.ts:136-139` (`senderKeyBelongsToClaimedDid`) | An ML-KEM entry throws instead of being skipped, so the sender is not matched |

Nothing in Keyring reads `keyRoles` or `keyAssurance`. An agent on default settings already lists an ML-KEM-1024 key, because VTI advertises hybrid DIDComm for its own DID unless told not to; so key choice by type matters before any posture is raised.

### 2.2 Post-quantum gaps

- No source file implements ML-DSA or ML-KEM.
- `packages/trust-tasks/src/documentProof.ts`: `verifyDocumentProof` (`:403`) filters a proof set to `eddsa-jcs-2022` and ignores every other sibling (`:433-441`), so a tampered or stripped ML-DSA proof passes; `verifyTrustTaskProof` (`:538`) rejects any array (`:546`); `signDocumentProof` (`:233`) emits one `eddsa-jcs-2022` proof.
- A third Data Integrity verifier, `packages/core/src/modules/rooms/real/files/sender.ts` (`checkSender`), has its own suite list and reports a set with an ML-DSA member as unconfirmed.
- The wallet-to-wallet TSP carriage (`module/TspCarriage.ts`, on by default) packs under the two **connection** DIDs and travels inside the existing DIDComm connection; relationship DIDs are never TSP addresses today.
- Credo resolves did:peer:2 by converting every key and throws on ML-DSA and ML-KEM (`peerDidNumAlgo2`), so such a DID fails with `notFound`. It resolves a long-form did:peer:4 without converting keys.
- Key types are fixed in place: `module/vtaKeys.ts` (multicodec table), `module/oobSignIn.ts:297-300`, `module/uvKey.ts:69-72`, `packages/trust-tasks/src/tsp/hpke.ts:38-40` (KEM `0x0020` only), `tsp/rev3.ts` (indexed Ed25519 only).
- Both TSP vector fixtures carry a PQ identity and `direct-hpke-base-pq` (`tsp-rev3-spec-vectors.json`, `tsp-v1-spec-vectors.json`); no test opens it.
- Relationship DIDs are did:peer:0 (`packages/core/src/modules/vrc/vrc-manager.ts:569-606`), announced by basic message (`:1467-1514`) whose parser truncates longer DIDs (`:155`).

### 2.3 What upstream does

- **Level 2** is the default for new VTCs. A new VTA is level 1 unless its operator chooses level 2, and can raise its own identity in place (VTI #3342, #3420, #3432).
- **Sign-in:** the operational exchange is `claim/0.4`, `prove/0.6` (carrying `identify/0.2`), `respond/0.4` (carrying `grant/0.4`), served at every level; the attested one at level 1 only (VTI #3417). In the operational exchange the answers and `identify/0.2` are signed for `authentication`, but `grant/0.4` is still signed for `assertionMethod`. Approvals by a level-2 or level-3 identity use `grant/0.5`, `respond/0.5`, `auth/step-up/approve-response/0.8`, `task-consent/decision/0.3`, signed for `authentication` (VTI #3464).
- **Proof sets** are accepted and every implemented proof verified, including at VTA request intake, (VTI #3066, #3377). A VTA or VTC requires each algorithm the signer binds to `attestation` (VTI-KEY-222). VTI's design has a `hybrid` VTA sign its replies with Ed25519 and ML-DSA-65; the baseline code was not seen doing so, so Keyring accepts one proof or two.
- **Suites:** `mldsa44-jcs-2024`, `mldsa65-jcs-2024`, `mldsa87-jcs-2024` (VTI #3228, #3236). They do not share a hash: ML-DSA-44 uses SHA-256, **ML-DSA-65 uses SHA-384**, ML-DSA-87 uses SHA-512 (affinidi `affinidi-data-integrity/src/suite_ops.rs`). `mldsa65-jcs-2024` writes its value as base64url (`u`); verifiers decode by the prefix, so both are read.
- **Hybrid TSP** is in the SDK, the VTA and the mediator (affinidi-tdk-rs #1266, VTI #3433, #3435, mediator #449). Encryption and signature are chosen by different rules (`did_resolver.rs`, `posture.rs`):
  - *Encryption* uses the key a `TSPTransport` service names as `encryptionKey`, else the recipient's first hybrid key, ahead of X25519. A hybrid key that does not decode is an error, never a reason to use X25519.
  - *Signature* is ML-DSA-65 only when the **receiver's effective posture** is `hybrid` or `pq` and the sender holds the key. Listing keys is not enough: the document must declare `cryptoPosture`, have `keyRoles`, and support every service it names (a `DIDCommMessaging` service needs an ML-KEM-1024 key). A did:peer:2 has no place to declare it.
  - The CESR code `1AAQ` is provisional. The published key codec is `0x300000`, the only one affinidi reads; the merged multicodec is `0x120e` (VTI #3317).
- **Hybrid DIDComm** (ML-KEM-1024, `didcomm/v2;env=pq-hybrid`) is used only toward a recipient that lists it (affinidi-tdk-rs #1217, #1239); VTI lists it for a VTA's own DID by default.
- **Client DIDs:** VTI's post-quantum client DID (VTI #3399) is a did:peer:2 of about 6,800 characters: Ed25519, X25519, ML-DSA-65, ML-KEM-1024 and MLKEM768-X25519, plus a DIDComm service. It takes over an existing access entry with `acl/swap-key/0.1` and signs every request with an Ed25519 and ML-DSA-65 proof set.
- **DID length limits.** The Trust Tasks bound is 8,192 characters. The mediator (0.71.0 or later) refuses more than 4,096 *counted* bytes; its resolver leaves one ML-DSA key and one KEM key of each kind uncounted **in a did:peer:2 only**. A did:peer:4 is counted in full.
- **A `pq` node** must refuse any classical message, request or reply (VTI-KEY-225). At the baseline the VTA enforces it for posture and identity-creating tasks (VTI #3404), and a mediator account can set `requirePq`.
- **VTC transport:** `vtc-service` loads one Ed25519 and one X25519 key for messaging and nothing that opens hybrid TSP (`setup/bundle.rs`, `server.rs`; read, not measured).
- **TLS:** VTI prefers X25519MLKEM768 (VTI #3057, #3061).
- `vta-browser-plugin` `packages/tsp-js` is classical only; its `packages/core/src/did/key-assurance.ts` reads `keyRoles` and is the oracle for our port.
- **Lab observation** (VTI `62fbf618`, mediator 0.71.1, stand-in client, not the app): a level-2 VTC accepts a classical member's Ed25519 signatures and X25519 encryption. After raising the VTA's own DID, a TSP exchange with a did:peer site timed out; not root-caused (VTI-Q58). A client choosing the VTA's attestation key, as this plan's §2.1 describes for Keyring, would show the same symptom. DIDComm kept working. With mediator 0.57.0 a raise gives HTTP 403 for about 5.5 minutes.

## 3. Design

Principles: a PQ proof or key is always beside a classical one; the suite comes from the proof and the key type from the verification method; one registry; capability is advertised or published, never a new member of a signed document.

### 3.1 Choosing keys and checking roles

- A signing key that authenticates a message (TSP, operational replies) comes from `authentication`, falling back to `assertionMethod`, then (resolver only) `verificationMethod[0]`. String references are dereferenced.
- A key that attests (credentials, status lists, invitations) comes from `assertionMethod`.
- For our own DIDs the signing key is the Ed25519 one, found by type, and key agreement uses the private key behind the listed X25519 method (as `identityFromDid` already does), never a conversion of the signing key when a separate one is listed.
- An encryption key is the first `keyAgreement` entry **of a type the caller supports**, by registry type, never `[0]`; an entry of an unknown type is skipped, not converted.
- A key is addressed by the id found in the document, never a literal `#key-0`.
- **Roles:** when a resolved document has `keyRoles`, a reply must be signed by an `operational` key and an attestation artefact by an `attestation` key; a mismatch fails as a bad proof (VTI-KEY-088). Without `keyRoles`, no role check.
- **Replies signed for `authentication`** are accepted only with our identifier as `recipient`, inside the issue window, and with an `id` not seen before (VTI-KEY-107). For a sign-in answer our identifier is the lock key.
- **Purpose of a reply** comes from one helper, `expectedReplyPurpose(document)`: `authentication` when the responder has `keyRoles`, otherwise today's purpose at that call. It is used at every site this plan's §2.1 lists, which also accept a proof set.
- **Purpose by exchange version:** the answers of `claim/0.4` and `prove/0.6`, and `identify/0.2`, `grant/0.5`, `approve-response/0.8` and `decision/0.3` require `authentication`. `grant/0.4` and every earlier version keep `assertionMethod`. The farm sign-in (`module/farmSignIn.ts`: claim 0.2, prove, grant and respond 0.3) is unchanged.

### 3.2 Registry, verification and proof sets

`packages/trust-tasks/src/crypto/registry.ts` (no Node or RN imports) holds every entry:

| Id | Public / seed codec | Public, signature or encapsulation (bytes) | Names | Hash, value encoding we write |
|---|---|---|---|---|
| Ed25519 | `0xed` / `0x1300` | 32, 64 | `eddsa-jcs-2022`, `EdDSA` | SHA-256, `z` |
| X25519 | `0xec` / `0x1302` | 32, 32 | HPKE `0x0020` | |
| P-256 | `0x1200` / `0x1306` | 33, 64 | `ES256` | |
| ML-DSA-44 | `0x1210` / `0x131a` | 1312, 2420 | `mldsa44-jcs-2024` | SHA-256, verify only |
| ML-DSA-65 | `0x1211` / `0x131b` | 1952, 3309 | `mldsa65-jcs-2024` | **SHA-384**, `u` |
| ML-DSA-87 | `0x1212` / `0x131c` | 2592, 4627 | decode only | |
| MLKEM768-X25519 | `0x300000` (written), `0x120e` (read) | 1216, 1120 | HPKE `0x647a` | |

- It exports `decodeMultikey`, `encodeMultikey`, `decodeMultibase` (`z` or `u`), `cryptosuite(name)`, `kem(idOrHpkeId)` and `publicKeyFromVerificationMethod(vm)`. ML-DSA never goes through Credo's key conversion, which throws on `0x1210`.
- **Codes and names are never removed or renumbered.** They are drafts, and a did:peer:4 hashes them into its identity, so a final code is added as an alias.
- **The signed bytes** are `H(proof options) ‖ H(document)`, both JCS, with the suite's own hash: 96 bytes for ML-DSA-65, 64 for the SHA-256 suites. ML-DSA signs those bytes directly (pure mode, not HashML-DSA).
- Multikeys are written as `z`; both `z` and `u` are read everywhere, including `checkSender`, which takes only `z` today.
- **Proof sets** (one function behind `verifyDocumentProof`, `verifyTrustTaskProof` and the rooms `checkSender`, which keeps its own outcome names): `[]` is malformed; every proof must be `DataIntegrityProof`; value length is checked before verifying; each proof's key must be listed under its `proofPurpose` and have the suite's key type; all proofs name one signer; the set passes when every implemented proof verifies and at least one does; a lone unimplemented proof fails; an unimplemented sibling is skipped (VTI `proof_set.rs`). A caller may require suites (`requireSuites`). A single `eddsa-jcs-2022` proof in `verifyDocumentProof` keeps today's behaviour.
- **Published algorithms are required.** A verifying proof is needed for each implemented algorithm the signer's document lists, in two cases:
  - *An attestation artefact* whose signer binds more than one algorithm (VTI-KEY-222). The document used is the current one while it still lists the signing key. An older version may be used only where the wallet's own receipt record, not the artefact's date, shows it was issued earlier. An artefact already held that fails only this rule stays held and is marked as classically signed.
  - *Any document from a did:peer:4 relationship DID* (our rule; Brendan, 2026-12-04). The document cannot change, so there is no version question.
  - **Assumption:** replies from a did:webvh signer are not held to it, because VTI-KEY-222 covers attestation artefacts only and no capture shows a reply rule. Fallback: extend the rule once §7.3's captures show it.
- A did:webvh document comes from an Ed25519-signed log, so this rule gives integrity, not post-quantum authenticity, for VTC and VTA signers.
- ML-DSA is pure FIPS 204 with an empty context, from `@noble/post-quantum` pinned exactly at the release current when §7.6 lands (`0.8.1` on 2026-12-23, recorded in the PR). Its `@noble/*` pins are shared with our workspaces. The library is self-audited and claims no constant time.
- Long-lived evidence (retained witness outcome evidence, community membership credentials) sets `requireSuites` to ML-DSA when its producer publishes a PQ key. The 7-day VRCs and VWCs do not.

### 3.3 PQ relationship DIDs and custody

A did:peer:4, built by Keyring and created with `agent.dids.create` (numalgo 4, with a `keys` mapping for the KMS keys):

| Id | Key | Listed under | Custody |
|---|---|---|---|
| `#key-1` | Ed25519 | `authentication`, `assertionMethod` | Askar KMS |
| `#key-2` | X25519 | `keyAgreement` (first) | Askar KMS, its own key |
| `#key-pq` | ML-DSA-65 | `authentication`, `assertionMethod` (after `#key-1`) | seed record |
| `#key-kem` | MLKEM768-X25519 | `keyAgreement` (second) | seed record |

- **Assumption:** one ML-DSA-65 key serves documents and TSP (§11 Q1). Reason: `mldsa65-jcs-2024` exists and affinidi TSP takes no other ML-DSA size. Fallback: ML-DSA-44 for documents plus ML-DSA-65 for TSP, which lengthens the DID.
- `#key-1` is first in `verificationMethod`: the continuity check, the ceremony VRC (`ceremony.ts:1455`) and `vrc-manager.ts:1255` read entry 0 and need Ed25519.
- It has no service, `keyRoles` or `cryptoPosture`: a document may declare `hybrid` only at level 2 or 3, which a did:peer cannot be.
- **Assumption:** the KEM key is written with `0x300000`, the codec affinidi reads. Reason: only wallets open these frames, and they read both. Fallback: `0x120e` for new DIDs if §7.10 lands after upstream moves (VTI-Q55).
- The **long form** is the identifier everywhere, because the witness and later verifiers have no stored record. Computed length about 6,750 characters, under the 8,192 bound; §7.10 measures it and must fail creation above 8,192. **It must never be a mediator session or a TSP address a mediator resolves**, because the mediator refuses it (§2.3).
- did:peer:2 is not used here: any party holding stock Credo fails to resolve one with an ML-DSA key. It is used for the manager DID (§3.6), which only our own code and upstream resolve.
- **Seeds:** one random 32-byte seed per PQ key per relationship, in a `PqSeedRepository` in the wallet's Askar store, so export and restore carry it. Never derived from another secret. Read per operation, zero-filled after use, never cached or logged; deleted with its relationship. It passes through the JS heap as a string that cannot be zeroed, unlike Ed25519 keys, which sign inside Askar.
- **Assumption:** no Credo path converts every verification method of a relationship DID (the throwing paths found are DIDComm envelope code acting on connection DIDs). Fallback: a `.yarn/patches/` guard that skips unconvertible methods.
- A did:peer:4 cannot rotate in place; a new key means a new ceremony.

### 3.4 Signing a sibling proof

- `signDocumentProof` takes `postQuantum?: { signer: PqSigner; verificationMethodId }`, where `PqSigner` is `{ keyType; publicKey; sign(message) }`. Both proofs are over the unsigned document; the Ed25519 proof comes first. Without the option, output is byte-identical to today's.
- It is added when the signing DID and the stored counterparty DID are both PQ relationship DIDs, through one helper at every `signDocumentProof` call that signs under `myRelationshipDid`: `confirmItsYou.ts`, `genericApproval.ts`, `witnessCeremony.ts`, `approverRole.ts`, `guardianEvidence.ts`, `ceremony.ts`, `module/sharedConnectCeremony.ts`, `module/sharedConnectCredential.ts` (the last two add nothing while their DIDs are did:peer:0), and `app/src/demo-profiles/approver/ceremony.ts`. Manager-DID signing is separate (§3.6).
- Once a PQ relationship DID exists, the sibling is sent even with the flag off, because peers require it.
- Flag `postQuantum`, off by default: a per-device Developer switch built like `enableTspCarriage`. It decides whether new PQ DIDs and keys are made.

### 3.5 Capability and when the DID is made

- A wallet with the flag on answers discovery with the `vrc/relationships/propose` entry as `{ type, offeredExt: ["https://keyring.id/ext/pq-relationship/0.1"] }`. A separate type URI would never match the query's slug filter (`ceremony.ts:227`).
- **Proposer:** in `openRelationshipExchange` (`ceremony.ts:477`), if the answer offers the extension, replace the bootstrap DID with a PQ relationship DID before proposing.
- **Responder:** in `acceptRelationshipProposal` (`ceremony.ts:1288`), on a first exchange, if the propose names a well-formed PQ relationship DID, do the same before responding.
- Replacement happens inside `getOrCreateRelationshipDid`'s per-counterparty serialisation, updates the repository and connection metadata together, is idempotent, and never happens on an upgrade exchange. The propose and response already overwrite the counterparty DID.
- With the flag on, the R-Card is issued after acceptance (`issueRCardForAcceptedExchange`), not at announcement, so nothing is signed under the bootstrap DID first.
- A propose naming a PQ DID that is malformed, lists other keys than §3.3's, or puts another key first is answered with today's DID and handled as a classical exchange.
- **Mixed pairs:** if only one side has the flag on or the feature, both use did:peer:0 and single proofs. Older peers never receive a PQ DID or a proof array.
- **Downgrade:** discovery is not signed, so a relay that can alter it, or a quantum attacker on the DIDComm layer, can make both sides choose classical. Nothing then claims to be post-quantum: contact details and logs record which kind the relationship is. Once a PQ relationship exists it cannot be downgraded.

### 3.6 Transports

- **TSP codec.** `tsp/hpkePq.ts`: HPKE Base with KEM `0x647a` (ML-KEM-768 + X25519, the X-Wing construction, `ml_kem768_x25519` in `@noble/post-quantum`), KDF `0x0001`, AEAD `0x0003`. `rev3.ts` learns CESR `1AAQ` (ML-DSA-65). `ports.ts` gains a `KemDecapsulator`, and `ResolvedVidKeys` gains registry key types, defaulting to classical. The KEM codepoint's IANA name differs from its construction, so a decapsulation failure is first treated as a wrong KEM.
- **Encryption selection:** as affinidi does (§2.3). If the recipient lists a hybrid key, seal to it; if that key does not decode, or the frame does not open, fail and report. Never retry the same recipient with X25519.
- **Signature selection:** ML-DSA-65 when we hold such a key and either the receiver's effective posture is `hybrid` or `pq` (affinidi's rule), or both ends are §3.3 relationship DIDs (our own rule, since those declare no posture). Otherwise Ed25519. The effective posture is a port of affinidi `posture.rs`, tested against its cases.
- **Opening:** the frame's KEM selects our private key of that type.
- **Verification:** the frame's signature code selects the sender's `authentication` key of that type. A frame from a §3.3 DID signed with Ed25519 only is refused.
- **We publish hybrid keys only once we can open hybrid frames**, because publishing changes what peers send us.

The identities, and what each leg gets:

| Leg | Our TSP identity | Encryption | Frame signature |
|---|---|---|---|
| Wallet to wallet | the §3.3 relationship DID | hybrid, both ways | ML-DSA-65, both ways |
| Wallet to VTA | the manager DID below | hybrid, when the VTA is `hybrid` or `pq` | ML-DSA-65 |
| VTA to wallet | the manager DID below | hybrid, once we publish the key | Ed25519, so no post-quantum authentication is claimed for replies |
| Wallet or persona to and from a VTC | persona DID (borrowed keys) | X25519 (VTI-Q59) | Ed25519 |
| Wallet to and from a witness | connection DIDs | X25519 | Ed25519 |

- **Wallet to wallet** needs no new route. `TspCarriage` keeps sending inside the existing DIDComm connection. When the connection's relationship record holds two PQ DIDs, it packs under them instead of the connection DIDs, and `unpackForConnection` also accepts that pair, and only that pair, as sender and receiver. The propose and its response stay classical, because the DIDs are not both known yet; every Trust Task document after them, including the relationship credential (VRC) inside `issue`, is hybrid. **The R-Card is not:** it is offered through Credo's DIDComm credential protocol (`vrc-manager.ts:825,924`), so contact details stay classically encrypted. The outer DIDComm layer still shows a relay the connection, size and timing. If the contact does not read TSP (`peerReadsTsp`), documents go by DIDComm as today, signed with both proofs.
- The direct TSP route of [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md) uses a did:peer:2 per encounter as its mediator session. If built, it takes the manager DID's shape, not the relationship DID's. This plan does not depend on it.
- **Manager DID:** a did:peer:2 in this key order: Ed25519, X25519, ML-DSA-65, MLKEM768-X25519, with today's DIDComm service and `accept` `didcomm/v2` only. It has no ML-KEM-1024 key, because the wallet cannot open that envelope (§11 Q2), so upstream reads its posture as classical and signs frames to it with Ed25519. Length about 4,600 characters, of which a mediator counts under 500.
  - *Resolving it:* `PqPeerDidResolver` extends Credo's `PeerDidResolver` and builds did:peer:2 documents through the registry; it replaces the stock one in `app/src/utils/bc-agent-modules.ts` and `packages/core/src/utils/agent.ts`, as `RetryingWebVhDidResolver` does for did:webvh. The string is built by Keyring and stored with `agent.dids.import`. **Assumption:** import keeps the document and key mapping. Fallback: keep both in `VtiIdentityStore`.
  - *When:* flag on, and the VTA's document lists a hybrid TSP key. Linking a new agent uses today's DID first, then moves, so an older agent never sees a long DID.
  - *Moving:* the existing `acl/swap-key/0.1` path, with the successor recorded in `pendingNext` before the request leaves, so a lost answer is settled by asking which DID the VTA serves. The mediator must admit the new DID first; if it does not, nothing is swapped and the old DID stays.
  - *Signing:* every document signed under it carries an Ed25519 and an ML-DSA-65 proof: `VtaClient.ts:2018,2383`, `connected-agents/services.ts:195`, `module/foreignApproval.ts:166`. The swap's `linkProof` stays an Ed25519 JWS.
  - **Assumption:** a VTA accepts this four-key form. Reason: VTI's client had the same shape before it added ML-KEM-1024, and it still upgrades such sessions. Fallback: stay classical to the agent (VTI-Q56).
- **Mediator floor:** v0.71.1. An older one refuses the manager DID's length, keeps a stale copy of a raised VTA's keys, or cannot relay hybrid frames. Classical traffic with level-1 peers keeps working through it. Wallet-to-wallet hybrid needs no particular mediator.
- **DIDComm:** X25519 (§11 Q2).
- **TLS:** the inventory records which endpoints negotiate X25519MLKEM768; enabling it is a server setting.

### 3.7 VTA and VTC interactions

| Interaction | Level 2 | Post-quantum |
|---|---|---|
| VTC credentials, invitations, status lists | attestation key, `assertionMethod` | verify both proofs; require ML-DSA when published |
| VTC and VTA replies, notices, approvals | operational key, `authentication`, with §3.1's recipient, window and replay checks | proof sets accepted if sent |
| QR sign-in | operational exchange, falling back to the attested one only on `unsupportedVersion` | none |
| Manager requests to a VTA | signs as today | proof set from the manager DID of §3.6 |
| Persona proofs to a VTC (join, statements, votes, notices) | level-1 persona signs as today, with the borrowed Ed25519 key | none from the wallet; accepted classically |
| Transport to a VTC | operational key verifies its frames | none (VTI-Q59) |
| A `pq` VTA, VTC or mediator | | refuses classical peers. Keyring reads the declared posture first and says the agent or community needs a newer connection, rather than timing out. A `pq` VTA works only after the move to the §3.6 manager DID; linking one from scratch does not |
| A persona raised to level 2 | approval versions of §2.3; the wallet adopts the operational and X25519 keys, by role | the VTA signs its own proof set |
| A persona raised to `hybrid` | as above | not supported: peers seal to a hybrid key the wallet has no copy of. Keyring detects the listed key, keeps DIDComm for that persona, and logs why |

`grant/0.4` carries the request's `purpose`, and a login grant has `sessionEndsAt` and no `aclScope`; `identify/0.2` shows 2 or 4 digits (VTI #3417). The VTA signs both (`vta-service` sign-in gate), so the person's agent needs a vta-service that includes VTI #3417 (`vta-service-v0.111.0` does). With an older agent, a level-1 community is signed in to by the attested exchange; a level-2 community reports that the agent needs an update.

**Do not raise the level of a persona DID in use until §7.4 ships, or its posture at all.**

### 3.8 Interaction matrix

Every place the wallet signs, verifies, encrypts, decrypts or resolves a key with another party. "Out" is from this wallet, "in" is to it.

| Interaction | Out | In | Peer without PQ, or older | Step |
|---|---|---|---|---|
| Discovery, propose, response (wallet) | classical, unsigned as today | same | did:peer:0 | 7.10 |
| Relationship documents after the response (issue, witness-share) | both proofs; hybrid TSP | both required; hybrid TSP opened | one proof, today's carriage | 7.11, 7.13 |
| VRC inside `issue` | classical JSON-LD signature; hybrid TSP | same | today's carriage | 7.13 |
| R-Card, legacy VRC offer | classical signature and DIDComm | classical | unchanged | none (§1.2) |
| Later approvals and confirmations between contacts | both proofs | both required | one proof | 7.11 |
| Contact continuity box; chat | classical | classical | unchanged | none (§1.2) |
| Shared connect | classical | proof sets read | unchanged | 7.11 |
| Witness | wallet documents carry both proofs; transport classical | witness reply with sibling | one proof | 7.12 |
| VTA requests and replies | proof set; hybrid TSP | operational key; one proof or a set; hybrid TSP | today's manager DID and one proof | 7.4, 7.7, 7.13 |
| VTA linking and `acl/swap-key` | classical, then the move | classical | stays on today's DID | 7.13 |
| Mediator session | manager DID signs in with its classical keys | classical DIDComm; opaque TSP relayed | an old mediator refuses the new DID: no move | 7.13 |
| VTC join, notices, votes, statements | persona Ed25519 | operational key; proof sets | unchanged | 7.1, 7.4 |
| VTC credentials, invitations, status lists | none | both proofs required when published | Ed25519 only from a one-algorithm signer | 7.7 |
| QR sign-in to a VTC, VTA or farm | lock key Ed25519; identity and grant signed by the VTA | operational answers, else attested | falls back on `unsupportedVersion` | 7.2, 7.14 |
| Room records | signed by the VTA | proof sets checked | today's check | 7.7 |
| did:webvh, did:webs, did:key resolution | none | classical logs | unchanged | none (§1.2) |
| did:peer resolution | did:peer:4 long form; did:peer:2 for the manager DID | both read | older wallets never receive either | 7.10, 7.13 |
| Backup and restore | seeds in the wallet export | restored seeds sign and open | an older build ignores them and cannot use PQ relationships | 7.8 |

A wallet downgraded to a build without this feature cannot sign for its PQ relationships, because peers require both proofs.

## 4. Constraints (cited)

Key-role rules are from `trustoverip/dtgwg-vti-spec` `spec/04a-key-roles.md` at `d4fc014`:

- VTI-KEY-088: a party verifying a response from a responder at level 2 or 3 "**MUST** accept it only under a method bound to `operational`", and "**MUST** apply VTI-KEY-107 to it" with its own identifier as the recipient.
- VTI-KEY-107: an `authentication` proof without challenge or domain **MUST** be refused unless the document has a recipient, an issue time and an identifier, all checked, the last for replay.
- VTI-KEY-102: every proof the verifier evaluates **MUST** verify, and at least one **MUST** be evaluated.
- VTI-KEY-222: for `attestation` keys of more than one algorithm, a verifier implementing the suite "**SHOULD** require a verifying proof under it"; a VTA, VTC and VTN **MUST**. Keyring follows the SHOULD.
- VTI-KEY-089 and VTI-KEY-234: level-2 approvals are verified under `authentication`, only by an `operational` key (VTI #3464). VTI-KEY-235: a decision signed by a key acting for the approver **MUST** be refused.
- VTI-KEY-223: a node "**MUST NOT** bind a key of an algorithm whose cryptosuite or transport binding it cannot itself use".
- VTI-KEY-225: an identity declaring `hybrid` or `pq` **MUST** be at level 2 or 3; under `pq` a node **MUST** refuse classical traffic and **MUST NOT** fall back.
- Trust Tasks framework 1.0: a consumer that does not implement a proof's `cryptosuite` **MUST** reject with `proofInvalid`; a recipient publishing an ML-DSA key is taken to verify ML-DSA; a task specification may require a quantum-resistant suite. It describes `proof` as one object and is silent on sets (VTI-Q57).
- FIPS 203 and 204. ML-DSA cryptosuites, HPKE PQ KEMs and the multicodec codes are drafts.
- `packages/trust-tasks` takes no Node-only or RN-only imports.

## 5. Decisions and rejected alternatives

- **Sibling proofs, not composite signatures:** composite is an unused draft; siblings are what communities send.
- **Verify and speak level 2 before any PQ work:** level 2 is classical and already the default for new communities.
- **Relationship DIDs first** (Brendan, 2026-12-04): they need no agent. A VTA-held persona's PQ keys are the VTA's to publish.
- **did:peer:4 for relationship DIDs**, not did:peer:2, a second did:key, or did:web: stock Credo cannot resolve the first, the second splits the signer, the third publishes a pairwise document.
- **did:peer:2 for the manager DID**, not did:peer:4: the mediator counts a did:peer:4 in full and refuses it.
- **Hybrid TSP inside the existing connection**, not a direct route: it needs no mediator change and no other plan. The cost is that the outer layer stays classical.
- **No Credo KMS patch:** signing goes through `PqSigner`, verification through the registry.
- **PQ confidentiality over TSP only** (proposed, §11 Q2)**:** hybrid DIDComm needs ML-KEM-1024 inside patched Credo.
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
    S5[7.5 registry] --> S4
    S5 --> S6[7.6 ML-DSA]
    S6 --> S7[7.7 proof sets]
    S6 --> S8[7.8 signer]
    S6 --> S9[7.9 TSP codec]
    S7 --> S10[7.10 PQ DIDs]
    S8 --> S10
    S9 --> S10
    S10 --> S11[7.11 siblings]
    S11 --> S12[7.12 witness]
    S11 --> S13[7.13 hybrid TSP live]
    S4 --> S13
    S4 --> S14[7.14 level-2 approvals]
    S12 --> S15[7.15 end-to-end proof]
    S13 --> S15
    S14 --> S15
    linkStyle 4,7,10,11,13,17 stroke-width:4px
```
The thick edges are the critical path: registry, ML-DSA, TSP codec, PQ DIDs, sibling proofs, hybrid TSP live, final proof. The compatibility lane and the registry lane start in parallel; 7.7, 7.8 and 7.9 run in parallel.

A pull request's base is the one it builds on most. Its other prerequisites are merged into `feat/post-quantum-plan` first, and the branch is rebased on that.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| compatibility PR | 7.1, 7.2 | main | none |
| 1 of 13 | 7.3 | feat/post-quantum-plan | compatibility PR |
| 2 of 13 | 7.5 | feat/post-quantum-plan | none |
| 3 of 13 | 7.4 | PR 2 | PRs 1, 2 |
| 4 of 13 | 7.6 | PR 2 | PR 2 |
| 5 of 13 | 7.7 | PR 4 | PR 4 |
| 6 of 13 | 7.8 | PR 4 | PR 4 |
| 7 of 13 | 7.9 | PR 4 | PR 4 |
| 8 of 13 | 7.10 | PR 7 | PRs 5, 6, 7 |
| 9 of 13 | 7.11 | PR 8 | PR 8 |
| 10 of 13 | 7.12 | PR 9 | PR 9 |
| 11 of 13 | 7.13 | PR 9 | PRs 3, 9 |
| 12 of 13 | 7.14 | PR 3 | PR 3 |
| 13 of 13 | 7.15 | feat/post-quantum-plan | PRs 10, 11, 12 |

### 7.1 Peer signing keys (compatibility PR)

**Owner:** Keyring maintainers

Apply §3.1's authentication-first rule in `createVtiVidResolver` and `createCredoVidResolver`, dereferencing string references; check the join manifest reply under the purpose it declares.
Acceptance: a level-2-shaped did:webvh document resolves to the `authentication` key in both resolvers and a frame signed by it verifies, while one signed by the attestation key is refused; a level-1 document resolves as today; a level-2 did:webvh log with pre-rotation resolves through Credo and keeps `keyRoles` (first test written; if it fails, the fix is part of this step).

### 7.2 Operational sign-in exchange (compatibility PR)

**Owner:** Keyring maintainers

Add `claim/0.4`, `prove/0.6` with `identify/0.2`, `respond/0.4` with `grant/0.4` to `oobSignIn.ts` and `oobSignInAgent.ts`: try them first, fall back to the attested versions only on `unsupportedVersion`, require `authentication` on operational answers, checked for recipient (the lock key), issue window and replay. `grant/0.4` is still signed for `assertionMethod`.
Acceptance: unit tests for each new document against the registry schemas; a mixed-purpose answer, one addressed to another key and a replayed one are refused; the farm sign-in tests stay unchanged; an agent that will not sign the new documents falls back to the attested exchange at a level-1 community; the fallback path keeps today's tests green; existing and new versions appear in the version table tests.

### 7.3 Level-2 lab

**Owner:** Keyring maintainers

Update `scripts/openvtc/local-vti-stack/up.sh`: VTI at `vtc-service-v0.58.0` or later; mediator built from `affinidi-messaging-mediator` v0.71.1 (the script builds it from `affinidi-tdk-rs`, which no longer holds it); `key_assurance_level = 2` in the VTC setup file; the VTA stays at level 1; check `pnm vta tasks --check vta/dids/attest/0.1`. Mint a fresh VTC.
Acceptance, recorded in the PR: the VTC document shows level 2, `keyRoles`, one `authentication` and two `assertionMethod` keys; DIDComm pass (join, membership credential, status list, notices, approvals, QR sign-in); TSP pass on a second VTC with `transports = ["tsp","didcomm"]`; one level-1 run as regression; captured documents committed as fixtures.

### 7.4 Roles and keys by type

**Owner:** Keyring maintainers

Implement the rest of §3.1 at every site this plan's §2.1 lists: roles, `expectedReplyPurpose`, `keyAgreement` and own keys by type, no `#key-0` literals, persona keys adopted by role, unknown key types skipped.
Acceptance: on the 7.3 fixtures a reply signed by an attestation key and a credential signed by the operational key are refused; a reply for another recipient, outside its window or repeated is refused; a level-2 VTA's answer passes each listed site, as one proof and as a set; a document listing an ML-KEM key first still yields X25519; a persona whose signing key is not `#key-0` can sign in; a manager DID with a separate X25519 key opens and signs. **Lab:** the 7.3 pass repeated with the VTA's own DID raised to level 2, TSP included, which also tests VTI-Q58's likely cause.

### 7.5 Registry and crypto inventory

**Owner:** Keyring maintainers

This plan's §3.2 registry replaces the tables of this plan's §2.2. `docs/CRYPTO_INVENTORY.md` lists every sign, verify, encrypt and key-storage operation, and each TLS endpoint with whether it negotiates X25519MLKEM768, measured with `openssl s_client -groups X25519MLKEM768`.
Acceptance: round-trip of every entry in `z` and `u`; each suite's hash checked against a known vector; a guard test fails on a multicodec literal outside the registry or on a removed entry; existing suites pass.

### 7.6 ML-DSA verification

**Owner:** Keyring maintainers

Add `@noble/post-quantum`; wire ML-DSA-44 and -65 verifiers.
Acceptance: both proofs of `vtc-status-list-proof-set.json` verify; ML-DSA-65 verifies a VTI-made or affinidi-made fixture (SHA-384), and the same proof computed over SHA-256 fails; flipped bit and wrong length fail; a timing probe for keygen, sign and verify exists.

### 7.7 Proof-set policy in every verifier

**Owner:** Keyring maintainers

§3.2's proof-set and published-algorithm rules and `requireSuites`, in `verifyDocumentProof`, `verifyTrustTaskProof` and the rooms `checkSender`. The card vault's `cannotKeep: proofSet` state (`module/vtiCardVault.ts`) offers such cards again, since a current VTA keeps them (VTI #3377).
Acceptance: a tampered ML-DSA proof fails (passes today); an ML-DSA-only set verifies; `verifyTrustTaskProof` accepts the captured set; empty set, wrong purpose, wrong key type and two signers fail; a did:peer:4 document stripped to Ed25519 fails; a status list stripped to Ed25519 from a signer publishing ML-DSA fails; a held card received before its issuer published ML-DSA stays held and is marked; a room record with both proofs is confirmed; each caller of `verifyTrustTaskProof` still refuses a wrong purpose; all callers' suites stay green.

### 7.8 Seed custody and signer

**Owner:** Keyring maintainers

§3.3 seeds and §3.4's `PqSigner`.
Acceptance: two proofs each verify over the unsigned document; our ML-DSA-65 proof verifies in affinidi's Rust library (committed vector and the command that made it); export and restore keep signing; nothing captured from loggers or `remote-logs` contains a seed; signing after lock fails; timing medians from one iPhone and one Android phone are in the PR. **Assumption:** under 250 ms per signature. Fallback: the flag stays off until a native module replaces the signer.

### 7.9 Hybrid TSP codec

**Owner:** Keyring maintainers

§3.6 codec and selection.
Acceptance: `direct-hpke-base-pq` from both fixtures opens, verifies and re-packs byte for byte; frames made by affinidi-tsp's `pq` feature open, and ours open there (committed vectors and the command that made them); tampering fails; a recipient whose hybrid key does not decode gives an error, not an X25519 frame; the posture port agrees with affinidi's cases; an Ed25519-only frame from a §3.3 DID is refused; with no hybrid recipient, output is unchanged.

### 7.10 PQ relationship DIDs and capability

**Owner:** Keyring maintainers

§3.3 and §3.5.
Acceptance: the DID resolves from its long form on a fresh agent; length is recorded and under 8,192; `verificationMethod[0]` is Ed25519 and the continuity check passes between two PQ DIDs; a malformed PQ DID in a propose gives a classical exchange; the real-order test (announce, discovery, propose, accept, response) ends with two PQ DIDs and no R-Card under a bootstrap DID; with either flag off, two did:peer:0 as today; a restart between replacement and propose resumes; DIDComm suites stay green.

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

Two parts of §3.6: `TspCarriage` between PQ relationship DIDs, and the manager DID (`PqPeerDidResolver`, minting, the move, proof sets on its requests).
Acceptance:
- **Two wallets:** every Trust Task document after the response is a hybrid frame signed with ML-DSA-65, both ways (wallet logs name the KEM and signature code); a frame under a pair of DIDs that is not the connection's is refused; one side with the flag off exchanges as today; a contact that does not read TSP still gets both proofs over DIDComm.
- **Wallet and a `hybrid` VTA**, mediator 0.71.1: frames are sealed to a hybrid key both ways; wallet frames are signed ML-DSA-65 and VTA frames Ed25519; after the move the old DID is refused and the new one works; the app killed before the swap's answer recovers; a mediator that refuses the new DID leaves the old one in use; notices still arrive over DIDComm.
- **`pq` VTA:** a wallet already moved can still manage it, or the refusal is reported in words; one not moved gets the message of §3.7.
- **VTC:** frames stay classical, and a fixture VTC listing a hybrid key is sealed to with it.

### 7.14 Level-2 persona approvals

**Owner:** Keyring maintainers

`grant/0.5`, `respond/0.5`, `approve-response/0.8`, `decision/0.3` when the persona is level 2 or 3, signed for `authentication`; earlier versions otherwise.
Acceptance: per-version unit tests; a decision signed by a delegated key is refused where Keyring receives one (VTI-KEY-235); a raised lab persona signs in and approves; its adopted keys are the operational and X25519 ones.

### 7.15 End-to-end proof

**Owner:** Keyring maintainers

Acceptance: every row of this plan's §3.8 and §8 is run or marked covered by a named test, and recorded, on physical phones where marked.

## 8. Testing

| Claim | Command or place | Negative cases | Gate |
|---|---|---|---|
| Keys, roles, sign-in, registry, proof sets, signer, DIDs | `cd packages/core && yarn test`; `packages/credo-tsp-adapter` and `packages/witness-server` `yarn test` | listed per step | CI |
| Interoperability of ML-DSA-65 proofs and hybrid frames with the Rust libraries | committed vectors made in both directions | SHA-256 in place of SHA-384 | CI |
| TSP hybrid | vector tests in `packages/core` | tamper, wrong KEM, wrong length | CI |
| Level 2 against a real VTC | 7.3 stack, by hand | level-1 regression | recorded in PR |
| Two-wallet PQ | `yarn e2e:vrc` and `:witnessed` with the flag on one side and both | one side off | by hand |
| Hybrid to the VTA | 7.3 stack with the VTA raised to `hybrid`, then `pq` | classical wallet, old mediator, lost swap answer | by hand |
| Speed and hardware attestation unaffected | physical iPhone and Android, `yarn e2e:vrc:devices` | | attended |

Simulators cannot show attestation or real signing speed. The lab says nothing about hosted agents, which may run another version. No testing requirement came with the request beyond testing against a level-2 VTC (§7.3).

## 9. Security, privacy, migration and rollout

- **Harvest now, decrypt later:** addressed only for the contents of hybrid TSP frames, after both ends publish hybrid keys. Between wallets, who is connected, when, and how much is sent stay readable from the classical outer layer, and so do the propose and response.
- **Forgery and stripping:** under a PQ relationship DID the ML-DSA proof is required. The exchange itself rests on classical DIDComm, so an attacker who breaks it in real time can substitute a DID or strip the capability (§3.5).
- **One-way claim to the agent:** what the wallet sends its VTA has post-quantum signatures; what the VTA sends back does not, as far as this plan relies on it.
- **Classical resolution:** did:webvh logs, did:peer:0, did:key and connection DIDs stay forgeable by a quantum attacker.
- **Seeds** are more exposed in use than Ed25519 keys (§3.3); backups are only as strong as the export password.
- **Size** grows by several kilobytes per document and DID; TSP's long frame form is exercised in 7.13.
- **Privacy:** the manager DID's keys are visible to the mediator, as today's are; pairwise DIDs and per-relationship seeds add no correlator. The discovery extension tells a peer the wallet's capability.
- **Migration:** no stored credential or existing relationship changes. New PQ DIDs apply to new relationships only.
- **Rollout:** compatibility fixes ship first; verification (7.7) ships in a release before any wallet turns the flag on; the flag is per device and off by default.
- **Rollback:** turning the flag off stops new PQ DIDs; existing ones keep signing both proofs, and the manager DID stays as moved.

## 10. Upstream asks and blocked on whom

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Settle the TSP ML-DSA CESR code and the KEM key codec, and publish PQ TSP vectors | VTI-Q55 | 7.9, 7.10 (stability, not start) | Read both codecs, write `0x300000`; follow affinidi; flag off by default |
| Confirm the VTA and mediator accept a post-quantum did:peer:2 client DID without an ML-KEM-1024 key | VTI-Q56 | 7.13 (agent part) | Stay classical to the agent |
| State proof-set and `z`/`u` rules in the framework | VTI-Q57 | 7.7 (none) | VTI's behaviour |
| Explain TSP to a did:peer timing out after the VTA's DID is raised | VTI-Q58 | 7.4 lab, 7.13 (agent part) | DIDComm to a raised VTA |
| Let a VTC open and send hybrid TSP | VTI-Q59 | none | Classical TSP or DIDComm to communities |

Wallet-to-wallet work waits on nobody. Upstream delivers its own parts. Also needed: a mediator at 0.71.1 or later wherever testers connect (whoever runs each mediator), physical phones for 7.8 and 7.15.

## 11. Open questions

**Q1. The signing key in a PQ relationship DID.** Decides: Brendan, before 7.10, since a DID cannot be changed afterwards.
- **Recommendation: one ML-DSA-65 key.** It signs both documents and TSP.
- ML-DSA-65: one key, TSP-capable, and the size upstream uses for everything but attestations; differs from the ML-DSA-44 communities use, so Keyring verifies both; 889 bytes more per signature than ML-DSA-44.
- ML-DSA-44 only: smaller; post-quantum TSP between wallets cannot be signed.
- Both: matches each use; the DID would be about 9,300 characters, over the 8,192 limit.

**Q2. Post-quantum DIDComm.**
- **Recommendation: not doing it; move post-quantum traffic to TSP.**
- TSP only: no new patch in Credo; chat and other DIDComm traffic stays exposed to later decryption, and upstream never treats the manager DID as fully hybrid.
- Add the ML-KEM-1024 envelope: protects today's default carriage; a large, permanent patch to `@credo-ts/didcomm`.

## 12. Reviews

| Rev | Companion |
|---|---|
| 1 | [`2026-12-23-bam.md`](./post-quantum-plan/2026-12-23-bam.md) — what upstream overtook in the earlier draft, the format choice, and the precision check |
| 2 | [`2026-12-23-bam-2.md`](./post-quantum-plan/2026-12-23-bam-2.md) — independent review: interaction matrix, ML-DSA-65 hash, who signs hybrid frames, wallet-to-wallet route, manager DID form |
