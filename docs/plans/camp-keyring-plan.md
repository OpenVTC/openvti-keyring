# CAMP deliverable — what Keyring delivers for the CAMP demonstration, across two subtask plans

**Status:** Draft. Not yet reviewed. A parent plan: it builds nothing on its own beyond two journey runs (§7.1, §7.2), Keyring's part of the replication guide and onboarding kit (§7.3) and Keyring's tests in the CAMP combined regression suite (§7.4); every screen and code step is in its two subtask plans.
<!-- plan-format: steps -->
**Roadmap epic:** none yet.
**Scope:** The Keyring part of the CAMP plan, stated as one deliverable: who it is for, which CAMP step each subtask step serves, what a reviewer can try as it is built, and what Keyring does not do.
**Companions:** [`camp-keyring-plan/`](./camp-keyring-plan/) holds the two subtask plans and their own companions, and this plan's dated companions (§12).
**Parent / related:** subtask plans [`agent_access_subtask.md`](./camp-keyring-plan/agent_access_subtask.md) (the grant layer, agent access, write-back and the extension contracts X-1 to X-4) and [`web_space_subtask.md`](./camp-keyring-plan/web_space_subtask.md) (a person's web space); sibling [`fpc-keyring-plan.md`](./fpc-keyring-plan.md) (the First Person Cooperative's capabilities sheet, which points to the same subtask plans); related [`openvtc-rooms-plan.md`](./openvtc-rooms-plan.md) (group rooms, CAMP step 5) and [`agent-connect-plan.md`](./agent-connect-plan.md) (pairing an agent).

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

CAMP (Context, Agents, Models, Protections) is Glenn's plan for a 90-day demonstration, related to the Pro-Human AI effort, in which a person uses AI tools through a community service while keeping control of their context and of the agents that act for them. Keyring is the phone where that person approves a request, sets limits, sees what was read and revokes access. This file is the deliverable for that part: it maps each CAMP step to the work in two subtask plans, says what a person can try as each part is built, and says plainly what Keyring does not do (§1, §3, §7.0).

**Who this is for** (§1.1, §3.1)

- Glenn, who maintains the VTA and the VTC that Keyring manages, and who wrote the CAMP plan.
- The Pro-Human AI effort, for which the demonstration is made.
- A person using Keyring: the person in the CAMP story, who approves, limits, watches and revokes.
- An agent host or tool author, and a web space host implementer: they build against the contracts.
- Enforcement and extension collaborators: optional, through the extension points.
- The reviewers of the demonstration: user sessions, the security review, a second team repeating the setup.
- No user-facing flow of its own: the stories and screens are in the subtask plans (§1.1).

```mermaid
flowchart LR
    camp["CAMP plan (Glenn): eight steps and a web space track"] --> deliv["This plan: the Keyring deliverable"]
    deliv --> access["Subtask: delegated agent access (grant layer, approvals, settings, activity, revoke, contracts X-1 to X-4)"]
    deliv --> pws["Subtask: personal web space (folder grants, host contract, export)"]
    fpc["First Person Cooperative sheet plan"] -.->|"points to, adds only its own rows"| access
    fpc -.-> pws
    rooms["Rooms plan: CAMP step 5"] -.->|"related, not owned here"| deliv
```
How the plans fit. This plan owns the two subtask plans; the sheet plan points to them and adds only what the sheet needs beyond CAMP; group rooms stay with the rooms plan. (§1, §3.2)

**Walk through it.** No user-facing flow of its own (§6). The person's path in CAMP order, with where each part is built (§3.2):
- *Sign in (CAMP step 1):* through a community's VTC, as Keyring already signs members in (access plan, Flow F).
- *Request and approve (steps 2 and 3):* "Approve a request" shows who, what for, what and how long; on a tool's first approval, "Set what tools may do" offers simple limits from three examples (access plan, Flows A and C).
- *An action (step 6):* the same sheet's action variant shows what the tool will do, to whom, what it sends and when, approved once (access plan, Flow B).
- *A second tool (step 7):* a second client over the same context is listed apart, bound by the same settings and revoked on its own (access plan); a second grantee opens the same folder (web space plan).
- *Revoke (step 8):* the next request is refused, sub-agents are swept, the tool is told, and Activity shows what was read (access plan, Flows D and E; web space plan, Flows D and H). A web space grantee is not told: its revoke sheet reads 'Revoke "<grantee>"?' with "Its next request will be refused. Work it already started is not guaranteed to stop." (web_space_subtask §6.4).
- *Web space track:* a folder of the person's web space is granted and revoked on the same "Who can read it" screen (web space plan, Flows A to D).

**What gets built.** Everything the CAMP plan requests, in one run with one release gate at the end and no intermediate releases (this plan's §7.0). Screens and the logic behind them are built together, so each flow can be tried as soon as it works:

- **Connect, approve, see, revoke:** one scan connects a tool; the approval says who is asking, what for, what and for how long; revoking refuses the tool's next request; a folder of the person's web space is shared with a tool, then revoked, on the same "Who can read it" screen.
- **One rule, every tool:** a second tool under the same rule (one directive binds both; revoking one leaves the other working); simple limits at the first approval; Activity shows what each tool read, with a sub-agent's read under its parent; a revoked agent cannot sneak back; revoke from the list row in one tap; a second phone that shows what the other one answered and revoked; sign-in through a community; a second grantee on the same folder; the CAMP walk end to end on our stack.
- **Trust and portability:** recovery after a lost phone; the approval alert while the app is closed; take your web space with you (a signed export, imported on another host); a second model provider at our page; the fixes from what people saw and from the security passes; Keyring's part of the replication guide and onboarding kit, which a person outside the team follows on a fresh phone; and Keyring's tests in the CAMP plan's combined regression suite.

The First Person Cooperative's capabilities sheet is planned in [`fpc-keyring-plan.md`](./fpc-keyring-plan.md) and is not scheduled here: its timing is agreed separately with the sheet's owners, the CAMP demonstration comes first, and individual sheet items can be pulled earlier by agreement, in the order that plan gives. No CAMP step depends on a sheet plan step; the sheet plan builds on these steps, never the reverse.

**Not in this plan, but drawn and written up:** tools adding notes to a profile, copying a draft into a group room, the key view and the extension contract stubs ([Appendix](#appendix--not-in-this-plan) and the subtask plans' appendices).

**What it claims, and what it does not.** Keyring shows, approves and revokes; the person's VTA enforces. Revoke refuses the next request and tells the tool; **work already running is not guaranteed to stop**, and the screens say so. CAMP's model selection (step 4), the data room (step 5), checking which agents may connect (step 7), and the checks a third-party product makes on agent actions (steps 3, 6, 7) are not Keyring's; each is named in this plan's §3 with its owner or the extension point it would use. Where the subtask plans differ from the CAMP plan is listed in agent_access_subtask §1.2.1 and web_space_subtask §1.2.1, and summarised in this plan's §3.3.

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Each flow can be tried as soon as it is built, and its journey passes | tryouts (not blocking) and the subtask plans' journeys | Lab stack, emulator and simulator, or real devices | Planned |
| The CAMP steps Keyring serves run in CAMP order against one VTA, three times in a row | the CAMP walk, §7.1 | Lab stack | Planned |
| The CAMP shared-test edge cases (timeout, revoke during an action, sub-agents, lost connection; authorize, revoke, reconstruct) each have a test or a stated non-claim | mapping in §8.2 | CI, lab | Planned |
| The additions (a second model provider at our page, a signed export, recovery) run in the same walk | the CAMP walk with them, §7.2 | Lab stack; physical phones at the release gate | Planned |
| A person outside the team sets up Keyring and runs its part of the walk from the guide alone | the cold read of the guide, §7.3 | Lab stack, a fresh phone | Planned |
| Keyring's CAMP tests run in the combined regression suite | the suite's run, §7.4 | Lab stack | Planned |
| The finished product works on real phones and passes its UAT, one check per subtask story | the release gate: exit demonstration and UAT, §8.4 | Real devices, by hand | Planned |
| Running work stops on revoke | Not covered: not claimed (§3.3) | — | Not covered |

**How it is built and reviewed.** Agents build several steps at once, in the order an implementation graph gives (this plan and each subtask plan has one). Testing is layered: quick checks on each PR, journeys and screens against mocks each night, each flow is tried as it becomes usable, on an emulator, a simulator or a phone, without blocking anything, and real phones are needed only at the one release gate at the end. A maintainer reads security-boundary PRs before they merge, and reviews everything else area by area: asking and approving, "Who can read it", web space, Activity, getting started and recovery, and the demo page. Nothing is ready to start until its plan's open questions are settled. The harness for this is setup work that is not built yet (§7.0, §8.5, §11).

**Where it stands:** a draft over two draft subtask plans. No step waits on an upstream answer: each ask has a fallback in its subtask plan (§10).

**What we need from the backend.** One place lists everything Keyring relies on from the VTA, the VTC, the agent memory harness, Trust Tasks and the web space draft: what each piece does, whether it exists today, which step first needs it, and what happens if it is late (§10.1, with a summary in order of need in §10.2). The backend teams own those changes and the plans assume they deliver them. Two requested items have a fallback that does not deliver the capability itself: recovering a lost only phone, and the alert while the app is closed.

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Does CAMP accept an action approval framed as a one-use HCP grant, instead of an "approve an outside action" Trust Task? | Yes: it reaches any HCP client with no new message, and the screen shows everything CAMP asks for (what, to whom, what it sends, why); the Trust Task can be added later at the same screen (§5) | Glenn | The claim for CAMP step 6; access plan step 7.2 is built either way |
| Show CAMP step 7 with a research assistant page, or with a real coding-tool client from the agent-connect work? | The research assistant page (it is ours and already planned); the coding-tool client is not in this plan, and can replace the second page in the walk if Glenn asks for it (§5) | Keyring maintainers | Nothing in this plan |
| How does the draft get into the web space Collection in CAMP's story (steps 3 and 7)? | **(A) Seeded by the host or placed by the demo page.** Nothing in CAMP then depends on the sheet plan's steps, and the web space track, which the CAMP plan calls a supporting track, can slip without blocking the eight steps. Option (B), put there from the phone: "add a file" alone moves out of the sheet plan's web space files step into a new small step of the web space plan, and the sheet plan keeps search, delete and deleting the space. Pros of (B): the person's own phone puts the draft there, closer to the story. Cons of (B): a new step and a dependency on the host's write route. The plans assume (A) meanwhile (§5) | Glenn and the host team | The web space plan's reference-host journey (7.5) only |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| CAMP and the First Person Cooperative's sheet each get a top-level plan; CAMP's plan owns the two subtask plans, and the sheet's plan points to them and adds only its own rows | Keyring maintainers | Rev 1 (§12) | A reader can tell which work is a CAMP commitment and which serves the sheet (§1.2) |
| Everything the CAMP plan requests is part of the deliverable; steps beyond the core flows are marked by what they serve (a CAMP deliverable or measure, the sheet, or ours) | Keyring maintainers | Rev 1 (§12) | Several CAMP deliverables and measures are met only by those steps (§7.0) |
| The plans drive straight to completion, with no intermediate releases: one release gate at the end, non-blocking tryouts as each flow becomes usable, screens and logic built in parallel, and real devices required only at the gate; what is valuable but not requested is not scheduled, and is written up in each plan's appendix | Keyring maintainers | Rev 3 (§12) | No time is spent on intermediate releases; the trade-off is that there is no guaranteed releasable stopping point before the gate (§7.0) |
| The capabilities sheet's timing is agreed separately with its owners; the CAMP demonstration comes first; sheet items can be pulled earlier by agreement, in the sheet plan's order; no CAMP step depends on a sheet plan step | Keyring maintainers | Rev 1 (this plan's §12) | The CAMP demonstration is the first priority, and the sheet plan builds on CAMP's steps, never the reverse (`fpc-keyring-plan.md`) |
| The two CAMP asks that sat outside the plans are built: Keyring's tests in the combined regression suite (this plan's 7.4) and a one-tap revoke from the list row (access plan 7.24); the coding-tool client at step 7 is not in this plan, and is a swap candidate | Keyring maintainers | Rev 1 (§12) | Everything the CAMP plan requests is built (§7.0) |
| Group rooms (CAMP step 5) stay with the rooms plan and are not a subtask of this plan | Keyring maintainers | Rev 1 (§12) | The rooms plan already owns them; this plan names the dependency (§3.2) |

**Not doing:** a hard stop of running work, checks on agent actions outside the VTA, model selection, data rooms, deciding which agents may connect, encryption against the web space host, and any change to the VTI stack (§1.2, §3.3).

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

**Scope.** This plan is the Keyring deliverable for the CAMP plan: Glenn's "CAMP in 90 days: integration and demonstration plan" (draft for discussion, read live for this plan's review, §12), which names Keyring's workstream as "Clear screens for connecting, approving, reviewing and revoking", together with the safety settings screen, the action approval screen, and the one screen showing a web space grant beside context grants. It owns two subtask plans and maps every CAMP requirement Keyring meets to a step in them. It adds four steps of its own: two journey runs (§7.1, §7.2), Keyring's part of the replication guide and onboarding kit (§7.3) and Keyring's tests in the CAMP combined regression suite (§7.4); it adds no screen, no product code and no upstream ask.

The subtask plans, called **access plan** and **web space plan** in tables:

1. [`agent_access_subtask.md`](./camp-keyring-plan/agent_access_subtask.md): approvals (including an action as a one-use grant), the grant layer every grant type shares (the grant record, the one "Who can read it" screen, the approve sheet, the revoke outcomes), safety settings, activity, revoke, guided start, recovery, the extension points and the extension contracts X-1 to X-4.
2. [`web_space_subtask.md`](./camp-keyring-plan/web_space_subtask.md): the person's web space: folder and file grants issued and revoked by the VTA, the host contract, sub-agents, export and import.

Step ids in this plan are the subtask plans' own and are stable (agent_access_subtask §7.0, "Step ids are stable").

**Not in this plan:**

- Tools adding notes to a profile under a write grant, which the person confirms or rejects (VTI-Q60): access plan steps 7.20 and 7.20a.
- Copying a draft from the web space into a group room: web space plan step 7.6.
- The key view (which keys the VTA holds and who uses each): access plan step 7.11.
- The extension contract stubs X-1 to X-4 (VTI-Q61, VTI-Q62, VTI-Q63, VTI-Q65): access plan step 7.21.
- A coding-tool HCP client from the agent-connect work in place of the research assistant page at CAMP step 7; it can be swapped into the walk if Glenn asks.

Unscheduled; all are written up in the [Appendix](#appendix--not-in-this-plan) and in the subtask plans' appendices.

### 1.1 User stories

User stories: not applicable, because this plan adds no user-facing flow; the stories are in the subtask plans' §1.1 and each CAMP step is traced to their flows and steps in §3 here. Its one step that is not a run, 7.3, writes documents (a guide, a quick-start, a short video and privacy information), not a screen or a flow; its reader is proved by the cold read in its acceptance.

### 1.2 Non-goals and non-claims

- **Not Keyring's in the CAMP plan:** model selection and the comparison run (CAMP step 4: the community's AI service); the data room (step 5: `openvtc-rooms-plan.md`); credentials that show whom an agent acts for and refusing an agent without one (step 7, CAMP's "Agent authority" row: the VTI team's); checks on each agent action and their receipts by a third-party product (steps 3, 6 and 7, CAMP's action-limits measure); the community's own security controls; the shared test environment; the Python library for Trust Tasks; user research and community surveys.
- **Not claimed:** that running work stops on revoke; that a tool honours a setting it is only asked to follow; that a downloaded file or a disclosed copy is recalled; that the web space host cannot read the files.
- **No CAMP dates or sizes.** The CAMP plan's stages and their timing are its owners'. This plan orders work by what each step builds on and has one release gate (§8.4).
- The sheet's rows are traced in [`fpc-keyring-plan.md`](./fpc-keyring-plan.md), not here, and that plan is not scheduled inside CAMP's work (this plan's §7.0). The CAMP plan does not mention contacts, so the sheet plan's contact search and contact notes stay there; its web space files step stays there too unless the open decision on how the draft reaches the Collection chooses (B) (this plan's §5).

### 1.3 Baseline

This plan was written on tessero-keyring's plans branch at `3d50b1324`. The subtask plans measured Keyring on Tessero's branch, `origin/release/tessero` at `2ef03218b` (agent_access_subtask §1.3, web_space_subtask §1.3). Both commits are in `tessero-pbc/tessero-keyring`, not in this repository. The CAMP plan was read live from its shared document for the review in this plan's §12; it is a draft for discussion, and a later draft is re-read against §3 here.

The step ids, flows and upstream asks this plan cites were checked against the subtask plans as reviewed in their companions (listed in each subtask plan's own reviews section), not only as at `3d50b1324`; their step ids are stable (each plan's §7.0), so a later revision appends steps rather than renumbering them.

### 1.4 Words

- **VTA**, **VTC**, **HCP client**, **agent host**, **group**, **enforcement extension**: as in agent_access_subtask §1.4.
- **Web space**, **host**, **folder**, **grantee**: as in web_space_subtask §1.4.
- **The community's AI service**: the front end through which the person in the CAMP story uses AI. CAMP names a specific product; this plan does not, and our demo page stands in for it (agent_access_subtask §3.8).
- **A third-party action checker**: the product CAMP names for checking agent actions against the person's limits. This plan does not name it; it may connect only at the extension points (agent_access_subtask §3.9).

## 2. Current state

What exists at the baseline, from the subtask plans' §2: the HCP approve screen, revoke and the audit read, behind developer switches that are off by default; agent pairing (agent-connect); community sign-in through a VTC; the "Who can read it" section of the profile; device linking and "Lost a phone?". Nothing exists for a web space. Neither subtask plan has started building.

## 3. Design

### 3.1 Stakeholders

| Stakeholder | What they need | Deliverable | Subtask plan and steps | How we know it works |
|---|---|---|---|---|
| Glenn, maintainer of the VTA and the VTC, and author of the CAMP plan | Keyring screens for connecting, approving, reviewing and revoking, all enforced by his VTA; the action approval screen; one screen with a web space grant beside context grants; every gap recorded as an ask with a fallback, and no change to the VTI stack | The Keyring workstream of the CAMP plan; the asks of §10 | access plan 7.1 to 7.5, 7.19; web space plan 7.2, 7.3; asks in each plan's §10 | the access plan's "connect journey" and the web space plan's "PWS journey" against the lab VTA at its pin |
| The Pro-Human AI effort | The CAMP pillars shown with the person in control, and claims no screen overstates | The CAMP walk (§7.1), the differences summary (§3.3) | the steps of both plans that the walk uses; this plan's 7.1 | the CAMP walk, three passes in a row |
| A person using Keyring | Approve with a purpose and a time, set simple limits from examples, see what was read, revoke and be told what that does and does not stop; grant a folder of their web space; a guided start; keep control after losing a phone | The screens of both subtask plans | access plan 7.3, 7.4, 7.7, 7.8, 7.10, 7.19; web space plan 7.3, 7.4, 7.8; recovery access plan 7.14 | the subtask journeys; the user-session fixes (access plan 7.17) |
| An agent host or tool author | A contract to build against: the HCP client requests, the one-scan start, the revocation notice, directives; the web space host contract | The extension points; our demo client as the reference client | access plan 7.5, 7.9, extension point 3.9.1 (agent_access_subtask §3.9); web space plan 7.2 (web_space_subtask §3.6) | the demo client and the fixture host's suites; the second client in access plan 7.13 |
| A web space host implementer, and the PWS draft's editors | The host contract and the mapping onto the W3C CCG Portable Web Spaces draft | web_space_subtask §3.6 | web space plan 7.2, 7.5 | the journey against the reference host (web space plan 7.5) |
| A community running a VTC | Members sign in at the demo page through the community, as today | Sign-in through a VTC | access plan 7.6 | `e2e/run-signin-member.mjs` and the access plan's whole journey (7.13) |
| Enforcement and extension collaborators | Somewhere concrete to connect, ending at the VTA or a VTC, with nothing on any step's path | Extension points and contracts X-1 to X-4 (agent_access_subtask §3.9) | none (the contract stubs are not in this plan; they are in the Appendix) | the contracts as written; nothing is built |
| The reviewers of the demonstration: user sessions, the security review, the HCP review, a second team repeating the setup | Reproducible runs, the CAMP edge-case tests, fixes from sessions and from the review, a signed export another host can import | The CAMP walk records; §8 mapping; the fixes | access plan 7.12, 7.13, 7.17, 7.18; web space plan 7.5, 7.7; this plan's 7.1, 7.2, and 7.3 (Keyring's part of the replication guide and onboarding kit) | runs recorded in dated companions; the edge-case tests of §8.2; the cold read of the guide (7.3) |

### 3.2 The CAMP steps

By the CAMP plan's numbering in "What people will see". The ninth item there is the web space track that runs beside the eight steps, which run without it.

| CAMP step | What Keyring does | Subtask steps, flows | What Keyring does not do, and why |
|---|---|---|---|
| 1 Sign in | The person signs in at the client through a community's VTC, as Keyring signs members in to a community website today | access plan 7.6, Flow F; extension point 3.9.7 | Signing in at the community's AI service itself is that service's work; we show it with our demo page and the lab VTC |
| 2 Request context | A request with a declared purpose and time is shown: who, what for, what, how long | access plan 7.5, 7.3, Flow A | — |
| 3 Approve access, and set safety preferences | Approve or decline; the VTA releases only what is granted; on a tool's first approval, "Set what tools may do" leads to simple limits from three examples, each labelled by who enforces it | access plan 7.3, 7.7 and 7.10, Flows A and C | Enforcement of preferences by a third-party action checker is not taken: settings a tool is only asked to follow say "asked, not enforced" |
| 4 Model selection | Nothing on the phone; our demo page can re-run on a second provider | access plan 7.16 | The community's AI service's step |
| 5 Secure collaboration | Nothing in these plans | — | The data room is `openvtc-rooms-plan.md`'s |
| 6 Action verification | An action is approved once on its own screen: what it will do, to whom, what it sends, when | access plan 7.2, 7.3, Flow B | The hold at an outside checker is not taken; the approval is a one-use HCP grant at the VTA, pending CAMP's agreement (Overview, open decisions) |
| 7 Application switch | A second client over the same context is listed apart, bound by the same directive and revoked on its own; a second grantee opens the same folder, which holds the draft and its attachments | access plan 7.9, 7.13; web space plan 7.5 | Denying unverified agents is VTI's agent authority; showing a verification state is the proposed contract X-4 |
| 8 Revoke access | The next request is refused, tokens stop at once, the VTA logs it within 60 seconds, the tool is told, sub-agents are swept, "incomplete" is shown while any remain; Activity shows what was read, with the log check and sub-agent lineage, and web space events | access plan 7.4, 7.8 and 7.22, Flows D, E and L; web space plan 7.4, 7.8, Flows D and H | Running work is not guaranteed to stop; receipts of actions outside the VTA are the proposed contract X-2 |
| 9 Web space track | A folder (a Collection) is granted for a time and revoked on the same "Who can read it" screen; the host refuses the grantee and its sub-agents after revoke | web space plan 7.2, 7.3, 7.4, 7.5 | Provisioning the host and its Space is the VTA's (VTI-Q59); encryption against the host is not taken |

Beyond the steps, the CAMP plan's other asks of Keyring:

| CAMP item | Where it is met |
|---|---|
| Deliverable "a tested way to leave": a second team exports the Space as a signed archive and imports it on its own host | web space plan 7.7 (the VTA signs; an archive made with the host's own tooling imports as unsigned) |
| Deliverables "replication guide for independent technical teams" and "a validated onboarding toolkit for individual users and host organizations"; measure "Repeatable" | this plan's 7.3: Keyring's section of the guide, a quick-start, a short video and plain-language privacy information; the host organisations' own guide and the support process are theirs |
| Onboarding for a person 1 (install, create or join a VTA) | existing screens, no change |
| Onboarding 2 to 4 (what it protects; a first low-risk request; simple limits from examples) | access plan 7.10, Flow H |
| Onboarding 5 (practise revoking and recovering a lost phone) | practising revoke: access plan 7.10; recovery with no second device: access plan 7.14 |
| "Keyring holds the keys for the person's device" | a recorded decision of the access plan (a statement, not a screen the CAMP plan asks for); the key view is not in this plan (Appendix) |
| Ease of use and understanding (sessions) | fixes from observed use, access plan 7.17 |
| Security: no unresolved critical or high findings | fixes from the security review, access plan 7.18 |

### 3.3 Where this differs from CAMP

Summary only; the authoritative lists, with how each difference could be addressed, are agent_access_subtask §1.2.1 and web_space_subtask §1.2.1.

- **No hard stop:** revoke refuses the next request and tells the tool; running work is not guaranteed to stop (both plans).
- **An action is a one-use HCP grant**, not an "approve an outside action" Trust Task (access plan).
- **Steps that need a third-party product are not taken**; the extension contracts X-1 to X-4 are where such a product would connect (both plans).
- **Revoke is one tap from the list, then a confirmation** (the access plan's 7.24).
- **The guided start practises revoking, not recovering a lost phone** (access plan).
- **No encryption against the web space host**, and **the capability format and the host's status check are ours** (web space plan).

### 3.4 Traceability

Status: **covered** (a step with acceptance meets it), **partly** (met with a stated limit), **not Keyring's** (owner named), **extension** (only through an extension point or contract).

| CAMP requirement (section) | Subtask step | Status |
|---|---|---|
| Step 1, sign in with Keyring ("What people will see") | access plan 7.6 | partly: through our demo page and the lab VTC |
| Step 2, request with purpose and time | access plan 7.3, 7.5 | covered |
| Step 3, approve; only the requested records released | access plan 7.3 | covered |
| Step 3, safety preferences enforced by a third-party checker | access plan 7.7 | partly: VTA-enforced settings covered; the rest extension (X-1) |
| Step 4, model selection | access plan 7.16 (our page only) | requested of the community's AI service; shown on our page, which stands in for it (access plan 7.16) |
| Step 5, data room | `openvtc-rooms-plan.md` | not Keyring's (in these plans) |
| Step 6, action held for the person's confirmation; "what will be sent, to whom, and why" (story) | access plan 7.2, 7.3 | partly: shown and approved at the VTA; the outside hold is not taken |
| Step 7, a different tool resumes with the same context and limits | access plan 7.9, 7.13 | covered on our stack |
| Step 7, the draft and its attachments included (story) | web space plan 7.5 (the draft and its attachments are files in the shared folder) | covered by the folder |
| Step 7, unverified agents denied | — (contract X-4, agent_access_subtask §3.9) | not Keyring's; extension (X-4) |
| Step 8, running work stops | — | not Keyring's: not claimed (§3.3) |
| Step 8, future requests blocked, including sub-agents | access plan 7.4, 7.22 (a revoked agent stays refused when it connects again); web space plan 7.3 (a revoked grantee stays refused, frame A1r), 7.4 | covered |
| Step 8, audit trail with who, which agent, when | access plan 7.8; web space plan 7.8 | partly: VTA and HCP logs; action receipts extension (X-2) |
| Track: one Collection for a time, ending with the approval | web space plan 7.2, 7.3 | covered on the fixture host; partly against the reference host (VTI-Q64) |
| Track: a second tool opens the same Collection | web space plan 7.5 | covered |
| Track: host refuses the grantee and its sub-agents after revoke | web space plan 7.4, 7.5 | covered |
| Deliverable: signed export and import on another host | web space plan 7.7 | covered |
| Design rule: fail closed, including an approval that times out | access plan 7.3; web space plan 7.2 | covered |
| Design rule: verifiable receipts of significant agent operations | access plan 7.8 (log check) | partly; extension (X-2) |
| Design rule: context in the person's VTA and the storage it provisions | both plans (agent_access_subtask §1.5) | covered |
| Design rule: modular, any front end or storage interchangeable | extension points (agent_access_subtask §3.9, web_space_subtask §3.9) | covered as contracts |
| Workstream "Safety settings": one screen, shown at connect, from examples, the same in every tool | access plan 7.7, 7.10 | partly: shown at the first approval, from examples, the same for every tool through directives; enforcement by a third party extension (X-1) |
| Needs-first: an approval screen for agent actions | access plan 7.2, 7.3 | covered as reshaped (§3.3) |
| Needs-first: one screen with a Collection grant beside memory grants | access plan 7.19; web space plan 7.3 | covered |
| To agree: how the purpose of each access is recorded | web space plan 7.2, 7.8 (purpose in the capability and the audit event) | covered as an assumption of that plan |
| To agree: how a context record points to a stored file | web_space_subtask §3.6, "A file pointer" | covered as an assumption of that plan |
| Shared tests: edge cases; authorize, revoke, reconstruct | §8.2 | covered or stated as not claimed |
| Measure: all eight steps live, three times in a row | this plan's 7.1 | partly: the steps Keyring serves, on our stack |
| Measure: choice of tool and provider | access plan 7.13, 7.16 | partly: the tool choice by 7.13; the provider choice at our page by 7.16 |
| Measure: action limits held every time | — | not Keyring's; extension |
| Measure: agent authority | — | not Keyring's |
| Measure: ease of use, understanding | access plan 7.17 | partly: Keyring fixes from sessions it does not run |
| Measure: security | access plan 7.18 | covered for Keyring's findings |
| Measure: a second team repeats the setup from the published guide | this plan's 7.3 | partly: Keyring's part of the guide, proved by a cold read; the second team's run is CAMP's |
| Deliverable: a validated onboarding toolkit (quick-start guide, short video, a guide for host organisations (paraphrased), support process, privacy information) | access plan 7.10 (in-app); this plan's 7.3 (Keyring's quick-start, video and privacy information) | partly: the host organisations' own guide and the support process are theirs |
| Encryption when the person chooses it | — | extension (a host on the PWS draft's encrypted profile, web space plan extension point 3.9.1) |
| To agree: how Keyring shows access to a folder as a separate choice from an HCP grant | web space plan 7.3 (its own row on "Who can read it", approved on its own) | covered |
| Measure: community demand | — | not Keyring's: the community's and the CAMP plan's |
| Ask: Keyring confirms its license and its approval screens | the license is the repository's Apache License 2.0 (`LICENSE`); the approval screens are access plan 7.3 and 7.2 | covered |
| Revoke "with a single tap" (story) | access plan Flow D; 7.24 (one tap from the list row) | covered |
| Shared tests: Keyring's tests in the combined regression suite | this plan's 7.4 | covered |

### 3.5 Extension points and contracts

By reference: agent_access_subtask §3.9 (points 3.9.1 to 3.9.7 and the contracts X-1 to X-4) and web_space_subtask §3.9. Every point ends at the VTA or a VTC; none reaches Keyring; with nothing connected everything works. This plan adds none.

## 4. Constraints (cited)

The CAMP plan, "What people will see": the eight steps and the web space track, quoted in §3.2 by paraphrase. HCP and the PWS draft are cited in the subtask plans' §4 at their pins; this plan cites them only through those sections.

## 5. Decisions and rejected alternatives

1. **Two top-level plans, one per stakeholder set** (Decisions made). Rejected: one plan for both, which hides which steps CAMP needs; and a separate subtask set per stakeholder, which would duplicate the grant layer.
2. **The action approval as a one-use HCP grant** (open decision). Pros: works with any HCP client and needs no new message; the screen carries what CAMP asks to show. Cons: it reshapes CAMP's step and needs Glenn's agreement. Recommendation: keep it; an "approve an outside action" Trust Task can later feed the same screen through extension point 3.9.3 of agent_access_subtask §3.9.
3. **The second tool for step 7** (open decision). Pros of our own second page, a research assistant with its own job and look over the same notes, so that step 7 shows the context moving to a different app (Brendan and Alberto, 2026-12-22): ours, already in the access plan's whole journey (7.13). Pros of a coding-tool client: closer to CAMP's story. Cons: it is outside these plans. Recommendation: the demo page; the coding-tool client, which is not in this plan, can replace the second page in the walk if Glenn asks for it, recorded in a dated companion when run.
4. **Rejected: releases mapped to CAMP's stage gates.** The stages are CAMP's to schedule; this plan has one release gate and says what a reviewer can try as each flow is built (§7.0).
5. **How the draft reaches the web space Collection** (open decision). Recommendation (A): the host seeds it or the demo page places it, so the web space track, which the CAMP plan calls a supporting track, can slip without blocking the eight steps and nothing in CAMP depends on a sheet plan step. Option (B): the phone puts it there; then only "add a file" moves out of the sheet plan's web space files step (fpc-keyring-plan 7.3) into a new small step of the web space plan, and the sheet plan keeps search, delete and deleting the space. Pros of (A): no new step; the eight steps stand alone. Cons of (A): the draft does not come from the person's phone. Pros of (B): closer to the story. Cons of (B): a new step and a dependency on the host's write route. **Assumption:** (A) until Glenn and the host team decide; fallback if (B) is chosen: the new web space plan step, with its own fallback of the demo page placing the file.

## 6. UX: screens, states, copy, accessibility

Not applicable, because every screen is in the subtask plans' §6; this plan adds no screen.

### 6.1 Flow walkthroughs

Flow walkthroughs: not applicable, because the flows are in the subtask plans' §6.1, traced to CAMP steps in §3.2 here.

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase. Agree the contract between them first. Where the logic or a backend is not ready, use a simple stand-in, where practical and not onerous, and say so on screen; don't spend time on elaborate stand-ins. Order the steps so that a person can try each flow, as far as it is built, as early as possible. Each step states what a person can newly see or do when it merges, or "nothing visible" with the reason.

The plans drive straight to completion, with no intermediate releases. There is one release gate at the end (this plan's §8.4); before it, each flow is tried as it becomes usable, on an emulator, a simulator or a real device, and nothing waits for a tryout. The accepted trade-off is that there is no guaranteed releasable stopping point before the gate. The First Person Cooperative's capabilities sheet is planned in [`fpc-keyring-plan.md`](./fpc-keyring-plan.md) and is not scheduled here: its timing is agreed separately with the sheet's owners, the CAMP demonstration comes first, and individual sheet items can be pulled earlier by agreement, in the order that plan gives. No CAMP step depends on a sheet plan step; the sheet plan builds on these steps, never the reverse.

**What a person can try first.** The access plan's approve, "Who can read it" and revoke, and the web space plan's share of a folder, are the first flows; each subtask plan's §7.0 gives its phases and what each one lets a person try. The web space export and import (web space plan 7.7) needs only its plan's 7.2 and can be tried beside them. This plan's own steps are the walks across both plans and what is written and packaged from them.

What the plans need from the VTA, the VTC, the agent memory harness and Trust Tasks, and what happens if a piece is late, is §10.1 and §10.2; the backend teams own those changes and nothing in this order waits on a pull request from us.

**What some steps serve**, beyond the core flows. Each is requested by the CAMP plan, the capabilities sheet or both.

| Step | Serves | What it gives a person |
|---|---|---|
| web space plan 7.7 signed export and import | CAMP: the deliverable "a tested way to leave" | take your web space to another host, checked on arrival |
| access plan 7.14 recovery after the only phone is lost | CAMP: onboarding step 5; the sheet's recovery row (15) | keep control of your VTA after losing your phone |
| access plan 7.17 fixes from observed use, gathered at tryouts and the UAT | CAMP: the ease-of-use and understanding measures | screens fixed where people stumbled |
| access plan 7.18 fixes from the security review: security-boundary PRs read by a person, and security reads of the built product | CAMP: the security measure | critical and high findings fixed before release; lower security-boundary defects fixed or accepted in writing by a maintainer |
| access plan 7.16 second model provider at our page | CAMP: step 4 and the choice measure, shown on our page (step 4 is not Keyring's) | the same permission works with a second AI provider |
| access plan 7.15 closed-app alert | the sheet's notifications row (13) | a request reaches you even when the app is closed |
| this plan's 7.3 Keyring's part of the replication guide and onboarding kit | CAMP: the replication guide and onboarding toolkit deliverables, and the "Repeatable" measure | a guide, a quick-start and a short video to set up and use Keyring without help |

| Lane | Owner | Steps |
|---|---|---|
| Access plan (Keyring app, demo client, test) | Keyring app team | its §7.0 stack |
| Web space plan (Keyring app, fixtures, test) | Keyring app team | its §7.0 stack |
| CAMP walk and shared tests | Test lane | 7.1, 7.2, 7.4 |
| Guide and kit | Keyring maintainers | 7.3 |
| VTI upstream and the PWS draft's editors | VTI team; the PWS draft's editors (asks only, §10) | none |

<!-- plan-graph:diagram camp: generated by scripts/plans/graph/plan-graph.ts write; do not edit -->
```mermaid
flowchart LR
    camp_7_1["7.1 The CAMP walk on our stack"]
    access_7_6["access plan 7.6"]
    access_7_7["access plan 7.7"]
    access_7_9["access plan 7.9"]
    access_7_10["access plan 7.10"]
    access_7_13["access plan 7.13"]
    pws_7_4["web space plan 7.4"]
    pws_7_5["web space plan 7.5"]
    pws_7_8["web space plan 7.8"]
    camp_7_2["7.2 The CAMP walk with the additions"]
    access_7_14["access plan 7.14"]
    access_7_16["access plan 7.16"]
    pws_7_7["web space plan 7.7"]
    camp_7_3["7.3 Keyring's part of the replication guide and onboarding kit"]
    camp_7_4["7.4 Keyring's tests in the CAMP combined regression suite"]
    access_7_6 --> camp_7_1
    access_7_7 --> camp_7_1
    access_7_9 --> camp_7_1
    access_7_10 --> camp_7_1
    access_7_13 --> camp_7_1
    pws_7_4 --> camp_7_1
    pws_7_5 --> camp_7_1
    pws_7_8 --> camp_7_1
    camp_7_1 --> camp_7_2
    access_7_14 --> camp_7_2
    access_7_16 --> camp_7_2
    pws_7_7 --> camp_7_2
    camp_7_1 --> camp_7_3
    camp_7_1 --> camp_7_4
    linkStyle 4,8 stroke-width:4px
```

Longest chain of PRs in which each can start only after the one before (9 PRs, thick above; counted in PRs, not effort): access plan 7.1 → access plan 7.7 settings → access plan 7.7 limits → access plan 7.10 pages → access plan 7.10 practice → access plan 7.13 journey → access plan 7.13 second → 7.1 → 7.2.
<!-- /plan-graph:diagram -->

The boxes are the subtask plans' steps that this plan's own steps build on, and this plan's own steps; each subtask plan's diagram gives the order among its steps. 7.3, the guide and kit, is written from the walk records of 7.1 and checked against the build of 7.2's walk; 7.4 packages the walk's and the edge cases' tests once 7.1 has run.

**Can start after** is what must be done to start a step, and it is authoritative: "contract" means only that step's small contract PR (a type, a message or a fixture schema), and "merges after" gives the rest of the merge order. The graph is checked against this column.

The rows below are this plan's own steps; each subtask plan's steps are stacks of their own (its §7.0).

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 4 | 7.1 | none (a run) | agent_access_subtask steps 7.6, 7.7, 7.9, 7.10 and 7.13; web_space_subtask steps 7.4, 7.5 and 7.8 |
| 2 of 4 | 7.2 | none (a run) | PR 1; agent_access_subtask steps 7.14 and 7.16; web_space_subtask step 7.7 |
| 3 of 4 | 7.3 | feat/delegated-agent-access | PR 1; merges after PR 2 |
| 4 of 4 | 7.4 | feat/delegated-agent-access | PR 1 |

**Building in parallel.** The order within and across these plans is also written as graphs that a script reads: [this plan](./camp-keyring-plan.graph.json), [the access plan](./camp-keyring-plan/agent_access_subtask.graph.json) and [the web space plan](./camp-keyring-plan/web_space_subtask.graph.json) (rules in [`CLAUDE.md`](./CLAUDE.md), "Building in parallel"). The diagrams of the three plans are generated from them. Four small contract PRs let a step start before the code it will use has merged, each only where the step builds on the contract alone:

| Contract | Merges as part of | Lets this start early |
|---|---|---|
| grant record type | access plan 7.19 | the revoke step (7.4), which changes entries of that type, and the 7.19 screen |
| action request shape | access plan 7.2 | the approve rows (7.3), which render that shape |
| Activity row shape | access plan 7.8 | web space events in Activity (web space plan 7.8), which supplies rows of that shape |
| web space task messages and fixture schema | web space plan 7.2 | the web space screens (web space plan 7.3) and export and import (web space plan 7.7), written against fake ports |

**Assumption:** those four contracts are stable enough to build against once merged; fallback: a step waits for the whole step it uses (its "merges after"). Any maintainer may take any ready step, the one that lets a person try a flow soonest first.

**Tryouts, freeze and release gate.** Each flow is tried without blocking as it becomes usable; development ends with a freeze, after which only fixes land; the release candidate then goes through the one release gate. Details in §8.4.

**Joint runs and swaps.** The CAMP walk in a shared test environment run by the CAMP plan, when one exists, is a joint run (§8.4). Step 7 with a coding-tool HCP client from the agent-connect work in place of the research assistant page is not in this plan (§1); it is recorded in a dated companion if run.

### 7.1 The CAMP walk on our stack

**Owner:** Test lane

**Visible:** nothing visible as new screens, because it builds nothing; a person watching the run sees the CAMP steps Keyring serves, in order, on one phone.

Builds nothing. Runs, in one session against one lab VTA with one phone, the CAMP steps Keyring serves in CAMP order: sign in through the lab VTC (step 1); the demo page asks for context with a purpose and a time (step 2); approve, then "Set what tools may do" and one simple-limits example (step 3); approve a folder grant of the web space (track); approve a one-use action (step 6); a research assistant page instance and a second grantee use the same context and folder under the same directive (step 7); revoke the first client and the first grantee (step 8). Acceptance: the first client's and the first grantee's next requests are refused; a sub-agent of each is swept; the second client and the second grantee keep working; Activity shows the context reads with sub-agent lineage and the web space approvals and revokes, and its log check passes; three passes in a row, recorded in a dated companion of this plan with the build, the VTA version, the host and its commit, and logs. The record names the CAMP steps the walk does not show (4, 5, and the agent authority part of 7) and their owners.

**Fallback:** if the reference host cannot be run, the web space part uses web space plan 7.5's fallback (our fixture host on a separate machine), recorded as a fixture run, not as interoperability.

### 7.2 The CAMP walk with the additions

**Owner:** Test lane

**Visible:** nothing visible as new screens, because it builds nothing; the run shows the second provider, the export and import and the recovery inside the walk.

Builds nothing. The walk of 7.1 on emulators and simulators or real devices, with: the demo page re-running a task on a second model provider (access plan 7.16); the person's web space exported with the VTA's signature and imported into a fresh host (web space plan 7.7); and recovery after the only phone is lost, run as its subtask step allows (access plan 7.14). Acceptance: three passes in a row recorded in a dated companion, with the same contents as 7.1's record, and the import's hash comparison. The same walk runs on physical phones at the release gate (§8.4).

### 7.3 Keyring's part of the replication guide and onboarding kit

**Owner:** Keyring maintainers

**Visible:** a person outside the team can set up Keyring and run its part of the walk from the guide, the quick-start and the video.

**Source:** CAMP, requested: the deliverables "An open-source integration codebase (the connectors between the components) and replication guide for independent technical teams" and "A validated onboarding toolkit for individual users and host organizations", whose kit "will include a quick-start guide, a short video, …, a support process and plain-language privacy information"; and the measure "Repeatable": "A second team completes the setup using only the published guide". Quoted from the CAMP plan as read live for this plan's review (§12).

Writes Keyring's part of both, from the walk records of 7.1 and 7.2, in three pieces:

1. **The Keyring section of the replication guide**, for a technical team: which Keyring build to install; how to point it at a lab stack at the openvti-starter pins (the VTA, the VTC, the mediator and the demo page); creating or joining a VTA; and the CAMP walk's Keyring steps (§7.1) with the screen expected at each step and what to check in the VTA's audit log.
2. **The Keyring part of the onboarding kit**, for a person: a quick-start following the CAMP plan's five onboarding steps for a person as Keyring meets them (install and create or join a VTA; what it protects and what it does not, in the guided start's words, access plan 7.10; a first low-risk request; simple limits from examples; practising revoke, and recovering a lost phone as access plan 7.14 ships it), and a short screen recording of the Keyring part of the walk.
3. **Plain-language privacy information for Keyring:** what Keyring keeps on the phone, what it sends and to whom (Trust Tasks to the person's own VTA, and a member sign-in at a community's VTC), pointing to the app's privacy notice.

The host organisations' own guide and the support process are theirs, not Keyring's.

**Assumption:** Keyring's part is these three pieces, published with the code in this repository's `docs/` and linked from the CAMP replication guide wherever its owners publish it. Reason: the CAMP plan names the kit's contents and the guide's readers, not who writes which part, and Keyring's build and screens are ours to describe. Fallback: a one-page setup guide for Keyring (install, point at the lab stack, run the walk's Keyring steps, revoke), with the quick-start and the video left to the kit's owners; the cold read below then runs on the one page.

Acceptance: a person outside the Keyring maintainers, with a fresh phone or a freshly set-up emulator and a lab stack at the pins (on a fresh phone at the release gate, §8.4), follows only the Keyring section of the guide and completes the Keyring steps of the CAMP walk (§7.1) without help, recorded in a dated companion of this plan with the build, the pins, where they stopped and what changed in the guide in response; every screen the guide and the quick-start name exists in the release candidate with the words quoted (checked against the three locale files); the guide names no step that has not shipped, and says plainly what is not claimed (running work is not guaranteed to stop; a third party's checks on agent actions are not Keyring's); the video shows the release candidate and is pinned by its sha256; no test identity's personal data appears in the guide, the kit or the video. Test: the cold read; there is no CI test, because the step is a document.

### 7.4 Keyring's tests in the CAMP combined regression suite

**Owner:** Test lane

**Visible:** nothing visible, because it packages tests for the combined suite.

**Source:** CAMP, requested: the shared tests workstream, whose implementers' tests are gathered into one combined regression suite.

Packages the tests Keyring already has for its CAMP steps so the combined suite can run them: the edge-case tests mapped in §8.2 (each named with its file), and the checks of the CAMP walk (§7.1) that need no person, run against a lab stack at the openvti-starter pins. Each test is listed with the CAMP step it covers, the command that runs it and what a pass means; the list goes into Keyring's section of the replication guide (§7.3).

Acceptance: the suite's maintainers run Keyring's part from that list alone on the release candidate build and it passes; a failure names the CAMP step and the Keyring test.

**Assumption:** the CAMP plan's shared tests workstream assembles a combined suite that takes each implementer's tests as runnable commands. Reason: the CAMP plan names the suite and not its form. Fallback: Keyring publishes the same list and commands in its repository and guide, runs them on the release candidate itself, and records the run in a dated companion of this plan.

## 8. Testing

### 8.1 What proves the deliverable

The subtask plans' §8 prove each step. This plan adds the two walks (7.1, 7.2), run by hand on the lab stack (and repeated on physical phones at the release gate), each recorded in a dated companion of this plan, the cold read of the guide (7.3), recorded the same way, and Keyring's tests packaged for the CAMP combined regression suite (7.4). No CI gate runs them. Where people review and test, and the UAT, are in §8.4.

### 8.2 The CAMP shared-test edge cases

The CAMP plan's shared tests name edge cases, and its measures ask for authorize, revoke and reconstruct. Each maps to the subtask tests: agent_access_subtask §8.5 and web_space_subtask §8.4.

| CAMP edge case | Context grants | Web space grants |
|---|---|---|
| An approval that times out | access plan 7.3; frame B2; `approveFlow.test.ts` | frame A1x; `approveRows.test.tsx` |
| A revoke during an action | access plan 7.4 (during a pending request); running work not claimed | not claimed: a download in progress is the host's |
| Stopping sub-agents | access plan 7.4 sweep; their running work not claimed | web space plan 7.4 sweep; the sub-agent itself not claimed |
| A lost connection | access plan 7.3, 7.4; `approveFlow.test.ts`, `revoke.test.ts` | frames A1e, D2e, E1; `revoke.test.ts` |
| Authorize, revoke, reconstruct | access plan 7.13; reconstruct is Activity from the VTA and HCP logs (7.8) | web space plan 7.5's journey; Activity from the VTA audit log (7.8) |

### 8.3 Requested testing requirements

The CAMP plan's requirements are the edge cases above, Keyring's tests in its combined regression suite (7.4), and the measure "all eight steps completed live, three times in a row", met for Keyring's steps by 7.1. No other testing requirement was specified.

### 8.4 Human checkpoints and UAT

Where people review and test the deliverable, under the regime in [`../TESTING.md`](../TESTING.md), "The regime, and where people review and test". Agents review every PR; each subtask plan names the points a person adds, and this plan puts them in order.

**Plan sign-off.** Before either subtask plan's first step is built, this plan and both subtask plans (their stories, flows and mockups) are read by the maintainers and, where possible, one reader from outside the team; Glenn is asked to read §3 against the CAMP plan.

**Feature branches in the nightly run.** Before either subtask plan's first step is built, the Keyring maintainers add `feat/delegated-agent-access` and `feat/personal-web-space` to the nightly run beside `main` ([`../TESTING.md`](../TESTING.md), "Feature branches join the nightly"), and record the setup in a dated companion of this plan. Owner: Keyring maintainers. Until it is set up, the first tryout of each flow is the branch's first full integration run of it.

**Security-boundary PRs, read by a person.** The access plan's 7.1, 7.2, 7.3, 7.19, 7.4, 7.6, 7.7, 7.8, 7.22, 7.23 and 7.14 (agent_access_subtask §8.6); and the web space plan's 7.2, 7.3, 7.4, 7.7 and 7.9 (web_space_subtask §8.5). The security reads of the built product are the access plan's 7.18; they cover the web space grants too.

**Tryouts, non-blocking.** Each time a flow becomes usable, a maintainer or tester tries it on an emulator, a simulator or a real device, as the subtask plans name. No step waits for a tryout, and what it finds goes into ordinary fix PRs (access plan 7.17 and 7.18). Per-PR and nightly checks run throughout.

**The release gate, once, at the end.** One build of the frozen branches goes through it: the exit demonstration, the UAT, the person review of every product area, the real-device runs and the "fix before release" bar ([`../TESTING.md`](../TESTING.md), "How a plan ends"). Real devices are required only here.

**Exit demonstration, on real devices.** On one iOS and one Android phone, the subtask plans' exit demonstrations (agent_access_subtask §8.6, web_space_subtask §8.5), shown together in CAMP order:

- approve a context request with a purpose and a time, approve a one-use action, grant a folder on the same "Who can read it" screen, and revoke both, each next request refused (CAMP steps 2, 3, 6 and 8, and the track);
- the CAMP walk (7.1), run once by a person on the phones in addition to its three recorded passes on the lab stack;
- the CAMP walk with the additions (7.2), and the cold read of Keyring's guide (7.3) on a fresh phone.

**UAT.** This plan has no stories of its own (this plan's §1.1). Its UAT is the two subtask plans' UAT rows for every live story (agent_access_subtask §8.6, web_space_subtask §8.5), run together, followed by the CAMP walk with the additions (7.2) as a person would see it.

**How the deliverable ends.** Fixes from tryouts land through the access plan's 7.17 and 7.18. A critical or high security finding is always fixed before release, and a lower security-boundary defect is fixed before it or recorded as a risk a maintainer accepts in a dated companion (access plan 7.18). Development ends with a freeze, after which only fixes land in the two feature branches. The last stretch is kept for the release candidate and the demonstration. The CAMP plan's own stages and their timing remain its owners' (this plan's §1.2).

**Joint runs.** The web space against the reference host (web space plan 7.5). The CAMP walk with other implementers, in a shared test environment run by the CAMP plan when one exists (§7.0, "Could"): this plan's part is the walk of 7.1, run against their stack and recorded in a dated companion of this plan naming their commits.

### 8.5 Layered testing, review areas and setup

The regime is [`../TESTING.md`](../TESTING.md), "Layered testing for parallel agent builds". This plan's and the subtask plans' graphs give each PR its work type and review area. The human checkpoints of this plan's §8.4 stand; in addition a maintainer reads review packets by area, the batched decisions and the weekly sweep results. The review areas are asking and approving, "Who can read it", web space, Activity, getting started and recovery, the demo page, and journeys (runs across areas). **The release gate passes only when every area's review packet has been approved at the release-candidate commit**, besides the exit demonstration and UAT.

**Until S1 and S2 below are done, `SEC`, `FLOW` and `BACKEND` work keeps today's per-PR bar:** the tests a change needs are run before it merges, not left to a nightly that does not exist.

**Speed budgets.** The main flows are: opening a request to approve it, opening "Who can read it", confirming a revoke, opening Activity, and starting the app. **Assumption:** until the release gate measures them on a low-end Android phone, each flow's budget is relative: on the same emulator, no more than a fifth slower than the recent nightly median. Fallback: the figures are reported without a budget and a person judges them at the release gate.

**Screen strings.** Each subtask plan's copy is in its §6; the strings it adds are listed with their length limits and glossary terms (this plan's §1.4 and each subtask's) before the screens of a phase are built. **Assumption:** the list is generated from the new locale keys; fallback: a hand-kept table in the plan's folder.

**Setup before the build.** These are work items, not plan steps. None is built yet.

| Item | What | Owner | Done when | Needed by |
|---|---|---|---|---|
| S1 CI | enable the checks listed under "What CI runs" below | Keyring maintainers | a PR into a feature branch runs them | the first step |
| S2 Nightly | a nightly on both feature branches: Android emulator, iOS simulator on macOS, the lab stack and the two-device journeys | Keyring maintainers | two green runs in a row, including the lab stack and the two-device journeys | the first step |
| S3 Parallel slots | a clone or worktree per agent with its own ports, environment, lab stack and emulator | Test lane | several agents run emulator flows at once without collisions | the first step |
| S4 Emulator driver | build, launch, drive by testID, screenshot, attach the evidence to the PR | Test lane | evidence attached without a person | the first step |
| S5 Labels and log | work-type labels on PRs; the decision log | Keyring maintainers | both in use on a PR | the first step |
| S6 Screens and mocks | screenshot against mock, Android first | Test lane | it flags a planted difference and passes a correct screen | the first UI step |
| S7 Story tests | a scaffold that turns each story into a scenario with its mark | Test lane | the first flows' stories run as pending tests | the first flow |
| S8 Planning gate | the plan investigator's pass over the three CAMP plans; owner answers | Keyring maintainers | each graph's `gate` is `passed` | the first step |
| S9 Trial | non-CAMP work run through all of the above | Keyring maintainers | escapes, flaky runs and review effort measured | the first step |
| S10 Review packets | one packet per area, built by an agent | Test lane | a maintainer approves one at a commit | during the first phase |
| S11 Speed timing | timing marks, dropped-frame count, nightly trend | Keyring app team | the trend shows for the first flows | during the first phase |
| S12 Wording checks | length limits, longest-locale render, weekly copy sweep | Keyring app team | the check runs on a PR | during the first phase |
| S13 Security path rule | a PR that touches security code is `SEC` whatever its graph node says (`../TESTING.md`) | Test lane | such a PR is labelled `SEC` without a person | the first step |
| S14 Graph in CI | the plan-structure workflow also runs the graph checker and its tests, so a stale diagram or a graph that disagrees with its plan fails | Keyring maintainers | a PR that breaks a graph fails | the first step |
| S15 Handing out steps | a dispatcher that gives each ready graph node to one agent, records who holds it, and releases it when its PR merges or the agent stops | Test lane | two agents asking at once get different nodes, and an abandoned node is offered again | the first step |
| S16 Required branch checks | branch rules on the release branch and both feature branches require the step PR checks under "What CI runs" below, and signed, signed-off commits | Keyring maintainers | a PR with a failing check or an unsigned commit cannot be merged | the first step |
| S17 Cloud agent commits | a take-in step for work from a cloud agent session: a maintainer reads it, then commits it under their own name, sign-off and signature, with no tool attribution; the session never holds a maintainer's signing key | Keyring maintainers | a branch taken in from a cloud session passes the commit checks | the first cloud session |

**What CI runs.** The names are workflow or job names in `.github/workflows/`.

| When | Checks | Blocks a merge |
|---|---|---|
| Every step PR | DCO sign-off and commit signature; Workflow files; Lint+Format+Types; Testing (app tests); Framework tests; Type check (ratchet) | yes, as required checks |
| A PR that changes the files a check covers | Plan structure (with the graph checker, S14); Test builds (native); Framework VTI conformance; TSP reference | yes: a red run is not merged. These are not set as required checks, because a check that does not run would hold every other PR |
| Nightly, on both feature branches (S2) | Framework full suite; Android emulator; iOS simulator; the lab stack and the two-device journeys, with the lab builds they need | no: a failure is triaged the next working day |

Release, publish and deploy workflows are not part of this setup and stay as they are.

**Fallback, any item:** the step it serves is checked by hand as §8.4 says; no step and no gate depends on the harness.

## 9. Security, privacy, migration and rollout

By reference: agent_access_subtask §9 and web_space_subtask §9. This plan adds no code, data or rollout. The walk records hold build ids, versions and logs of test identities only; they carry no personal data.

## 10. Upstream asks and blocked on whom

Recorded in each subtask plan's upstream section, each registered in [`../VTI_UPSTREAM_FINDINGS.md`](../VTI_UPSTREAM_FINDINGS.md). Listed here by the CAMP step each one touches. Every backend function the plans rely on, asked or already served, is in this plan's §10.1. VTI asks go to Glenn; VTI-Q64 goes to the PWS draft's editors, and VTI-Q69, VTI-Q72 and VTI-Q73 to the agent memory harness maintainers.

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| A one-use grant term with a purpose and a short use-until (CAMP step 6) | VTI-Q57 | access plan 7.2 | the shortest temporary term; the recipient read from the purpose text |
| Does revoking an entry end the entries derived from it (step 8, sub-agents) | VTI-Q55 | access plan 7.4; web space plan 7.4 | the caller sweeps and shows "incomplete" |
| Does the deployed VTA serve directives, standing rules and the log check (steps 3 and 8) | VTI-Q58 | access plan 7.7, 7.8 | approval rules only; unchecked activity |
| The VTA issuing and revoking web space capabilities (track) | VTI-Q59 | web space plan 7.2 | the fixture VTA handler |
| The host checking a capability with its issuer on every request (track, step 8) | VTI-Q64 | web space plan 7.5 | revocations posted to the host; "within a minute" |
| Recovery with no second device (onboarding step 5) | VTI-Q56 | access plan 7.14 | remove-then-rotate from a second device |
| Lifting a revocation record from the person's Management Client (step 8: let a revoked tool back in under the same identity; VTI-Q70 from the web space plan is folded into it) | VTI-Q66 | access plan 7.22; web space plan 7.3 (informs) | Keyring offers no lift; the tool comes back under a new identity |
| A third-party page relying on the VTC's member sign-in (step 1) | VTI-Q67 | access plan 7.6 (the page's member line) | the page identifies the person by the VTA that answered its grant request |
| The VTA waking the phone for a pending consent request (the sheet's alert row) | VTI-Q68 | access plan 7.15 | the request shows when Keyring is next opened |
| `hcp connect` in the upstream agent memory harness (steps 2 and 8), to its maintainers | VTI-Q69 | nothing while the demo page's prerelease pin holds (access plan 7.5) | a small wrapper over `vta-hcp-client` |
| The harness client declaring `directives/2.0` (step 3), to its maintainers | VTI-Q72 | access plan 7.9 | the demo page applies reported directives; "asked, not enforced" |
| A sub-agent's narrower entry written through the harness (step 8), to its maintainers | VTI-Q73 | access plan 7.13 and this plan's 7.1 | a lab script writes the entry with the VTA's `acl` tasks |
| Approval-rule enforcement on in a deployed VTA (step 3) | VTI-Q74 | access plan 7.7 | the lab configuration turns it on; elsewhere "asked, not enforced" |
| The scope of the revocation record for a web space capability: the web space only, or every later entry for that tool (track, step 8) | VTI-Q71 | web space plan 7.3 (informs; its assumption AS-5) | the same refusal copy; the access plan's requests from that tool are refused too |

Beyond the asks: the CAMP step 6 reshape needs Glenn's agreement (Overview); the reference web space host is outside our control (web space plan 7.5).

### 10.1 Dependencies on the VTA, the VTC, the agent memory harness and Trust Tasks

The one place that says what Keyring's plans (this plan, its two subtask plans and [`fpc-keyring-plan.md`](./fpc-keyring-plan.md)) need from the backend, when, and what exists today. Each row is derived from each step's acceptance, the design and the upstream asks of the plan it is in, and was re-checked at upstream source.

**How to read it.**

- **Backend changes are dependencies, owned by the backend teams.** The plans and their order assume each owner delivers its rows. "Optional unblock" names where a pull request from us could help if a row is late; it is optional and appears nowhere else: in no step, stack table or order.
- **Every integration point ends at a VTA or a VTC** (agent_access_subtask §1.5, web_space_subtask §1.5); no row adds a channel into Keyring.
- **A fixture is not a backend change.** Where a row's fallback is "the fixture VTA handler", that is a test fixture of ours that stands in for the VTA in the lab (web_space_subtask §3.6); the real VTA is unchanged.
- **Exists today?** is stated against the **lab pin** (openvti-starter `pins.json` at its main `e44e37423`: VTA 0.100.0 and VTC 0.47.0, both at `OpenVTC/verifiable-trust-infrastructure` `0faeda7d9`; the starter's images are built with the VTA's `hcp` feature, without which no `hcp/*` task is served) and against **upstream main** (`61e6a2707` of the same repository, 145 commits later). Other sources, at their main: `trustoverip/dtgwg-vti-spec` `1719ed49e`, `loyalagents/hcp-spec` `269a4eec7` (Draft 3 tagged; Draft 4 on main, untagged), `OpenVTC/vta-agent-memory` `c51ae4e69` (release v0.8.4), `trustoverip/dtgwg-trust-tasks-tf` `72b57266c`, `w3c-ccg/portable-web-spaces-spec` `f5239966c`, the reference host `interop-alliance/web-spaces-server` `bdf48c80e` and its conformance suite at `e1c3972c1` (v0.40.1). "Lab pin" in a cell means present at both unless it says otherwise.
- **Needed by** is the first step that cannot ship as specified without the row. "Access plan" is agent_access_subtask, "web space plan" web_space_subtask, "sheet plan" fpc-keyring-plan.
- Every row that a backend owner must deliver and that is not served today cites its registered ask (`VTI-Qn` in [`../VTI_UPSTREAM_FINDINGS.md`](../VTI_UPSTREAM_FINDINGS.md)); the rows found without one by the audit in this plan's review (this plan's §12) are registered as VTI-Q67 to VTI-Q69 and VTI-Q72 to VTI-Q74.

#### The VTA

Owner of every row: the VTI team (the VTA).

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| A tool asks for context with a purpose and a time, and the person consents on the phone: `hcp/grants/request` 0.1 to 0.3, consent through `task-consent/request/0.1` with the HCP items as effects (`vta-hcp/src/request.rs`) | lab pin; the `hcp` build feature is on in the pin | access plan 7.1, 7.3, 7.5 | nothing: it exists | none |
| An action approved for one use, with its recipient as a field: a one-use grant term and a structured recipient | not yet: `grantType` is only `temporary` or `persistent` at the lab pin and at main, and in HCP Drafts 3 and 4 | access plan 7.2 | the shortest `temporary` term, "Within <n> minutes", the recipient read from the purpose text (VTI-Q57) | none: it needs the HCP editors first |
| Revoke refuses the tool's next request and tells it: `hcp/grants/revoke/0.1`, the notice `hcp/grants/revoked/0.1`, the audit event `revocation.notified` (`delivered` or `abandoned`) | lab pin | access plan 7.4 | nothing: it exists | none |
| Find and remove a revoked agent's sub-agents: `acl/list/0.4` with the `subtree` direction, `acl/revoke/0.3` (the task that writes a revocation record), `device/disable/0.1` (which writes none); each entry lists its `delegatedBy` (one level) | lab pin | access plan 7.4; web space plan 7.4 | nothing: it exists | none |
| Revoking an entry also ends the entries derived from it (a cascade) | not yet: revoke does not cascade at the lab pin or at main | informs access plan 7.4 | Keyring sweeps and shows "incomplete" for any that remain (VTI-Q55) | none: a specification question first |
| The person's safety settings: `hcp/directives/{set,list,remove}/0.1`, `hcp/rules/{set,list,remove}/0.1` | lab pin | access plan 7.7 | the screen shows the approval rules only (VTI-Q58, a runtime check) | none |
| "Ask me before my VTA does this": approval rules (`policy/*`, `consent/approver-{set,list}/1.0`) | lab pin; **enforcement is off until the VTA's `[policy] enforcement = true` is set** | access plan 7.7 | the lab stack's VTA configuration turns enforcement on; where a deployed VTA leaves it off, the row reads "asked, not enforced" (VTI-Q74) | a pull request to openvti-starter's lab configuration (ours) |
| Activity: `hcp/audit/read/0.1` with `context.read`, `grant.issued`, `grant.revoked`, `revocation.notified`; the log check `audit/verify/0.1`, which Keyring calls | lab pin; the VTA serves `audit/verify/0.1`; the repository's `trust-tasks/index.json` lists `openvtc/vtc/audit/verify/1.0` as a retired VTC REST task superseded by it (re-read at main `61e6a2707`) | access plan 7.8 | rows shown with "Not checked" (VTI-Q58) | none |
| A revoked agent stays refused: revocation records and the `subjectRevoked` refusal (sent as `permissionDenied` with `details.reason: "subjectRevoked"` until the task releases declare the code) | **upstream main only**, from `3f2a8411e`; not at the lab pin | access plan 7.22 (proven with a fake VTA); web space plan 7.2 (the fixture handler follows main) | on the lab pin the same agent enrols again (frame L1s) and 7.22 is proven with a fake VTA; the lab proof waits for the lab pin to pass `3f2a8411e` | none: the pin is advanced in openvti-starter (ours) |
| Lifting a revocation record from the person's Management Client: `acl/lift-revocation/0.1` | not yet at the VTA: the lift is the operator command `vta acl lift-revocation` at main; the task is registered in the Trust Tasks registry at `72b57266c` | nothing built; informs access plan 7.22 and web space plan 7.3 | Keyring offers no lift; the tool comes back under a new identity (VTI-Q66) | a pull request serving the registered task over the existing lift |
| The reach of a revocation record for a web space capability | upstream main only: the reach is set from the revoked entry's scopes and only widens | informs web space plan 7.2 | the fixture handler scopes it to the web space (AS-5, VTI-Q71) | none |
| Recovering management after the only phone is lost | not yet: `hcp/management-client/set` keeps several device keys (0.1 at the lab pin, 0.2 at main), which needs a second device | access plan 7.14 | remove-then-rotate from a second device; the only linked phone says it cannot be recovered yet (VTI-Q56). This fallback does not recover a lost only phone | none: a design first |
| Waking the phone for a pending consent request while the app is closed: the VTA rings the device once when a consent push is first queued, by `push/wake` to the gateway named in the phone's `device/set-wake` handle or else `messaging/wake/request/0.1` to its mediator (`docs/02-vta/task-consent.md`, "Waking the device"); `push/wake/0.2` and `device/set-wake/0.2` are draft in the registry | lab pin and main, documented, not run for an HCP grant's consent request. The gateway is not the gap: Keyring already registers with one (`app/src/push/pushGateway.ts`, `push/register/0.2`) and gives its VTA the handle, and this repository deploys one (`deploy/keyring-messaging/gateway`) | access plan 7.15 | the request shows when Keyring is next opened (Flow J's notifications-off path) (VTI-Q68) | none |
| Web space capabilities issued, listed, revoked and checked by the VTA, and the host's status (`pws/capabilities/*`, `pws/host/status`, draft names, web_space_subtask §3.6) | not yet: no web space or `pws/*` task at the lab pin or at main | web space plan 7.2; its 7.8 (audit events) | our fixture VTA handler in the lab (VTI-Q59) | a pull request proposing the task bundles from our fixture handler's schemas |
| The VTA provisions the Space at the host and names it in the person's DID document | not yet: DID documents are edited only whole (`webvh/dids/update`, `dids/update`); no service-entry task | web space plan 7.2 | the host's own tools create the Space; the VTA returns the endpoint in `pws/host/status` (AS-6, AS-7, VTI-Q59) | none |
| The person's files, export and import through the VTA: `pws/files/list`, `pws/export/request`, `pws/import/request`, a one-use download link; and for the sheet, `pws/files/put`, `pws/files/delete`, `pws/space/delete` | not yet | web space plan 7.7; sheet plan 7.3 (timed separately) | the fixture VTA handler in the lab; chunked reads over Trust Tasks (AS-10, AS-15); for the sheet, the host's own tools (VTI-Q59) | as for the capability row |

#### The VTC

Owner of every row: the VTI team (the VTC).

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| A member signs in through their community, the person's VTA signing: `auth/oob/*` with the VTC as relying party for its own member portal | lab pin | access plan 7.6 | nothing: it exists | none |
| A third-party page (our demo page) relies on that sign-in: the VTC's `GET /v1/member/me` answers the portal's own session (cookie or bearer); openvti-starter's `memberProof()` signs in by the older SIOP route, not `auth/oob` | not yet for a third party, at the lab pin or at main | access plan 7.6 | the page identifies the person by the VTA that answered its grant request (agent_access_subtask §3.8 fallback) (VTI-Q67) | none until the VTC team chooses a design |
| The lab VTC runs: `vtc-service` in openvti-starter's compose profile `vtc` (`WITH_VTC` or the tunnel mode); not started by default | lab pin | access plan 7.6 | nothing: the lab run starts the profile | none |

#### The agent memory harness

Owner of every row: the harness maintainers; for `vta-hcp-client`, the VTI team. Our demo page (access plan 7.5, 7.9, 7.16) is ours, in openvti-starter; it is built on these rows.

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| An HCP client that asks with a purpose and a time and reads under the grant (`hcp connect`) | not in the upstream harness (`c51ae4e69`, v0.8.4); in a fork's prerelease tags of the harness (v0.8.4-fork.14, which openvti-starter's `hcp-schools` pins), and as the crate `vta-hcp-client` in the VTI repository (0.2.0 at the lab pin, 0.6.0 at main) | access plan 7.5 | **Decided (Rev 1, §12):** the demo page pins the same prerelease `hcp-schools` pins, as the starter's own example does, so the first flows do not wait; the ask to land `hcp connect` in the upstream harness is VTI-Q69. Fallback if the pin cannot be used: a small command-line wrapper over `vta-hcp-client`, which is a Rust library with no binary today | a pull request rewiring the harness's HCP client on `vta-hcp-client` |
| The client is told of a revoke: `hcp/grants/revoked` verified, acknowledged and reported | in the prerelease and the crate | access plan 7.5 | the refusal of the next request is itself the notice | none |
| The client follows directives and refuses a use a `deny` covers, declaring `directives/2.0` | the prerelease withholds what `deny` and `ask-first` cover; the crate only reports directives; neither declares `directives/2.0` | access plan 7.9 | the demo page applies the directives the crate reports, without the declaration; the settings row stays "asked, not enforced" (VTI-Q72) | a pull request adding the declaration to the crate |
| Two clients under different names over one context | yes: a per-visit identity store, and `pair --name` | access plan 7.13 | nothing: it exists | none |
| A sub-agent: an agent gives a narrower entry to another agent | not in the harness or the crate | access plan 7.13 and this plan's 7.1 (the lab sweep) | a lab script acting as the agent writes the sub-agent's entry with the VTA's own `acl` tasks (VTI-Q73) | none |
| Pairing an agent with the person's VTA (`pair`) | upstream main (v0.8.4) | access plan 7.22 (Keyring maps the VTA's refusal; the harness need not) | nothing: it exists | none |

#### Trust Tasks

Owner: the Trust Tasks task force (`trustoverip/dtgwg-trust-tasks-tf`).

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| The framework (`SPEC.md` 1.0) and the registered tasks the plans send or receive: `task-consent/request/0.1`, `decision/0.2`, `auth/oob/*`, `audit/verify/0.1`, `acl/*`, `hcp/*`, `rooms/*` | at `72b57266c` | access plan 7.1 | nothing: it exists | none |
| The TypeScript library `@openvtc/trust-tasks` | Keyring's `packages/core` uses `^0.27.8`; upstream is at 0.31.32 | access plan 7.1 | nothing: Keyring sends the `hcp/*` and `acl/*` tasks these steps use as task URI strings (`VtaClient.ts`), not through the library's typed specs, and 0.27.x has no `hcp/` namespace and older `acl/list` and `acl/revoke` versions. Fallback: move to 0.31.x in the step that first needs the library's schema validation for these tasks | none |
| `acl/lift-revocation/0.1` | registered at `72b57266c`; not served by the VTA | informs access plan 7.22 | as the VTA's lift row (VTI-Q66) | none |
| Draft `pws/*` task specifications | not registered | web space plan 7.2 | the fixture handler's own drafts (VTI-Q59) | as the VTA's capability row |

#### The PWS draft and its reference host

Owner: the PWS draft's editors; the reference host's maintainers.

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| Spaces, Collections and zCaps over HTTP Signatures (Portable Web Spaces v0.5), and the reference host's routes for creating a Space, receiving a revocation, export and import | at `f5239966c` and `bdf48c80e` (0.48.0) | web space plan 7.5 | our fixture host on a separate machine, recorded as a fixture run | none |
| A host checks a capability with its issuer on every request | not yet: the profile "does not yet define a revocation operation" | web space plan 7.5 | revocations posted to the host; "within a minute" (VTI-Q64) | none |
| The DID service `type` for a web space | not yet: "not yet specified" | web space plan 7.2 | `PersonalWebSpace` is ours (AS-7) | none |
| Signed export provenance | at `f5239966c` | web space plan 7.7 | nothing: the VTA's own signature is in addition | none |

### 10.2 Needed in order of need

- **The first flows (connect, approve, see, revoke) need** what the VTA serves today for asking, consenting and revoking (grant request and consent, revoke and the notice, the entry listing for the sweep), the Trust Tasks registry and library, and an HCP client for the demo page (the pinned prerelease, decided; VTI-Q69 asks for it upstream). Late but covered: the one-use term (VTI-Q57), the cascade (VTI-Q55) and every web space task (VTI-Q59, through our fixture handler).
- **The settings, Activity, second-tool and sub-agent flows add** the settings and Activity tasks (present), approval rules with enforcement turned on, member sign-in at the lab VTC, a client applying directives, revocation records (at main only, so the lab proof waits for the lab pin to move), and the reference web space host. Late but covered: a third-party page relying on the VTC's sign-in (VTI-Q67), the `directives/2.0` declaration (VTI-Q72), a sub-agent written by the harness (VTI-Q73), enforcement in a deployed VTA (VTI-Q74), the host's status check (VTI-Q64).
- **Recovery and the closed-app alert add** recovery after losing the only phone (VTI-Q56) and the VTA's wake for a pending consent request (VTI-Q68; the gateway is ours and deployed); for both, the fallback ships but does not deliver the capability. Export and import are covered by the fixture handler (VTI-Q59); the sheet plan's file tasks are that plan's, timed separately.

## 11. Open questions

1. The three open decisions in the Overview.
2. Closed (Rev 1, §12): Keyring's part of the published setup guide and the onboarding kit is this plan's step 7.3, not a step of the access plan, because it is written from this plan's walks.

3. **Planning gate.** Not yet passed: the investigator's pass (§8.5, S8) has not run. The questions known now are below. One with an assumption and a fallback does not block work; only a question that only its owner can answer would, and only for the steps it names. None of these does.

| Question | Blocks | Position | Gate |
|---|---|---|---|
| Does CAMP accept an action approval framed as a one-use grant? | the claim for CAMP step 6; access plan 7.2 | **Assumption:** yes (§5). Fallback: the screen stays and the step is claimed as an approval of one use, not of an outside action | assumption (Glenn to confirm) |
| Second tool in step 7: research assistant page or a coding-tool client? | 7.1 | **Assumption:** the research assistant page (§5); the client is a swap candidate outside this plan. Fallback: the research assistant page needs no outside client, so the step does not wait for the answer | assumption (Keyring maintainers to confirm) |
| How does the draft reach the web space? | web space plan 7.5 | **Assumption:** the host seeds it or the demo page places it (§5). Fallback: "add a file" from the phone as a new step | assumption (Glenn and the host team to confirm) |

## 12. Reviews

| Rev | Companion |
|---|---|
| 6 | [`2026-12-24-al.md`](./camp-keyring-plan/2026-12-24-al.md): brought over from tessero-keyring with both subtask plans; the product name is "Keyring", the mockups are redrawn in this repository's theme |
| 5 | [`2026-12-23-al.md`](./camp-keyring-plan/2026-12-23-al.md): the second tool at CAMP step 7 is the research assistant page, a different app of ours over the same notes (Brendan and Alberto, 2026-12-22) |
| 4 | [`2026-12-22-al.md`](./camp-keyring-plan/2026-12-22-al.md): Alberto's answers of 2026-12-22 (board D33) that touch this plan: the web space revoke words in the walk, "Revoke is one tap from the list, then a confirmation." in this plan's §3.3, and this plan's §5 items in order; the subtask plans' frames this plan cites re-checked |
| 3 | [`2026-12-22-bam.md`](./camp-keyring-plan/2026-12-22-bam.md): straight to completion with no intermediate releases, one release gate, non-blocking tryouts, screens and logic in parallel; what is valuable but not requested is unscheduled and kept in the appendices |
| 2 | [`2026-12-16-bam.md`](./camp-keyring-plan/2026-12-16-bam.md): building in parallel with layered testing: the planning gate, the implementation graphs, review by area, and the setup work items |
| 1 | [`2026-12-15-bam.md`](./camp-keyring-plan/2026-12-15-bam.md): what the CAMP plan requests is planned here and the sheet plan is timed separately; step 7.3, Keyring's part of the replication guide and onboarding kit; the two CAMP asks added (7.4 and the access plan's one-tap revoke); the open decision on how the draft reaches the web space; the backend dependency tables of this plan's §10 and the audit of every step for backend work, each row citing its ask (VTI-Q67 to VTI-Q69, VTI-Q72 to VTI-Q74); the demo client's harness pin |

The human checkpoints and UAT of this plan's §8.4 follow the subtask plans' own, recorded in agent_access_subtask's companion [`2026-12-15-bam.md`](./camp-keyring-plan/agent_access_subtask/2026-12-15-bam.md); this plan's companion records the reordering that followed.

The **Decisions made** register credits the Keyring maintainers and dates each decision by the review that adopted it (§12); the person and the day are in that review's companion and its commit.

## Appendix — Not in this plan

Unscheduled: in no step list, stack table, graph, phase, release gate or UAT run, and nothing scheduled depends on it. This appendix holds only what concerns the CAMP deliverable as a whole. The steps themselves, with their acceptance criteria, stories, flows, screens and tests, are in the subtask plans: [the access plan's appendix](./camp-keyring-plan/agent_access_subtask.md#appendix--not-in-this-plan) (steps 7.11, 7.20, 7.20a and 7.21) and [the web space plan's appendix](./camp-keyring-plan/web_space_subtask.md#appendix--not-in-this-plan) (step 7.6, copying a draft into a group room).

### What each would give

In the order of preference they were listed in: notes a tool adds, copying a draft into a group room, the key view, the contract stubs. All are ours: valuable, not requested.

| Step | Serves | What it gives a person |
|---|---|---|
| access plan steps 7.20 and 7.20a notes a tool adds | ours: step 7's draft and attachments reach the next tool as files of the web space folder (web space plan 7.5) | a tool can add notes to your profile, which you confirm or reject |
| web space plan step 7.6 copy a draft into a group room | ours (step 5 is the rooms plan's; the sheet's rows 80 and 81 are personal groups, not planned) | put a copy of a draft into a group room |
| access plan step 7.11 key view | ours (the CAMP plan's custody statement is met by a recorded decision) | see which keys your VTA holds and who uses each |
| access plan step 7.21 contract stubs X-1 to X-4 | ours, for extension collaborators | nothing visible; outside parties get tested contracts to build against |

### What it would change in the CAMP trace

| CAMP item | What the step would add |
|---|---|
| Step 5, secure collaboration | web space plan step 7.6 can copy a draft into a group room; the data room stays `openvtc-rooms-plan.md`'s |
| Step 7, application switch, and "the draft and its attachments included" | a note a tool added can be reviewed (access plan steps 7.20 and 7.20a) |
| Step 7, unverified agents denied | the X-4 stub (access plan step 7.21); still not Keyring's, an extension |
| "Keyring holds the keys for the person's device" | the key view (access plan step 7.11) shows which keys the VTA holds |
| Enforcement and extension collaborators | tested contracts X-1 to X-4, one stub test per contract (access plan step 7.21) |

### Runs, checks and UAT

- **The CAMP walk (7.2) would add their legs:** the demo page writing a note under a write grant and the person confirming or rejecting it (access plan steps 7.20 and 7.20a), and a draft copied into a lab group room (web space plan step 7.6). The four contract stub tests would run in CI (access plan step 7.21).
- **Security-boundary reads, by a person:** access plan steps 7.11 and 7.20, and web space plan step 7.6.
- **UAT:** the access plan's rows for US-24 and US-29 to US-33, and the web space plan's rows for US-24 to US-26, each in its plan's appendix, then those legs of the walk.

### The coding-tool client at CAMP step 7

A real coding-tool HCP client from the agent-connect work in place of the research assistant page, as a swap in the walk if Glenn asks for it, recorded in a dated companion when run. Pros: closer to CAMP's story. Cons: it is outside these plans (§5 item 3).

### Upstream asks

| Ask | Id | Would block | Fallback meanwhile |
|---|---|---|---|
| A tool's inference written under a write grant (step 7's draft) | VTI-Q60 | access plan step 7.20 | inferences adopted with "Add to my profile?" |
| Safety preferences found and read by a permitted enforcer (step 3) | VTI-Q61 | access plan step 7.21 (X-1 stub) | the enforcer as an ordinary HCP client |
| Action receipts in the VTA audit log (step 8) | VTI-Q62 | access plan step 7.21 (X-2 stub) | Activity from the VTA and HCP logs |
| A permission-change feed (step 8) | VTI-Q63 | access plan step 7.21 (X-3 stub) | polling the audit read; the revocation notice |
| An agent's verification state (step 7) | VTI-Q65 | access plan step 7.21 (X-4 stub) | no verification line |

Copying into a group room is part of VTI-Q59 (`pws/copy/request`).

### Backend dependencies

As the tables of §10.1. "Needed by" is the step that could not ship as specified without the row.

**The VTA** (owner: the VTI team)

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| Notes a tool adds: `hcp/entries/create` 0.1 and 0.2 (served to HCP clients), `confirm/0.1`, `revise` and `withdraw` 0.3, the per-tool entry limit, `vta/memory` writes kept from tools as `model-inferred` | lab pin | access plan step 7.20 | a tool's inferences reach the person only through `vta/memory` (VTI-Q60) | none |
| Copy a draft into a group room: `pws/copy/request`, then the member write `rooms/keys/act` (0.8 to 0.12 at the lab pin, 0.13 at main) | `rooms/keys/act` at the lab pin; `pws/copy/request` not yet | web space plan step 7.6 | the fixture handler serves the copy; without the rooms write phase the action is hidden (VTI-Q59, AS-11) | none |
| The keys the VTA holds, for the key view: `keys/list/0.2` | lab pin; 0.3, 0.5 and `dids/keys/list` at main only | access plan step 7.11 | nothing: 0.2 is enough | none |
| An enforcer finds the person's preferences, action receipts in the audit log, a permission-change feed, an agent's verification state | not yet | access plan step 7.21 (stubs only) | each contract's own fallback (VTI-Q61, VTI-Q62, VTI-Q63, VTI-Q65) | none |

**The VTC** (owner: the VTI team)

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| Group rooms the VTC hosts, a member posting a record (`rooms/records/put`, `vtc/rooms/community/*`) | lab pin; newer versions for post-quantum member keys at main | web space plan step 7.6 | the copy action is hidden (AS-11) | none |

**The agent memory harness** (owner: its maintainers)

| Function | Exists today? | Needed by | What happens if it is late | Optional unblock |
|---|---|---|---|---|
| The client writes a note: `hcp/entries/create` 0.2 with a purpose | the VTA serves it to HCP clients; the crate does not offer it | access plan step 7.20a | the demo page sends the task itself over the client's session | a pull request adding create to the crate |

Access plan step 7.20a, on our demo page, is built on the harness row. In order of need these add notes written by a tool (present at the VTA; the client crate lacks create), room member write (present), the key list (present) and the extension contracts' asks (VTI-Q61, VTI-Q62, VTI-Q63, VTI-Q65).
