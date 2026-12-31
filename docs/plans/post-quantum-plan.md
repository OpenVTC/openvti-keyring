# Post-quantum cryptography and level-2 identities — work with them first, then verify, sign and encrypt

**Status:** Draft, for review. Steps 7.1 and 7.2, the classical compatibility fixes, are merged (OpenVTC/openvti-keyring#64, 2026-12-30); nothing else is built.
<!-- plan-format: steps -->
<!-- plan-ui: yes -->
**Roadmap epic:** none yet.
**Scope:** Keyring works with level-2 communities and agents, verifies their post-quantum proofs, gives itself post-quantum signing and encryption keys, sends hybrid TSP to the person's agent first, then to other wallets (chat and contact cards after the documents), then to witnesses and connected AI agents, and never drops that protection silently. Post-quantum is behind a developer flag, except where another party requires it.
**Companions:** [`post-quantum-plan/`](./post-quantum-plan/) — review index in §12
**Parent / related:** [`openvtc-integration-plan.md`](./openvtc-integration-plan.md), [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md), [`encrypted-key-custody-plan.md`](./encrypted-key-custody-plan.md), [`../CRYPTO_SUITE_FOLLOWUP.md`](../CRYPTO_SUITE_FOLLOWUP.md). Replaces the draft in berkmancenter/keyring-wallet#1624.

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

A person keeps joining communities, signing in by QR code and connecting with other people as they do today. Two fixes that newer communities needed ("level 2": separate keys for separate jobs) are already merged. This plan adds protection meant to survive a quantum computer, where both ends support it: first on the link to the person's own agent, because private keys cross it, then between people, chat and contact cards included, and then to a witness and to a person's own AI agents. It starts behind a developer switch, except where another party requires it. Once a contact or the agent has had it, Keyring does not silently go back. (§1, §2, §3.9, §3.10)

```mermaid
flowchart LR
    A[Join a community] --> B[Sign in by QR code]
    B --> C[Connect with a person]
    C --> D[Exchange credentials]
    D --> E[Messages, protected where both ends can]
    E --> F[A message that would lose protection is refused]
```
The journey is unchanged and no new screen is added; contact and chat screens gain a protection status, a refusal notice and a warning, a few existing screens gain a message, and an AI agent's details gain the same status. (§6)

**Why now.** On 30 December 2026 the US government advised companies to move away from the kind of keys Keyring uses "on an accelerated timeline", and NIST will disallow Ed25519 and P-256 for new use after 31 December 2027. We take that date as our target: after it, nothing new should rest on such a key alone. Including X25519 in that is our own reading. This plan's steps alone do not meet the target: some parts wait on upstream, and three need a plan or design of their own, listed below. (§4, §9.1, §3.12, §11)

**What it claims, and does not.** With the switch on at both ends, the documents two wallets exchange, and later chat and the contact card, gain post-quantum signatures and encryption. Contacts made with a shared code get this in a later step and are shown as not protected until then. So do witness sessions, after their opening messages, and AI agents, once their plugin supports it and they are paired again. On the agent's link, everything sent over TSP gains post-quantum encryption in both directions, and requests and a current agent's answers gain post-quantum signatures. Communities get neither from us yet; we check what they sign. Nothing already sent is protected. The first messages that set a contact up stay classical, so someone able to break them live could interfere at that moment. A relay can still see who is connected, when and how much. Private vetting and community polls rest on a kind of cryptography the US statement calls among the most vulnerable, and only upstream can replace it. The credentials' own signatures, hardware-held keys and community logs stay classical. (§1.2, §3.12, §9)

**The agent's link comes first.** Copies of a person's identity keys are sent to the phone over it. Once it is protected, the app offers to change those keys. That stops the use of any copy recorded earlier, but it is not a full cure: the new keys are still of the classical kind, and another device whose own link is not protected fetches them over that link. The app names such a device. (§3.6, §3.14)

**What the change of link costs.** It cannot be undone. A wallet backup made before it can no longer reach the agent, so the app asks for a new one. And until the AI agents' plugin accepts longer identifiers, a wallet that has changed cannot pair a new AI agent; it says to update the plugin. (§3.6)

**When a signature is of a kind we do not know,** Keyring does what the community software (VTI) does: it refuses a message, request or room record, and for a credential, invitation or status list it skips that signature and checks the others. (§3.2)

**What a person sees** (only with the developer switch on, or with a contact that has had the protection). (§6)

![Screens 1–4: 1. Contact details, protected; 2. Contact details, not protected, asking to connect again; 3. Chat, a message refused; 4. Chat, a message sent without protection with the fallback switch on](./post-quantum-plan/mockups/sheet.png)

The contact screen says whether the contact is protected, and chat says when a message is refused or goes without protection. Not drawn, because they only add a line to existing screens: the shared-code contact, the sign-in message, the agent refusals, the backup reminder, the key change, the pairing message and the AI agent's status. Sources: [1](./post-quantum-plan/mockups/01-contact-protected.svg), [2](./post-quantum-plan/mockups/02-contact-reconnect.svg), [3](./post-quantum-plan/mockups/03-chat-refused.svg), [4](./post-quantum-plan/mockups/04-chat-unprotected.svg).

**How it works underneath**

```mermaid
flowchart LR
    W[Wallet] <-->|hybrid, inside the existing connection| P[Other wallet]
    W <-->|hybrid, through a current mediator| V[Personal agent]
    W <-->|classical| C[Community, level 2]
    V -->|holds the person's community keys| C
```
Between wallets, protected documents, chat and contact cards travel inside the connection they already have. To the agent it goes through a mediator at 0.71.1 or later. Witnesses and AI agents, not drawn, get it the way another wallet does, inside the messages they exchange today. Communities cannot receive it yet. (§3.6, §3.15, §3.16)

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Level-2 peers' messages are accepted and QR sign-in works | Unit tests, then a fresh level-2 community | CI, then the local stack | Merged; tested on a local stack and an Android emulator, not on a phone |
| A tampered post-quantum signature is refused, and an unknown kind is refused or skipped as above | Tests on a real community status list and on each kind of object | CI | Not built |
| Two wallets exchange post-quantum signed documents | Two-device runs with the switch on one side and both | Emulator and simulator, by hand | Not built |
| Chat and contact cards arrive protected, and a protected contact is never downgraded silently | Unit tests of the one send rule, then two-device runs including an older build and a restored backup | CI, then by hand | Not built |
| What another party requires works with the switch off | A lab agent set to `pq` | Local stack, by hand | Not built |
| Signatures and hybrid messages interoperate with other implementations | Specification vectors, and vectors made in both directions with the Rust libraries | CI | Not built |
| Wallet and agent exchange hybrid messages, and identity keys can be changed afterwards | A lab agent raised to `hybrid` | Local stack, by hand | Not built |
| Shared-code contacts are protected too | Unit tests, then two-device runs | CI, then by hand | Not built |
| Witness sessions are protected after their opening messages | Unit tests, then witnessed two-device runs | CI, then by hand | Not built |
| Pairing and chat with an AI agent are protected | Test vectors shared with the plugin, then real phones and the real plugin | CI, then by hand | Not built; the plugin's half is its maintainers' |
| Our servers offer post-quantum TLS and still accept phones without it | A handshake check against each server | By hand | Five servers accept it (31 December 2026); one could not be reached; phones not measured |
| Signing is fast enough on a phone | Timing probe | Physical iPhone and Android, by hand | Not measured |
| Not covered: post-quantum protection toward communities, private vetting and polls, and meeting the 2027 target | Nothing in this plan alone (§3.12, §9.1) | | |

**Where it stands:** the two compatibility fixes are merged; the rest is not built. The wallet-to-wallet part and the witness wait on nobody. AI agents need work in their plugin, a small part of it (longer identifiers) before the agent's link changes for people who pair new ones. The agent's link needs a mediator at 0.71.1 or later where testers connect and an agent raised to `hybrid`, which must not happen before Keyring can check the two-signature answers such an agent gives. With communities it waits on upstream. In a local lab, an older agent and mediator accepted the planned manager identity from upstream's own command-line client, patched; Keyring's code was not run. The TSP code points are provisional and likely to change. (§2.3, §3.7, §10)

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| None open. Choices this plan assumes are marked **Assumption:** where used and listed in §11. What is put off is under "Deferred" below | | | |

**Deferred** (decided, and kept in view; §11)

| What | Status | What would reopen it, or comes next |
|---|---|---|
| Upgrading existing contacts without connecting again | Needs its own design | After Alberto's review; must ship before the protection is on for everyone, and the 2027 target depends on it |
| Post-quantum signatures on stored credentials | Needs its own design | After Alberto's review; the 2027 target depends on it |
| How contacts first connect, the outer layer a relay sees, and the mediator sign-in | Needs its own plan, using TSP directly | Written once protection between wallets works |
| Post-quantum keys in the phone's secure hardware | Deferred, apart from a short check on Android | The check finds such keys on phones people have |
| The signature on app updates | Deferred | Looked at again in 2027 |
| Requiring post-quantum TLS | On at our servers, not required | Phones have been measured; never required of others |
| A remote off switch for private vetting | Will not be built | An app update turning it off proves too slow |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| Post-quantum TLS is on at the servers we run and is not required; never required of others | Brendan | 2026-12-31 | Phones' support is not measured yet |
| The witness connection is a step, after wallet to wallet | Brendan | 2026-12-31 | It reuses the same identities and frames |
| Pairing and chat with connected AI agents are a step, after wallet to wallet | Brendan | 2026-12-31 | The same, and the agent plugin needs the codec |
| Connection setup, the outer DIDComm layer and the mediator session take the direct TSP route, as a plan of its own | Brendan | 2026-12-31 | Wider than this plan |
| Post-quantum hardware keys are deferred, apart from a short Android check | Brendan | 2026-12-31 | Support on phones is not established |
| No remote off switch for private vetting; an app update turns it off if needed | Brendan | 2026-12-31 | An update is enough |
| App-update signing (RSA) is deferred to 2027 | Brendan | 2026-12-31 | NIST deprecates RSA after 2028 |
| The in-place upgrade and signatures on stored credentials each get a design, after Alberto's review | Brendan | 2026-12-31 | The 2027 target depends on both |
| Follow VTI's posture on a signature of an unknown kind: refuse on Trust Task documents and room objects, skip on credentials, invitations and status lists; check ML-DSA-44, -65 and -87 | Brendan | 2026-12-31 | We trust the VTI maintainers and generally align with them |
| Room objects need every algorithm the signer lists, for now only from signers in `pq` posture | Brendan | 2026-12-31 | As the browser plugin does; agents in use still sign with one |
| Nothing new rests on Ed25519, X25519 or P-256 alone after 31 December 2027 | Brendan | 2026-12-31 | The US statement and NIST's dates |
| The agent's link is protected first, then identity keys that crossed it are changed | Brendan | 2026-12-31 | Private keys travel over it |
| Shared-code contacts get their own step, and show "not protected" until then | Brendan | 2026-12-31 | Otherwise protection depends on which code was scanned |
| No silent downgrade covers the agent; a party's requirement is remembered until the person links again | Brendan | 2026-12-31 | Confirms what the plan assumed |
| With the switch off, connecting again gives an ordinary contact, labelled | Brendan | 2026-12-31 | Confirms what the plan assumed |
| Between people, the wallet's own relationship identities sign post-quantum first | Brendan | 2026-12-04 | No dependency on an agent |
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
| Existing contacts connect again at first; an in-place upgrade must ship before post-quantum is the default | Brendan | 2026-12-23, confirmed 2026-12-31 | |
| Post-quantum signatures on stored credentials are a follow-up | Brendan | 2026-12-23 | |

**Not doing:** DIDComm post-quantum encryption, a remote off switch for private vetting, AnonCreds, and any compliance claim. What is put off rather than refused is under "Deferred". (§1.2, §11)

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
| Wallet to wallet | In-app and shared-connect contacts. Verifies and signs ML-DSA sibling proofs under relationship DIDs; hybrid TSP between those DIDs, inside the existing DIDComm connection, carrying documents, chat and the R-Card; no silent downgrade |
| VTA | Verifies its replies and proof sets at level 2; hybrid TSP and ML-DSA proof sets for the DID the wallet manages its agent with; new persona keys once that link is hybrid; approval versions for a level-2 persona |
| VTC | Verifies ML-DSA on credentials, invitations and status lists; key-role checks. What a member sends stays classical, in transport (VTI-Q108) and in signature (VTI-Q109) |
| Witness | Verifies its proof sets; hybrid TSP for the session after its first answer (§3.15) |
| Connected AI agents | Pairing and chat inside hybrid TSP, with an agent plugin that has the codec (§3.16) |
| Transports | TSP hybrid suite in our codec; mediator floor; TLS inventory; post-quantum TLS on, and kept on, at the servers we run, never required (§3.6); DIDComm stays classical |
| Crypto agility | One registry of key types, KEMs and suites; a crypto inventory; every classical-only use listed with its way out (§3.12), against the date in §9.1 |

The plan has no tiers. Every step is in scope; §7.0 gives the order and what runs in parallel.

### 1.2 Non-goals and non-claims

- **Nothing retroactive.** Traffic recorded before a hybrid TSP message stays exposed to harvest-now-decrypt-later.
- **No post-quantum DIDComm** (Brendan, 2026-12-23). Credo packs DIDComm inside the patched `@credo-ts/didcomm`.
- **No PQ on credentials signed through Credo's JSON-LD signer** (the ceremony VRC, R-Card, legacy VRC offer, VWCs, the witness VP). The Trust Task documents around them carry the sibling. The VRC of a shared connect is signed by our own signer and gains it in §7.19. PQ signatures on stored credentials are a follow-up (§11).
- **Shared connect is unprotected until §7.19,** which must ship before the flag becomes the default (§9). Until then such a contact is shown as not protected.
- **No PQ for persona DIDs from the wallet.** Their keys are the VTA's; the wallet borrows only Ed25519 and X25519 copies (§3.7). The way out is upstream's (VTI-Q109).
- **Classical, and unchanged by this plan** (the full list, with the way out of each, is §3.12)**:** chat and the R-Card with any contact that is not PQ protected (§3.10), the connection handshake, discovery, the relationship proposal and response, the opening of a witness session, the contact continuity check (a box sealed to an X25519 key derived from the relationship DID's Ed25519 key, `vrc/contacts/continuityCrypto.ts`), the first two messages of an agent pairing, any agent not paired as in §3.16, room and MLS encryption, KERI/ACDC cards, and the lock key of a sign-in link (upstream accepts only an Ed25519 `did:key`).
- **No replacement for the pairing-based suite** of private vetting and community polls (`ps-ddh-bls12381`). The agent and the ballot service compute it; the wallet cannot change it alone (VTI-Q110, §3.12).
- **No hardware-held PQ keys, and no hardware P-256 sibling proof.** `packages/core/src/hardware-signing/key.ts` keys are P-256; listing one in a relationship DID has not been investigated against the attestation flow. Post-quantum hardware keys are deferred (Brendan, 2026-12-31); §7.23 is a short check of what Android offers, not a build.
- **No remote off switch for private vetting** (Brendan, 2026-12-31). If it must be turned off, an app update does it.
- **No requirement of post-quantum TLS,** of our servers' clients or of anyone else's servers (Brendan, 2026-12-31).
- **Connection setup, the outer DIDComm layer and the mediator session** are not changed here. They take the direct TSP route in a plan of its own (Brendan, 2026-12-31; §11).
- **No level-2 upgrade of existing VTCs** (Brendan, 2026-12-23). Tests mint fresh ones.
- **No PQ did:webvh log or update keys**, no level 3, no context-secrets 2.0, no ML-KEM-1024-P384, no SLH-DSA, no AnonCreds or OpenID/SD-JWT/mdoc profile.
- **No compliance claim.** The US statement of §4 is advice to the private sector, not a rule we are under. **No CNSA 2.0 claim** either: CNSA 2.0 names ML-KEM-1024 and ML-DSA-87; the ecosystem uses ML-DSA-44/65 and MLKEM768-X25519.
- **No step through P-384.** The statement leaves P-384 and P-521 outside its accelerated group, but moving to them would make the whole ecosystem change twice.
- **No new user-facing screen.** Existing screens gain states (§6).

### 1.3 Baseline

- Keyring: `OpenVTC/openvti-keyring` `main` `696863c3` (2026-12-30). File paths and line numbers are as of that commit.
- Upstream, read through GitHub at these heads (newer than `scripts/openvtc/PINS.json`): `OpenVTC/verifiable-trust-infrastructure` `4afae5e` (2026-12-31; releases `vta-service-v0.117.0`, `vtc-service-v0.64.0`); `affinidi/affinidi-tdk-rs` `8c16ea1` (2026-12-30); `affinidi/affinidi-messaging-mediator` `30a6d8d` (2026-12-30; release v0.74.0); `OpenVTC/vta-browser-plugin` `08c4605` (2026-12-31); `trustoverip/dtgwg-trust-tasks-tf` `d7961781` (2026-12-31); `trustoverip/dtgwg-vti-spec` `418f550` (2026-12-31). The lab measurements of §2.3 were made on 2026-12-23 at the older versions they name and have not been repeated.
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
| US-2 | Member | As a Member, I want to be told when my agent is too old for a community, so that I know why sign-in failed | The sign-in screen says that this community needs a newer version of the agent | A2e | 7.2 and 7.4, sign-in unit tests (§8) |
| US-3 | Tester | As a Tester, I want to turn the protection on for the first time, so that new contacts can use it | The Developer screen has the "Post-quantum" switch, off until turned on | B1 | 7.8, switch test (§8) |
| US-4 | Tester | As a Tester, I want to see that a new contact is protected, so that I know the switch worked | Contact Details shows "Post-quantum protected" | B | 7.10, 7.11, two-wallet runs (§8) |
| US-5 | Tester | As a Tester, I want to be told that an existing contact is not protected, so that I can connect with them again | Contact Details shows "Not post-quantum protected" and asks to connect again | B3 | 7.15, two-wallet runs (§8) |
| US-6 | Protected contact holder | As a Protected contact holder, I want a message that would lose protection to be refused, so that nothing goes out weaker without my knowing | "Message not sent" with a reason; the message stays in the compose box | C2e | 7.15, `protectionFor` unit tests (§8) |
| US-7 | Protected contact holder | As a Protected contact holder, I want to choose to send without protection, so that I am not stuck | With the fallback switch on the message is sent and marked "Sent without post-quantum protection" | C2f | 7.15, `protectionFor` unit tests (§8) |
| US-8 | Protected contact holder | As a Protected contact holder, I want to know when a message reached me without protection, so that I can judge it | The message shows "Received without post-quantum protection" | C3 | 7.15, `protectionFor` unit tests (§8) |
| US-9 | Protected contact holder | As a Protected contact holder, I want to be told when a contact's phone lost our keys through a restore or reinstall, so that we can connect again | Contact Details shows that they may not be able to read my messages | D1 | 7.15, restored older backup run (§8) |
| US-10 | Protected contact holder | As a Protected contact holder, I want a message sent while a phone is offline to arrive later still protected, so that a lost connection does not weaken it | The message arrives when the other phone is back, as today | C1w | 7.15, two-wallet runs (§8) |
| US-11 | Protected contact holder | As a Protected contact holder, I want to be warned before merging a protected and an unprotected contact, so that refusals do not surprise me | The merge confirmation says that messages on the unprotected connection will be refused | D2 | 7.15, reconnect with the switch off (§8) |
| US-12 | Member | As a Member, I want to be told when a party requires protection the app cannot provide, so that I am not left with a timeout | The screen says which party requires it and that the app cannot provide it yet | E1e | 7.13, required-by-another-party run (§8) |
| US-13 | Tester | As a Tester, I want a contact made with a shared code to say it is not protected, so that I do not assume the switch covers it | Contact Details shows "Not post-quantum protected" and says why; once 7.19 ships, a new one shows "Post-quantum protected" | B4 | 7.11 and 7.19, two-wallet runs (§8) |
| US-14 | Tester | As a Tester, I want to change my identities' keys once my agent's link is protected, so that copies sent before then stop working | My devices offers the change and says why; afterwards the offer is gone, or the screen says which other device still has an unprotected link | F1 | 7.18, key-change run (§8) |
| US-15 | Tester | As a Tester, I want to hear that a key change failed because the connection was lost, so that I can finish it | My devices keeps the offer and "Try again" | F1e | 7.18, key-change run (§8) |
| US-16 | Member | As a Member, I want a request to my protected agent to be refused rather than sent unprotected, so that nothing goes out weaker without my knowing | The action's screen says that the request would not be protected | E2e | 7.13, hybrid agent run (§8) |
| US-17 | Tester | As a Tester, I want to see whether my chat with an AI agent is protected, so that I know how what I type to it travels | The agent's details show "Post-quantum protected", or that they are not and what to do | G1, G2 | 7.22, agent pairing and chat run (§8) |
| US-18 | Tester | As a Tester, I want a message to a protected AI agent to be refused rather than sent unprotected, so that nothing goes out weaker without my knowing | "Message not sent" with a reason; the message stays in the compose box | G3e | 7.22, agent pairing and chat run (§8) |

A declined request and a revoked access are not listed: this plan adds no request and no grant of access.

## 2. Current state

### 2.1 Level-2 gaps (classical, read from code, not run on the app)

OpenVTC/openvti-keyring#64 (`a1fe55029`, 2026-12-30) closed the gaps that stopped joining and sign-in: both TSP resolvers take `authentication` first and dereference string references (`module/vtiTsp.ts:74`, `packages/credo-tsp-adapter/src/vidResolver.ts:41`), the join manifest reply is checked under the purpose it declares (`module/joinLink.ts:250-256`), and `module/oobSignIn.ts` speaks the operational exchange. Its description says what was not tested: a phone, iOS, a camera scan, a release build, link joins, notices, consents and vetting. The remaining gaps:

| Gap | Where | Effect |
|---|---|---|
| Keys picked by position | `module/VtiMediatorTransport.ts:449,587,612,636` (`keyAgreement?.[0]`); `module/signInSteps.ts:375` (`#key-0`) | Breaks if an ML-KEM key is listed first, or a persona is raised |
| Agent and community answers must be for `assertionMethod`, or a single proof | `connected-agents/services.ts:1089`, `connected-agents/carriage.ts:55`, `connected-agents/pairClaim/messages.ts:149`, `vtcApprover/identitySignature.ts:142` (one proof, and `#key-0` at `:195`), `module/consentCheck.ts:91` | A VTA raised to level 2 answers for `authentication`, and at `hybrid` with a proof set: both refused |
| Replies with a proof set are not verified | `module/vtaReplyProof.ts:31` (through `verifyTrustTaskProof`), `module/foreignApproval.ts:142` | Against a `hybrid` agent at `vta-service` 0.113.0 or later, ordinary replies only log a warning, but the answer to an approval sent to another person's agent is refused |
| Persona keys adopted by position | `module/vtiAdoptIdentities.ts:82-84` (first `assertionMethod`, first `keyAgreement`); `connected-agents/driver.ts:103` (`#key-0`) | For a level-2 persona this borrows an attestation key |
| Own-key lookup by position | `module/vtiTsp.ts:134-151` (`tspSessionForManager`, which also uses one Ed25519 key for both ports); `credo-tsp-adapter/src/identity.ts` (`firstSigningVerificationMethod`); `witness-server/src/WitnessService.ts:916,1057,1083,1125,1166` | Breaks once a DID lists more than one signing key or a separate X25519 key |
| Key conversion inside a scan | `packages/trust-tasks/src/v2Binding.ts:136-139` (`senderKeyBelongsToClaimedDid`) | An ML-KEM entry throws instead of being skipped, so the sender is not matched |

Nothing in Keyring reads `keyRoles` or `keyAssurance`. An agent on default settings already lists an ML-KEM-1024 key, because VTI advertises hybrid DIDComm for its own DID unless told not to; so key choice by type matters before any posture is raised.

### 2.2 Post-quantum gaps

- No source file implements ML-DSA or ML-KEM.
- `packages/trust-tasks/src/documentProof.ts`: `verifyDocumentProof` (`:403`) filters a proof set to `eddsa-jcs-2022` and ignores every other sibling (`:433-441`), so a tampered or stripped ML-DSA proof passes; `verifyTrustTaskProof` (`:538`) rejects any array (`:546`); `signDocumentProof` (`:233`) emits one `eddsa-jcs-2022` proof.
- A third Data Integrity verifier, `packages/core/src/modules/rooms/real/files/sender.ts` (`checkSender`), has its own suite list and reports a set with an ML-DSA member as unconfirmed.
- The wallet-to-wallet TSP carriage (`module/TspCarriage.ts`, on by default) packs under the two **connection** DIDs and travels inside the existing DIDComm connection; relationship DIDs are never TSP addresses today.
- Credo resolves did:peer:2 by converting every key and throws on ML-DSA and ML-KEM (`peerDidNumAlgo2`), so such a DID fails with `notFound`. It resolves a long-form did:peer:4 without converting keys.
- Key types are fixed in place: `module/vtaKeys.ts` (multicodec table), `module/oobSignIn.ts:324-327`, `module/uvKey.ts:70-73`, `packages/trust-tasks/src/tsp/hpke.ts:38-40` (KEM `0x0020` only), `tsp/rev3.ts` (indexed Ed25519 only).
- Both TSP vector fixtures carry a PQ identity and `direct-hpke-base-pq` (`tsp-rev3-spec-vectors.json`, `tsp-v1-spec-vectors.json`); no test opens it.
- Relationship DIDs are did:peer:0 (`packages/core/src/modules/vrc/vrc-manager.ts:575-615`), announced by basic message (`:1475`) whose parser truncates longer DIDs (`:159`).
- **Witness.** `runWitnessSession` (`packages/core/src/modules/trust-tasks/witnessCeremony.ts`) sends `witness/session/0.1` and its submit on the witness connection, through `selectCarriage`; `packages/witness-server/src/trustTasks/WitnessTaskSessions.ts` answers on the carriage the request used, packing TSP under the connection DIDs. The session request already names both relationship DIDs (`parties`), and the submit is already signed under the wallet's own. When a session fails, the exchange goes on unwitnessed (`ceremony.ts`).
- **Connected AI agents** (`packages/core/src/modules/connected-agents/`). Every key is an Ed25519 `did:key`: the pairing keys `K_p` (phone) and `K_t` (agent), the phone's `chatDid` and the agent's lasting key `K_a`. Pairing messages and every chat or control document carry one `eddsa-jcs-2022` proof (`pairClaim/messages.ts`, `chat/envelope.ts`) and travel as DIDComm v2 authcrypt through a mediator (`pairClaim/channel.ts`, `chat/carrier.ts`). A `did:key` has room for one key, so none of these can list an ML-DSA or KEM key.
- **An agent is introduced only by the DID that granted it access.** `chat/introduce.ts` signs nothing (`granterNotHeld`) when that is not the current manager DID, and the plugin keeps the granter it paired with (`src/connect/owner.rs`). Moving the manager DID (§3.6) would therefore stop a new introduction to every agent paired before the move.
- **A new pairing sends the manager DID to the plugin,** as `granterDid` beside the number, and the plugin drops a message whose DID is over 4,096 characters (`MAX_DID_LEN`, `src/connect/pair_protocol/wire.rs:40`, `check_did`). The manager DID of §3.6 is about 4,600, so after the move every new pairing with today's plugin gets no answer and ends with "Couldn't reach your computer."
- **An agent's answers are used before they are checked.** `VtaClient.ts:2628-2643` runs `checkVtaReply` beside the answer and only logs the verdict; `foreignApproval.ts:142` is the one place that refuses.
- **Persona keys are fetched again in each session** by every device that manages the agent, each over its own link, and kept in memory only (`module/vtaKeys.ts`).
- **Linking shows a `did:key`,** as a QR code and as text (`module/vtaAgent.ts:2158,2861`, `screens/VtaLink.tsx:399-461`), and the VTA Farm's Admin DID field takes only that form (comment at `createVtiTemporaryDidKey`).
- **A sign-in entry kept in the agent's vault** is sealed to the agent as a DIDComm envelope with X25519 inside the request (`VtaClient.sealVaultSecret`, `:2780`). It names a key and holds no secret.
- **`rotateManagerKey` runs only when linking** (`module/vtaAgent.ts:2499`). It records the retired DID in one field, `approversFrom`, until the agent's approval rules have been moved to the new one (`carryApproversAcrossSwap`), so a second move before that would lose the first.
- **Hardware keys.** `react-native-attestation` makes P-256 keys only (`AttestationModule.kt:251`); the app compiles against Android API 36.

### 2.3 What upstream does

- **Level 2** is the default for new VTCs. A new VTA is level 1 unless its operator chooses level 2, and can raise its own identity in place (VTI #3342, #3420, #3432).
- **Sign-in:** the operational exchange is `claim/0.4`, `prove/0.6` (carrying `identify/0.2`), `respond/0.4` (carrying `grant/0.4`), served at every level; the attested one at level 1 only (VTI #3417). In the operational exchange the answers and `identify/0.2` are signed for `authentication`, but `grant/0.4` is still signed for `assertionMethod`. Approvals by a level-2 or level-3 identity use `grant/0.5`, `respond/0.5`, `auth/step-up/approve-response/0.8`, `task-consent/decision/0.3`, signed for `authentication` (VTI #3464).
- **Proof sets** are accepted and every implemented proof verified, including at VTA request intake, (VTI #3066, #3377). A VTA or VTC requires each algorithm the signer binds to `attestation` (VTI-KEY-222). From `vta-service` 0.113.0 (VTI #3508), a VTA whose DID lists an ML-DSA-65 `authentication` key signs **every Trust Task reply** with Ed25519 and ML-DSA-65, and withholds an answer it cannot sign with both. The TSP frame around the reply is still signed Ed25519 toward a did:peer. Requests the VTA sends to a did:peer keep one proof, because it cannot declare a posture (VTI #3587).
- **Suites:** `mldsa44-jcs-2024`, `mldsa65-jcs-2024`, `mldsa87-jcs-2024` (VTI #3228, #3236). They do not share a hash: ML-DSA-44 uses SHA-256, **ML-DSA-65 uses SHA-384**, ML-DSA-87 uses SHA-512 (affinidi `affinidi-data-integrity/src/suite_ops.rs`). VTI also signs with ML-DSA-87 (#3478, #3569, #3605). `mldsa65-jcs-2024` writes its value as base64url (`u`); verifiers decode by the prefix, so both are read.
- **Hybrid TSP** is in the SDK, the VTA and the mediator (affinidi-tdk-rs #1266, VTI #3433, #3435, mediator #449). Encryption and signature are chosen by different rules (`did_resolver.rs`, `posture.rs`):
  - *Encryption* uses the key a `TSPTransport` service names as `encryptionKey`, else the recipient's first hybrid key, ahead of X25519. A hybrid key that does not decode is an error, never a reason to use X25519.
  - *Signature* is ML-DSA-65 only when the **receiver's effective posture** is `hybrid` or `pq` and the sender holds the key. Listing keys is not enough: the document must declare `cryptoPosture`, have `keyRoles`, and support every service it names (a `DIDCommMessaging` service needs an ML-KEM-1024 key). A did:peer:2 has no place to declare it.
  - The CESR code `1AAQ` is provisional. The published key codec is `0x300000`, the only one affinidi reads; the merged multicodec is `0x120e`, and a VTI maintainer expects to publish the key as `0x120e` (VTI #3317). Both codes may still change: trustoverip/tswg-tsp-specification#88 says keripy now uses `1AAQ` for an Ed448 seed and proposes the indexed code `0H##` for ML-DSA-65, and on #87 the editor keeps the provisional code until CESR 1.1 settles.
- **Hybrid DIDComm** (ML-KEM-1024, `didcomm/v2;env=pq-hybrid`) is used only toward a recipient that lists it (affinidi-tdk-rs #1217, #1239); VTI lists it for a VTA's own DID by default. An operator can also have DIDComm replies signed post-quantum inside an anonymous envelope (`pq_signed_didcomm`, off by default, VTI #3527); whether our unpack code reads those was not checked.
- **Client DIDs:** VTI's post-quantum client DID (VTI #3399) is a did:peer:2 of about 6,800 characters: Ed25519, X25519, ML-DSA-65, ML-KEM-1024 and MLKEM768-X25519, plus a DIDComm service. It takes over an existing access entry with `acl/swap-key/0.1` and signs every request with an Ed25519 and ML-DSA-65 proof set.
- **Moving an access entry** is limited to twice in ten minutes from `vta-service` 0.115.0 (VTI `2a0e89e`); claiming a bootstrap entry counts as a move, and the refusal says when the next is allowed. The entry's old DID is refused afterwards.
- **Mediator refusals** of a DID that is not allowed come after the wallet answers the challenge, as a 403, from mediator v0.72.0.
- **The `VTI-Fig` line** (vta 0.87.x, vtc 0.35.x) is maintained separately and has no key-role templates, so an agent on it cannot be raised to `hybrid`.
- **DID length limits.** The Trust Tasks bound is 8,192 characters. The mediator (0.71.0 or later) refuses more than 4,096 *counted* bytes; its resolver leaves one ML-DSA key and one KEM key of each kind uncounted **in a did:peer:2 only**. A did:peer:4 is counted in full.
- **A `pq` node** must refuse any classical message, request or reply (VTI-KEY-225). At the baseline the VTA enforces it for posture and identity-creating tasks (VTI #3404), and a mediator account can set `requirePq`.
- **VTC transport:** `vtc-service` loads one Ed25519 and one X25519 key for messaging and nothing that opens hybrid TSP (`setup/bundle.rs`, `server.rs`; read, not measured).
- **TLS:** VTI prefers X25519MLKEM768 (VTI #3057, #3061). **Our own servers**, measured 2026-12-31 by a TLS 1.3 handshake that offered only that group (Node 24.20, OpenSSL 3.5.7): both app-update servers, the push gateway and the mediator beside it, and the wallet mailbox accept it. They run Caddy with no `curves` setting (`deploy/`). A Node HTTPS server, which is what the witness's own web page uses, accepts it under Node 24 (the witness image) and refuses it under Node 20. The wallet host timed out and is not known. No phone was measured.
- **The agent plugin** (`vta-agent-memory`, read at `1a71002`, 2026-12-29, on the working fork `albertoleon7794/vta-agent-memory`, which carries the Keyring pairing; upstream `OpenVTC/vta-agent-memory` `main` was at `c21803946`, 2026-12-23, without that commit) depends on `vta-sdk` 0.118 and already has `affinidi-tsp` 0.7.7 and an ML-DSA library in its lock file; whether its build turns on their post-quantum feature was not run. It uses none of it for Keyring: the phone's messages are checked with a `did:key`-only resolver. `affinidi-did-common` resolves a long-form did:peer:4 up to 16 KiB (`did_method/peer4.rs`) and refuses a short form by itself.
- **Android** documents ML-DSA-65 and ML-DSA-87 keys in the Android Keystore from API level 37 (`KeyProperties.KEY_ALGORITHM_ML_DSA_65`). Its guide's list of what StrongBox supports does not name ML-DSA, and which phones keep such a key in hardware, or attest it, is not stated.
- `vta-browser-plugin` `packages/tsp-js` is classical only; its `packages/core/src/did/key-assurance.ts` reads `keyRoles`, its `packages/core/src/trust-tasks/verify.ts` verifies ML-DSA proof sets with `@noble/post-quantum` (#520), and its `did/posture.ts` computes the posture: the three are the oracles for our ports.
- **Lab observation** (VTI `62fbf618`, mediator 0.71.1, stand-in client, not the app): a level-2 VTC accepts a classical member's Ed25519 signatures and X25519 encryption. After raising the VTA's own DID, a TSP exchange with a did:peer site timed out; not root-caused (VTI-Q107). Two causes would show this symptom: a client choosing the VTA's attestation key (Keyring no longer does, §2.1), and a missing TSP relationship, since a node silently drops a TSP message from an identifier it has none with (VTI #3489 fixed that in `vtc-client`). Neither is proven. DIDComm kept working. With mediator 0.57.0 a raise gives HTTP 403 for about 5.5 minutes.
- **Lab measurement, four-key client DID** (2026-12-23; VTI `62fbf618`, vta-service 0.111.0, mediator v0.71.1; images rebuilt from those refs; client upstream's `pnm` 0.90.0, patched, not Keyring):
  - A did:peer:2 with Ed25519, X25519, ML-DSA-65 and MLKEM768-X25519, DIDComm `accept` `didcomm/v2` only, 4,621 characters, was admitted by the mediator and took over the access entry with `acl/swap-key/0.1`, run over TSP and, separately, over DIDComm.
  - The VTA accepted its Ed25519 + ML-DSA-65 proof sets over TSP and DIDComm and refused a wrong ML-DSA key beside a valid Ed25519 one (`proofInvalid`).
  - TSP frames from the VTA to it were sealed with MLKEM768-X25519 and signed Ed25519; DIDComm from the VTA was classical.
  - The same held with the VTA at level 1 and after it was raised to level 2 with posture `hybrid`. A five-key control (6,804 characters) behaved the same except that it also got hybrid DIDComm envelopes.
  - After the raise, TSP replies to the did:peer client kept working (`pnm` verifies them with the operational key). The case of VTI-Q107, the VTA sending first to a did:peer site after a relationship invite, was not re-run.
  - **Not measured:** TSP frames from the client signed ML-DSA-65 (`pnm` signs frames Ed25519 only); a mediator that admits only registered DIDs; the proofs on the VTA's replies; postures `pq` and level 3.
  - Unpatched `vta-sdk` expects ML-KEM-1024 at `#key-4` and the TSP KEM key at `#key-5` (`session.rs`), so upstream's client cannot hold the four-key form. The VTA and mediator accepted it.

## 3. Design

Principles: a PQ proof or key is always beside a classical one; the suite comes from the proof and the key type from the verification method; one registry; capability is advertised, published, or carried in the framework's `ext` extension point, never in a new member of our own.

### 3.1 Choosing keys and checking roles

- A signing key that authenticates a message (TSP, operational replies) comes from `authentication`, falling back to `assertionMethod`, then (resolver only) `verificationMethod[0]`. String references are dereferenced.
- A key that attests (credentials, status lists, invitations) comes from `assertionMethod`.
- For our own DIDs the signing key is the Ed25519 one, found by type, and key agreement uses the private key behind the listed X25519 method (as `identityFromDid` already does), never a conversion of the signing key when a separate one is listed.
- An encryption key is the first `keyAgreement` entry **of a type the caller supports**, by registry type, never `[0]`; an entry of an unknown type is skipped, not converted.
- A key is addressed by the id found in the document, never a literal `#key-0`.
- **Stale key lists:** when a cached DID document does not list the proof's key, or not under its purpose, the document is resolved once more, past the cache, and checked again before the proof is refused; at most once per document, and rate-limited per identifier (Trust Tasks `SPEC.md` §4.7.3).
- **Roles:** when a resolved document has `keyRoles`, a reply must be signed by an `operational` key and an attestation artefact by an `attestation` key; a mismatch fails as a bad proof (VTI-KEY-088). Without `keyRoles`, no role check.
- **Replies signed for `authentication`** are accepted only with our identifier as `recipient`, inside the issue window, and with an `id` not seen before (VTI-KEY-107). For a sign-in answer our identifier is the lock key.
- **Purpose of a reply** comes from one helper, `expectedReplyPurpose(document)`: `authentication` when the responder has `keyRoles`, otherwise today's purpose at that call. It is used at every site this plan's §2.1 lists, which also accept a proof set, checked by §3.2.
- **Purpose by exchange version:** the answers of `claim/0.4` and `prove/0.6`, and `identify/0.2`, `grant/0.5`, `approve-response/0.8` and `decision/0.3` require `authentication`. `grant/0.4` and every earlier version keep `assertionMethod`. The farm sign-in (`module/farmSignIn.ts`: claim 0.2, prove, grant and respond 0.3) is unchanged.

### 3.2 Registry, verification and proof sets

`packages/trust-tasks/src/crypto/registry.ts` (no Node or RN imports) holds every entry:

| Id | Public / seed codec | Public, signature or encapsulation (bytes) | Names | Hash, value encoding we write |
|---|---|---|---|---|
| Ed25519 | `0xed` / `0x1300` | 32, 64 | `eddsa-jcs-2022`, `EdDSA` | SHA-256, `z` |
| X25519 | `0xec` / `0x1302` | 32, 32 | HPKE `0x0020` | |
| P-256 | `0x1200` / `0x1306` | 33, 64 | `ES256` | |
| ML-DSA-44 | `0x1210` / `0x131a` | 1312, 2420 | `mldsa44-jcs-2024` | SHA-256, `u`, verify only |
| ML-DSA-65 | `0x1211` / `0x131b` | 1952, 3309 | `mldsa65-jcs-2024` | **SHA-384**, `u` |
| ML-DSA-87 | `0x1212` / `0x131c` | 2592, 4627 | `mldsa87-jcs-2024` | SHA-512, `u`, verify only |
| MLKEM768-X25519 | `0x300000` (written), `0x120e` (read) | 1216, 1120 | HPKE `0x647a` | |

- It exports `decodeMultikey`, `encodeMultikey`, `decodeMultibase` (`z` or `u`), `cryptosuite(name)`, `kem(idOrHpkeId)` and `publicKeyFromVerificationMethod(vm)`. ML-DSA never goes through Credo's key conversion, which throws on `0x1210`.
- **Codes and names are never removed or renumbered.** They are drafts, and a did:peer:4 hashes them into its identity, so a final code is added as an alias. The CESR code `1AAQ` is in the registry too, with `0H##` as the alias expected (§2.3, VTI-Q104).
- **The signed bytes** are `H(proof options) ‖ H(document)`, both JCS, with the suite's own hash: 96 bytes for ML-DSA-65, 128 for ML-DSA-87, 64 for the SHA-256 suites. ML-DSA signs those bytes directly (pure mode, not HashML-DSA).
- **Encoding:** ML-DSA public keys are written `u` (base64url), as the framework pins them; every other key, the TSP KEM key included, is written `z` (base58btc), as upstream's key conventions require (`keys/_shared/0.6`). The manager did:peer:2 is the exception: its ML-DSA key stays `z`, the default VTI's own key code writes (`vta-sdk/src/keys/mod.rs`). Both prefixes are read everywhere, including `checkSender`, which takes only `z` today.
- **Proof sets** are checked by one function behind `verifyDocumentProof`, `verifyTrustTaskProof` and the rooms `checkSender`, which keeps its own outcome names. Rules for every set: `[]` is malformed; every member is a `DataIntegrityProof` with no `previousProof`; value length is checked before verifying; each key is listed under its `proofPurpose` and has the suite's key type; all members name one signer and one purpose; **every member in a suite Keyring implements must verify, and at least one must**. A caller may require suites (`requireSuites`). A single `eddsa-jcs-2022` proof in `verifyDocumentProof` keeps today's behaviour.
- **A suite Keyring does not implement** is handled by what was signed. The caller names the kind; the parameter has no default, so no call site inherits a rule by accident:

| Object | An unknown suite in the set | Rule followed |
|---|---|---|
| Trust Task documents: requests, replies, approvals, relationship documents | **refuse** the document | Trust Tasks `SPEC.md` §4.7.1 and §4.7.4; VTI `vta-sdk` `trust_task_proof/verify.rs` |
| Room records and room revocation lists | **refuse** the object | `RoomProof`, `rooms/_shared/0.6`; VTI-KEY-222 |
| Credentials, invitations, status lists | **skip** that member and check the rest | VTI-KEY-102; VTI `vta-sdk` `trust_task_proof/proof_set.rs` |

- A lone proof in an unknown suite fails for all three. Keyring implements ML-DSA-44, -65 and -87 beside Ed25519, so a refusal needs a suite outside those four. That includes `ecdsa-jcs-2019` (P-256), which the framework says a consumer SHOULD verify and Keyring refuses today as well. The cost is accepted: a peer that adopts another suite is refused until Keyring supports it. This follows VTI's posture (Brendan, 2026-12-31).
- **Published algorithms are required,** so that a removed proof is noticed, in these cases:
  - *An attestation artefact* (credential, invitation, status list) whose signer binds more than one algorithm needs a verifying proof for each one Keyring implements (VTI-KEY-222). The document used is the current one while it still lists the signing key. An older version may be used only where the wallet's own receipt record, not the artefact's date, shows it was issued earlier. An artefact already held that fails only this rule stays held and is marked as classically signed.
  - *Any document from a did:peer:4 relationship DID* (our rule; Brendan, 2026-12-04). The document cannot change, so there is no version question. **Except** a credential or presentation signed through Credo's JSON-LD signer (§1.2: the ceremony VRC, R-Card, VWC, witness VP), which carries Ed25519 alone until stored credentials have their design (§11). This exception, not the attestation rule above, decides for those types; the caller names the type, and the document around it still needs both proofs.
  - *A room object* whose signer declares posture `pq` needs a proof for **every** algorithm the signer lists for `assertionMethod` and Keyring implements. `RoomProof` asks this of every signer that lists an ML-DSA key. Keyring applies it only to `pq` signers for now, as `vta-browser-plugin` does (#535), because VTAs in use still sign such records with Ed25519 alone and refusing them would hide what members wrote. It widens to every such signer when VTI's do.
  - *A Trust Task document from a VTA or VTC* whose signer declares posture `pq`, or that comes from an agent that counts as protected (§3.6), needs a proof by an ML-DSA key listed under the proof's purpose. The framework leaves this rule to the consumer ("**MAY** apply the published-algorithm rule as local policy"); VTI and the plugin apply it to `pq` signers. An error document stays exempt, as in `vtaReplyProof.ts`: it can fail the request it answers, and it never changes the carriage, the protected state or a remembered requirement. From any other did:webvh signer one valid proof is enough.
- **When a failed check withholds the answer.** For an agent that counts as protected, or that requires post-quantum, `VtaClient` waits for the check and gives the caller nothing if it fails (signer, purpose, recipient, window, replay, both proofs); the screen shows §6's words, because the agent may already have acted. For any other agent the verdict is logged, as today, and the sites that refuse today go on refusing.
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
- `#key-1` is first in `verificationMethod`: the continuity check, the ceremony VRC (`ceremony.ts:1428`) and `vrc-manager.ts:1261` read entry 0 and need Ed25519.
- It has no service, `keyRoles` or `cryptoPosture`: a document may declare `hybrid` only at level 2 or 3, which a did:peer cannot be.
- **Assumption:** the KEM key is written with `0x300000`, the only codec affinidi reads today. Reason: only wallets open these frames, and they read both. Upstream is expected to move to `0x120e` (§2.3). Fallback: `0x120e` for new DIDs if §7.10 lands after upstream moves (VTI-Q104). The risk is highest here, because a did:peer:4 cannot be changed afterwards.
- The **long form** is the identifier in documents, credentials and proofs, because the witness and later verifiers have no stored record. TSP frames name the short form (§3.6). Computed length about 6,750 characters, under the 8,192 bound; §7.10 measures it and must fail creation above 8,192. **It must never be a mediator session or a TSP address a mediator resolves**, because the mediator refuses it (§2.3).
- did:peer:2 is not used here: any party holding stock Credo fails to resolve one with an ML-DSA key. It is used for the manager DID (§3.6), which only our own code and upstream resolve.
- **Seeds:** one random 32-byte seed per PQ key per relationship, and per manager DID (§3.6), in a `PqSeedRepository` in the wallet's Askar store, so export and restore carry it. Never derived from another secret. Read per operation, zero-filled after use, never cached or logged; deleted with its relationship. It passes through the JS heap as a string that cannot be zeroed, unlike Ed25519 keys, which sign inside Askar.
- **Credo does not convert every key of a relationship DID.** Read in `@credo-ts/core` 0.7.1-pr-2704: creating a did:peer:4 and storing its record convert keys only for the document's DIDComm services, and this one has none. The paths that throw are DIDComm envelope code acting on connection DIDs. §7.10 tests it; if a path was missed, a `.yarn/patches/` guard skips keys it cannot convert.
- A did:peer:4 cannot rotate in place; a new key means a new ceremony.

### 3.4 Signing a sibling proof

- `signDocumentProof` takes `postQuantum?: { signer: PqSigner; verificationMethodId }`, where `PqSigner` is `{ keyType; publicKey; sign(message) }`. Both proofs are over the unsigned document; the Ed25519 proof comes first. Without the option, output is byte-identical to today's.
- It is added when the signing DID and the stored counterparty DID are both PQ relationship DIDs, through one helper at every `signDocumentProof` call that signs under `myRelationshipDid`: `confirmItsYou.ts`, `genericApproval.ts`, `witnessCeremony.ts`, `approverRole.ts`, `guardianEvidence.ts`, `ceremony.ts`, `module/sharedConnectCeremony.ts`, `module/sharedConnectCredential.ts` (the last two add nothing until §7.19, while their DIDs are did:peer:0), and `app/src/demo-profiles/approver/ceremony.ts`. Manager-DID signing is separate (§3.6).
- Once a PQ relationship DID exists, the sibling is sent even with the flag off, because peers require it.
- Flag `postQuantum`, off by default: a per-device Developer switch built like `enableTspCarriage`. What it gates is §3.9.

### 3.5 Capability and when the DID is made

- A wallet with the flag on answers discovery with the `vrc/relationships/propose` entry as `{ type, offeredExt: ["https://keyring.id/ext/pq-relationship/0.1"] }`. A separate type URI would never match the query's slug filter (`ceremony.ts:227`).
- **Proposer:** in `openRelationshipExchange` (`ceremony.ts:477`), if the answer offers the extension, replace the bootstrap DID with a PQ relationship DID before proposing.
- **Responder:** in `acceptRelationshipProposal` (`ceremony.ts:1261`), on a first exchange, if the propose names a well-formed PQ relationship DID, do the same before responding.
- The extension also promises that the build opens hybrid frames, so a pair of PQ DIDs always means both can read them, whatever `contactTspCapability.ts` has recorded.
- **Counterparty DID is pinned.** Three unsigned messages overwrite it today: the announcement (`vrc-manager.ts:1968`, which can also arrive late), the propose (`ceremony.ts:1275`) and its response (`:2089`). Once it is a PQ DID on a connection, none of them replaces it, with a did:peer:0 or another PQ DID; a different DID is logged and refused, and a new DID needs a new connection. `updateCounterpartyRelationshipDid` enforces it, for every caller.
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
| VTA to wallet | the manager DID below | hybrid, once we publish the key | Ed25519. Post-quantum authentication comes from the reply document, which a `hybrid` VTA at 0.113.0 or later signs with both keys |
| Wallet or persona to and from a VTC | persona DID (borrowed keys) | X25519 (VTI-Q108) | Ed25519 |
| Wallet to and from a witness | connection DIDs; from §7.21 the wallet's §3.3 relationship DID and the witness signing DID, after the session's first answer | X25519; hybrid from §7.21 | Ed25519; ML-DSA-65 from §7.21 |
| Phone to and from a connected AI agent | did:key; from §7.22 one §3.3 DID at each end, inside today's messages | X25519; hybrid from §7.22 | none (DIDComm); ML-DSA-65 from §7.22 |
| Shared connect | encounter DIDs outside; relationship DIDs inside, from §7.19 | X25519 outside; hybrid inside, from §7.19 | Ed25519 outside; ML-DSA-65 inside, from §7.19 |

- **Wallet to wallet** needs no new route. `TspCarriage` keeps sending inside the existing DIDComm connection. When the connection's relationship record holds two PQ DIDs, it packs under them instead of the connection DIDs, and `unpackForConnection` also accepts that pair as sender and receiver. A frame under the connection DIDs is still opened, and is classical (§3.10, inbound). The propose and its response stay classical, because the DIDs are not both known yet; every Trust Task document after them, including the relationship credential (VRC) inside `issue`, is hybrid. Chat and the R-Card move inside in the last step (§3.11). A hybrid frame can overtake the response that names its sender; it is held until the response is handled, not dropped. **Assumption:** the frame's sender and receiver are the did:peer:4 **short forms**, which hash the whole document; our resolver finds the long form in the relationship record. Reason: a frame names the sender twice and the receiver once, so long forms add about 20 KB, computed at about 60 KB on the forward leg for a one-word message. Fallback: long forms, with the sizes of §7.17 recorded. The outer DIDComm layer still shows a relay the connection, size and timing. What happens when a hybrid frame cannot be sent is §3.10.
- The direct TSP route of [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md) uses a did:peer:2 per encounter as its mediator session. It is the way out for connection setup, the outer DIDComm layer and the mediator session (Brendan, 2026-12-31), as a plan of its own, still to be written (this plan's §11). It takes the manager DID's shape, not the relationship DID's. No step here depends on it.
- **Manager DID:** a did:peer:2 in this key order: Ed25519, X25519, ML-DSA-65, MLKEM768-X25519, with today's DIDComm service and `accept` `didcomm/v2` only. It has no ML-KEM-1024 key, because the wallet cannot open that envelope (§1.2). A VTA signs frames to it with Ed25519 because a did:peer has no place to declare a posture (§2.3), with or without that key; its reply documents carry both proofs (§2.3). Length about 4,600 characters, of which a mediator counts under 500.
  - *Resolving it:* `PqPeerDidResolver` extends Credo's `PeerDidResolver` and builds did:peer:2 documents through the registry; it replaces the stock one in `app/src/utils/bc-agent-modules.ts` and `packages/core/src/utils/agent.ts`, as `RetryingWebVhDidResolver` does for did:webvh. The string is built by Keyring. **It is stored with `agent.dids.import` without its document,** only the DID and the key mapping: this DID has a DIDComm service, so a record that holds the document converts every `keyAgreement` key when it is saved (`DidRecord.getTags`, `DidDocument.recipientKeys`) and throws on `0x300000`. The document is then resolved from the DID by `PqPeerDidResolver`. **Assumption:** nothing else needs the stored document. Reason: `VtiMediatorTransport` passes its own key and key id to the envelope code. Fallback: keep document and mapping in `VtiIdentityStore`.
  - *When:* the VTA's document lists a hybrid TSP key, and either the flag is on or the VTA requires post-quantum (§3.9). Linking a new agent uses today's DID first, then moves, so an older agent never sees a long DID; a VTA that declares `pq` refuses today's DID, so linking to it needs this DID from the start.
  - *Linking to a `pq` VTA* works only by text. The DID is about 4,600 characters: more than any QR code holds (2,953 bytes), and the VTA Farm's field takes only a `did:key` (§2.2). So for such an agent the app shows the DID to copy, without a QR code, and where the administrator's side takes no such DID it says that it cannot link (§6). It never links classically. **Assumption:** an administrator can grant access to a pasted did:peer:2 of this length. Reason: the access list is keyed by DID and the Trust Tasks bound is 8,192. Fallback: linking to a `pq` agent is reported as not possible.
  - *Moving:* the existing `acl/swap-key/0.1` path, with the successor recorded in `pendingNext` before the request leaves, so a lost answer is settled by asking which DID the VTA serves. The mediator must admit the new DID first; if it does not, nothing is swapped and the old DID stays. The TSP relationship belongs to the identifier, so after the move the wallet greets the agent again (`XRFI`) under the new DID before its first ask. An access entry moves at most twice in ten minutes (§2.3), and linking then moving can use both: a refusal for that reason is "try later", retried after the time the refusal gives, with the old DID still in use. The move also waits while `approversFrom` is set (§2.2), so approval rules are never left on a retired DID, and moves them again afterwards. The agent counts as protected (§3.10) once a hybrid TSP ask under the new DID has been answered with a reply that carries both proofs; an agent whose reply carries one (before `vta-service` 0.113.0) gets hybrid encryption but does not count as protected. Until then a `hybrid` agent keeps today's DIDComm fallback, so an unexplained TSP silence (VTI-Q107) cannot lock the person out of their agent. A `pq` agent never gets it.
  - *Keys over this link:* persona private keys reach the phone through `keys/export-secret/0.1` (`module/vtaKeys.ts`). Once the agent counts as protected they are fetched only inside hybrid TSP, never over a classical link, whatever the fallback switch says. Keys fetched before that are changed (§3.14).
  - *What else names the manager DID* is listed first (§7.13): approval rules, the device's own entry and name, the introduction to AI agents, presence, the hidden vetting client. VTI moves the device binding, step-up settings and capabilities with the access entry.
  - *New AI agents after the move* need a plugin that reads a DID of this length (§2.2, VTI-Q113). **Assumption:** the move does not wait for it; a pairing that gets no answer after the number, from a phone that has moved, says to update the plugin (§6). Reason: the link that carries private keys matters more, and only wallets with the flag on, or whose agent requires post-quantum, are affected. Fallback: hold the move until the plugin's release is out.
  - *Backups.* The old DID is refused after the move, so a wallet restored from a backup made before it, and an app rolled back to a build that cannot resolve the new DID, can no longer reach the agent. The app therefore asks for a new backup once the move is done (§6), and a restored wallet whose DID the agent refuses offers to link again. Linking again needs another administrator of that agent; a person whose only administrator was this phone needs whoever runs the agent (VTI-Q56).
  - *Signing:* every document signed under it carries an Ed25519 and an ML-DSA-65 proof: `VtaClient.ts:2075,2440`, `connected-agents/services.ts:197`, `module/foreignApproval.ts:166`. It is sent as a set only to an agent whose document shows an ML-DSA `authentication` key; to any other agent one Ed25519 proof goes, since releases before proof sets refuse an array. The swap's `linkProof` stays an Ed25519 JWS.
  - **Four-key form:** a VTA and mediator accept it, its proof sets and the swap (§2.3, lab measurement; VTI-Q105). The measurement used upstream's client, patched, and a mediator with an open access policy. A mediator that admits only registered DIDs needs the new DID admitted first. **Assumption:** that admission takes this DID like any other; untested. Fallback: the move does not happen and the old DID stays; for an agent that requires post-quantum, report that it cannot be used.
  - **Our own keys and ids:** in this DID the TSP KEM key is `#key-4`. Unpatched `vta-sdk` cannot load such a bundle (§2.3), so Keyring mints and stores the manager DID and its keys with its own code, finds each key by type (§3.1), and does not share this session with `pnm` or another `vta-sdk` client.
  - **Assumption:** a VTA accepts a TSP frame signed ML-DSA-65 by this DID. Not measured: `pnm` signs frames Ed25519 only. Fallback: toward a `hybrid` VTA sign frames Ed25519, keeping hybrid encryption and the proof set on each request, and claim no post-quantum frame signature; toward a `pq` VTA, report that it cannot be used. §7.13 checks this first.
- **Versions:** mediator floor v0.71.1; `vta-service` 0.113.0 for replies with both proofs. The lab runs the current releases: mediator 0.74.0, `vta-service` 0.117.0, `vtc-service` 0.64.0, because published advisories cover the older ones (among them GHSA-q4pq-47j5-2vh9, fixed in vta 0.115.0, and GHSA-64g8-mrgr-84qq, fixed in vtc 0.62.0). An agent on the `VTI-Fig` line cannot be raised to `hybrid`, so it stays classical.
- **Mediator below v0.71.1:** it refuses the manager DID's length, keeps a stale copy of a raised VTA's keys, or cannot relay hybrid frames. Classical traffic with level-1 peers keeps working through it. Wallet-to-wallet hybrid needs no particular mediator.
- **DIDComm:** X25519 (§1.2).
- **TLS:** the inventory records which endpoints negotiate X25519MLKEM768. On servers we run it is on, and stays on (§7.20): app updates, push gateway, the mediators, the witness's web page. It is offered beside X25519 and never required: a client without it connects as before, and Keyring refuses no server for lacking it (Brendan, 2026-12-31). What phones support is measured in §7.5; requiring it of our own servers' clients can be looked at again after that.

### 3.7 VTA and VTC interactions

| Interaction | Level 2 | Post-quantum |
|---|---|---|
| VTC credentials, invitations, status lists | attestation key, `assertionMethod` | verify both proofs; require ML-DSA when published |
| VTC and VTA replies, notices, approvals | operational key, `authentication`, with §3.1's recipient, window and replay checks | every proof in a set verified; an unknown suite refuses the document; both proofs required from a `pq` signer or a protected agent (§3.2) |
| QR sign-in | operational exchange, falling back to the attested one only on `unsupportedVersion` | none |
| Manager requests to a VTA | signs as today | proof set from the manager DID of §3.6 |
| Persona proofs to a VTC (join, statements, votes, notices) | level-1 persona signs as today, with the borrowed Ed25519 key | none: the VTA holds the persona's keys and signs a persona's requests with one proof (VTI-Q109) |
| Transport to a VTC | operational key verifies its frames | none (VTI-Q108) |
| A `pq` VTA, VTC or mediator | | refuses classical peers. Keyring reads the declared posture first and provides what is required (§3.9); where it cannot, it says why rather than timing out, and never falls back |
| A persona raised to level 2 | approval versions of §2.3; the wallet adopts the operational and X25519 keys, by role | the VTA signs its own proof set |
| A persona raised to `hybrid` | as above | not supported: peers seal to a hybrid key the wallet has no copy of. Keyring detects the listed key, keeps DIDComm for that persona, and logs why |

`grant/0.4` carries the request's `purpose`, and a login grant has `sessionEndsAt` and no `aclScope`; `identify/0.2` shows 2 or 4 digits (VTI #3417). The VTA signs both (`vta-service` sign-in gate), so the person's agent needs a vta-service that includes VTI #3417 (`vta-service-v0.111.0` does). With an older agent, a level-1 community is signed in to by the attested exchange; for a level-2 community the sign-in screen says so (§6). From VTI #3510 the VTA signs an approving `approve-response` or `decision` for a persona only through `vault/sign-trust-task/0.4` with user verification; approvals the wallet signs with the borrowed key are not affected.

**Do not raise the level of a persona DID in use until §7.4 ships, or its posture at all. Do not raise any agent Keyring uses, the lab's included, to `hybrid` or `pq` until §7.7 ships:** from `vta-service` 0.113.0 it answers with a proof set, which Keyring refuses today (§2.1).

### 3.8 Interaction matrix

Every place the wallet signs, verifies, encrypts, decrypts or resolves a key with another party. "Out" is from this wallet, "in" is to it. "Classical" means Ed25519, X25519 or P-256 alone. A row that stays classical has its way out in §3.12.

**Wallet to wallet, and witness**

| Interaction | Out | In | Peer without PQ, or older | Step |
|---|---|---|---|---|
| Discovery, propose, response | classical, unsigned as today | same | did:peer:0 | 7.10 |
| Relationship documents after the response (issue, witness-share) | both proofs; hybrid TSP | both required; hybrid TSP opened | one proof, today's carriage | 7.11, 7.17 |
| VRC inside `issue` | classical JSON-LD signature; hybrid TSP | same | today's carriage | 7.17 |
| Hardware attestation on a VRC (`packages/core/src/hardware-signing/`) | P-256 | P-256 checked | unchanged | §3.12 |
| R-Card | `card/0.1` document, both proofs, hybrid TSP; the card itself classical | same | today's credential offer; §3.10 | 7.15 |
| Legacy VRC offer | classical; refused to a protected contact | classical; declined from a protected contact | unchanged | 7.15 |
| Later approvals, confirmations and guardian evidence between contacts | both proofs; hybrid TSP | both required | one proof | 7.11, 7.17 |
| Chat, photos, reactions, timers, basic messages | hybrid TSP to a protected contact | same; plain from a protected contact is labelled | today's messages; §3.10 | 7.15 |
| Contact continuity box | classical seal; carried as `text` to a protected contact | same | unchanged | 7.15 |
| Shared connect: propose and response | classical, signed by the encounter DID | same | unchanged | 7.19 |
| Shared connect: documents after the response | classical until 7.19; then both proofs, hybrid TSP inside the encounter | proof sets read from 7.11; then both required | unchanged, shown as not protected | 7.11, 7.19 |
| Witness session | both proofs; the request classical, the submit hybrid TSP from 7.21 | the first answer classical, the rest hybrid TSP from 7.21; both proofs | one proof, today's carriage | 7.12, 7.21 |
| Witness credential and presentation | classical | classical | unchanged | §3.12 |
| Bluetooth proximity proof | classical (P-256) | classical | unchanged | §3.12 |

**Wallet to VTA**

| Interaction | Out | In | Peer without PQ, or older | Step |
|---|---|---|---|---|
| Requests and replies | proof set; hybrid TSP | operational key; both proofs from 0.113.0; hybrid TSP | today's manager DID and one proof; after the move, §3.10 | 7.4, 7.7, 7.13 |
| Linking and `acl/swap-key` | classical, then the move; to a `pq` agent the §3.6 DID, as text only | classical | stays on today's DID | 7.13 |
| Sign-in entry sealed for the agent's vault (`VtaClient.sealVaultSecret`) | classical seal inside the request; it holds no secret | none | unchanged; a `pq` agent refuses it, and the app says so (§6) | 7.13; §3.12 |
| Persona private keys fetched to the phone | request as above | hybrid TSP only, once protected; earlier copies changed | classical, as today | 7.13, 7.18 |
| Answers to another person's agent (`module/foreignApproval.ts`) | proof set if that agent lists an ML-DSA key; classical transport | proof sets checked | one proof | 7.7, 7.13 |
| Room records and files | signed by the VTA | proof sets checked, unknown suite refused | today's check | 7.7 |
| Room and MLS encryption | unchanged | unchanged | unchanged | §3.12 |
| Private vetting proofs | built by the VTA, pairing-based | same | unchanged | §3.12 |

**Wallet to VTC, and services**

| Interaction | Out | In | Peer without PQ, or older | Step |
|---|---|---|---|---|
| Join, notices, statements, vetting documents | persona Ed25519; classical transport | operational key; proof sets | unchanged | 7.1, 7.4, 7.7; §3.12 |
| Credentials, invitations, status lists | none | both proofs required when published; unknown suite skipped | Ed25519 only from a one-algorithm signer | 7.7 |
| Polls (`polls/ballotBoxDoor.ts`) | pairing-based ballot; TLS | receipt checked, proof sets too | unchanged | 7.7; §3.12 |
| QR sign-in to a VTC, VTA or farm | lock key Ed25519; identity and grant signed by the VTA; TLS | operational answers, else attested | falls back on `unsupportedVersion` | 7.2, 7.14; §3.12 |
| Sign-in approval key (`module/uvKey.ts`), approver enrolment and answers (`trust-tasks/vtcApprover/`) | Ed25519; TLS | proof sets checked where a document is signed | unchanged | 7.4; §3.12 |
| Mediator session | manager DID signs in with its classical keys | classical DIDComm; opaque TSP relayed | an old mediator refuses the new DID: no move | 7.13; §3.12 |
| did:webvh, did:webs, did:key resolution | none | classical logs | unchanged | §3.12 |
| did:peer resolution | did:peer:4 long form; did:peer:2 for the manager DID | both read | older wallets never receive either | 7.10, 7.13 |
| Connected AI agents: pairing (`connected-agents/pairClaim/`) | the claim classical; then hybrid TSP with both proofs | the first verdict classical, checked against the code; then hybrid TSP | today's pairing | 7.22 |
| Connected AI agents: chat and control documents (`connected-agents/chat/`) | hybrid TSP with both proofs | same | Ed25519; DIDComm v2 with X25519 | 7.22 |
| App updates (`app/src/ota/`), push registration (`app/src/push/`), remote logs | TLS, post-quantum key exchange on at our servers | same; updates carry a classical signature | TLS with X25519 | 7.20; §3.12 |
| OpenID offers and presentations, KERI state cards | classical | classical | off by default | §3.12 |
| Backup and restore | seeds in the wallet export; password-based encryption, no public-key step | restored seeds sign and open | an older build ignores them and cannot use PQ relationships; a backup made before the manager DID moved cannot reach the agent (§3.6) | 7.8, 7.13 |

A wallet downgraded to a build without this feature cannot sign for its PQ relationships, because peers require both proofs.

### 3.9 The developer flag and required use

| | Flag off (default) | Flag on |
|---|---|---|
| New relationship DIDs, manager DID move, hybrid toward a VTA or VTC that lists a key | none | the strongest both sides support |
| Verifying received PQ proofs and frames; opening hybrid frames | on | on |
| Relationships already PQ, and an agent already moved to (§3.6) | keep both proofs, hybrid TSP and §3.10 | the same |
| A party that requires post-quantum | what it requires is provided | the same |
| Compatibility fixes (§7.1, §7.2, §7.4, §7.7, §7.14) | on; not flagged | on |

- **A party requires post-quantum** when its document declares `cryptoPosture: pq` (VTI-KEY-225: VTA, VTC, mediator), its mediator account sets `requirePq` (the mediator then answers a classical message to it with `trust.crypto.pq-required`), or a Trust Task specification it serves requires a quantum-resistant suite. `hybrid` is not a requirement. A wallet peer has no way to require it.
- The code a requirement reaches (registry, seeds, signer, hybrid codec, manager DID) is release-ready and tested with the flag off (§7.13).
- **What cannot be provided today** is refused with a reason, and no flag overrides it: hybrid TSP to a VTC (VTI-Q108), PQ keys for a VTA-held persona (§3.7), and, to an account with `requirePq`, any DIDComm message, since ours is classical. The setting belongs to the receiving account, not the mediator: it refuses messages classed classical or unencrypted, admits hybrid TSP, and does not touch the wallet's own mediator session (mediator `src/messages/delivery_gate.rs`, `src/messages/inbound/tsp.rs`).
- **A requirement is remembered** with the agent or community (Brendan, 2026-12-31). A later document without it does not lift it by itself, because a did:webvh log is signed classically; the person links again to accept that.

### 3.10 No silent downgrade

- **A contact is PQ protected** once a connection's relationship record holds two PQ relationship DIDs (§3.5). The record keeps `pqSince`, set when the pair completes and, for a pair made by an earlier build, at first start; nothing received clears it. It is in the wallet store, so export and restore keep it; a backup made before it does not have it. Removing the contact removes it.
- A shared-connect contact has no connection; its encounter record takes the same state (§3.13).
- A connected AI agent has no connection either; its record takes the same state (§3.16). A witness connection has its own, simpler rule (§3.15).
- It also covers every connection merged with that one into the same contact (`vrc/contacts/mergeContacts.ts`).
- **One function, `protectionFor(agent, connectionId)`,** decides every send that carries what a person wrote or that identifies them: chat events, basic messages (including the resend in `chat/notice.ts` and those of `lateStep.ts` and `vrc-biometric.ts`), the R-Card, the legacy VRC offer (`vrc-manager.ts:831`) and Trust Task documents. For a protected contact it replaces `selectCarriage`, whose TSP yes lapses after 7 days and then sends plain DIDComm, and `counterpartySpeaksChat`, which a forged problem report can turn to no. Connection, discovery, acknowledgement, problem-report and capability messages are not gated.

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
- **Reconnecting** makes a new connection with its own state. With the flag off on either side it is classical, and the result is an ordinary contact labelled as not protected (Brendan, 2026-12-31). Nothing before the exchange tells the wallet that it is the same person. So the status row is shown, whatever the flag, on an unprotected contact that `findMergeCandidates` matches to a protected one, and merging the two says first that messages will be refused on the unprotected connection.
- **Ways out of a refusal**, so nobody is stuck: connect again with the flag on at both ends; separate a merged contact (`separateContact`), after which each connection has its own state again; or turn the fallback flag on. A party that requires PQ has none of these.
- **The person's agent is covered too.** Once it counts as protected (§3.6), requests to that agent go by hybrid TSP or are refused; `VtaClient.ts:2590`, which today turns an unanswered TSP ask into DIDComm for the rest of the session and repeats a read there, does not run for it unless the fallback flag is on, and never for one that requires PQ. An agent whose document stops listing its hybrid key is refused the same way. The rule for contacts covers the agent (Brendan, 2026-12-31): the loss would be just as silent. Until §7.15 adds the fallback switch there is no way to turn this off. Keys are never fetched under the fallback (§3.6). A refused request shows §6's copy. Notices a `hybrid` agent sends over DIDComm are still read.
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

### 3.12 What still rests on a classical key alone

Every use left on Ed25519, X25519, P-256, RSA or a pairing after all of §7's steps, with its way out. §9.1 has the date these are measured against. Every row has a decision. **Step** means it is done in §7; **to be planned** means it gets a plan or design of its own; **deferred** and **not built** are deliberate, and §11 says what would reopen each.

| Use | Rests on | Way out | Owner, status |
|---|---|---|---|
| A member's documents to a community (join, statements, notices, vetting) and a persona's signature on a request | persona Ed25519 | the VTA signs them with both proofs (asked for), or releases the persona's PQ keys to the wallet | upstream, VTI-Q109; then a wallet step |
| Transport to and from a community | X25519 | the VTC opens and sends hybrid TSP | upstream, VTI-Q108; the wallet side is in 7.13 |
| Private vetting (`module/pcsVtaPayloads.ts:31`) and community polls (`polls/pollTasks.ts:168`) | pairings, `ps-ddh-bls12381` | a replacement suite. The statement puts pairings in its most urgent group. Until then: do not rely on either for a high-stakes decision | upstream, VTI-Q110. **Not built:** a remote off switch for private vetting; an app update turns the feature off if needed (Brendan, 2026-12-31) |
| did:webvh logs, and so every VTA, VTC and persona DID | Ed25519 | a post-quantum log proof in the DID method; key pre-rotation, which VTI already uses, limits the damage meanwhile | upstream, VTI-Q111 |
| QR sign-in lock key, sign-in approval key, community approver keys | Ed25519 | the sign-in and approver tasks accept an ML-DSA `did:key` | upstream, VTI-Q112 |
| Connection setup, discovery, propose and response; the outer DIDComm layer; the mediator session | Ed25519, X25519 | the direct TSP route of [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md), with a manager-style DID | Keyring maintainers. **To be planned,** as its own plan (Brendan, 2026-12-31) |
| The opening of a witness session: the request and its first answer. The rest is hybrid from §7.21 | X25519, Ed25519 | the witness's DID known before the session, or the direct TSP route above | Keyring maintainers. **Step** 7.21 for the rest; the opening goes with the direct route |
| The signature on stored credentials: VRC, R-Card, witness credential and presentation | Ed25519 | an ML-DSA sibling on the credential | Keyring maintainers. **To be planned:** a design of its own, after Alberto's review (Brendan, 2026-12-31). §9.1 depends on it. Until then Keyring must not present one signed by a PQ relationship DID to a VTC or VTA: they require every algorithm the issuer lists (`vtc-service` `credentials/proof_set.rs`) and would refuse it. No code presents one today |
| Hardware evidence: attestation on a VRC, Bluetooth proximity | P-256 | hardware ML-DSA keys. Apple documents them in CryptoKit, Android in its Keystore from API level 37 (§2.3); neither was tried | Keyring maintainers. **Deferred** (Brendan, 2026-12-31), apart from the Android check in 7.23 |
| Connected AI agents: the first two pairing messages, and every agent whose code or plugin cannot do §3.16. The rest is hybrid from §7.22 | Ed25519, X25519 | the hybrid TSP codec in the agent plugin; then pairing again | Keyring maintainers and the plugin's maintainers. **Step** 7.22, VTI-Q113 |
| The sign-in entry sealed for the agent's vault | X25519 | sealing it as a hybrid TSP message, which the VTA already opens (`unseal_tsp_secret`) | Keyring maintainers. **Assumption:** left as it is. Reason: it holds no secret, and to a protected agent it travels inside hybrid TSP; only a `pq` agent refuses it. Fallback: sealed as hybrid TSP in 7.13 |
| A connected agent's own link to its VTA | the agent's `did:key` | the plugin takes a post-quantum client DID (§2.3) | the plugin's maintainers; outside this plan |
| Confidentiality by TLS alone: sign-in, polls, farm sign-in, approver enrolment, push registration, app updates, remote logs | the server's and the phone's key exchange | X25519MLKEM768 on servers and in both builds. §7.5 measures it | our servers: **Step** 7.20, on but not required (Brendan, 2026-12-31). Others: whoever runs each server; we never require it of them |
| App-update signature | RSA | the update tool's | Keyring maintainers. **Deferred,** looked at again in 2027 (Brendan, 2026-12-31). NIST deprecates RSA after 2028 |
| Room and MLS encryption | upstream's suite | a hybrid MLS suite | upstream; not examined here |
| AnonCreds, OpenID and KERI features | their own classical suites; AnonCreds revocation is believed to use pairings (from general knowledge, not checked in code) | their own specifications | outside this plan (§1.2) |

### 3.13 Shared connect

A contact made from a shared code has no Credo connection and no discovery step, so §3.5's capability has nowhere to travel. The documents of the encounter carry it instead.

- **Offer.** With the flag on, the scanner makes a §3.3 DID and names it in the propose, beside today's did:peer:0: `payload.ext["id.keyring.pq-relationship"] = { "relationshipDid": "<did:peer:4 long form>" }`. `propose/0.1` allows `ext` in the request and the response, and a consumer that does not know a namespace ignores it, so an older inviter answers as today.
- **Answer.** An inviter with the flag on that finds a well-formed §3.3 DID there answers with its own as `payload.relationshipDid` and `payload.ext["id.keyring.pq-relationship"] = { "accepted": true }`. Both sides then use the two PQ DIDs and the did:peer:0 is dropped. A malformed one is ignored and the exchange is classical.
- **After the response,** each document carries both proofs under the PQ relationship DIDs, which `acceptableProofSigners` already allows beside the encounter DID, and travels as a hybrid frame under their short forms inside the encounter's own carriage. The encounter DIDs, the mediator session and the code itself do not change.
- **The inner frame needs a wrapper document.** Both encounter carriages, TSP and DIDComm v2 (`module/sharedConnectCarriage.ts`), carry a Trust Task document, not opaque bytes, and the DIDComm one drops a body whose `issuer` is not the sender. The wrapper is `{ type: "https://keyring.id/spec/vrc/relationships/sealed/0.1", id, issuer: <encounter DID>, recipient, payload: { frame: <base64url> } }`, unsigned, since the frame inside is signed. It is unpacked before the ceremony sees the document, and is sent only after the response has agreed the PQ DIDs, so an older build never receives one.
- **State.** The encounter record takes `pqSince` and §3.10's rules. Chat and the R-Card do not work for such a contact today, so documents are all there is to protect.
- **Downgrade.** The propose is signed, but with Ed25519 alone, so the limit of §3.5 holds: someone able to forge that signature live can remove the offer, and the contact is then shown as not protected.
- **Until this ships,** and for any encounter that ended classical, Contact Details says so (§6) whenever the flag is on.

### 3.14 Changing persona keys that crossed the classical link

- **Why.** A persona's private keys are sent to the phone (§3.6). Someone who recorded that traffic and later breaks the X25519 key of the link gets every persona key sent over it at once. Changing the keys ends the use of those copies.
- **What it does not do.** Traffic already sealed to the old keys stays exposed. And the new persona keys are still Ed25519 and X25519, with their public halves published, so an attacker who can break those can go after each key directly. The full remedy is VTI-Q109.
- **How.** When the agent first counts as protected, the wallet marks every persona it holds from that agent, since earlier builds kept no record of what was fetched. One created after that is not marked. Once it does, My devices offers the existing key change (`module/vtaRotation.ts`, `vta/webvh/dids/rotate-keys/1.0`) for the marked personas. The person starts it: it cancels the copies on their other devices, which fetch the new keys at next use. This phone fetches the new keys only over the protected link.
- **Order.** Never before the move: new keys sent over the old link would be exposed the same way.
- **Other devices.** Each device fetches the new keys over its own link, so one that is still classical exposes them again. Before offering, the wallet reads the agent's list of devices (`module/vtaDevices.ts`); one whose DID lists no hybrid key counts as unprotected, and My devices names it (§6). The change is still allowed, because a browser or an older phone may never be protected. The mark goes when the change is seen published **and** no other listed device was unprotected at that time; otherwise the message about the device stays.
- **Refusals** keep today's words and endings: an identity with key roles (level 2), one another party controls, one that is not published, or an agent before 0.43.0. Such a persona keeps its mark and its old keys, and is not offered again until its state changes.

### 3.15 The witness connection

- **What changes.** The wallet and the witness exchange four documents in a session: request, challenge, submit, and the answer with the witness credential. From §7.21 the last two, which carry the presentation, the evidence and the credential, travel as hybrid frames inside the connection they already have.
- **Identities.** The wallet uses its §3.3 relationship DID of the exchange being witnessed. The witness already learns that DID from `parties` and checks the submit under it, so this tells it nothing new. The witness uses the signing DID of §7.12, which takes the shape of §3.3: it gains an MLKEM768-X25519 key from its own seed in configuration.
- **How it is agreed.** The wallet puts `payload.ext["id.keyring.pq-witness"] = { "accepts": true }` in `witness/session/0.1`. A witness that can do it answers with `{ "witnessDid": "<did:peer:4 long form>" }` under the same name, in the answer it already signs with both proofs (§7.12). `witness/session/0.1` allows `ext` in the request and the response. The request and that answer stay classical, because the wallet does not know the witness's DID before them; they reveal the two relationship DIDs, the challenge and the domain.
- **After it,** both ends pack under those two DIDs, short forms, as §3.6 does between wallets. The witness accepts such a frame only on the connection that opened the session and only from a DID in its `parties`. `WitnessTaskSessions.ts` keeps answering on the carriage the request used, which is what an older wallet gets.
- **No silent downgrade.** Once a session with a witness was hybrid, its connection record says so. A later session whose answer names no witness DID, or one without both post-quantum keys, stops there: nothing is submitted, and the exchange goes on unwitnessed, as after any failed session today. The person's fallback switch does not change this, because no message of theirs is lost.
- **Applies** when the exchange has two PQ relationship DIDs, whatever the flag says now. An exchange between did:peer:0 identities is witnessed as today.
- **Limit.** The witness's DID is learned in each session from an answer sent over the classical connection. Its ML-DSA proof is by the DID it names, so someone who can forge the connection's keys live can name another. The credential itself stays classical (§3.12).

### 3.16 Connected AI agents

The phone and the agent plugin talk through a mediator with `did:key` identities (§2.2). Neither the mediator accounts nor the access entry change. A pair of §3.3 DIDs is added **inside** those messages, as between wallets.

- **One DID at each end, for one pairing.** Each side makes a §3.3 did:peer:4 when it pairs and keeps it for the chat. The mediator never sees either. They do not change when the agent moves from `K_t` to `K_a`.
- **The code commits to the agent's DID.** The pairing link gains `_pq`: the first 16 bytes of the SHA-256 of the agent's long-form DID, base64url, 22 characters. The link is read by the camera, not sent over a network, so this is what protects the start against someone who can forge Ed25519 live. It adds 27 bytes: with a host in `_m` and the widest scope, 220 becomes 247 of the 251 allowed (computed from the measured table in `agent-connect-plan/2026-12-01-bam-4.md` finding 3). The agent's name is shortened or left out to make room; a link that still does not fit is made without `_pq`. A phone that does not know `_pq` ignores it (`module/triggerLink.ts`).
- **Pairing.**
  1. The phone, flag on and `_pq` present, sends the claim as `pair-claim/1.1` with its long-form DID in a new member `pqDid`. Classical.
  2. The agent answers `waiting` as `pair-verdict/1.1` with its own `pqDid`. Classical. The phone hashes it and compares it with `_pq`; a difference, or no `pqDid`, ends the pairing with today's "Could not pair. Try again."
  3. The number and every later verdict go as hybrid frames under the two DIDs, with both proofs. The six digits thus reach only the agent whose code was scanned, and prove to the agent that the phone's DID belongs to the person at the terminal.
- **Versions.** The type and `version` say 1.1. A plugin at 1.0 reads a higher minor and ignores members it does not know (`pair_protocol/wire.rs`); it then answers at 1.0, which the phone accepts only when the link had no `_pq`. The plugin's limit of 4,096 characters for a DID must be raised to 8,192: for `pqDid` (about 6,750, §3.3), and before that for `granterDid`, which the moved manager DID already exceeds (§2.2).
- **Chat.** Every document between them (chat events, settings, room offers, the delegation credential and its acceptance, heartbeats, revocation) travels as a hybrid frame, and is signed with both proofs with the PQ DIDs, short forms, as `issuer` and `recipient`. The introduction keeps its rule: it is signed by the DID that granted the access, and here travels inside a frame. The delegation credential itself keeps its classical signature (§3.12).
- **State.** The agent's record takes `pqSince` and §3.10's rules through `protectionFor`, keyed by the record: refused when it cannot be protected, sent with a warning when the fallback switch is on. The plugin refuses plain documents from a phone it paired this way, except where the phone says the fallback is on; **Assumption:** that is carried as a member of the settings document, sent protected. Reason: otherwise the fallback would send what the agent drops. The setting has to reach the agent while protected sending still works; until the agent has acknowledged it the phone goes on refusing, whatever the switch says. Fallback: no fallback switch for agents, only the refusal.
- **Seeds** in the plugin follow its own key store, owner-only, never on a command line. On the phone they are §3.3's.
- **Agents already paired** stay classical, are shown as not protected, and are paired again to change that. The older pairing without a mediator in its code (`agent-connect` 0.1) has no exchange to carry a DID and cannot be protected. **Assumption:** the 0.2 pairing, today behind its own developer switch, is the one in use when this step is built. Fallback: this step protects only agents paired with that switch on.
- **Plugin.** The frames need the hybrid codec and a resolver that maps a short form to the stored long form in the plugin. Its repository has its own maintainers; the ask is VTI-Q113.

## 4. Constraints (cited)

Key-role rules are from `trustoverip/dtgwg-vti-spec` `spec/04a-key-roles.md` at `418f550`:

- VTI-KEY-088: a party verifying a response from a responder at level 2 or 3 "**MUST** accept it only under a method bound to `operational`", and "**MUST** apply VTI-KEY-107 to it" with its own identifier as the recipient.
- VTI-KEY-107: an `authentication` proof without challenge or domain **MUST** be refused unless the document has a recipient, an issue time and an identifier, all checked, the last for replay.
- VTI-KEY-102: every proof the verifier evaluates **MUST** verify, and at least one **MUST** be evaluated. "A proof whose cryptosuite is outside the verifier's accepted set (VTI-KEY-013) is not evaluated." This is the skip rule for attestation artefacts.
- VTI-KEY-222: for `attestation` keys of more than one algorithm, a verifier implementing the suite "**SHOULD** require a verifying proof under it"; a VTA, VTC and VTN **MUST**. Keyring follows the SHOULD. For room objects, "`RoomProof` also refuses the object where any of its proofs is under a cryptosuite the verifier does not implement, which VTI-KEY-102 would leave unevaluated".
- VTI-KEY-089 and VTI-KEY-234: level-2 approvals are verified under `authentication`, only by an `operational` key (VTI #3464). VTI-KEY-235: a decision signed by a key acting for the approver **MUST** be refused.
- VTI-KEY-223: a node "**MUST NOT** bind a key of an algorithm whose cryptosuite or transport binding it cannot itself use".
- VTI-KEY-225: an identity declaring `hybrid` or `pq` **MUST** be at level 2 or 3; under `pq` a node **MUST** refuse classical traffic and **MUST NOT** fall back.
- Trust Tasks framework 1.0 (`trustoverip/dtgwg-trust-tasks-tf` `SPEC.md` at `d7961781`), Cryptosuites (`SPEC.md` §4.7.1): a consumer that does not implement a proof's `cryptosuite` "**MUST** reject the document with `proofInvalid`", and "one member in a suite the *consumer* does not implement fails the whole document". ML-DSA-44 and -65 public keys are pinned as "base64url, `u`". A recipient publishing an ML-DSA key is taken to verify ML-DSA; a task specification may require a quantum-resistant suite.
- The same, Proof Sets (`SPEC.md` §4.7.4): "A *consumer* verifying a proof set **MUST** verify every member", and "**MUST NOT** remove members and verify what remains". Members share one `issuer` and one `proofPurpose`. "A *consumer* **MAY** apply the published-algorithm rule as local policy." "A *producer* **SHOULD** emit a proof set only to a *recipient* it knows accepts one."
- `RoomProof` (`specs/rooms/_shared/0.6/room.schema.json`, same commit): "A verifier MUST implement `eddsa-jcs-2022` and the three ML-DSA suites"; "A proof in a suite the verifier does not implement, or in one not named above, fails the whole `proof`"; and where the signer lists an ML-DSA key for `assertionMethod` "there is a proof for **every** algorithm the signer had to sign with". Keyring departs from the last one for signers not in `pq` posture (§3.2).
- US joint statement, 30 December 2026 (ODNI, ONCD, NSA, CISA, NIST), read on NIST's site (<https://www.nist.gov/news-events/news/2026/12/usg-follow-joint-statement-post-quantum-cryptography>); the nsa.gov copy refused our requests. It advises the private sector to migrate "on an accelerated timeline" from "Cryptography based on Prime Field Elliptic Curves other than P-384 or P-521 (such as EC DH P-256, EC DSA P-256, or Ed25519)" and names pairing-based cryptography among "the most vulnerable". It gives no dates.
- NIST, Transition of cryptographic algorithms, as read 2026-12-31 (<https://csrc.nist.gov/projects/crypto-transitions>): "elliptic-curve cryptography on curves smaller than 384 bits, including P-256 and Ed25519, is deprecated", and after December 31, 2027 "those elliptic curves are disallowed. The only exception is legacy use: verifying signatures and recomputing keys for information that is already protected." Its timelines page (<https://csrc.nist.gov/projects/crypto-transitions/timelines>) adds that a disallowed scheme may still be one component of a dual signature, or one input to an approved hybrid key establishment, beside an approved one.
- Android `KeyProperties` reference, read 2026-12-31 (<https://developer.android.com/reference/android/security/keystore/KeyProperties>): `KEY_ALGORITHM_ML_DSA_65`, "Added in API level 37". The Keystore guide says of StrongBox that "A subset of algorithms and key sizes are supported" and lists RSA, AES, ECDSA and ECDH P-256, HMAC-SHA256 and Triple DES (<https://developer.android.com/privacy-and-security/keystore>).
- FIPS 203 and 204. ML-DSA cryptosuites, HPKE PQ KEMs and the multicodec codes are drafts.
- `packages/trust-tasks` takes no Node-only or RN-only imports.

## 5. Decisions and rejected alternatives

- **Sibling proofs, not composite signatures:** composite is an unused draft; siblings are what communities send.
- **Ask for VTA-side signing for personas** (VTI-Q109), rather than for their PQ keys: it copies no more private keys to the phone.
- **Verify and speak level 2 before any PQ work:** level 2 is classical and already the default for new communities.
- **The unknown-suite rule depends on the object** (Brendan, 2026-12-31), as in VTI. One rule for all was rejected both ways: skipping everywhere breaks the framework's MUST for Trust Task documents, and refusing everywhere breaks VTI-KEY-102, which lets a credential reach verifiers that know only some of its suites.
- **`RoomProof`'s every-algorithm rule only for `pq` signers, for now** (Brendan, 2026-12-31): VTAs in use sign room records with Ed25519 alone, so the full rule would hide members' records.
- **The agent link before wallet to wallet** (Brendan, 2026-12-31): it carries private keys, and it needs none of the wallet-to-wallet steps.
- **Persona keys are changed after the move, by the person,** not before it (they would cross the old link again) and not silently (it cancels copies on other devices).
- **Relationship DIDs first between wallets** (Brendan, 2026-12-04): they need no agent. A VTA-held persona's PQ keys are the VTA's to publish.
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
- **Post-quantum TLS on, not required** (Brendan, 2026-12-31): requiring it before phones are measured could cut people off from updates and messages, and it is not ours to ask of other people's servers.
- **The witness connection and connected AI agents get steps, after wallet to wallet** (Brendan, 2026-12-31): both reuse its DIDs, codec and frames.
- **A PQ DID inside the agent's messages,** not a new kind of DID for `chatDid` or `K_a`: the access entry, the mediator accounts and the plugin's identity stay as they are.
- **The pairing code commits to the agent's DID,** rather than trusting the first one received: the code is the only part of a pairing that no network carries.
- **Connection setup, the outer DIDComm layer and the mediator session take the direct TSP route, in a plan of its own** (Brendan, 2026-12-31): it changes how contacts are made and reached, which is wider than this plan. Post-quantum DIDComm stays rejected.
- **No remote off switch for private vetting** (Brendan, 2026-12-31): an app update can turn it off, and a remote switch is one more thing that can be misused.

## 6. UX

No new screen. Existing screens gain the states below; all carry their meaning in text, not colour, and a notice is announced by the screen reader.

| Screen | State | Copy |
|---|---|---|
| Contact Details | protected | row "Post-quantum protected" (testID `ContactPqStatus`) |
| Contact Details | not protected, flag on | row "Not post-quantum protected", second line "To protect this contact, connect with them again." |
| Contact Details | needs to connect again (§3.10) | row "Not post-quantum protected", second line "They may not be able to read your messages. Connect with them again." |
| Contact Details | merging a protected and an unprotected contact | in the existing merge confirmation, "Messages on the connection without post-quantum protection will be refused." |
| Contact Details | card waiting or refused | second line "Your contact card has not been sent to them yet." |
| Contact Details | made with a shared code, not protected, flag on, before §7.19 | row "Not post-quantum protected", second line "Contacts made with a shared code cannot be protected yet." |
| Chat | send refused | notice titled "Message not sent", body "<name> has used post-quantum protection with you, and this message would not be protected." followed by one reason |
| Chat | sent with the fallback flag | under the message "Sent without post-quantum protection" |
| Chat | received plain from a protected contact | under the message "Received without post-quantum protection" |
| Sign in | a level-2 community, and an agent too old to sign for it | "This community needs a newer version of your agent. Update your agent, then scan a new code." |
| The screen of a request to the agent | a protected agent, and the request would not be protected | notice titled "Request not sent", body "Your agent has used post-quantum protection with you, and this request would not be protected." |
| My devices | keys that crossed the classical link (§3.14) | above the existing key change: "Your identities' keys were sent to this phone before the link to your agent was protected. Change them, so that copies made then stop working." |
| My devices | the same, and another device has an unprotected link (§3.14) | second line "<device> still has an unprotected link to your agent, and will fetch the new keys over it. Update and protect it first if you can." |
| My devices | the manager DID has moved (§3.6), until a wallet backup is made or the message is closed | "The link to your agent has changed. Make a new wallet backup: an older one cannot reach your agent." |
| The screen of a request to the agent | the answer of a protected agent fails its check (§3.2) | notice titled "Answer not used", body "Your agent's answer could not be verified. It may have done what you asked. Check before you try again." |
| Linking an agent | a `pq` agent, and its administrator cannot take this wallet's DID (§3.6) | the required-party reason below |
| Pairing an AI agent | no answer after the number, from a wallet whose manager DID has moved | "Couldn't reach your computer. If the agent's plugin is not up to date, update it, then get a new code there and scan it." |
| The AI agent's details | paired with protection (§3.16) | row "Post-quantum protected" |
| The AI agent's details | paired without it, flag on | row "Not post-quantum protected", second line "To protect this chat, update the agent's plugin and pair it again." |
| Chat with an AI agent | refused, or sent or received without protection | the Chat rows above, with the agent's name |
| Developer | switches | "Post-quantum" (testID `TogglePostQuantum`), "Allow plain DIDComm fallback" (testID `TogglePlainDidCommFallback`), beside the TSP switch |

- The status row appears only when the flag is on, the contact is protected, or §3.10's reconnect case applies, so nothing changes for anyone else.
- Reasons: "Their app cannot receive protected messages." / "Protected messaging is turned off on this phone." / "Protected messaging is turned off in this version of the app." (the remote switch) / "Waiting to learn whether their app can receive protected messages." / "This phone cannot use its key for this contact." / "Use your newer chat with them." A required party that cannot be served: "<party> requires post-quantum protection, which this app cannot provide for it yet."
- A refused message stays in the compose box. **Assumption:** the copy of this section. Reason: none was given. Fallback: Brendan's wording, with regenerated mockups.
- **Existing contacts** are asked to connect again (the second line above, Brendan, 2026-12-23); the two entries can then be merged as today. An in-place upgrade must ship before the flag becomes the default (§9, §11).
- Sign-in keeps its screens and error copy, with the one message above added. Today that case shows the general "Your agent needs an update before it can sign you in to websites.", which is wrong here: the same agent still signs in to other communities. The general message stays for an agent that can sign in nowhere.
- After §7.19, an older shared-code contact gets the ordinary second line, "To protect this contact, connect with them again."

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
| A2e | today's sign-in error, not drawn | "This community needs a newer version of your agent. Update your agent, then scan a new code." | closes it | signs nothing in | end, or A1 after updating the agent | 7.4, sign-in unit tests |

**Alternate states:** empty none, because there is no list · error A2e · waiting none, because the existing waiting state is unchanged · expired none, because the existing expiry is unchanged · cancel none, because the existing cancel is unchanged · permission denied none, because no new permission is asked

#### Flow B: turn the protection on and connect

**Who:** a Tester
**Entry:** the Developer screen
**Preconditions:** onboarded; the other wallet has the feature and its switch on
**Stories:** US-3, US-4, US-5, US-13

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B1 | Developer, not drawn | "Post-quantum" | turns it on | offers the extension in discovery (§3.5), once 7.10 has shipped | B2 or B4 | 7.8, switch test |
| B2 | [01 contact protected](./post-quantum-plan/mockups/01-contact-protected.svg) | "Post-quantum protected" | connects with the other person and opens the contact | both sides use PQ relationship DIDs | end | 7.10, 7.11, two-wallet runs |
| B3 | [02 contact reconnect](./post-quantum-plan/mockups/02-contact-reconnect.svg) | "Not post-quantum protected", "To protect this contact, connect with them again." | opens a contact made before the switch | nothing changes on that connection | B2 | 7.15, two-wallet runs |
| B4 | Contact Details, as [02](./post-quantum-plan/mockups/02-contact-reconnect.svg) with other second-line copy | "Not post-quantum protected", "Contacts made with a shared code cannot be protected yet." | opens a contact made with a shared code | nothing; from 7.19 a new one is made with PQ relationship DIDs and shows B2 | end | 7.11, 7.19, two-wallet runs |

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

#### Flow E: a party requires protection, or the agent would lose it

**Who:** a Member
**Entry:** an action toward an agent, community or mediator that declares it requires post-quantum
**Preconditions:** onboarded and online
**Stories:** US-12, US-16

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| E1e | the screen of that action, not drawn | "<party> requires post-quantum protection, which this app cannot provide for it yet." | reads it | sends nothing classical | end | 7.13, required-by-another-party run |
| E3e | the same, not drawn | "Answer not used", "Your agent's answer could not be verified. It may have done what you asked. Check before you try again." | checks, then decides | gives the screen no data from that answer (§3.2) | end | 7.13, hybrid agent run |
| E2e | the screen of a request to the agent, not drawn | "Request not sent", "Your agent has used post-quantum protection with you, and this request would not be protected." | reads it, and tries again later | sends nothing; the agent stays protected (§3.10) | end | 7.13, hybrid agent run |

**Alternate states:** empty none, because there is no list · error E1e, E2e, E3e · waiting none, because the posture is read before sending (§3.7) · expired none, because a requirement is remembered (§3.9) · cancel none, because nothing was started · permission denied none, because no permission is asked

#### Flow F: change identities' keys after the agent's link is protected

**Who:** a Tester
**Entry:** My devices
**Preconditions:** the agent counts as protected (§3.6); keys of at least one persona were fetched before that
**Stories:** US-14, US-15

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| F0 | My devices, not drawn | "The link to your agent has changed. Make a new wallet backup: an older one cannot reach your agent." | makes a backup, or closes it | the manager DID has moved (§3.6) | F1 | 7.13, hybrid agent run |
| F1 | My devices, not drawn | "Your identities' keys were sent to this phone before the link to your agent was protected. Change them, so that copies made then stop working." and the existing key change; with another unprotected device, the line of §6 that names it | starts it, or protects that device first | the agent changes each marked persona's keys; the wallet fetches the new ones over the hybrid link (§3.14) | F1w | 7.18, key-change run |
| F1w | the same, today's progress state, not drawn | today's copy | waits | checks that the new keys are published | end, or F1e | 7.18, key-change run |
| F1e | the same, today's result, not drawn | today's copy: what was changed, what was not and why, and "Try again" where asking again can help | tries again, or leaves | keeps the mark on what was not changed | F1w or end | 7.18, key-change run |

**Alternate states:** empty none, because the message appears only with a marked persona · error F1e · waiting F1w · expired none, because the offer does not expire · cancel none, because it starts nothing until the person does · permission denied F1e, as today's refusal by the agent

#### Flow G: a protected AI agent

**Who:** a Tester
**Entry:** the AI agent's details, or its chat
**Preconditions:** the switch is on; the agent is paired (for G1 with a plugin that has the codec)
**Stories:** US-17, US-18

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| G1 | the AI agent's details, not drawn | "Post-quantum protected" | pairs the agent with today's code and number, and opens its details | both ends use the DIDs agreed at pairing (§3.16) | end | 7.22, agent pairing and chat run |
| G0e | pairing, today's error, not drawn | "Couldn't reach your computer. If the agent's plugin is not up to date, update it, then get a new code there and scan it." | updates the plugin and scans a new code | this wallet's manager DID is longer than the plugin reads (§3.6) | G1 | 7.13, hybrid agent run |
| G2 | the same, not drawn | "Not post-quantum protected", "To protect this chat, update the agent's plugin and pair it again." | opens an agent paired before, or with an older plugin | nothing changes for that agent | G1 | 7.22, agent pairing and chat run |
| G3e | the agent's chat, as [03 chat refused](./post-quantum-plan/mockups/03-chat-refused.svg) with the agent's name | "Message not sent", "<name> has used post-quantum protection with you, and this message would not be protected." and a reason | reads the reason | keeps the message in the compose box | end | 7.22, agent pairing and chat run |

**Alternate states:** empty none, because the details need an agent · error G0e, G3e; a code whose agent does not match ends with today's pairing message · waiting none, because pairing and an agent that is not running are shown as today · expired none, because an expired code is handled as today · cancel none, because no new dialog is added · permission denied none, because no new permission is asked

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase.
Agree the contract between them first. Where the logic or a backend is not ready,
use a simple stand-in, where practical and not onerous, and say so on screen;
don't spend time on elaborate stand-ins. Order the steps so that a person can try
each flow, as far as it is built, as early as possible. Each step states what a
person can newly see or do when it merges, or "nothing visible" with the reason.

Steps 7.1 and 7.2 are done, in one pull request (OpenVTC/openvti-keyring#64). The stack table's PR numbers give the order; step numbers are stable names and do not.

| Lane | Owner | Steps |
|---|---|---|
| Compatibility | Keyring maintainers | 7.1, 7.2, 7.4, 7.14 |
| Verification | Keyring maintainers | 7.5, 7.6, 7.7 |
| Agent | Keyring maintainers | 7.13, 7.18 |
| Wallet to wallet | Keyring maintainers | 7.10, 7.11, 7.12, 7.15, 7.17, 7.19 |
| Witness and AI agents | Keyring maintainers; the agent plugin's half: its maintainers | 7.21, 7.22 |
| Shared base | Keyring maintainers | 7.8, 7.9 |
| Servers and hardware | Keyring maintainers | 7.20, 7.23 |
| Lab | Keyring maintainers | 7.3, 7.16 |

**Phases:**
1. *Verify:* 7.3 to 7.7. Received post-quantum signatures are checked for everyone. Only after 7.7 may a lab agent be raised to `hybrid` (§3.7).
2. *The agent's link:* 7.8, 7.9, then 7.13 and 7.18. After it a person can try Flows E and F. This link comes first because persona private keys cross it (§3.6). 7.13 does not wait for the wallet-to-wallet steps.
3. *Wallet to wallet:* 7.10, 7.11, 7.17, 7.12, 7.15, 7.19. After it a person can try Flows B, C and D. 7.10 and 7.11 need nothing from 7.13 and can run beside it.
4. *Witness and AI agents:* 7.21, then or beside it 7.22. After it a person can try Flow G.
5. *Proof:* 7.16. At any time before it: 7.14 after 7.4, 7.20 after 7.5, and 7.23 after 7.6.

<!-- plan-graph:diagram pq: generated by scripts/plans/graph/plan-graph.ts write; do not edit -->
```mermaid
flowchart LR
    pq_7_1["7.1 Peer signing keys (done)"]
    pq_7_2["7.2 Operational sign-in exchange (done)"]
    pq_7_3["7.3 Level-2 lab"]
    pq_7_5["7.5 Registry and crypto inventory"]
    pq_7_4["7.4 Roles and keys by type"]
    pq_7_6["7.6 ML-DSA verification"]
    pq_7_7["7.7 Proof-set policy in every verifier"]
    pq_7_8["7.8 Seed custody and signer"]
    pq_7_9["7.9 Hybrid TSP codec"]
    pq_7_13["7.13 Hybrid TSP to the person's agent"]
    pq_7_18["7.18 Change persona keys that crossed the classical link"]
    pq_7_10["7.10 PQ relationship DIDs and capability"]
    pq_7_11["7.11 Sibling proofs on relationship documents"]
    pq_7_17["7.17 Hybrid TSP between wallets"]
    pq_7_12["7.12 Witness"]
    pq_7_14["7.14 Level-2 persona approvals"]
    pq_7_15["7.15 Chat and R-Card inside hybrid TSP, no silent downgrade"]
    pq_7_19["7.19 Shared-connect contacts"]
    pq_7_20["7.20 Post-quantum TLS on servers we run"]
    pq_7_21["7.21 Hybrid TSP to the witness"]
    pq_7_22["7.22 Connected AI agents: pairing and chat"]
    pq_7_23["7.23 Check of post-quantum hardware keys on Android"]
    pq_7_16["7.16 End-to-end proof"]
    pq_7_1 --> pq_7_3
    pq_7_2 --> pq_7_3
    pq_7_3 --> pq_7_4
    pq_7_5 --> pq_7_4
    pq_7_5 --> pq_7_6
    pq_7_6 --> pq_7_7
    pq_7_6 --> pq_7_8
    pq_7_6 --> pq_7_9
    pq_7_4 --> pq_7_13
    pq_7_7 --> pq_7_13
    pq_7_8 --> pq_7_13
    pq_7_9 --> pq_7_13
    pq_7_13 --> pq_7_18
    pq_7_7 --> pq_7_10
    pq_7_8 --> pq_7_10
    pq_7_9 --> pq_7_10
    pq_7_10 --> pq_7_11
    pq_7_4 --> pq_7_17
    pq_7_11 --> pq_7_17
    pq_7_11 --> pq_7_12
    pq_7_4 --> pq_7_14
    pq_7_13 --> pq_7_15
    pq_7_17 --> pq_7_15
    pq_7_17 --> pq_7_19
    pq_7_5 --> pq_7_20
    pq_7_17 --> pq_7_21
    pq_7_12 --> pq_7_21
    pq_7_15 --> pq_7_22
    pq_7_6 --> pq_7_23
    pq_7_18 --> pq_7_16
    pq_7_12 --> pq_7_16
    pq_7_14 --> pq_7_16
    pq_7_15 --> pq_7_16
    pq_7_19 --> pq_7_16
    pq_7_20 --> pq_7_16
    pq_7_21 --> pq_7_16
    pq_7_22 --> pq_7_16
    pq_7_23 --> pq_7_16
    linkStyle 4,5,13,16,18,22,27,36 stroke-width:4px
```

Longest chain of PRs in which each can start only after the one before (9 PRs, thick above; counted in PRs, not effort): 7.5 → 7.6 → 7.7 → 7.10 → 7.11 → 7.17 → 7.15 → 7.22 → 7.16.
<!-- /plan-graph:diagram -->

A pull request's base is the one it builds on most. Its other prerequisites are merged into `feat/post-quantum-plan` first and merged from there into the branch, never by a rebase.

**Can start after** is what must be done to start a step, and it is authoritative; the graph ([`post-quantum-plan.graph.json`](./post-quantum-plan.graph.json)) is checked against it. No row depends on a later row.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 23 | 7.1 | main (merged) | none |
| 2 of 23 | 7.2 | main (merged) | none |
| 3 of 23 | 7.3 | feat/post-quantum-plan | PR 1, PR 2 |
| 4 of 23 | 7.5 | feat/post-quantum-plan | none |
| 5 of 23 | 7.4 | PR 4 | PR 3, PR 4 |
| 6 of 23 | 7.6 | PR 4 | PR 4 |
| 7 of 23 | 7.7 | PR 6 | PR 6 |
| 8 of 23 | 7.8 | PR 6 | PR 6 |
| 9 of 23 | 7.9 | PR 6 | PR 6 |
| 10 of 23 | 7.13 | PR 9 | PR 5, PR 7, PR 8, PR 9 |
| 11 of 23 | 7.18 | PR 10 | PR 10 |
| 12 of 23 | 7.10 | PR 9 | PR 7, PR 8, PR 9 |
| 13 of 23 | 7.11 | PR 12 | PR 12 |
| 14 of 23 | 7.17 | PR 13 | PR 5, PR 13 |
| 15 of 23 | 7.12 | PR 13 | PR 13 |
| 16 of 23 | 7.14 | PR 5 | PR 5 |
| 17 of 23 | 7.15 | PR 14 | PR 10, PR 14 |
| 18 of 23 | 7.19 | PR 14 | PR 14 |
| 19 of 23 | 7.20 | PR 4 | PR 4 |
| 20 of 23 | 7.21 | PR 14 | PR 14, PR 15 |
| 21 of 23 | 7.22 | PR 17 | PR 17 |
| 22 of 23 | 7.23 | PR 6 | PR 6 |
| 23 of 23 | 7.16 | feat/post-quantum-plan | PR 11, PR 15, PR 16, PR 17, PR 18, PR 19, PR 20, PR 21, PR 22 |

7.15 follows 7.13 because its fallback switch also governs the agent's link (§3.10). 7.17 follows 7.4 because a PQ relationship DID lists two signing keys, which own-key lookup must tell apart by type. 7.21 follows 7.12, whose signing DID it extends. 7.22 follows 7.15 because it uses the same send rule, notices and fallback switch.

### 7.1 Peer signing keys (done)

**Owner:** Keyring maintainers

**Visible:** a level-2 community can be joined.

**Done** in OpenVTC/openvti-keyring#64. Apply §3.1's authentication-first rule in `createVtiVidResolver` and `createCredoVidResolver`, dereferencing string references; check the join manifest reply under the purpose it declares.
Acceptance: a level-2-shaped did:webvh document resolves to the `authentication` key in both resolvers and a frame signed by it verifies, while one signed by the attestation key is refused; a level-1 document resolves as today; a level-2 did:webvh log with pre-rotation resolves through Credo and keeps `keyRoles` (first test written; if it fails, the fix is part of this step).

### 7.2 Operational sign-in exchange (done)

**Owner:** Keyring maintainers

**Visible:** a person signs in to a level-2 community by QR code.

**Done** in OpenVTC/openvti-keyring#64. Add `claim/0.4`, `prove/0.6` with `identify/0.2`, `respond/0.4` with `grant/0.4` to `oobSignIn.ts` and `oobSignInAgent.ts`: a community whose DID document has `keyRoles` is claimed at `claim/0.4` first; any other is claimed at the attested versions first and at `claim/0.4` only if it refuses them, because the claim's version fixes the exchange before the agent is asked to sign, so a level-1 community keeps taking a member whose agent signs nothing newer; move to the next version only on an unsupported-version refusal (or unsupported type, before 0.4), require `authentication` on operational answers, checked for recipient (the lock key), issue window and replay. `grant/0.4` is still signed for `assertionMethod`.
Acceptance: unit tests for each new document against the registry schemas; a mixed-purpose answer, one addressed to another key and a replayed one are refused; the farm sign-in tests stay unchanged; an agent that will not sign the new documents falls back to the attested exchange at a level-1 community; the fallback path keeps today's tests green; existing and new versions appear in the version table tests.

### 7.3 Level-2 lab

**Owner:** Keyring maintainers

**Visible:** nothing visible, because it changes the local test stack only.

Update `scripts/openvtc/local-vti-stack/up.sh`: VTI at `vtc-service-v0.64.0` and `vta-service-v0.117.0`; mediator built from `affinidi-messaging-mediator` v0.74.0 (the script builds it from `affinidi-tdk-rs`, which no longer holds it); `key_assurance_level = 2` in the VTC setup file; the VTA stays at level 1; check `pnm vta tasks --check vta/dids/attest/0.1`. Mint a fresh VTC.
Acceptance, recorded in the PR: the VTC document shows level 2, `keyRoles`, one `authentication` and two `assertionMethod` keys; DIDComm pass (join, membership credential, status list, notices, approvals, QR sign-in); TSP pass on a second VTC with `transports = ["tsp","didcomm"]`; one level-1 run as regression; what #64 lists as not tested (a phone, iOS, camera scan, a release build, link joins, notices, consents, vetting) run or recorded as still open; captured documents committed as fixtures.

### 7.4 Roles and keys by type

**Owner:** Keyring maintainers

**Visible:** at a level-2 community, a person whose agent is too old reads that this community needs a newer version of it (§6).

Implement the rest of §3.1 at every site this plan's §2.1 lists: roles, `expectedReplyPurpose`, `keyAgreement` and own keys by type, no `#key-0` literals, persona keys adopted by role, unknown key types skipped; the stale-key-list retry; the sign-in message of §6 for a level-2 community whose agent cannot sign for it.
Acceptance: on the 7.3 fixtures a reply signed by an attestation key and a credential signed by the operational key are refused; a reply for another recipient, outside its window or repeated is refused; a level-2 VTA's answer passes each listed site, as one proof and as a set; a document listing an ML-KEM key first still yields X25519; a persona whose signing key is not `#key-0` can sign in; a key added after the document was cached is found by one more resolution, and an unknown key causes at most one; an agent that refuses the operational documents gives the new message at a level-2 community and still signs in at a level-1 one; a manager DID with a separate X25519 key opens and signs. **Lab:** the 7.3 pass repeated with the VTA's own DID raised to level 2 with posture `classical` (never `hybrid` before 7.7), TSP included, with a greeting (`XRFI`) from each identifier first, which tests both suspected causes of VTI-Q107.

**Fallback:** DIDComm to a raised VTA until the cause of VTI-Q107 is known.

### 7.5 Registry and crypto inventory

**Owner:** Keyring maintainers

**Visible:** nothing visible, because it replaces tables inside the code.

This plan's §3.2 registry replaces the tables of this plan's §2.2. `docs/CRYPTO_INVENTORY.md` lists every sign, verify, encrypt and key-storage operation, starting from this plan's §3.8 and §3.12 and correcting them where the code says otherwise, and each TLS endpoint with whether it negotiates X25519MLKEM768, measured with `openssl s_client -groups X25519MLKEM768` (OpenSSL 3.5 or later; Node 24's TLS client also works). It also records whether the iPhone and Android builds offer that group, read from the connection at a test server we run.
Acceptance: the phones' result is recorded with phone model and OS version; round-trip of every entry in `z` and `u`; each suite's hash checked against a known vector; a guard test fails on a multicodec literal outside the registry or on a removed entry; existing suites pass.

### 7.6 ML-DSA verification

**Owner:** Keyring maintainers

**Visible:** nothing visible, because no caller uses it yet.

Add `@noble/post-quantum`; wire ML-DSA-44, -65 and -87 verifiers, checked against `vta-browser-plugin`'s `trust-tasks/verify.ts`.
Acceptance: both proofs of `vtc-status-list-proof-set.json` verify; ML-DSA-65 verifies a VTI-made or affinidi-made fixture (SHA-384), and the same proof computed over SHA-256 fails; ML-DSA-87 verifies a VTI-made or affinidi-made fixture (SHA-512); flipped bit and wrong length fail; a timing probe for keygen, sign and verify exists.

### 7.7 Proof-set policy in every verifier

**Owner:** Keyring maintainers

**Visible:** a community card kept off the agent because of its proof set is offered again; otherwise nothing, because checks that pass look the same.

§3.2's proof-set and published-algorithm rules and `requireSuites`, in `verifyDocumentProof`, `verifyTrustTaskProof` and the rooms `checkSender`, and at the callers `vtaReplyProof.ts` and `foreignApproval.ts`. No agent Keyring uses may be raised to `hybrid` before this ships (§3.7). The card vault's `cannotKeep: proofSet` state (`module/vtiCardVault.ts`) offers such cards again, since a current VTA keeps them (VTI #3377).
Acceptance: a tampered ML-DSA proof fails (passes today); an ML-DSA-only set verifies; `verifyTrustTaskProof` accepts the captured set; **unknown suite beside a valid Ed25519 proof: a Trust Task document and a room object are refused, a credential, an invitation and a status list pass**, and a call site that does not name its kind does not compile; a set with two purposes or a `previousProof` is refused; the answer of a `hybrid` agent (captured from `vta-service` 0.113.0 or later) passes `foreignApproval.ts`; a reply stripped to Ed25519 fails the check from a `pq` signer and passes from a `hybrid` one that is not protected; a room object missing one listed algorithm is refused from a `pq` signer and confirmed from any other; empty set, wrong purpose, wrong key type and two signers fail; a did:peer:4 document stripped to Ed25519 fails, while a VRC, R-Card or VWC signed by such a DID through Credo passes with its one proof; a status list stripped to Ed25519 from a signer publishing ML-DSA fails; a held card received before its issuer published ML-DSA stays held and is marked; a room record with both proofs is confirmed; each caller of `verifyTrustTaskProof` still refuses a wrong purpose; all callers' suites stay green.

### 7.8 Seed custody and signer

**Owner:** Keyring maintainers

**Visible:** the Developer screen has the "Post-quantum" switch; it has no effect until 7.13 or 7.10.

§3.3 seeds, for relationships and the manager DID, §3.4's `PqSigner`, and the `postQuantum` switch, which 7.10 and 7.13 both read.
Acceptance: the switch is off by default and is kept; two proofs each verify over the unsigned document; our ML-DSA-65 proof verifies in affinidi's Rust library (committed vector and the command that made it); export and restore keep signing; nothing captured from loggers or `remote-logs` contains a seed; signing after lock fails; timing medians from one iPhone and one Android phone are in the PR. **Assumption:** under 250 ms per signature. Fallback: the flag stays off until a native module replaces the signer.

### 7.9 Hybrid TSP codec

**Owner:** Keyring maintainers

**Visible:** nothing visible, because no route uses the codec yet.

§3.6 codec and selection.
Acceptance: `direct-hpke-base-pq` from both fixtures opens, verifies and re-packs byte for byte; frames made by affinidi-tsp's `pq` feature open, and ours open there (committed vectors and the command that made them); tampering fails; a recipient whose hybrid key does not decode gives an error, not an X25519 frame; the posture port agrees with affinidi's cases; a frame whose signature code is `0H##` is read once the registry has its final form, and until then is refused as unknown; an Ed25519-only frame from a §3.3 DID is refused; with no hybrid recipient, output is unchanged.

### 7.10 PQ relationship DIDs and capability

**Owner:** Keyring maintainers

**Visible:** a new contact between two phones with the switch on gets post-quantum identities; the label comes with 7.11.

§3.3 and §3.5.
Acceptance: the DID resolves from its long form on a fresh agent; length is recorded and under 8,192, and no check of ours that stops at 2,048 characters (`vtcApprover/approverStatement.ts`, `module/vettingSchemas.ts`) ever sees it; `verificationMethod[0]` is Ed25519 and the continuity check passes between two PQ DIDs; a malformed PQ DID in a propose gives a classical exchange; a late announcement, a propose and a response naming another DID leave a pinned one unchanged; the real-order test (announce, discovery, propose, accept, response) ends with two PQ DIDs and no R-Card under a bootstrap DID; with the flag off at either end, two did:peer:0 as today; a restart between replacement and propose resumes; DIDComm suites stay green.

### 7.11 Sibling proofs on relationship documents

**Owner:** Keyring maintainers

**Visible:** Contact Details shows whether a new contact is protected; a contact made with a shared code shows "Not post-quantum protected".

§3.4 at every call site; shared-connect's `proofOf` finds the Ed25519 proof anywhere in a set.
Acceptance: §6's status row for a protected contact and for a shared-code contact, with the flag on; two proofs when both DIDs are PQ, one otherwise, two still after the flag is turned off; `yarn e2e:vrc` variants with the flag on one side and both, plus `yarn e2e:vrc:witnessed`; message sizes recorded.

### 7.12 Witness

**Owner:** Keyring maintainers

**Visible:** nothing visible, because witnessing looks the same.

The witness verifies wallet sets (through §7.7) and signs its own replies with a sibling from a separate witness signing DID with its own ML-DSA seed in configuration, which the wallet learns from the session. Credo builds the witness's connection documents, which have no slot for a PQ key.
The separate signing DID is decided (Brendan, 2026-12-23); patching Credo's connection document builder was rejected.
Acceptance: a two-proof submit is accepted and a stripped one refused; the wallet verifies the witness's set; an older wallet still accepts the reply.

### 7.13 Hybrid TSP to the person's agent

**Owner:** Keyring maintainers

**Visible:** a party that requires protection the app cannot give is named on screen; a request a protected agent would get unprotected is refused with a message, and so is an answer that fails its check; after the move the app asks for a new wallet backup.

The agent half of §3.6: `PqPeerDidResolver`, minting the manager DID, the move, proof sets on its requests, replies checked under §3.2, the agent's part of §3.10, and key fetches only over the protected link. It starts with a written inventory of everything that names or is keyed by the manager DID (§3.6), and by sending a `hybrid` lab VTA a frame signed ML-DSA-65 by a four-key DID (§3.6).
Acceptance:
- **Wallet and a `hybrid` VTA** (`vta-service` 0.117.0, mediator 0.74.0, one run at mediator 0.71.1): frames are sealed to a hybrid key both ways; wallet frames are signed ML-DSA-65 (or, if §3.6's fallback applies, Ed25519, and the PR says so) and VTA frames Ed25519; reply documents carry both proofs, and one stripped to Ed25519 is refused once the agent is protected; notices still arrive over DIDComm; before the first hybrid ask answered with both proofs an unanswered one falls back to DIDComm, after it never.
- **The move:** the old DID is refused and the new one works after a new greeting; the app killed before the swap's answer recovers; a mediator that refuses the new DID, with a 403 after the challenge, leaves the old one in use; linking and moving within ten minutes of another move is refused as "try later" and completes afterwards.
- **What the move carries:** approval rules name the new DID afterwards, also when two moves follow each other; a move does not start while `approversFrom` is set; this phone stays named in My devices; the DID record saves and loads with the `0x300000` key.
- **Answers:** from a protected or `pq` agent, an unsigned, stripped, replayed or wrongly addressed answer gives the caller nothing and shows §6's words; an error document or problem report fails its request and leaves the protected state, the carriage and a remembered requirement as they were; from any other agent the verdict is logged, as today.
- **Backups:** the request for a new backup appears after the move; a wallet restored from an older backup, and an older build, get the agent's refusal and the offer to link again, not a timeout.
- **A new AI agent after the move** pairs with a plugin that reads 8,192 characters; with today's plugin the pairing ends with §6's words.
- **An older agent:** a VTA whose replies carry one proof gets hybrid encryption and is not counted as protected; an answer to another person's agent goes with one proof unless that agent lists an ML-DSA key.
- **Keys:** with a protected agent, a persona key is never requested over X25519 or DIDComm, the lost-answer and fallback paths included.
- **`pq` VTA, flag off:** a wallet already moved manages it; one not moved moves; a new wallet links with the §3.6 DID as pasted text and shows no QR code for it (or, if §3.6's fallback applies, says that it cannot link); a vault sign-in entry is refused with the reason; anything that cannot be provided shows §6's reason and nothing classical is sent. This path passes the release checks.
- **VTC:** frames stay classical, and a fixture VTC listing a hybrid key is sealed to with it.
- **An AI agent paired before the move** can still be introduced again: the wallet keeps the old manager DID's key and signs that one document with it, because the agent accepts an introduction only from the DID it paired with (§2.2).
- No check of ours that stops at 2,048 characters sees the manager DID.

**Fallback:** if the TSP silence of VTI-Q107 shows up, a `hybrid` agent that is not yet protected keeps DIDComm; communities stay classical until VTI-Q108; until the plugin reads longer DIDs (VTI-Q113), a wallet that has moved cannot pair a new AI agent, and says why.

### 7.14 Level-2 persona approvals

**Owner:** Keyring maintainers

**Visible:** a person whose identity is at level 2 can approve and sign in.

`grant/0.5`, `respond/0.5`, `approve-response/0.8`, `decision/0.3` when the persona is level 2 or 3, signed for `authentication`; earlier versions otherwise.
Acceptance: per-version unit tests; a decision signed by a delegated key is refused where Keyring receives one (VTI-KEY-235); a raised lab persona signs in and approves; its adopted keys are the operational and X25519 ones.

### 7.15 Chat and R-Card inside hybrid TSP, no silent downgrade

**Owner:** Keyring maintainers

**Visible:** chat and contact cards with a protected contact travel protected; a message that would not be is refused, with the reason.

§3.10, §3.11 and §6. The fallback switch it adds also applies to the agent's link, except for key fetches. It may be two pull requests, carriage first and the send rule second, released together. It starts with an inventory of every DIDComm send to a contact.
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

**Visible:** nothing visible, because it only runs and records.

Acceptance: every row of this plan's §3.8 and §8 is run or marked covered by a named test, and recorded, on physical phones where marked. Every row of §3.12 is checked against the build and its status brought up to date, with the state of VTI-Q108 to VTI-Q113. Every item §11 lists as deferred, not built or to be planned is still listed there, with its status.

**Fallback:** where upstream has not delivered, the use stays classical and §3.12 says so; nothing here waits for it.

### 7.17 Hybrid TSP between wallets

**Owner:** Keyring maintainers

**Visible:** nothing new on screen, because the contact already shows as protected; the documents now travel encrypted post-quantum.

The wallet-to-wallet half of §3.6: `TspCarriage` between PQ relationship DIDs.
Acceptance: every Trust Task document after the response is a hybrid frame signed with ML-DSA-65, both ways (wallet logs name the KEM and signature code); a frame under a pair of DIDs that is not the connection's is refused; a hybrid frame that arrives before the response is handled after it; one side with the flag off exchanges as today; sizes on each leg are recorded with short-form DIDs.

### 7.18 Change persona keys that crossed the classical link

**Owner:** Keyring maintainers

**Visible:** My devices offers to change the identities' keys, and says why.

§3.14 and Flow F, on the existing key change.
Acceptance: every persona held when the agent becomes protected is marked, one created later is not, a wallet that linked with the §3.6 DID from the start has none, and nothing is offered before the move; a second device whose DID lists no hybrid key is named before the change and keeps the message afterwards, and one with a hybrid key is not; the change is never started by the app; after it the old keys no longer sign in or open new messages, and the new ones were fetched only inside hybrid TSP; a lost answer, an unpublished change and a restart leave the mark and "Try again" finishes; an identity with key roles is reported with today's words and keeps its mark; a second device goes on working with the new keys.

### 7.19 Shared-connect contacts

**Owner:** Keyring maintainers

**Visible:** a new contact made with a shared code shows "Post-quantum protected" when both phones have the switch on.

§3.13. It must ship before the flag becomes the default (§9).
Acceptance: two phones with the switch on end with two PQ relationship DIDs, both proofs on every document after the response, and hybrid frames in §3.13's wrapper, over the TSP carriage and over the DIDComm one; a wrapper from another sender than the encounter's, or before the response, is refused; an older build on either side, or the switch off, gives today's exchange, and the contact is shown as not protected; a malformed offer and an unknown `ext` namespace are ignored; a document stripped to one proof after the response is refused; the shared code itself is no longer than today's; `SHARED_CONNECT_REMOTE_OFF` still turns the whole flow off.

### 7.20 Post-quantum TLS on servers we run

**Owner:** Keyring maintainers

**Visible:** nothing visible, because a connection looks the same.

§3.6's TLS rule. The servers measured in §2.3 already accept X25519MLKEM768, so this step keeps it that way and closes the gaps: the app-update server, the push gateway and its mediator, the wallet mailbox, the wallet host and the witness's web page. No `curves` list is added to a Caddyfile, since the default already offers the group. The witness's README says that Node 24 or later is needed for it. `scripts/` gains a small check, in TypeScript with its tests, that connects to a list of hosts given to it, offering only that group, and then only X25519.
Acceptance: the check run against every server listed above shows both handshakes succeed, and the result and date are in `docs/CRYPTO_INVENTORY.md`; a server that cannot be reached is recorded as not known, not as passing; a guard test fails if a Caddyfile under `deploy/` gains a `curves` line without X25519MLKEM768 or without X25519; the app has no code that refuses a server over its key exchange; the phones' support, from 7.5, is written beside each row. Changing a live server is its operator's to do and needs their word.

**Fallback:** a phone or server without the group keeps X25519; nothing is refused.

### 7.21 Hybrid TSP to the witness

**Owner:** Keyring maintainers

**Visible:** nothing visible, because witnessing looks the same; a session that would lose the protection ends as a failed one does today, and the exchange goes on unwitnessed.

§3.15, in `witnessCeremony.ts`, `TspCarriage` and the witness server's `WitnessTaskSessions.ts`.
Acceptance: in an exchange with two PQ relationship DIDs, the submit and the answer with the credential are hybrid frames signed ML-DSA-65, both ways (logs on each side name the KEM and signature code), and the request and first answer are as today; a frame from a DID that is not in `parties`, or on another connection than the session's, is refused; a witness DID without both post-quantum keys, or malformed, is refused; an older witness and an older wallet each complete a session as today with a current other side; a witness that was hybrid once and then names no DID gets no submit, and the exchange completes unwitnessed; the witness restarted with the same configuration keeps its DID; an exchange between did:peer:0 identities is unchanged; `yarn e2e:vrc:witnessed` passes with the flag on at both wallets and at one; the size of each document is recorded, with the Bluetooth evidence included.

### 7.22 Connected AI agents: pairing and chat

**Owner:** Keyring maintainers (the phone, the message definitions and the shared vectors); the plugin's half: the maintainers of `vta-agent-memory`

**Visible:** the AI agent's details say whether its chat is protected, and a message that would not be is refused, with the reason.

§3.16, §6 and Flow G. It starts with the definitions of `_pq`, `pair-claim/1.1`, `pair-verdict/1.1` and the frame, and shared vectors in `connected-agents/vectors/`, so that both halves can be built side by side. Until the plugin has its half, the phone's is tested against a stand-in agent that reads and writes the vectors.
Acceptance:
- **Vectors,** made by one side and read by the other in both directions: the commitment, a claim and a verdict with `pqDid`, a number and a chat event as hybrid frames.
- **Pairing:** the number is never sent outside a hybrid frame when the code has `_pq`; an agent DID that does not match `_pq`, or is missing, ends the pairing before the number is asked for; the longest real link stays within 251 bytes, and one that cannot is made without `_pq`; a claim replayed with another `pqDid` does not reach Approve without the number.
- **Chat:** text, a reply, a reaction, settings, a room offer, the delegation credential and its acceptance, a heartbeat and a revocation arrive as hybrid frames with both proofs and act as today; one stripped to Ed25519, or sent plain, is refused by the plugin and labelled by the phone; the agent's move from `K_t` to `K_a` changes nothing; messages to an agent that is not running arrive later, still protected.
- **Older versions:** a phone without this step reads a code with `_pq` and pairs as today; a plugin without it makes a code without `_pq`, and the agent is shown as not protected; an agent paired earlier keeps working and is shown the same way.
- **§3.10 for agents:** `protectionFor` tests cover an agent record: protected, fallback switch on, TSP switched off, seeds missing after a restore, and the switch turned on while the agent has not acknowledged the setting (still refused).
- On physical phones: one pairing on iPhone and one on Android with the real plugin, which also shows that the longer code still scans.

**Fallback:** until the plugin has the codec (VTI-Q113), agents pair and chat as today and are shown as not protected; no other step waits for it, and 7.16 records it as open.

### 7.23 Check of post-quantum hardware keys on Android

**Owner:** Keyring maintainers

**Visible:** nothing visible, because it is a check with a written result.

A short check, not a feature; hardware keys stay deferred whatever it finds (§11). A throwaway Android app, outside the wallet, targets API level 37 and runs on at least one phone with Android 17, and on a second make if one is at hand.
Acceptance: a dated note in the plan's companion folder answers, for each phone, by model and build: can `AndroidKeyStore` make an ML-DSA-65 key; does `KeyInfo.getSecurityLevel()` say trusted environment, StrongBox or software; is StrongBox refused; does the key come with an attestation chain, which algorithms sign that chain, and does `GoogleAttestationChainValidator.kt` accept it; does it work with the biometric prompt; does a signature over §3.2's signed bytes verify with 7.6's verifier, and is its context empty; how long does signing take. It says what the wallet would need (API level 37 to compile against, a fallback for older phones) and recommends whether to reopen the item. No wallet code changes.

**Fallback:** with no Android 17 phone at hand, the note says so and records an emulator's answers, which say nothing about hardware.

## 8. Testing

| Claim | Command or place | Negative cases | Gate |
|---|---|---|---|
| Keys, roles, sign-in, registry, proof sets, signer, DIDs | `cd packages/core && yarn test`; `packages/credo-tsp-adapter` and `packages/witness-server` `yarn test` | listed per step | CI |
| Interoperability of ML-DSA-65 proofs and hybrid frames with the Rust libraries | committed vectors made in both directions | SHA-256 in place of SHA-384; an unknown suite, per kind of object | CI |
| TSP hybrid | vector tests in `packages/core` | tamper, wrong KEM, wrong length | CI |
| Level 2 against a real VTC | 7.3 stack, by hand | level-1 regression | recorded in PR |
| Two-wallet PQ | `yarn e2e:vrc` and `:witnessed` with the flag on one side and both | one side off | by hand |
| Chat, card and no silent downgrade | `cd packages/core && yarn test`, then two phones or emulator and simulator | older build, restored older backup, reconnect with the flag off, late announcement, TSP off, fallback flag | CI, then by hand |
| Required by another party, flag off | 7.3 stack with a `pq` VTA | new link, unmoved wallet, unprovidable requirement | by hand |
| Hybrid to the VTA | 7.3 stack with the VTA raised to `hybrid`, then `pq` | classical wallet, old mediator, mediator that admits only registered DIDs, ML-DSA-65 frame from the wallet, lost swap answer, a third move inside ten minutes, a reply stripped to one proof, an unsigned error, an agent before 0.113.0, a backup from before the move, two moves in a row, an agent plugin with the 4,096 limit | by hand |
| Persona keys changed after the move | `cd packages/core && yarn test`, then the 7.3 stack | lost answer, unpublished change, restart, key-role identity, a second device with and without a protected link | CI, then by hand |
| Shared-connect contacts | `cd packages/core && yarn test`, then two phones or emulator and simulator | older build, switch off at one end, malformed offer, DIDComm carriage | CI, then by hand |
| Post-quantum TLS at our servers | the §7.20 check against each server | X25519 alone still connects; unreachable host | the guard test in CI; the check by hand |
| Witness connection | `cd packages/core && yarn test`, `packages/witness-server` `yarn test`, then `yarn e2e:vrc:witnessed` with the flag on one side and both | older witness, older wallet, frame from a stranger, a witness that stops naming its DID | CI, then by hand |
| Agent pairing and chat | `cd packages/core && yarn test` against the shared vectors, then physical phones with the real plugin | DID that does not match the code, older plugin, older phone, stripped proof, plain message, agent not running | CI, then by hand |
| Android hardware keys (a check, no claim) | the §7.23 throwaway app on an Android 17 phone | StrongBox refused, software-only key | by hand, once |
| Speed and hardware attestation unaffected | physical iPhone and Android, `yarn e2e:vrc:devices` | | attended |

Simulators cannot show attestation or real signing speed. The lab says nothing about hosted agents, which may run another version. No testing requirement came with the request beyond testing against a level-2 VTC (§7.3).

## 9. Security, privacy, migration and rollout

- **Harvest now, decrypt later:** addressed only for the contents of hybrid TSP frames (documents, chat and the R-Card after §7.15), after both ends publish hybrid keys. From §7.21 and §7.22 this also covers a witness session after its first answer, and pairing and chat with an AI agent after the first two messages. Between wallets, who is connected, when, and how much is sent stay readable from the classical outer layer, and so do the propose and response.
- **Forgery and stripping:** under a PQ relationship DID the ML-DSA proof is required. The exchange itself rests on classical DIDComm, so an attacker who breaks it in real time can substitute a DID or strip the capability (§3.5).
- **The agent's link:** both directions are encrypted post-quantum. What the wallet sends has post-quantum signatures on the document, and on the frame if §3.6's assumption holds. What a `hybrid` VTA sends back has one on the document from `vta-service` 0.113.0, never on the frame, and its key is learned from a classically signed DID log. Notices over DIDComm have neither.
- **Persona keys** already sent over the classical link may have been recorded; §3.14 says what changing them does and does not fix. Another device with a classical link undoes the change for the keys it fetches.
- **Losing the agent:** after the manager DID moves, an older backup or an older build cannot reach the agent (§3.6). The app asks for a new backup; it cannot make sure that one is made.
- **An unknown suite refuses** a Trust Task document or a room object (§3.2): a peer that adopts one early cannot be read until Keyring adds it. This is availability given up for integrity, as VTI does.
- **Classical resolution:** did:webvh logs, did:peer:0, did:key and connection DIDs stay forgeable by a quantum attacker.
- **Seeds** are more exposed in use than Ed25519 keys (§3.3); backups are only as strong as the export password.
- **Size** grows by several kilobytes per document and DID; TSP's long frame form is exercised in 7.13.
- **Privacy:** the manager DID's keys are visible to the mediator, as today's are; pairwise DIDs and per-relationship seeds add no correlator. The discovery extension tells a peer the wallet's capability.
- **Migration:** no stored credential or existing relationship changes. The manager DID's move is one way. New PQ DIDs apply to new relationships only; existing contacts connect again, and an in-place upgrade must ship before the default changes.
- **Downgrade and availability:** §3.10 refuses rather than weakens, so a protected contact whose app lost the capability is unreachable on that connection until they update, the two connect again, or the fallback flag is on. Two weaker moments remain: a phone restored from an older backup sends plain until it receives a frame it cannot open, and a new connection made with the flag off is classical, though shown as such.
- **Rollout:** compatibility fixes ship first; verification (7.7) ships in a release before any wallet turns the flag on; the flag is per device and off by default. The witness and AI-agent steps follow the same flag; the TLS setting has none, since it lives on the servers.
- **Flag becomes the default** once all of these hold (Brendan, 2026-12-23 and 2026-12-31): two-phone tests pass on iPhone and Android; signing speed is acceptable (§7.8); backup and restore works; verification has shipped in an earlier release; shared-connect contacts can be protected (§7.19); and the in-place upgrade of existing contacts has shipped (§11). The date of §9.1 is the outer limit for meeting them.
- **Required use** (§3.9) is live from the release that carries §7.13, whatever the flag says.
- **Rollback:** turning the flag off stops new PQ DIDs; existing ones keep signing both proofs and keep §3.10, and the manager DID stays as moved. Rolling the app back to a build before §7.13 loses the agent until the newer build is installed again.

### 9.1 Date target

**Target (Brendan, 2026-12-31):** after 31 December 2027, no new signature, key agreement or encryption that Keyring makes rests on Ed25519, X25519 or P-256 alone.

| Part | Where it comes from |
|---|---|
| The date, for Ed25519 and P-256: deprecated now, disallowed after 31 December 2027, except checking old signatures and recomputing keys for information already protected | NIST's transitions page (§4) |
| Migrate from these curves "on an accelerated timeline" | the US joint statement (§4). It gives no date |
| X25519 is included | **Our inference.** Neither source names it. It is a prime-field curve other than P-384 and P-521, and smaller than 384 bits |
| A classical signature beside a post-quantum one is acceptable | NIST's timelines page (`/timelines` under the same address): after the date Ed25519 "can still be one component of a dual signature, as long as at least one other component algorithm is approved for signature generation" |
| The combination X25519 with ML-KEM-768 is acceptable | **Our inference.** The same page allows a disallowed elliptic-curve scheme as an input to an approved hybrid, but has no row for X25519 |
| The target applies to Keyring | **Our choice.** For us both are guidance, not a rule |

- It is a target, not a switch: nothing stops working on that date. **Assumption:** a use that upstream has not made possible by then stays classical, is shown or documented as such, and stays in §3.12. Reason: the alternative is to cut people off from their communities. Fallback: turn that use off, one by one, if Brendan decides so.
- Meeting it needs the flag to be the default before then, every upstream row of §3.12 to be delivered, and the three pieces of work §11 marks **to be planned** to be designed and built: the in-place upgrade of existing contacts, post-quantum signatures on stored credentials, and the direct TSP route. The deferred hardware keys (P-256) also stand in the way for hardware evidence. This plan's steps alone do not meet it.
- Not read: the NSA advisory of 2 December 2026 ("Immediate Actions") and the first joint statement of the same day; both sites refused our requests.

## 10. Upstream asks and blocked on whom

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Settle the TSP ML-DSA CESR code and the KEM key codec, and publish PQ TSP vectors. Partly answered: affinidi's code is unchanged, but both are expected to move, to `0H##` and `0x120e` (§2.3) | VTI-Q104 | 7.9, 7.10 (stability, not start) | Read both codecs, write `0x300000`; keep every old code as an alias; flag off by default |
| Keep accepting a post-quantum did:peer:2 client DID without an ML-KEM-1024 key (accepted in the lab, §2.3; still not stated upstream as supported) | VTI-Q105 | 7.13 (none; accepted today) | If a later release refuses it, stay classical to an agent that does not require PQ |
| State proof-set and `z`/`u` rules in the framework. **Answered:** the framework states both (§4) | VTI-Q106 | 7.7 (none; answered) | none needed: §3.2 follows it |
| Explain TSP to a did:peer timing out after the VTA's DID is raised. Open; two suspected causes (§2.3) | VTI-Q107 | 7.4 lab, 7.13 | Greet again after every move; DIDComm to a raised VTA until a hybrid ask to it has been answered with both proofs |
| Let a VTC open and send hybrid TSP | VTI-Q108 | 7.13 (its VTC part); community confidentiality in 7.16 | Classical TSP or DIDComm to communities |
| Have the VTA sign a persona's documents with both proofs, or release the persona's PQ keys to the wallet. We prefer the first: it copies no more keys | VTI-Q109 | 7.16 (community signatures stay in §3.12) | The persona's Ed25519 proof alone; no persona is raised to `hybrid` |
| Replace the pairing-based suite `ps-ddh-bls12381` of private vetting and polls | VTI-Q110 | 7.16 (stays in §3.12) | Do not rely on private vetting or polls for a high-stakes decision |
| Sign did:webvh logs post-quantum | VTI-Q111 | 7.16 (stays in §3.12) | Key pre-rotation; claim integrity, not post-quantum origin, for VTA and VTC signers |
| Accept an ML-DSA `did:key` as sign-in lock key, sign-in approval key and community approver key | VTI-Q112 | 7.16 (stays in §3.12) | Ed25519 keys, as today |
| Put the hybrid TSP codec, a §3.3 DID and §3.16's messages in the agent plugin (`vta-agent-memory`). **First, and small:** read DIDs of up to 8,192 characters in the pairing messages | VTI-Q113 | 7.13 (new pairings after the move); 7.22 (the plugin's half) | After the move the phone says to update the plugin. The phone's half is built against a stand-in agent; agents pair and chat as today, shown as not protected |

These are recorded here and in the findings file; nothing has been sent or filed upstream.

Wallet-to-wallet work waits on nobody. Upstream delivers its own parts. Also needed: a mediator at 0.71.1 or later wherever testers connect (whoever runs each mediator), physical phones for 7.5, 7.8, 7.15, 7.16, 7.19 and 7.22, and an Android 17 phone for 7.23.

## 11. Open questions, assumptions and follow-ups

No question waits for an answer. The planning gate passed on 2026-12-31, after an independent plan investigator's pass over the code, the specifications and upstream ([`2026-12-31-bam-2.md`](./post-quantum-plan/2026-12-31-bam-2.md)).

| Question | Blocks | Position | Gate |
|---|---|---|---|
| What to do with a proof in a suite we do not know | none | resolved: refuse Trust Task documents and room objects, skip on credentials, invitations and status lists (§3.2; Brendan, 2026-12-31) | passed |
| Which KEM codec to write | none | **Assumption:** `0x300000` (§3.3). Fallback: `0x120e` for new DIDs if upstream moves first | assumption |
| Does any Credo path convert every key of a relationship DID | none | resolved by reading Credo: not when creating or storing it (§3.3); 7.10 tests it | passed |
| How the manager DID is stored, since Credo throws when it saves a record holding its document | none | **Assumption:** imported without the document, which is resolved from the DID (§3.6). Fallback: keep document and mapping in `VtiIdentityStore` | assumption |
| Does a mediator that admits only registered DIDs take the manager DID | none | **Assumption:** yes, once admitted (§3.6). Fallback: no move, the old DID stays | assumption |
| Does a VTA accept a TSP frame signed ML-DSA-65 by a did:peer | none | **Assumption:** yes (§3.6). Fallback: Ed25519 frames with both proofs on the document; checked first in 7.13 | assumption |
| Can a new wallet link to a `pq` VTA with a DID this long | none | Not by QR code, nor at the VTA Farm. **Assumption:** by pasted text elsewhere (§3.6). Fallback: the app says that it cannot link, and never links classically | assumption |
| Does the move wait for the agent plugin to read longer DIDs | none | **Assumption:** no; a new pairing says to update the plugin (§3.6). Fallback: hold the move until the plugin's release | assumption |
| Is the sign-in entry for the agent's vault sealed post-quantum | none | **Assumption:** no (§3.12). Fallback: sealed as hybrid TSP in 7.13 | assumption |
| Which DID form a wallet-to-wallet frame names | none | **Assumption:** short forms (§3.6). Fallback: long forms, with the sizes recorded | assumption |
| Can both shared-connect carriages carry the inner frame | none | resolved by reading the code: yes, inside a wrapper document (§3.13) | passed |
| How the agent plugin learns that the fallback switch is on | none | **Assumption:** a member of the settings document, sent protected (§3.16). Fallback: no fallback for agents | assumption |
| Is the 0.2 agent pairing in use when 7.22 is built | none | **Assumption:** yes (§3.16). Fallback: only agents paired with that switch on are protected | assumption |
| Does the 256 KiB photo limit hold under hybrid TSP | none | **Assumption:** yes (§3.11). Fallback: a lower limit for hybrid sends | assumption |
| Is signing fast enough | none | **Assumption:** under 250 ms (§7.8). Fallback: the flag stays off until a native signer | assumption |
| The words on screen | none | **Assumption:** §6's copy. Fallback: Brendan's wording | assumption |
| What happens to a use upstream has not made possible by the date | none | **Assumption:** it stays, listed (§9.1). Fallback: turned off case by case | assumption |

**Deferred, not built, or to be planned** (all decided by Brendan, 2026-12-31; owner: Keyring maintainers). None of these is a step here, and each stays listed until it is done or dropped:

| Item | Status | What reopens it, or comes next |
|---|---|---|
| In-place upgrade of existing contacts | **To be planned:** a design of its own, because §3.5 allows a new DID only on a new connection | Written after Alberto's review of this plan. **Must ship before the flag becomes the default;** the 2027 target depends on it (§9.1) |
| Post-quantum signatures on stored credentials (VRC, R-Card, witness credential, delegation credential) | **To be planned:** a design of its own | Written after Alberto's review of this plan. The 2027 target depends on it |
| Connection setup, the outer DIDComm layer and the mediator session | **To be planned,** as its own plan, on the direct route of [`relationship-over-tsp-plan.md`](./relationship-over-tsp-plan.md) | **Assumption:** written once 7.17 has shown the relationship DIDs and frames working, which it builds on. Fallback: sooner, if the 2027 target needs the time |
| Post-quantum hardware keys | **Deferred,** apart from the check in 7.23 | 7.23 finds a hardware-held, attested ML-DSA key on phones people have; or the 2027 target is applied to hardware evidence |
| App-update signing (RSA) | **Deferred** | Looked at again in 2027, since NIST deprecates RSA after 2028; sooner if the update tool gains a post-quantum signature |
| Requiring post-quantum TLS | **Not required;** on at our servers (7.20) | The phones' measurements of 7.5, and then only for our own servers. Never for other people's |
| A remote off switch for private vetting | **Not built** | An app update that turns the feature off proves too slow in a real case. The underlying suite is VTI-Q110 |

**Other follow-ups** (Keyring maintainers):
- A wallet step for persona proof sets, and for hybrid transport to communities beyond 7.13, once VTI-Q109 and VTI-Q108 are delivered.
- Deprecating and blocking plain DIDComm: needs usage knowledge and notice (§3.10).

## 12. Reviews

| Rev | Companion |
|---|---|
| 1 | [`2026-12-23-bam.md`](./post-quantum-plan/2026-12-23-bam.md) — what upstream overtook in the earlier draft, the format choice, and the precision check |
| 2 | [`2026-12-23-bam-2.md`](./post-quantum-plan/2026-12-23-bam-2.md) — independent review: interaction matrix, ML-DSA-65 hash, who signs hybrid frames, wallet-to-wallet route, manager DID form |
| 3 | [`2026-12-23-bam-3.md`](./post-quantum-plan/2026-12-23-bam-3.md) — Brendan's decisions: developer flag and required use, no silent downgrade, chat and R-Card inside hybrid TSP |
| 4 | [`2026-12-23-bam-4.md`](./post-quantum-plan/2026-12-23-bam-4.md) — independent review of revision 3: pinned counterparty DID, lost records and reconnecting, the agent's DIDComm fallback, frame size, `requirePq` |
| 5 | [`2026-12-23-bam-5.md`](./post-quantum-plan/2026-12-23-bam-5.md) — lab measurement of the four-key manager DID against a VTA and mediator (VTI-Q105) |
| 6 | [`2026-12-31-bam.md`](./post-quantum-plan/2026-12-31-bam.md) — upstream changes since 2026-12-23, the US and NIST guidance of 2026-12-30, the unknown-suite rule aligned with VTI, the date target, the agent's link first, shared connect, and the full list of classical-only uses; later the same day, a decision on each open use, and steps 7.20 to 7.23 |
| 7 | [`2026-12-31-bam-2.md`](./post-quantum-plan/2026-12-31-bam-2.md) — independent plan investigation: AI-agent pairing after the move, older backups, other devices and the key change, answers that are only logged, the relationship-credential exception, storing the manager DID; the gate |
