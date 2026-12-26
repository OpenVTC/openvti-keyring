# Post-quantum cryptography and level-2 identities — work with them first, then verify, sign and encrypt

**Status:** Draft. The first two steps, classical compatibility fixes, are in progress in their own pull request (§7.1, §7.2); nothing else is built.
**Roadmap epic:** none yet.
**Scope:** Keyring works with level-2 communities and agents, verifies their post-quantum proofs, gives itself post-quantum signing and encryption keys, sends hybrid TSP to peers, agents and communities that can read it (chat and contact cards last), and never drops that protection silently. Post-quantum is behind a developer flag, except where another party requires it.
**Companions:** [`post-quantum-plan/`](./post-quantum-plan/) — review index in §12
**Parent / related:** [`openvtc-integration-plan.md`](./openvtc-integration-plan.md), [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md), [`encrypted-key-custody-plan.md`](./encrypted-key-custody-plan.md), [`../CRYPTO_SUITE_FOLLOWUP.md`](../CRYPTO_SUITE_FOLLOWUP.md). Replaces the draft in berkmancenter/keyring-wallet#1624.

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

A person keeps joining communities, signing in by QR code and connecting with other people as they do today. Communities created on current software now use separate keys for separate jobs ("level 2"), and Keyring cannot fully talk to them: from reading the code, QR sign-in fails and some messages would be dropped. Those two fixes come first. After them, what people sign to each other and send each other, chat and contact cards included, gains protection meant to survive a future quantum computer, where both ends support it. It starts behind a developer switch, except where another party requires it, and once a contact has had it, Keyring does not silently go back; the same holds for the person's agent. (§1, §2, §3.9, §3.10)

```mermaid
flowchart LR
    A[Join a community] --> B[Sign in by QR code]
    B --> C[Connect with a person]
    C --> D[Exchange credentials]
    D --> E[Messages, protected where both ends can]
    E --> F[A message that would lose protection is refused]
```
The journey is unchanged and no new screen is added; contact and chat screens gain a protection status, a refusal notice and a warning. (§6)

**What it claims, and does not.** Between two wallets that both support it, with the switch on when they connect, the documents they exchange, and in the last step chat and the contact card, gain post-quantum signatures and encryption. Requests to the person's agent gain both; the agent's answers gain encryption, and communities get neither yet. Nothing already sent is protected. The first messages that set a contact up stay classical, so someone able to break them live could still interfere at that moment. A relay can still see who is connected, when and how much. The credentials' own signatures, hardware-held keys and community logs stay classical. A community's post-quantum signature shows the content was not altered; it does not by itself prove origin while the community's published record is signed classically. (§1.2, §9)

**What a person sees** (only with the developer switch on, or with a contact that has had the protection). (§6)

![Screens 1–4: 1. Contact details, protected; 2. Contact details, not protected, asking to connect again; 3. Chat, a message refused; 4. Chat, a message sent without protection with the fallback switch on](./post-quantum-plan/mockups/sheet.png)

The contact screen says whether the contact is protected, and chat says when a message is refused or goes without protection. Sources: [1](./post-quantum-plan/mockups/01-contact-protected.svg), [2](./post-quantum-plan/mockups/02-contact-reconnect.svg), [3](./post-quantum-plan/mockups/03-chat-refused.svg), [4](./post-quantum-plan/mockups/04-chat-unprotected.svg).

**How it works underneath**

```mermaid
flowchart LR
    W[Wallet] <-->|hybrid, inside the existing connection| P[Other wallet]
    W <-->|hybrid, through a current mediator| V[Personal agent]
    W <-->|classical| C[Community, level 2]
    V -->|holds the keys that sign credentials| C
```
Between wallets, protected documents, chat and contact cards travel inside the connection they already have. To the agent it goes through a mediator at 0.71.1 or later. Communities cannot receive it yet. (§3.6)

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Level-2 peers' messages are accepted and QR sign-in works | Unit tests with a level-2 document, then a fresh level-2 community | CI, then the local stack | Not built |
| A tampered post-quantum signature is refused | Tests on a real community status list | CI | Not built |
| Two wallets exchange post-quantum signed documents | Two-device runs with the switch on one side and both | Emulator and simulator, by hand | Not built |
| Chat and contact cards arrive protected, and a protected contact is never downgraded silently | Unit tests of the one send rule, then two-device runs including an older build and a restored backup | CI, then by hand | Not built |
| What another party requires works with the switch off | A lab agent set to `pq` | Local stack, by hand | Not built |
| Signatures and hybrid messages interoperate with other implementations | Specification vectors, and vectors made in both directions with the Rust libraries | CI | Not built |
| Wallet and agent exchange hybrid messages | A lab agent raised to `hybrid` | Local stack, by hand | Not built |
| Signing is fast enough on a phone | Timing probe | Physical iPhone and Android, by hand | Not measured |

**Where it stands:** the two compatibility fixes are in progress; the rest is not built. The wallet-to-wallet part waits on nobody. Post-quantum messaging with an agent needs a mediator at 0.71.1 or later where testers connect and an agent raised to `hybrid`; with a community it waits on upstream. In a local lab, an agent and mediator accepted the planned manager identity from upstream's own command-line client, patched; Keyring's code was not run, and post-quantum signatures on the messages themselves to the agent were not tried. The TSP code points are provisional. (§10)

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| None open. Choices this plan assumes are marked **Assumption:** where used and listed in §11 | | | |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| A proof set passes when every suite Keyring implements verifies | Brendan | 2026-12-04 | Matches the community software |
| The wallet's own relationship identities sign post-quantum first | Brendan | 2026-12-04 | No dependency on an agent |
| One random seed per relationship, in the wallet store | Brendan | 2026-12-04 | Same custody and backup as today's keys |
| Peers learn the capability through discovery | Brendan | 2026-12-04 | Older wallets are unaffected |
| A published post-quantum key makes that signature required | Brendan | 2026-12-04 | Otherwise it can be stripped |
| Level-2 testing uses fresh communities; existing ones are not upgraded | Brendan | 2026-12-23 | No supported upgrade path was found |
| One ML-DSA-65 key per wallet-to-wallet DID | Brendan | 2026-12-23 | It signs documents and TSP; two keys do not fit |
| No post-quantum DIDComm; chat and the contact card move inside hybrid TSP in the existing connection, last, behind the switch | Brendan | 2026-12-23 | No patch of the DIDComm library |
| Manager identity is a did:peer:2 without ML-KEM-1024, subject to a lab check (since run: accepted, with the limits of §3.6) | Brendan | 2026-12-23 | The wallet cannot open that envelope |
| A separate witness signing DID | Brendan | 2026-12-23 | The witness's connection documents have no slot for the key |
| Compatibility fixes start now, without the switch | Brendan | 2026-12-23 | New communities already need them |
| Security first: a developer switch, off by default, except where another party requires post-quantum; checking received signatures is always on | Brendan | 2026-12-23 | Be as secure as possible without risking everyday use early |
| No silent downgrade of a protected contact; a second developer switch allows plain DIDComm with a warning | Brendan | 2026-12-23 | Avoid accidental downgrades |
| The switch becomes the default after two-phone tests on iPhone and Android, acceptable signing speed, working backup and restore, and checking shipped in an earlier release | Brendan | 2026-12-23 | |
| Existing contacts connect again at first; an in-place upgrade is planned before post-quantum is the default | Brendan | 2026-12-23 | |
| Post-quantum signatures on stored credentials are a follow-up | Brendan | 2026-12-23 | |

**Not doing:** DIDComm post-quantum encryption, post-quantum hardware keys, post-quantum signatures on stored credentials (a follow-up), AnonCreds, and any compliance claim. (§1.2)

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
| Wallet to wallet | Verifies and signs ML-DSA sibling proofs under relationship DIDs; hybrid TSP between those DIDs, inside the existing DIDComm connection, carrying documents, chat and the R-Card; no silent downgrade |
| VTA | Verifies its replies and proof sets at level 2; hybrid TSP and ML-DSA proof sets for the DID the wallet manages its agent with; approval versions for a level-2 persona |
| VTC | Verifies ML-DSA on credentials, invitations and status lists; key-role checks; classical transport until a VTC can open hybrid TSP (VTI-Q108) |
| Transports | TSP hybrid suite in our codec; mediator floor; TLS inventory; DIDComm stays classical |
| Crypto agility | One registry of key types, KEMs and suites; a crypto inventory |

The plan has no tiers. Every step is in scope; §7.0 gives the order and what runs in parallel.

### 1.2 Non-goals and non-claims

- **Nothing retroactive.** Traffic recorded before a hybrid TSP message stays exposed to harvest-now-decrypt-later.
- **No post-quantum DIDComm** (Brendan, 2026-12-23). Credo packs DIDComm inside the patched `@credo-ts/didcomm`.
- **No PQ on credentials signed through Credo's JSON-LD signer** (the ceremony VRC, R-Card, legacy VRC offer, VWCs, the witness VP). The Trust Task documents around them carry the sibling. PQ signatures on stored credentials are a follow-up (§11).
- **No PQ for shared-connect relationships.** That path has no discovery exchange, so no capability carrier; its DIDs stay did:peer:0. Its receiver reads proof sets (§7.10).
- **No PQ for persona DIDs from the wallet.** Their keys are the VTA's; the wallet borrows only Ed25519 and X25519 copies (§3.7).
- **Classical, and unchanged by this plan:** chat and the R-Card with any contact that is not PQ protected (§3.10), the connection handshake, discovery, the relationship proposal and response, wallet-to-witness transport, the contact continuity check (a box sealed to an X25519 key derived from the relationship DID's Ed25519 key, `vrc/contacts/continuityCrypto.ts`), agent-connect pairing and chat keys, room and MLS encryption, KERI/ACDC cards, and the lock key of a sign-in link (upstream accepts only an Ed25519 `did:key`).
- **No hardware-held PQ keys, and no hardware P-256 sibling proof.** `packages/core/src/hardware-signing/key.ts` keys are P-256; listing one in a relationship DID has not been investigated against the attestation flow.
- **No level-2 upgrade of existing VTCs** (Brendan, 2026-12-23). Tests mint fresh ones.
- **No PQ did:webvh log or update keys**, no level 3, no context-secrets 2.0, no ML-KEM-1024-P384, no SLH-DSA, no AnonCreds or OpenID/SD-JWT/mdoc profile.
- **No CNSA 2.0 claim.** CNSA 2.0 names ML-KEM-1024 and ML-DSA-87; the ecosystem uses ML-DSA-44/65 and MLKEM768-X25519.
- **No new user-facing screen.** Existing screens gain states (§6).

### 1.3 Baseline

- Keyring: `OpenVTC/openvti-keyring` `main` `0aa75d30` (2026-12-23). The `VtaClient.ts` line numbers are as of `803c082c` (2026-12-26).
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

### 1.5 User stories

**Personas:**
- Member: joins communities and signs in to them by QR code.
- Tester: turns the developer switch on to try the protection with a contact.
- Protected contact holder: a person with a contact that has had the protection, who expects it to stay.

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | Member | As a Member, I want to sign in to a level-2 community by QR code, so that newer communities work like older ones | The sign-in completes on today's screens | A | 7.2, sign-in unit tests (§8), then the 7.3 lab |
| US-2 | Member | As a Member, I want to be told when my agent is too old for a community, so that I know why sign-in failed | A level-2 community reports that the agent needs an update | A2e | 7.2, sign-in unit tests (§8) |
| US-3 | Tester | As a Tester, I want to turn the protection on for the first time, so that new contacts can use it | The Developer screen has the "Post-quantum" switch, off until turned on | B1 | 7.10, DID tests (§8) |
| US-4 | Tester | As a Tester, I want to see that a new contact is protected, so that I know the switch worked | Contact Details shows "Post-quantum protected" | B | 7.10, 7.11, two-wallet runs (§8) |
| US-5 | Tester | As a Tester, I want to be told that an existing contact is not protected, so that I can connect with them again | Contact Details shows "Not post-quantum protected" and asks to connect again | B3 | 7.15, two-wallet runs (§8) |
| US-6 | Protected contact holder | As a Protected contact holder, I want a message that would lose protection to be refused, so that nothing goes out weaker without my knowing | "Message not sent" with a reason; the message stays in the compose box | C2e | 7.15, `protectionFor` unit tests (§8) |
| US-7 | Protected contact holder | As a Protected contact holder, I want to choose to send without protection, so that I am not stuck | With the fallback switch on the message is sent and marked "Sent without post-quantum protection" | C2f | 7.15, `protectionFor` unit tests (§8) |
| US-8 | Protected contact holder | As a Protected contact holder, I want to know when a message reached me without protection, so that I can judge it | The message shows "Received without post-quantum protection" | C3 | 7.15, `protectionFor` unit tests (§8) |
| US-9 | Protected contact holder | As a Protected contact holder, I want to be told when a contact's phone lost our keys through a restore or reinstall, so that we can connect again | Contact Details shows that they may not be able to read my messages | D1 | 7.15, restored older backup run (§8) |
| US-10 | Protected contact holder | As a Protected contact holder, I want a message sent while a phone is offline to arrive later still protected, so that a lost connection does not weaken it | The message arrives when the other phone is back, as today | C1w | 7.15, two-wallet runs (§8) |
| US-11 | Protected contact holder | As a Protected contact holder, I want to be warned before merging a protected and an unprotected contact, so that refusals do not surprise me | The merge confirmation says that messages on the unprotected connection will be refused | D2 | 7.15, reconnect with the switch off (§8) |
| US-12 | Member | As a Member, I want to be told when a party requires protection the app cannot provide, so that I am not left with a timeout | The screen says which party requires it and that the app cannot provide it yet | E1e | 7.13, required-by-another-party run (§8) |

A declined request and a revoked access are not listed: this plan adds no request and no grant of access.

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
- **Lab observation** (VTI `62fbf618`, mediator 0.71.1, stand-in client, not the app): a level-2 VTC accepts a classical member's Ed25519 signatures and X25519 encryption. After raising the VTA's own DID, a TSP exchange with a did:peer site timed out; not root-caused (VTI-Q107). A client choosing the VTA's attestation key, as this plan's §2.1 describes for Keyring, would show the same symptom. DIDComm kept working. With mediator 0.57.0 a raise gives HTTP 403 for about 5.5 minutes.
- **Lab measurement, four-key client DID** (2026-12-23; VTI `62fbf618`, vta-service 0.111.0, mediator v0.71.1; images rebuilt from those refs; client upstream's `pnm` 0.90.0, patched, not Keyring):
  - A did:peer:2 with Ed25519, X25519, ML-DSA-65 and MLKEM768-X25519, DIDComm `accept` `didcomm/v2` only, 4,621 characters, was admitted by the mediator and took over the access entry with `acl/swap-key/0.1`, run over TSP and, separately, over DIDComm.
  - The VTA accepted its Ed25519 + ML-DSA-65 proof sets over TSP and DIDComm and refused a wrong ML-DSA key beside a valid Ed25519 one (`proofInvalid`).
  - TSP frames from the VTA to it were sealed with MLKEM768-X25519 and signed Ed25519; DIDComm from the VTA was classical.
  - The same held with the VTA at level 1 and after it was raised to level 2 with posture `hybrid`. A five-key control (6,804 characters) behaved the same except that it also got hybrid DIDComm envelopes.
  - After the raise, TSP replies to the did:peer client kept working (`pnm` verifies them with the operational key). The case of VTI-Q107, the VTA sending first to a did:peer site after a relationship invite, was not re-run.
  - **Not measured:** TSP frames from the client signed ML-DSA-65 (`pnm` signs frames Ed25519 only); a mediator that admits only registered DIDs; the proofs on the VTA's replies; postures `pq` and level 3.
  - Unpatched `vta-sdk` expects ML-KEM-1024 at `#key-4` and the TSP KEM key at `#key-5` (`session.rs`), so upstream's client cannot hold the four-key form. The VTA and mediator accepted it.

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

- One ML-DSA-65 key serves documents and TSP (Brendan, 2026-12-23): `mldsa65-jcs-2024` exists and affinidi TSP takes no other ML-DSA size.
- `#key-1` is first in `verificationMethod`: the continuity check, the ceremony VRC (`ceremony.ts:1455`) and `vrc-manager.ts:1255` read entry 0 and need Ed25519.
- It has no service, `keyRoles` or `cryptoPosture`: a document may declare `hybrid` only at level 2 or 3, which a did:peer cannot be.
- **Assumption:** the KEM key is written with `0x300000`, the codec affinidi reads. Reason: only wallets open these frames, and they read both. Fallback: `0x120e` for new DIDs if §7.10 lands after upstream moves (VTI-Q104).
- The **long form** is the identifier in documents, credentials and proofs, because the witness and later verifiers have no stored record. TSP frames name the short form (§3.6). Computed length about 6,750 characters, under the 8,192 bound; §7.10 measures it and must fail creation above 8,192. **It must never be a mediator session or a TSP address a mediator resolves**, because the mediator refuses it (§2.3).
- did:peer:2 is not used here: any party holding stock Credo fails to resolve one with an ML-DSA key. It is used for the manager DID (§3.6), which only our own code and upstream resolve.
- **Seeds:** one random 32-byte seed per PQ key per relationship, in a `PqSeedRepository` in the wallet's Askar store, so export and restore carry it. Never derived from another secret. Read per operation, zero-filled after use, never cached or logged; deleted with its relationship. It passes through the JS heap as a string that cannot be zeroed, unlike Ed25519 keys, which sign inside Askar.
- **Assumption:** no Credo path converts every verification method of a relationship DID (the throwing paths found are DIDComm envelope code acting on connection DIDs). Fallback: a `.yarn/patches/` guard that skips unconvertible methods.
- A did:peer:4 cannot rotate in place; a new key means a new ceremony.

### 3.4 Signing a sibling proof

- `signDocumentProof` takes `postQuantum?: { signer: PqSigner; verificationMethodId }`, where `PqSigner` is `{ keyType; publicKey; sign(message) }`. Both proofs are over the unsigned document; the Ed25519 proof comes first. Without the option, output is byte-identical to today's.
- It is added when the signing DID and the stored counterparty DID are both PQ relationship DIDs, through one helper at every `signDocumentProof` call that signs under `myRelationshipDid`: `confirmItsYou.ts`, `genericApproval.ts`, `witnessCeremony.ts`, `approverRole.ts`, `guardianEvidence.ts`, `ceremony.ts`, `module/sharedConnectCeremony.ts`, `module/sharedConnectCredential.ts` (the last two add nothing while their DIDs are did:peer:0), and `app/src/demo-profiles/approver/ceremony.ts`. Manager-DID signing is separate (§3.6).
- Once a PQ relationship DID exists, the sibling is sent even with the flag off, because peers require it.
- Flag `postQuantum`, off by default: a per-device Developer switch built like `enableTspCarriage`. What it gates is §3.9.

### 3.5 Capability and when the DID is made

- A wallet with the flag on answers discovery with the `vrc/relationships/propose` entry as `{ type, offeredExt: ["https://keyring.id/ext/pq-relationship/0.1"] }`. A separate type URI would never match the query's slug filter (`ceremony.ts:227`).
- **Proposer:** in `openRelationshipExchange` (`ceremony.ts:477`), if the answer offers the extension, replace the bootstrap DID with a PQ relationship DID before proposing.
- **Responder:** in `acceptRelationshipProposal` (`ceremony.ts:1288`), on a first exchange, if the propose names a well-formed PQ relationship DID, do the same before responding.
- The extension also promises that the build opens hybrid frames, so a pair of PQ DIDs always means both can read them, whatever `contactTspCapability.ts` has recorded.
- **Counterparty DID is pinned.** Three unsigned messages overwrite it today: the announcement (`vrc-manager.ts:1955`, which can also arrive late), the propose (`ceremony.ts:1302`) and its response (`:2109`). Once it is a PQ DID on a connection, none of them replaces it, with a did:peer:0 or another PQ DID; a different DID is logged and refused, and a new DID needs a new connection. `updateCounterpartyRelationshipDid` enforces it, for every caller.
- Replacement happens inside `getOrCreateRelationshipDid`'s per-counterparty serialisation, updates the repository and connection metadata together, is idempotent, and never happens on an upgrade exchange. The propose and response already overwrite the counterparty's bootstrap DID.
- With the flag on, the R-Card is issued after acceptance (`issueRCardForAcceptedExchange`), not at announcement, so nothing is signed under the bootstrap DID first.
- A propose naming a PQ DID that is malformed, lists other keys than §3.3's, or puts another key first is answered with today's DID and handled as a classical exchange.
- **Mixed pairs:** if only one side has the flag on or the feature, both use did:peer:0 and single proofs. Older peers never receive a PQ DID or a proof array.
- **Downgrade:** discovery is not signed, so a relay that can alter it, or a quantum attacker on the DIDComm layer, can make both sides choose classical. Nothing then claims to be post-quantum: contact details and logs record which kind the relationship is. Once a PQ relationship exists, §3.10 governs it.

### 3.6 Transports

- **TSP codec.** `tsp/hpkePq.ts`: HPKE Base with KEM `0x647a` (ML-KEM-768 + X25519, the X-Wing construction, `ml_kem768_x25519` in `@noble/post-quantum`), KDF `0x0001`, AEAD `0x0003`. `rev3.ts` learns CESR `1AAQ` (ML-DSA-65). `ports.ts` gains a `KemDecapsulator`, and `ResolvedVidKeys` gains registry key types, defaulting to classical. The KEM codepoint's IANA name differs from its construction, so a decapsulation failure is first treated as a wrong KEM.
- **Encryption selection:** as affinidi does (§2.3). If the recipient lists a hybrid key and §3.9 allows post-quantum toward it, seal to it; if that key does not decode, or the frame does not open, fail and report. Never retry the same recipient with X25519.
- **Signature selection:** ML-DSA-65 when we hold such a key and either the receiver's effective posture is `hybrid` or `pq` (affinidi's rule), or both ends are §3.3 relationship DIDs (our own rule, since those declare no posture). Otherwise Ed25519. The effective posture is a port of affinidi `posture.rs`, tested against its cases.
- **Opening:** the frame's KEM selects our private key of that type.
- **Verification:** the frame's signature code selects the sender's `authentication` key of that type. A frame from a §3.3 DID signed with Ed25519 only is refused.
- **We publish hybrid keys only once we can open hybrid frames**, because publishing changes what peers send us.

The identities, and what each leg gets:

| Leg | Our TSP identity | Encryption | Frame signature |
|---|---|---|---|
| Wallet to wallet | the §3.3 relationship DID | hybrid, both ways | ML-DSA-65, both ways |
| Wallet to VTA | the manager DID below | hybrid, when the VTA is `hybrid` or `pq` | ML-DSA-65 (**Assumption:** below, not measured) |
| VTA to wallet | the manager DID below | hybrid, once we publish the key | Ed25519, so no post-quantum authentication is claimed for replies |
| Wallet or persona to and from a VTC | persona DID (borrowed keys) | X25519 (VTI-Q108) | Ed25519 |
| Wallet to and from a witness | connection DIDs | X25519 | Ed25519 |

- **Wallet to wallet** needs no new route. `TspCarriage` keeps sending inside the existing DIDComm connection. When the connection's relationship record holds two PQ DIDs, it packs under them instead of the connection DIDs, and `unpackForConnection` also accepts that pair as sender and receiver. A frame under the connection DIDs is still opened, and is classical (§3.10, inbound). The propose and its response stay classical, because the DIDs are not both known yet; every Trust Task document after them, including the relationship credential (VRC) inside `issue`, is hybrid. Chat and the R-Card move inside in the last step (§3.11). A hybrid frame can overtake the response that names its sender; it is held until the response is handled, not dropped. **Assumption:** the frame's sender and receiver are the did:peer:4 **short forms**, which hash the whole document; our resolver finds the long form in the relationship record. Reason: a frame names the sender twice and the receiver once, so long forms add about 20 KB, computed at about 60 KB on the forward leg for a one-word message. Fallback: long forms, with the sizes of §7.13 recorded. The outer DIDComm layer still shows a relay the connection, size and timing. What happens when a hybrid frame cannot be sent is §3.10.
- The direct TSP route of [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md) uses a did:peer:2 per encounter as its mediator session. If built, it takes the manager DID's shape, not the relationship DID's. This plan does not depend on it.
- **Manager DID:** a did:peer:2 in this key order: Ed25519, X25519, ML-DSA-65, MLKEM768-X25519, with today's DIDComm service and `accept` `didcomm/v2` only. It has no ML-KEM-1024 key, because the wallet cannot open that envelope (§1.2). A VTA signs frames to it with Ed25519 because a did:peer has no place to declare a posture (§2.3), with or without that key; getting PQ-signed VTA replies is a follow-up (§11). Length about 4,600 characters, of which a mediator counts under 500.
  - *Resolving it:* `PqPeerDidResolver` extends Credo's `PeerDidResolver` and builds did:peer:2 documents through the registry; it replaces the stock one in `app/src/utils/bc-agent-modules.ts` and `packages/core/src/utils/agent.ts`, as `RetryingWebVhDidResolver` does for did:webvh. The string is built by Keyring and stored with `agent.dids.import`. **Assumption:** import keeps the document and key mapping. Fallback: keep both in `VtiIdentityStore`.
  - *When:* the VTA's document lists a hybrid TSP key, and either the flag is on or the VTA requires post-quantum (§3.9). Linking a new agent uses today's DID first, then moves, so an older agent never sees a long DID; a VTA that declares `pq` refuses today's DID, so linking to it uses this DID from the start.
  - **Assumption:** the linking flow of a `pq` VTA accepts a DID of this length. Reason: the access list is keyed by DID and the Trust Tasks bound is 8,192; how the DID reaches the list was not traced. Fallback: the app reports that it cannot link to this agent, and never links classically.
  - *Moving:* the existing `acl/swap-key/0.1` path, with the successor recorded in `pendingNext` before the request leaves, so a lost answer is settled by asking which DID the VTA serves. The mediator must admit the new DID first; if it does not, nothing is swapped and the old DID stays. The agent counts as protected (§3.10) once a hybrid TSP ask under the new DID has been answered; until then a `hybrid` agent keeps today's DIDComm fallback, so an unexplained TSP silence (VTI-Q107) cannot lock the person out of their agent. A `pq` agent never gets it.
  - *Signing:* every document signed under it carries an Ed25519 and an ML-DSA-65 proof: `VtaClient.ts:2054,2419`, `connected-agents/services.ts:195`, `module/foreignApproval.ts:166`. The swap's `linkProof` stays an Ed25519 JWS.
  - **Four-key form:** a VTA and mediator accept it, its proof sets and the swap (§2.3, lab measurement; VTI-Q105). The measurement used upstream's client, patched, and a mediator with an open access policy. A mediator that admits only registered DIDs needs the new DID admitted first. **Assumption:** that admission takes this DID like any other; untested. Fallback: the move does not happen and the old DID stays; for an agent that requires post-quantum, report that it cannot be used.
  - **Our own keys and ids:** in this DID the TSP KEM key is `#key-4`. Unpatched `vta-sdk` cannot load such a bundle (§2.3), so Keyring mints and stores the manager DID and its keys with its own code, finds each key by type (§3.1), and does not share this session with `pnm` or another `vta-sdk` client.
  - **Assumption:** a VTA accepts a TSP frame signed ML-DSA-65 by this DID. Not measured: `pnm` signs frames Ed25519 only. Fallback: toward a `hybrid` VTA sign frames Ed25519, keeping hybrid encryption and the proof set on each request, and claim no post-quantum frame signature; toward a `pq` VTA, report that it cannot be used. §7.13 checks this first.
- **Mediator floor:** v0.71.1. An older one refuses the manager DID's length, keeps a stale copy of a raised VTA's keys, or cannot relay hybrid frames. Classical traffic with level-1 peers keeps working through it. Wallet-to-wallet hybrid needs no particular mediator.
- **DIDComm:** X25519 (§1.2).
- **TLS:** the inventory records which endpoints negotiate X25519MLKEM768; enabling it is a server setting.

### 3.7 VTA and VTC interactions

| Interaction | Level 2 | Post-quantum |
|---|---|---|
| VTC credentials, invitations, status lists | attestation key, `assertionMethod` | verify both proofs; require ML-DSA when published |
| VTC and VTA replies, notices, approvals | operational key, `authentication`, with §3.1's recipient, window and replay checks | proof sets accepted if sent |
| QR sign-in | operational exchange, falling back to the attested one only on `unsupportedVersion` | none |
| Manager requests to a VTA | signs as today | proof set from the manager DID of §3.6 |
| Persona proofs to a VTC (join, statements, votes, notices) | level-1 persona signs as today, with the borrowed Ed25519 key | none from the wallet; accepted classically |
| Transport to a VTC | operational key verifies its frames | none (VTI-Q108) |
| A `pq` VTA, VTC or mediator | | refuses classical peers. Keyring reads the declared posture first and provides what is required (§3.9); where it cannot, it says why rather than timing out, and never falls back |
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
| R-Card | `card/0.1` document, both proofs, hybrid TSP | same | today's credential offer; §3.10 | 7.15 |
| Legacy VRC offer | classical; refused to a protected contact | classical; declined from a protected contact | unchanged | 7.15 |
| Later approvals and confirmations between contacts | both proofs | both required | one proof | 7.11 |
| Chat, photos, reactions, timers, basic messages | hybrid TSP to a protected contact | same; plain from a protected contact is labelled | today's messages; §3.10 | 7.15 |
| Contact continuity box | classical seal; carried as `text` to a protected contact | same | unchanged | 7.15 |
| Shared connect | classical | proof sets read | unchanged | 7.11 |
| Witness | wallet documents carry both proofs; transport classical | witness reply with sibling | one proof | 7.12 |
| VTA requests and replies | proof set; hybrid TSP | operational key; one proof or a set; hybrid TSP | today's manager DID and one proof; after the move, §3.10 | 7.4, 7.7, 7.13 |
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

### 3.9 The developer flag and required use

| | Flag off (default) | Flag on |
|---|---|---|
| New relationship DIDs, manager DID move, hybrid toward a VTA or VTC that lists a key | none | the strongest both sides support |
| Verifying received PQ proofs and frames; opening hybrid frames | on | on |
| Relationships already PQ, and an agent already moved to (§3.6) | keep both proofs, hybrid TSP and §3.10 | the same |
| A party that requires post-quantum | what it requires is provided | the same |
| Compatibility fixes (§7.1, §7.2, §7.4, §7.14) | on; not flagged | on |

- **A party requires post-quantum** when its document declares `cryptoPosture: pq` (VTI-KEY-225: VTA, VTC, mediator), its mediator account sets `requirePq` (the mediator then answers a classical message to it with `trust.crypto.pq-required`), or a Trust Task specification it serves requires a quantum-resistant suite. `hybrid` is not a requirement. A wallet peer has no way to require it.
- The code a requirement reaches (registry, seeds, signer, hybrid codec, manager DID) is release-ready and tested with the flag off (§7.13).
- **What cannot be provided today** is refused with a reason, and no flag overrides it: hybrid TSP to a VTC (VTI-Q108), PQ keys for a VTA-held persona (§3.7), and, to an account with `requirePq`, any DIDComm message, since ours is classical. The setting belongs to the receiving account, not the mediator: it refuses messages classed classical or unencrypted, admits hybrid TSP, and does not touch the wallet's own mediator session (mediator `src/messages/delivery_gate.rs`, `src/messages/inbound/tsp.rs`).
- **A requirement is remembered** with the agent or community. A later document without it does not lift it by itself, because a did:webvh log is signed classically; the person links again to accept that.

### 3.10 No silent downgrade

- **A contact is PQ protected** once a connection's relationship record holds two PQ relationship DIDs (§3.5). The record keeps `pqSince`, set when the pair completes and, for a pair made by an earlier build, at first start; nothing received clears it. It is in the wallet store, so export and restore keep it; a backup made before it does not have it. Removing the contact removes it.
- It also covers every connection merged with that one into the same contact (`vrc/contacts/mergeContacts.ts`).
- **One function, `protectionFor(agent, connectionId)`,** decides every send that carries what a person wrote or that identifies them: chat events, basic messages (including the resend in `chat/notice.ts` and those of `lateStep.ts` and `vrc-biometric.ts`), the R-Card, the legacy VRC offer (`vrc-manager.ts:825`) and Trust Task documents. For a protected contact it replaces `selectCarriage`, whose TSP yes lapses after 7 days and then sends plain DIDComm, and `counterpartySpeaksChat`, which a forged problem report can turn to no. Connection, discovery, acknowledgement, problem-report and capability messages are not gated.

| Contact | Can send hybrid on this connection | Fallback flag | Result |
|---|---|---|---|
| Never PQ (older or non-conforming client) | | | plain DIDComm, as today |
| Protected | yes | any | hybrid TSP |
| Protected | no | off (default) | refused, with the reason |
| Protected | no | on | plain DIDComm, with a visible warning |
| A party requires PQ and it cannot be provided | no | any | refused, with the reason |

- "Can send hybrid" means: this connection holds the two PQ DIDs, the contact reads §3.11's messages, TSP sending is on (neither the Developer switch nor `TSP_SEND_REMOTE_OFF` turned it off), and this phone has the seeds. Turning TSP off therefore refuses; it does not downgrade.
- The fallback is one switch, `allowPlainDidCommFallback`, off by default, read only by `protectionFor`, so plain DIDComm can later be deprecated and blocked by changing that one place. That needs knowledge of how many contacts still depend on it (the app sends no such telemetry today) and notice to people. The switch is local to the phone: a release or remote setting may turn it off, never on.
- The fallback changes the transport only. Documents under PQ DIDs still carry both proofs, because peers require them (§3.2).
- **Inbound** plain chat from a protected contact is kept and labelled as received without protection, since dropping it loses messages. A classical Trust Task document from one is accepted only under its pinned DID with both proofs. A plain R-Card offer from a protected contact is declined unless the fallback flag is on, since it would replace their details.
- **When one side loses its record** (a restore from an older backup, a reinstall, a rollback), the other side still sends hybrid frames it cannot open. A phone that receives a frame addressed to a PQ DID it does not hold keeps nothing, marks that contact as needing to connect again, refuses sends to it as for a protected contact, and answers once with a notice that the frame was not readable. The notice is unsigned, so on the other phone it changes only what is shown ("They may not be able to read your messages"), never the protection. Until such a frame arrives, the restored phone does not know, and its plain messages are sent; the other phone labels them.
- **Reconnecting** makes a new connection with its own state. With the flag off on either side it is classical, and nothing before the exchange tells the wallet that it is the same person. So the status row is shown, whatever the flag, on an unprotected contact that `findMergeCandidates` matches to a protected one, and merging the two says first that messages will be refused on the unprotected connection.
- **Ways out of a refusal**, so nobody is stuck: connect again with the flag on at both ends; separate a merged contact (`separateContact`), after which each connection has its own state again; or turn the fallback flag on. A party that requires PQ has none of these.
- **The person's agent is covered too.** Once it counts as protected (§3.6), requests to that agent go by hybrid TSP or are refused; `VtaClient.ts:2569`, which today turns an unanswered TSP ask into DIDComm for the rest of the session and repeats a read there, does not run for it unless the fallback flag is on, and never for one that requires PQ. An agent whose document stops listing its hybrid key is refused the same way. **Assumption:** the owner's rule for contacts extends to the agent. Reason: the same silent loss of protection. Fallback: today's DIDComm fallback with a visible warning. Notices a `hybrid` agent sends over DIDComm are still read.
- This does not contradict §3.5: before the first PQ exchange there is nothing to remember, and a stripped capability there gives a classical relationship that is shown as such.

### 3.11 Chat and the R-Card inside hybrid TSP

- **Carriage.** The same `TspEnvelopeMessage` and connection as §3.6, sealed and signed under the two PQ relationship DIDs. It works on DIDComm v1 and v2 connections; chat events are used on either, since the capability no longer depends on v1 message handlers.
- **Payload.** A Trust Task document as today, or an application payload `{ "profile": "keyring.tsp-app/1", "kind": "chat.event" | "text", "body": … }`, told apart by `profile`. `chat.event` carries the `keyring/chat/1.0` event unchanged; `text` carries the string a BasicMessage would carry, so replies-as-text, continuity and late-step messages need no format of their own.
- **Receiving.** The frame's verified sender stands for the DIDComm sender key that `chat/inbound.ts` requires. `chat.event` goes through `receiveChatEventMessage`'s checks; `text` is saved as a BasicMessage record and announced with the same record event, so the existing subscribers see it. Records carry `protection: 'pq' | 'none'`.
- **Capability.** A build that reads these payloads registers `https://keyring.id/protocols/tsp-messages/0.1` in the feature registry whatever the flag says, asked with the exchange's own discovery query, so it is normally known before the first chat, and recorded as `contactTspCapability.ts` does for TSP. While it is unknown, a chat send is held in the compose box and the contact is asked, since nothing says yet that they can read it. A yes does not expire, since expiry would end in a downgrade; it is asked again in the background every 7 days, and an explicit no makes sends refused. A contact rolled back to an older build drops frames without saying so until that answer.
- **Delivery.** As today: the mediator queues for an offline phone, a chat event with a known `eventId` is dropped as a duplicate, and there is no delivery receipt, so "sent" does not mean read. Timeline order does not depend on the carriage. A problem report naming a chat event sent in a frame is ignored: it neither deletes the message nor resends it. History stays as stored; records from before have no `protection` value and are not labelled.
- **R-Card.** A Trust Task, `https://keyring.id/spec/vrc/relationships/card/0.1`, payload `{ "card": <R-Card credential> }`, signed with both proofs, sent by both places that call `issueRCardCredential`. The card is still signed by Credo as today and stored as the same `W3cCredentialRecord`, so contact display is unchanged; it is not an `issue` payload, because the R-Card is not a DTGCredential subtype. No credential offer and no auto-accept are involved. If the contact's capability is not yet known, the card waits and is sent on the next envelope from them or chat open.
- **Contacts without the capability**, and every contact that is not protected, use today's messages, subject to §3.10.
- **Size.** A photo stays at most 256 KiB (`chat/media/checkAttachment.ts`). TSP adds one base64 layer under DIDComm's, so the largest photo is computed at about 810 KiB on the forward leg, against today's measured 2.37 times (about 610 KiB); it is under the 5 MB HTTP limit of today's mediator and the Affinidi mediator's `message_size` of 1,048,576 (see [rich-messaging-plan.md](./rich-messaging-plan.md) §4.4). **Assumption:** the 256 KiB limit stays. Fallback: lower it for hybrid sends to what this plan's §7.15 measures. The R-Card photo (12 KiB) is far inside it. A short message is computed at about 12 KB on the forward leg with short-form DIDs (this plan's §3.6), mostly the ML-DSA signature and the KEM ciphertext.

## 4. Constraints (cited)

Key-role rules are from `trustoverip/dtgwg-vti-spec` `spec/04a-key-roles.md` at `d4fc014`:

- VTI-KEY-088: a party verifying a response from a responder at level 2 or 3 "**MUST** accept it only under a method bound to `operational`", and "**MUST** apply VTI-KEY-107 to it" with its own identifier as the recipient.
- VTI-KEY-107: an `authentication` proof without challenge or domain **MUST** be refused unless the document has a recipient, an issue time and an identifier, all checked, the last for replay.
- VTI-KEY-102: every proof the verifier evaluates **MUST** verify, and at least one **MUST** be evaluated.
- VTI-KEY-222: for `attestation` keys of more than one algorithm, a verifier implementing the suite "**SHOULD** require a verifying proof under it"; a VTA, VTC and VTN **MUST**. Keyring follows the SHOULD.
- VTI-KEY-089 and VTI-KEY-234: level-2 approvals are verified under `authentication`, only by an `operational` key (VTI #3464). VTI-KEY-235: a decision signed by a key acting for the approver **MUST** be refused.
- VTI-KEY-223: a node "**MUST NOT** bind a key of an algorithm whose cryptosuite or transport binding it cannot itself use".
- VTI-KEY-225: an identity declaring `hybrid` or `pq` **MUST** be at level 2 or 3; under `pq` a node **MUST** refuse classical traffic and **MUST NOT** fall back.
- Trust Tasks framework 1.0: a consumer that does not implement a proof's `cryptosuite` **MUST** reject with `proofInvalid`; a recipient publishing an ML-DSA key is taken to verify ML-DSA; a task specification may require a quantum-resistant suite. It describes `proof` as one object and is silent on sets (VTI-Q106).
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
- **PQ confidentiality over TSP only** (Brendan, 2026-12-23): hybrid DIDComm needs ML-KEM-1024 inside patched Credo, a large permanent patch. Chat and the R-Card therefore move inside TSP.
- **The R-Card as a Trust Task document**, not Credo issue-credential: that protocol's messages go outside the TSP frame.
- **One application payload profile** inside TSP, not a Trust Task per chat event: chat events have their own format and checks.
- **A remembered contact state, not a per-message choice**: discovery and capability answers are unsigned, so only memory stops a silent downgrade.
- **Replace the bootstrap DID inside the exchange**, not defer it: older peers need the announcement.
- **Random seeds, not derivation:** a derivation is a permanent format and links relationships.
- **Fresh VTCs for level-2 tests** (Brendan, 2026-12-23): no supported way was found to raise an existing community, and upstream advises against rotating a VTC host DID.
- **No `@noble` alternative in native code:** revisit if §8's timing probe fails.

## 6. UX

No new screen. Existing screens gain the states below; all carry their meaning in text, not colour, and a notice is announced by the screen reader.

| Screen | State | Copy |
|---|---|---|
| Contact Details | protected | row "Post-quantum protected" (testID `ContactPqStatus`) |
| Contact Details | not protected, flag on | row "Not post-quantum protected", second line "To protect this contact, connect with them again." |
| Contact Details | needs to connect again (§3.10) | row "Not post-quantum protected", second line "They may not be able to read your messages. Connect with them again." |
| Contact Details | merging a protected and an unprotected contact | in the existing merge confirmation, "Messages on the connection without post-quantum protection will be refused." |
| Contact Details | card waiting or refused | second line "Your contact card has not been sent to them yet." |
| Chat | send refused | notice titled "Message not sent", body "<name> has used post-quantum protection with you, and this message would not be protected." followed by one reason |
| Chat | sent with the fallback flag | under the message "Sent without post-quantum protection" |
| Chat | received plain from a protected contact | under the message "Received without post-quantum protection" |
| Developer | switches | "Post-quantum" (testID `TogglePostQuantum`), "Allow plain DIDComm fallback" (testID `TogglePlainDidCommFallback`), beside the TSP switch |

- The status row appears only when the flag is on, the contact is protected, or §3.10's reconnect case applies, so nothing changes for anyone else.
- Reasons: "Their app cannot receive protected messages." / "Protected messaging is turned off on this phone." / "Protected messaging is turned off in this version of the app." (the remote switch) / "Waiting to learn whether their app can receive protected messages." / "This phone cannot use its key for this contact." / "Use your newer chat with them." A required party that cannot be served: "<party> requires post-quantum protection, which this app cannot provide for it yet."
- A refused message stays in the compose box. **Assumption:** this copy. Reason: none was given. Fallback: the owner's wording, with regenerated mockups.
- **Existing contacts** are asked to connect again (the second line above, Brendan, 2026-12-23); the two entries can then be merged as today. An in-place upgrade is a follow-up (§11).
- Sign-in keeps its screens and error copy.

### 6.1 Flow walkthroughs

Copy is this section's copy. A screen with no mockup link is not drawn.

#### Flow A: sign in to a level-2 community

**Who:** a Member
**Entry:** scanning a community's sign-in QR code
**Preconditions:** onboarded, online, with an agent
**Stories:** US-1, US-2

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | today's sign-in screens, not drawn | the existing copy | scans and approves | runs the operational exchange, or the attested one on `unsupportedVersion` (§3.7) | end, or A2e | 7.2, sign-in unit tests |
| A2e | today's sign-in error, not drawn | the existing error copy; the agent needs an update (§3.7; wording not set here) | closes it | signs nothing in | end | 7.2, sign-in unit tests |

**Alternate states:** empty none, because there is no list · error A2e · waiting none, because the existing waiting state is unchanged · expired none, because the existing expiry is unchanged · cancel none, because the existing cancel is unchanged · permission denied none, because no new permission is asked

#### Flow B: turn the protection on and connect

**Who:** a Tester
**Entry:** the Developer screen
**Preconditions:** onboarded; the other wallet has the feature and its switch on
**Stories:** US-3, US-4, US-5

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B1 | Developer, not drawn | "Post-quantum" | turns it on | offers the extension in discovery (§3.5) | B2 | 7.10, DID tests |
| B2 | [01 contact protected](./post-quantum-plan/mockups/01-contact-protected.svg) | "Post-quantum protected" | connects with the other person and opens the contact | both sides use PQ relationship DIDs | end | 7.10, 7.11, two-wallet runs |
| B3 | [02 contact reconnect](./post-quantum-plan/mockups/02-contact-reconnect.svg) | "Not post-quantum protected", "To protect this contact, connect with them again." | opens a contact made before the switch | nothing changes on that connection | B2 | 7.15, two-wallet runs |

**Alternate states:** empty none, because a contact screen needs a contact · error none, because a failed capability gives an ordinary contact shown as in B3 (§3.5) · waiting none, because connecting is unchanged · expired none, because nothing here expires · cancel none, because turning the switch off returns to today's behaviour for new contacts (§9) · permission denied none, because no permission is asked

#### Flow C: chat with a protected contact

**Who:** a Protected contact holder
**Entry:** the contact's chat
**Preconditions:** the contact is protected (§3.10)
**Stories:** US-6, US-7, US-8, US-10

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| C1 | chat, not drawn | today's chat | sends a message | sends it in a hybrid frame | C1w, C2e, C2f or end | 7.15, two-wallet runs |
| C1w | chat, the other phone offline, not drawn | today's chat; "sent" does not mean read (§3.11) | waits | the mediator queues the frame | end | 7.15, two-wallet runs |
| C2e | [03 chat refused](./post-quantum-plan/mockups/03-chat-refused.svg) | "Message not sent", "<name> has used post-quantum protection with you, and this message would not be protected." and a reason | reads the reason | keeps the message in the compose box | C1, after a way out of §3.10 | 7.15, `protectionFor` unit tests |
| C2f | [04 chat unprotected](./post-quantum-plan/mockups/04-chat-unprotected.svg) | "Sent without post-quantum protection" | sends with the fallback switch on | sends plain DIDComm | end | 7.15, `protectionFor` unit tests |
| C3 | chat, not drawn | "Received without post-quantum protection" | reads | keeps and labels the plain message | end | 7.15, `protectionFor` unit tests |

**Alternate states:** empty none, because an empty chat is unchanged · error C2e · waiting C1w · expired none, because a capability yes does not expire (§3.11) · cancel none, because no new dialog is added · permission denied none, because no new permission is asked

#### Flow D: a contact that lost the protection, or is connected again

**Who:** a Protected contact holder
**Entry:** Contact Details
**Preconditions:** the contact is protected
**Stories:** US-9, US-11

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| D1 | Contact Details, as [02](./post-quantum-plan/mockups/02-contact-reconnect.svg) with other second-line copy | "Not post-quantum protected", "They may not be able to read your messages. Connect with them again." | connects with them again | this phone sent a frame the other could not open, and got its notice; the notice changes only what is shown, not the protection (§3.10) | D2 | 7.15, restored older backup run |
| D2 | merge confirmation, not drawn | "Messages on the connection without post-quantum protection will be refused." | merges, or cancels | covers both connections with the protection | end | 7.15, reconnect with the switch off |

**Alternate states:** empty none, because there is a contact · error none, because an unreadable frame leads to D1 · waiting none, because connecting is unchanged · expired none, because nothing here expires · cancel D2, leaving the contacts separate · permission denied none, because no permission is asked

#### Flow E: a party requires protection the app cannot provide

**Who:** a Member
**Entry:** an action toward an agent, community or mediator that declares it requires post-quantum
**Preconditions:** onboarded and online
**Stories:** US-12

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| E1e | the screen of that action, not drawn | "<party> requires post-quantum protection, which this app cannot provide for it yet." | reads it | sends nothing classical | end | 7.13, required-by-another-party run |

**Alternate states:** empty none, because there is no list · error E1e · waiting none, because the posture is read before sending (§3.7) · expired none, because a requirement is remembered (§3.9) · cancel none, because nothing was started · permission denied none, because no permission is asked

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Steps 7.1 and 7.2 ship together in one compatibility pull request, ahead of and separate from the rest.

| Lane | Owner | Steps |
|---|---|---|
| Compatibility | Keyring maintainers | 7.1, 7.2, 7.4, 7.14 |
| Verification | Keyring maintainers | 7.5, 7.6, 7.7 |
| Wallet to wallet | Keyring maintainers | 7.8, 7.10, 7.11, 7.12, 7.15 |
| Transport | Keyring maintainers | 7.9, 7.13 |
| Lab | Keyring maintainers | 7.3, 7.16 |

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
    S12 --> S16[7.16 end-to-end proof]
    S13 --> S15[7.15 chat and card in TSP]
    S14 --> S16
    S15 --> S16
    linkStyle 4,7,10,11,13,17,19 stroke-width:4px
```
The thick edges are the critical path: registry, ML-DSA, TSP codec, PQ DIDs, sibling proofs, hybrid TSP live, chat and card, final proof. The compatibility lane and the registry lane start in parallel; 7.7, 7.8 and 7.9 run in parallel.

A pull request's base is the one it builds on most. Its other prerequisites are merged into `feat/post-quantum-plan` first, and the branch is rebased on that.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| compatibility PR | 7.1, 7.2 | main | none |
| 1 of 14 | 7.3 | feat/post-quantum-plan | compatibility PR |
| 2 of 14 | 7.5 | feat/post-quantum-plan | none |
| 3 of 14 | 7.4 | PR 2 | PRs 1, 2 |
| 4 of 14 | 7.6 | PR 2 | PR 2 |
| 5 of 14 | 7.7 | PR 4 | PR 4 |
| 6 of 14 | 7.8 | PR 4 | PR 4 |
| 7 of 14 | 7.9 | PR 4 | PR 4 |
| 8 of 14 | 7.10 | PR 7 | PRs 5, 6, 7 |
| 9 of 14 | 7.11 | PR 8 | PR 8 |
| 10 of 14 | 7.12 | PR 9 | PR 9 |
| 11 of 14 | 7.13 | PR 9 | PRs 3, 9 |
| 12 of 14 | 7.14 | PR 3 | PR 3 |
| 13 of 14 | 7.15 | PR 11 | PR 11 |
| 14 of 14 | 7.16 | feat/post-quantum-plan | PRs 10, 12, 13 |

### 7.1 Peer signing keys (compatibility PR)

**Owner:** Keyring maintainers

Apply §3.1's authentication-first rule in `createVtiVidResolver` and `createCredoVidResolver`, dereferencing string references; check the join manifest reply under the purpose it declares.
Acceptance: a level-2-shaped did:webvh document resolves to the `authentication` key in both resolvers and a frame signed by it verifies, while one signed by the attestation key is refused; a level-1 document resolves as today; a level-2 did:webvh log with pre-rotation resolves through Credo and keeps `keyRoles` (first test written; if it fails, the fix is part of this step).

### 7.2 Operational sign-in exchange (compatibility PR)

**Owner:** Keyring maintainers

Add `claim/0.4`, `prove/0.6` with `identify/0.2`, `respond/0.4` with `grant/0.4` to `oobSignIn.ts` and `oobSignInAgent.ts`: a community whose DID document has `keyRoles` is claimed at `claim/0.4` first; any other is claimed at the attested versions first and at `claim/0.4` only if it refuses them, because the claim's version fixes the exchange before the agent is asked to sign, so a level-1 community keeps taking a member whose agent signs nothing newer; move to the next version only on an unsupported-version refusal (or unsupported type, before 0.4), require `authentication` on operational answers, checked for recipient (the lock key), issue window and replay. `grant/0.4` is still signed for `assertionMethod`.
Acceptance: unit tests for each new document against the registry schemas; a mixed-purpose answer, one addressed to another key and a replayed one are refused; the farm sign-in tests stay unchanged; an agent that will not sign the new documents falls back to the attested exchange at a level-1 community; the fallback path keeps today's tests green; existing and new versions appear in the version table tests.

### 7.3 Level-2 lab

**Owner:** Keyring maintainers

Update `scripts/openvtc/local-vti-stack/up.sh`: VTI at `vtc-service-v0.58.0` or later; mediator built from `affinidi-messaging-mediator` v0.71.1 (the script builds it from `affinidi-tdk-rs`, which no longer holds it); `key_assurance_level = 2` in the VTC setup file; the VTA stays at level 1; check `pnm vta tasks --check vta/dids/attest/0.1`. Mint a fresh VTC.
Acceptance, recorded in the PR: the VTC document shows level 2, `keyRoles`, one `authentication` and two `assertionMethod` keys; DIDComm pass (join, membership credential, status list, notices, approvals, QR sign-in); TSP pass on a second VTC with `transports = ["tsp","didcomm"]`; one level-1 run as regression; captured documents committed as fixtures.

### 7.4 Roles and keys by type

**Owner:** Keyring maintainers

Implement the rest of §3.1 at every site this plan's §2.1 lists: roles, `expectedReplyPurpose`, `keyAgreement` and own keys by type, no `#key-0` literals, persona keys adopted by role, unknown key types skipped.
Acceptance: on the 7.3 fixtures a reply signed by an attestation key and a credential signed by the operational key are refused; a reply for another recipient, outside its window or repeated is refused; a level-2 VTA's answer passes each listed site, as one proof and as a set; a document listing an ML-KEM key first still yields X25519; a persona whose signing key is not `#key-0` can sign in; a manager DID with a separate X25519 key opens and signs. **Lab:** the 7.3 pass repeated with the VTA's own DID raised to level 2, TSP included, which also tests VTI-Q107's likely cause.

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
Acceptance: the DID resolves from its long form on a fresh agent; length is recorded and under 8,192; `verificationMethod[0]` is Ed25519 and the continuity check passes between two PQ DIDs; a malformed PQ DID in a propose gives a classical exchange; a late announcement, a propose and a response naming another DID leave a pinned one unchanged; the real-order test (announce, discovery, propose, accept, response) ends with two PQ DIDs and no R-Card under a bootstrap DID; with the flag off at either end, two did:peer:0 as today; a restart between replacement and propose resumes; DIDComm suites stay green.

### 7.11 Sibling proofs on relationship documents

**Owner:** Keyring maintainers

§3.4 at every call site; shared-connect's `proofOf` finds the Ed25519 proof anywhere in a set.
Acceptance: two proofs when both DIDs are PQ, one otherwise, two still after the flag is turned off; `yarn e2e:vrc` variants with the flag on one side and both, plus `yarn e2e:vrc:witnessed`; message sizes recorded.

### 7.12 Witness

**Owner:** Keyring maintainers

The witness verifies wallet sets (through §7.7) and signs its own replies with a sibling from a separate witness signing DID with its own ML-DSA seed in configuration, which the wallet learns from the session. Credo builds the witness's connection documents, which have no slot for a PQ key.
The separate signing DID is decided (Brendan, 2026-12-23); patching Credo's connection document builder was rejected.
Acceptance: a two-proof submit is accepted and a stripped one refused; the wallet verifies the witness's set; an older wallet still accepts the reply.

### 7.13 Hybrid TSP, live

**Owner:** Keyring maintainers

Two parts of §3.6: `TspCarriage` between PQ relationship DIDs, and the manager DID (`PqPeerDidResolver`, minting, the move, proof sets on its requests). The agent part starts by sending a `hybrid` lab VTA a frame signed ML-DSA-65 by a four-key DID (§3.6).
Acceptance:
- **Two wallets:** every Trust Task document after the response is a hybrid frame signed with ML-DSA-65, both ways (wallet logs name the KEM and signature code); a frame under a pair of DIDs that is not the connection's is refused; a hybrid frame that arrives before the response is handled after it; one side with the flag off exchanges as today; sizes on each leg are recorded with short-form DIDs.
- **Wallet and a `hybrid` VTA**, mediator 0.71.1: frames are sealed to a hybrid key both ways; wallet frames are signed ML-DSA-65 (or, if §3.6's fallback applies, Ed25519, and the PR says so) and VTA frames Ed25519; after the move the old DID is refused and the new one works; the app killed before the swap's answer recovers; a mediator that refuses the new DID leaves the old one in use; notices still arrive over DIDComm; before the first answered hybrid ask an unanswered one falls back to DIDComm, after it never.
- **`pq` VTA, flag off:** a wallet already moved manages it; one not moved moves; a new wallet links with the §3.6 DID; anything that cannot be provided shows §6's reason and nothing classical is sent. This path passes the release checks.
- **VTC:** frames stay classical, and a fixture VTC listing a hybrid key is sealed to with it.

### 7.14 Level-2 persona approvals

**Owner:** Keyring maintainers

`grant/0.5`, `respond/0.5`, `approve-response/0.8`, `decision/0.3` when the persona is level 2 or 3, signed for `authentication`; earlier versions otherwise.
Acceptance: per-version unit tests; a decision signed by a delegated key is refused where Keyring receives one (VTI-KEY-235); a raised lab persona signs in and approves; its adopted keys are the operational and X25519 ones.

### 7.15 Chat and R-Card inside hybrid TSP, no silent downgrade

**Owner:** Keyring maintainers

§3.10, §3.11 and §6. The last building step; it may be two pull requests, carriage first and the send rule second, released together. It starts with an inventory of every DIDComm send to a contact.
Acceptance:
- Two wallets: text, a reply, a reaction, a timer, a redaction and a largest-size photo arrive as hybrid frames and are stored as today's records; the card arrives as `card/0.1` with both proofs and shows in Contact Details, with no credential offer on the wire. The photo's size on each leg is recorded.
- `protectionFor` unit tests cover every row of §3.10's table, merged connections, TSP switched off, the remote switch and a restored backup; a guard test fails on a gated send that does not go through it.
- Against a build without the capability: a never-PQ contact chats as today; a protected one is refused, and with the fallback flag sends with the warning. A later "no" from a contact that said yes refuses.
- With the flag off, an existing PQ contact still chats in hybrid frames.
- A forged plain chat message from a protected contact is labelled; a plain card offer is declined; a forged problem report changes nothing.
- One phone restored from a backup made before the exchange: the other's frame marks the contact on it, both show that they must connect again, and no further plain message leaves it. Reconnecting with the flag off shows the status row; merging warns; separating restores sending.
- A capability yes older than 7 days still sends hybrid.

### 7.16 End-to-end proof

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
| Chat, card and no silent downgrade | `cd packages/core && yarn test`, then two phones or emulator and simulator | older build, restored older backup, reconnect with the flag off, late announcement, TSP off, fallback flag | CI, then by hand |
| Required by another party, flag off | 7.3 stack with a `pq` VTA | new link, unmoved wallet, unprovidable requirement | by hand |
| Hybrid to the VTA | 7.3 stack with the VTA raised to `hybrid`, then `pq` | classical wallet, old mediator, mediator that admits only registered DIDs, ML-DSA-65 frame from the wallet, lost swap answer | by hand |
| Speed and hardware attestation unaffected | physical iPhone and Android, `yarn e2e:vrc:devices` | | attended |

Simulators cannot show attestation or real signing speed. The lab says nothing about hosted agents, which may run another version. No testing requirement came with the request beyond testing against a level-2 VTC (§7.3).

## 9. Security, privacy, migration and rollout

- **Harvest now, decrypt later:** addressed only for the contents of hybrid TSP frames (documents, chat and the R-Card after §7.15), after both ends publish hybrid keys. Between wallets, who is connected, when, and how much is sent stay readable from the classical outer layer, and so do the propose and response.
- **Forgery and stripping:** under a PQ relationship DID the ML-DSA proof is required. The exchange itself rests on classical DIDComm, so an attacker who breaks it in real time can substitute a DID or strip the capability (§3.5).
- **One-way claim to the agent:** what the wallet sends its VTA has post-quantum signatures; what the VTA sends back does not, as far as this plan relies on it.
- **Classical resolution:** did:webvh logs, did:peer:0, did:key and connection DIDs stay forgeable by a quantum attacker.
- **Seeds** are more exposed in use than Ed25519 keys (§3.3); backups are only as strong as the export password.
- **Size** grows by several kilobytes per document and DID; TSP's long frame form is exercised in 7.13.
- **Privacy:** the manager DID's keys are visible to the mediator, as today's are; pairwise DIDs and per-relationship seeds add no correlator. The discovery extension tells a peer the wallet's capability.
- **Migration:** no stored credential or existing relationship changes. New PQ DIDs apply to new relationships only; existing contacts connect again, and an in-place upgrade is planned before the default changes.
- **Downgrade and availability:** §3.10 refuses rather than weakens, so a protected contact whose app lost the capability is unreachable on that connection until they update, the two connect again, or the fallback flag is on. Two weaker moments remain: a phone restored from an older backup sends plain until it receives a frame it cannot open, and a new connection made with the flag off is classical, though shown as such.
- **Rollout:** compatibility fixes ship first; verification (7.7) ships in a release before any wallet turns the flag on; the flag is per device and off by default.
- **Flag becomes the default** once (Brendan, 2026-12-23): two-phone tests pass on iPhone and Android, signing speed is acceptable (§7.8), backup and restore works, and verification has shipped in an earlier release. The in-place upgrade of existing contacts is planned before then.
- **Required use** (§3.9) is live from the release that carries §7.13, whatever the flag says.
- **Rollback:** turning the flag off stops new PQ DIDs; existing ones keep signing both proofs and keep §3.10, and the manager DID stays as moved.

## 10. Upstream asks and blocked on whom

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Settle the TSP ML-DSA CESR code and the KEM key codec, and publish PQ TSP vectors | VTI-Q104 | 7.9, 7.10 (stability, not start) | Read both codecs, write `0x300000`; follow affinidi; flag off by default |
| Keep accepting a post-quantum did:peer:2 client DID without an ML-KEM-1024 key (accepted in the lab, §2.3; not stated upstream as supported) | VTI-Q105 | none | If a later release refuses it, stay classical to an agent that does not require PQ |
| State proof-set and `z`/`u` rules in the framework | VTI-Q106 | 7.7 (none) | VTI's behaviour |
| Explain TSP to a did:peer timing out after the VTA's DID is raised | VTI-Q107 | 7.4 lab, 7.13 (agent part) | DIDComm to a raised VTA until a hybrid ask to it has been answered |
| Let a VTC open and send hybrid TSP | VTI-Q108 | none | Classical TSP or DIDComm to communities |

Wallet-to-wallet work waits on nobody. Upstream delivers its own parts. Also needed: a mediator at 0.71.1 or later wherever testers connect (whoever runs each mediator), physical phones for 7.8, 7.15 and 7.16.

## 11. Open questions, assumptions and follow-ups

**Open questions:** none.

**Assumptions to review** (each stated with its fallback where used): replies from a did:webvh signer are not held to the published-algorithm rule (§3.2); the KEM codec `0x300000` (§3.3); no Credo path converts every verification method of a relationship DID (§3.3); DID import keeps the key mapping, a mediator that admits only registered DIDs takes the manager DID, a VTA accepts its ML-DSA-65 frames, and a `pq` VTA can link it (§3.6); short-form DIDs in TSP frames (§3.6); no silent downgrade applies to the agent (§3.10); the 256 KiB photo limit holds under hybrid TSP (§3.11); the copy of §6; signing under 250 ms (§7.8).

**Follow-ups, not steps of this plan** (Keyring maintainers):
- PQ signatures on stored credentials (VRC, R-Card).
- Investigate how to get PQ-signed VTA replies: a did:peer cannot declare a posture.
- In-place upgrade of existing contacts to PQ, planned before the flag becomes the default.
- Deprecating and blocking plain DIDComm: needs usage knowledge and notice (§3.10).

## 12. Reviews

| Rev | Companion |
|---|---|
| 1 | [`2026-12-23-bam.md`](./post-quantum-plan/2026-12-23-bam.md) — what upstream overtook in the earlier draft, the format choice, and the precision check |
| 2 | [`2026-12-23-bam-2.md`](./post-quantum-plan/2026-12-23-bam-2.md) — independent review: interaction matrix, ML-DSA-65 hash, who signs hybrid frames, wallet-to-wallet route, manager DID form |
| 3 | [`2026-12-23-bam-3.md`](./post-quantum-plan/2026-12-23-bam-3.md) — Brendan's decisions: developer flag and required use, no silent downgrade, chat and R-Card inside hybrid TSP |
| 4 | [`2026-12-23-bam-4.md`](./post-quantum-plan/2026-12-23-bam-4.md) — independent review of revision 3: pinned counterparty DID, lost records and reconnecting, the agent's DIDComm fallback, frame size, `requirePq` |
| 5 | [`2026-12-23-bam-5.md`](./post-quantum-plan/2026-12-23-bam-5.md) — lab measurement of the four-key manager DID against a VTA and mediator (VTI-Q105) |
