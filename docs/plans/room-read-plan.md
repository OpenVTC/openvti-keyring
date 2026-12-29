# Room read — an agent reads a room's recent posts, room by room, with the room told

**Status:** Draft. Proposed for review; nothing here is built in Keyring, and nothing beyond D69 and D71 of the agent connect plan is decided. The plugin half is built (§2).
<!-- plan-format: steps -->
<!-- plan-ui: yes -->
**Roadmap epic:** none yet.
**Scope:** Keyring's half of "read recent posts in this room": the owner's per-room switch, off by default, the members' notice before it takes effect, the grant the agent enforces, member opt-out, a log of what the agent was shown, and the tests that prove the notice comes first.
**Companions:** [`room-read-plan/`](./room-read-plan/), dated reviews (§12).
**Parent / related:** [`agent-connect-plan.md`](./agent-connect-plan.md) (D56, D69, D71, agent-connect-plan §3.6 and agent-connect-plan §11 Q16, which this plan builds on and does not change); [`rooms-chat-plan.md`](./rooms-chat-plan.md) (the writer's rule for record members); sibling `agent-memory-plan.md`, a separate draft (what an agent keeps; memory in rooms is not this plan's).

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

When a person asks their own agent a question inside a room ("@Tutor what is the homework?"), the agent today sees only that one message, so it can't answer from the teacher's earlier post. This plan lets the person turn on "Read recent posts here" for their agent in one room at a time. It is off by default. Before it takes effect, everyone in the room sees a notice saying whose agent reads, how much and until when. It ends on its own after the time the person chose. Only the person's own mentions get the recent posts; anyone else who mentions the agent gets the mention alone. Any member can keep their own posts out. (§3, §6)

The agent's side of this is already built: the agent keeps at most the last 20 posts of a room that is turned on, only after the notice, and only while a valid grant from the person's phone says so (§2). What is missing is the phone's side: the switch, the notice, the grant it sends, and the screens around them (§7).

**Who this is for** (§1.1)

- Owner: a person whose own AI agent is in a room, who wants it to answer from the room's recent posts when they ask.
- Member: anyone else in the room, who wants to know before an agent reads their posts, and to keep theirs out.
- Curator: a person who runs a room and decides what agents may read there.
- Stories: 15.

```mermaid
flowchart LR
    sheet["Agent's sheet in the room: 'Read recent posts here' (off)"] -->|"turns it on"| minors["First time: 'Does anyone under 18 post in this room?'"]
    minors -->|"No"| confirm["'Let Tutor read recent messages here?' For 1 day / For 7 days / Until I turn it off"]
    minors -->|"Yes"| mentions["Mentions only: no switch in this room"]
    confirm -->|"Turn on, phone lock"| notice["Room: the notice every member sees"]
    notice --> on["Agent's sheet: on, until the date"]
    on -->|"owner asks '@Tutor what is the homework?'"| answer["Tutor answers from the earlier post"]
    on -->|"turns it off, or the date passes"| off["Room: 'no longer reads messages here'"]
```
The owner's path through the screens, in this plan's copy: the switch, the one-time question about minors, the confirm sheet, the notice the room sees first, then the answer and the end. (§6.1)

**Screens.** Not drawn yet in this repository's mockup kit; drawing them and a clickable mockup of Flows A to G is step 7.1, for the UI lane. An earlier review drew phone mocks of the earlier proposal this plan comes from ([sheet](./agent-connect-plan/room-reads-mocks/room-reads-sheet.png), in the agent connect plan's folder); they are a reference for that step, not this plan's copy. (this plan's §6, this plan's §7.1)

**Walk through it.**
- *Turn it on (Flow A):* 1. the owner opens their agent's sheet in the room and turns on "Read recent posts here"; 2. the first time in a room, the phone asks whether anyone under 18 posts there; 3. the confirm sheet says the last 20 messages, everyone is told, and offers 1 day, 7 days or until turned off; 4. after the phone's lock, the room gets the notice first, and only then does the agent's grant go out; 5. the sheet shows the switch on and until when. If the notice can't be written, nothing is turned on and the sheet says "That didn't change. Try again."
- *Ask in the room (Flow B):* the owner writes "@Tutor what is the homework?" and the agent answers from the earlier post. Another member's mention gets the mention only.
- *Keep my posts out (Flow C):* a member turns on "Keep my messages out of agents' context in this room"; the room is told.
- *It ends (Flow D):* the owner turns it off, or the date passes, and the room sees "no longer reads messages here". Removing the agent ends it everywhere.
- *What it was shown (Flow E):* the owner opens "Posts it was shown here": who wrote each post and when, never the words.
- *What agents may read here (Flow F):* a curator chooses "Not allowed", "See mentions only" or "May read recent messages" for the room.
- *An agent is added (Flow G):* the room is told once that the owner can ask the agent about the room's posts privately.
(§6.1)

**What it does not claim.** The agent's VTA holds which rooms the agent can reach at all; it cannot tell "mentions only" from "recent posts", because the agent needs to read a room to find its mentions. So how many posts, from when and until when are held by the agent's own software, and Keyring's label says so plainly. Posts already given to the agent's AI service stay there. Memory in rooms is not this plan's. (§1, §3.5, §9)

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| The room's notice is stored before any grant goes out; a failed notice sends none; a resend does the same | jest, `roomReadSwitch.test.ts` (7.4), the required privacy test | CI | Planned |
| The grant Keyring writes is read exactly as the agent reads it | jest against the agent's shared vector (7.2) | CI | Planned |
| Off goes before the off notice; the end time stops it with the phone offline | jest (7.4); the agent's own tests for its clock | CI | Planned |
| The owner's mention in a room turned on is answered from an earlier post; another member's is not | the in-room homework row of the room leg (7.8) | Lab, emulators | Planned |
| The agent is held to the rooms it was offered by its VTA | jest with a fake VTA (7.3); lab: a withdrawn room is refused (7.8) | CI, lab | Planned |
| A member's opt-out reaches the agent; the log never shows a post's words | jest (7.5, 7.6) | CI | Planned |
| The finished plan works on real phones and passes a UAT script with one check per story | release gate (§8) | Real devices, by hand | Planned |

**Where it stands:** a draft. The agent's half is built. Keyring's half has earlier draft code on an older base that steps 7.2 to 7.6 can start from (§2). The open decisions below are for Alberto; who builds Keyring's half is one of them (§10, §11).

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Is the earlier proposal's layered design (one grant, an end time, the room list, one room per turn, opt-out, the read log) this plan's design? | Yes: the agent already enforces it, and it keeps D69 and D71 as decided (§5 item 1) | Alberto | Blocks 7.2 to 7.8 |
| Does the private chat's search of an offered room stay, with a one-time notice when the agent is added, or follow the room's switch? | Stay, with the notice: tying it to the switch would stop a working feature until the switch ships (§5 item 2) | Alberto | Blocks 7.3 |
| Minors and class rooms: may a room where minors post ever be turned on? | Until decided with the schools, a room marked as one where someone under 18 posts stays mentions only (§5 item 3) | Alberto and Brendan, with the schools | Blocks nothing; the default holds |
| Rooms someone else curates: build the curator's setting now, or offer the switch only in rooms the owner curates? | Owner-curated rooms first; the curator's setting in 7.7, once a room-record write path exists (§5 item 4) | Alberto | Blocks 7.7 |
| Default end time | 7 days, with 1 day and "Until I turn it off" (§5 item 5) | Alberto | Blocks 7.4 |
| Who builds Keyring's half | Name an owner for the Keyring lane; the earlier draft code is the starting point (§10) | Alberto | Blocks 7.2 |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| An owner's mention gets the room's recent posts only where the owner turned on "Read recent posts here" for that agent in that room; off by default; the members are told by a notice first (agent connect D69) | Alberto | 2026-12-06 | What reaches an AI provider is told to the room before it happens, and the owner chooses room by room |
| The room session reads the mentioned room's recent posts only for the owner's own mention, in a room turned on; any other mention gets the mention only (agent connect D71) | Alberto | 2026-12-07 | "What is the homework?" needs the earlier post; the narrowing keeps within D69 |

**Not doing:** memory in rooms (the sibling memory plan); sealed rooms; a per-question approval card; asking VTI for anything this plan needs to ship (§1, §5).

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

**Scope.** Keyring's half of D69 and D71 of [`agent-connect-plan.md`](./agent-connect-plan.md): the owner's per-room switch "Read recent posts here", off by default; the notice to the room before it takes effect (`agentRecentPosts`); the room read grant Keyring writes and sends in room offer 1.4; the end time; the agent's room list on its VTA entry; the notice when an agent is added (`agentOffered`); member opt-out; the log of what the agent was shown; the room's ceiling; and the tests, including the required privacy test that the notice is stored before any grant goes out. The design is the earlier proposal for layered room read access (2026-12-07), recorded in this plan's companion with how each of its parts maps here; this plan states it as current design and leaves its decisions open (this plan's §11).

**Non-goals.** Memory in rooms (an agent recalling the owner's memories in a room) is the sibling agent memory plan's question (`agent-memory-plan.md`, a separate draft) and stays out (D55 holds here). Sealed rooms: an agent holds no `roomOpen`, so it is offered open rooms only (agent connect D53). A per-question approval card is not built. The agent's name as other members see it is not this plan's. No VTI change is needed to ship.

**Non-claims.** This plan does not make an AI service forget what it was given; does not make other members' consent a cryptographic check; and does not claim the VTA holds the window (how many posts, from when, until when): the agent's software holds it, and the label says so (§3.5, §9).

**Baseline.** Keyring: this repository's `feat/demo-leftovers-clean` at `2b477db83`. The plugin (`vta-agent-memory`): tag `v0.8.4-fork.19`, commit `19ef9ede8`. VTI: a local clone's `origin/main` at `8da87dcc0` (vta-service 0.114.0, 2026-12-28), read for the claims in §2 marked as read there; the earlier proposal's VTI claims were read at VTI `ca2cff429` and `9a08e3f79` and only those re-read are relied on.

### 1.1 User stories

**Personas:** Owner: a person whose own AI agent is in a room, who wants it to answer from the room's recent posts when they ask · Member: anyone else in the room, who wants to know before an agent reads their posts and to keep theirs out · Curator: a person who runs a room (an admin or curator of it) and decides what agents may read there.

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | Owner | As an Owner, I want to turn on "Read recent posts here" for my agent in one room, so that it can answer from that room's posts | After the confirm sheet and the phone's lock, the sheet shows the switch on with its end date | A | 7.4, `roomReadSwitch.test.ts` |
| US-2 | Member | As a Member, I want to be told before an agent reads this room's recent posts, so that I can decide what to post | The notice naming the owner's agent, how many messages and until when shows in the room before the agent is given any post | A4 | 7.4, `roomReadSwitch.test.ts` (privacy test) |
| US-3 | Owner | As an Owner, I want to ask my agent about the room in the room, so that I get the answer where the question is | "@<agent> what is the homework?" is answered from the earlier post | B | 7.8, room leg homework row |
| US-4 | Member | As a Member, I want my mention of someone else's agent to give it only my message, so that I can't use it to read the room | Another member's mention reaches the agent without any earlier post | B3 | 7.8, room leg homework row |
| US-5 | Member | As a Member, I want to keep my posts out of agents' context in this room, so that my words don't reach someone's AI service | After the switch, my posts are left out of what any agent there is shown, and the room is told | C | 7.5, `roomOptOut.test.ts` |
| US-6 | Owner | As an Owner, I want to turn it off, or have it end on its own, so that it doesn't run forever | Off, or the end date, stops it, and the room sees "no longer reads messages here" | D | 7.4, `roomReadSwitch.test.ts` |
| US-7 | Owner | As an Owner, I want to see which posts my agent was shown, so that I know what left the room | "Posts it was shown here" lists author and time for each, never the words | E | 7.6, `RoomReadLogView.test.tsx` |
| US-8 | Owner | As an Owner, I want to be told when the room's notice could not be written, so that I know nothing was turned on | On a refused or unanswered write, the sheet shows "That didn't change. Try again." and no grant is sent | A2e | 7.4, `roomReadSwitch.test.ts` (privacy test) |
| US-9 | Owner | As an Owner with an agent too old for this, I want to be told to update it, so that I know why there is no switch | The sheet shows "Update <agent> to let it read recent posts." instead of the switch | A1u | 7.4, `roomReadSwitch.test.ts` |
| US-10 | Owner | As an Owner whose phone is offline when the end date passes, I want the agent to stop anyway, so that the end date holds | The agent stops at the end date by its own clock; the room's off notice is written when the phone is next online | D2w | 7.4, `roomReadSwitch.test.ts` |
| US-11 | Curator | As a Curator, I want to set what agents may read in my room, so that the room's rule is visible and kept | The curator's choice shows in Room info, and the owner's switch shows only under "May read recent messages" | F | 7.7, `RoomAgentReadsCeiling.test.tsx` |
| US-12 | Member | As a Member, I want to be told when someone adds their agent to the room, so that I know it can be asked about the room privately | The room shows a line naming the owner and their agent when it is added | G | 7.3, `offerNotice.test.ts` |
| US-13 | Owner | As an Owner turning it on for the first time in a room where minors post, I want the phone to keep the room mentions only, so that minors' posts are not sent | Answering "Yes" to "Does anyone under 18 post in this room?" leaves no switch, with the line saying why | A2q, A1c | 7.4, `roomReadSwitch.test.ts` |
| US-14 | Owner | As an Owner who revokes the agent, I want every room it reads to stop, so that revoking ends everything | After Revoke, each room turned on gets its off notice and the agent is given no further post | D3 | 7.4, `roomReadSwitch.test.ts` |
| US-15 | Owner | As an Owner with a second phone, I want that phone to show the room's state, so that I am not misled | The other phone shows the newest notice's line in the room | A4 | not claimed, because the switch's state is kept on the phone that turned it on (§11 Q7) |

Access revoked during an action is US-14 (Revoke) and, for the room, the VTA's room list (§3.5). A lost connection is US-8 and US-10. The empty state is the log's (E2n). First run in a room is US-13.

## 2. Current state

**Decided, in the agent connect plan.** D69: the switch, off by default, the `agentRecentPosts` notice, its order (notice, then setting, then offer), room offer 1.3's `recentPosts`, and the agent's window (at most 20 posts, each cut to 1000 characters, at most 12 KiB with one mention, nothing written before the notice). D71: only the owner's own mention gets the window; other questions about a room are answered in the private chat (`memory_recall`, `memory_get`). Its §11 Q16(b), the notice in a room whose profile does not list `kind`, is open for Keyring's side.

**Built in the plugin, at `v0.8.4-fork.19` (`19ef9ede8`).**
- The window: `src/connect/room_recent.rs` (`MAX_RECENT` 20, `MAX_TEXT_CHARS` 1000, `MAX_BLOCK_BYTES` 12 KiB, `NOTICE_KIND` `agentRecentPosts`, which it never reads to decide).
- The grant gate: from offer 1.4 the window is on only when `recentPosts` is `true` and its `readGrant` is valid for this room and agent and not ended, by the plugin's own clock (`src/connect/room_offer.rs`, `src/connect/room_read_grant.rs`, vector `tests/fixtures/agent-connect/room-read-grant-1.0.json`).
- Opt-out: offer 1.4's `optedOut` and the opt-out record (`src/connect/room_opt_out.rs`, vector `room-agent-context-opt-out-1.0.json`).
- The offer notice's time as the start of the private chat's room search: offer 1.4's `offerNoticeAt`, which the plugin marks as an assumed name.
- One room per headless turn (`src/room_server.rs`, `src/channel.rs`).
- The read log and its report, `keyring/agent/room-read-report/1.0`, which never carry a post's words (`src/connect/room_read_log.rs`).
- The capability in the heartbeat, `roomReadGrant/1` (`src/connect/owner.rs` `HEARTBEAT_CAPABILITIES`).
- The grant sent under a Keyring-owned `ext` name on every `read` present (`src/connect/room_read.rs`, `KEYRING_EXT`); §11 Q5 asks whether that name stays.
- The room session's tools are `room_inbox` and `room_reply` only (`src/room_server.rs` `ROOM_TOOLS`).

**Not built in Keyring, at `2b477db83`.** Keyring sends room offer 1.2 (`packages/core/src/modules/connected-agents/chat/envelope.ts`, `roomOffer: 'keyring/agent/room-offer/1.2'`); no switch, notice, grant, room list write, opt-out, log or ceiling exists. A room's `agents` member is read strictly and is `notStated` everywhere, so an agent is added only in a room the person curates (`rooms/communitySetting.ts`, `rooms/addToRoom.ts`, the `curates` check).

**Earlier draft code.** Draft code for steps 7.2 to 7.6 and a developer switch exists on an older base, before the fold of this repository: the grant's writer and reader held to the plugin's vector; the room list and the Room info line; the switch, notices, opt-out, ceiling and read log; and the switch on the Developer screen. It is not on this branch and has not been reviewed. Each step below says what to take from it.

**VTI, at `8da87dcc0`.** An ACL entry's room list, `ext["org.openvtc.rooms"]`, holds room ids or `{ roomId, until }` objects (`vta-sdk/src/protocols/acl_management/entry.rs` `rooms_from_ext`, `RoomItem`), and `present` refuses a room outside it (`vti-common/src/acl/mod.rs` `may_present_in`, `may_present_in_at`). The leaf-lifetime cap is `ext["org.openvtc.presentation-lifetime-secs"]` (`entry.rs` `PRESENTATION_LIFETIME_EXT_MEMBER`). `rooms/keys/present/0.3` is served beside 0.2, with an earlier `validUntil` and an opaque `grantId` the VTA records (`vta-service/src/trust_tasks/room_keys.rs`).

## 3. Design

### 3.1 The room read grant

One JSON object, `keyring/agent/room-read-grant/1.0`, written by Keyring and enforced by the plugin. The plugin's vector `room-read-grant-1.0.json` is copied unchanged into `packages/core/src/modules/connected-agents/vectors/`, and Keyring's writer and reader pass every case in it.

| Member | Type | Meaning |
|---|---|---|
| `type` | string | `keyring/agent/room-read-grant/1.0` |
| `grantId` | string, UUID v4 | this grant; a changed grant (a new end, off) is a new `grantId`, and the newest offer wins |
| `room` | string, DID | the room's id |
| `agent` | string, DID | the agent's DID, as its VTA authenticates it |
| `grantor` | string, DID | the owner's persona in that room |
| `scope` | string | `recentPosts`; a reader that does not know a scope treats the grant as absent |
| `window` | object | `maxPosts` (at most 20), `maxChars` (at most 1000), `maxBytes` (at most 12288); lower is allowed, never higher |
| `notBefore` | string, RFC 3339 UTC, whole seconds | the host `createdAt` of the room's `agentRecentPosts` notice, read back after writing it; nothing created earlier enters the window, and a record without `createdAt` is left out |
| `notBeforeVersion` | integer | the notice record's host `version`; informative only |
| `endsAt` | string, RFC 3339 UTC, or `null` | the end, compared to the plugin's clock with no grace; `null` only for "Until I turn it off" |
| `issuedAt` | string, RFC 3339 UTC | when Keyring wrote it |

UTC is written with `Z`. The grant is sent unsigned inside the room offer, which the plugin accepts only from the owner's chat identity. It is the owner's intent, not a bound: the bounds that hold whatever the agent does are on its ACL entry (§3.5).

### 3.2 Room offer 1.4 and the capability

- Keyring sends offer **1.4** only to an agent whose heartbeat 1.2 announces `capabilities` containing `roomReadGrant/1`. To any other agent it sends 1.2 with no `recentPosts`, so the room is mentions only, and the switch is replaced by "Update <agent> to let it read recent posts." (§6.2).
- 1.4 adds optional members: `readGrant` (§3.1), `optedOut` (an array of member DIDs, §3.6) and `offerNoticeAt` (the host `createdAt` of the room's `agentOffered` notice, §3.4). `recentPosts: true` without a valid `readGrant` is off in the plugin.
- The state order is unchanged: newest wins, per room.

### 3.3 Turning on, turning off, the end

**On (Flow A).** In this order, each step only after the one before succeeded:
1. The phone's lock (owner check).
2. Write the `agentRecentPosts` notice to the room (members `{ agent, grantId, scope, window, endsAt, state: "on" }` and the sentence of §6.2), only where the room's profile lists `kind` and those members in `recordMembers` (the writer's rule, §4).
3. Read the notice back and take its host `createdAt` as `notBefore`.
4. Save the setting on the phone.
5. Send offer 1.4 with `recentPosts: true` and the `readGrant`.

If step 2 or 3 fails, no offer is sent, nothing is saved, and the sheet shows "That didn't change. Try again." (A2e). If the notice was written but not read back, an `off` notice follows it. A resend of an offer (the reconcile, a restart) repeats the same check: it never sends a grant whose notice is not stored and read back. These three are the required privacy test (§8).

**Off (Flow D).** No confirmation. The offer without `readGrant` and with no `recentPosts` goes first; then the `off` notice. The room stays offered, so mentions still arrive.

**The end.** The plugin stops at `endsAt` by its own clock, with the phone offline. Keyring's reconcile turns off ended grants and writes any `off` notice still due; while it is not yet written, the sheet and the room badge show "<agent> no longer reads messages here." from `endsAt`.

**Revoke.** Revoking an agent (agent connect plan, its Revoke) withdraws its rooms; for each room that was on, the `off` notice is written after the withdrawal.

### 3.4 The notices

- **`agentRecentPosts`**, at on and at off, drawn by Keyring as a system line in the room (§6.2). The agent's identity sheet shows a line from the newest one. In a room whose profile does not list `kind` and the notice's members, no switch is offered (agent connect plan §11 Q16(b)); the sheet says why.
- **`agentOffered`**, once, when an agent is added to a room: "<owner> added their agent <agent>. <owner> can ask <agent> about this room's posts privately." Its host `createdAt`, read back, is sent as `offerNoticeAt` and is the start of the private chat's search of that room. A room already offered gets it on the first start of the Keyring that has it. A failed offer notice does not stop the add. **Conditional on §11 Q2:** if the private chat's search follows the switch instead, this notice and Flow G are not built.

### 3.5 What the VTA holds, and the labels

- **The agent's room list (layer a).** Keyring keeps the agent's ACL entry room list, `ext["org.openvtc.rooms"]`, equal to the rooms offered to that agent, with `acl/update/0.3`. On an offer: the list first, read back with `acl/show`, then the offer; a refused write or a read-back that does not match stops the offer with nothing recorded. On a withdrawal: the list first, then the withdrawal; a refused write is retried on each start. Every write re-sends the `{ roomId, until }` items already on the entry for rooms that stay. On first start with this step, every agent paired earlier gets its list from the rooms already offered; an agent with no offered rooms gets an empty list. A list Keyring cannot read is never written over. **Assumption:** Keyring's session wholly administers the entry it created at pairing, as `acl/update/0.3` requires. Fallback: a refused write stops the offer and the owner can set the list with the VTA's own tool.
- **The leaf lifetime (layer b).** Where the VTA serves it, Keyring writes `ext["org.openvtc.presentation-lifetime-secs"]` 3600 on the agent's entry and treats it as in force only when `acl/show` returns it at that value. Never the grant's `endsAt` as a room's `until`: that would end the agent's mentions in the room too.
- **What no layer holds.** The VTA cannot tell "mentions only" from "recent posts": the agent's read leaf reaches every record of the room. The window, its start and its end are held by the plugin.
- **Labels**, on each grant in the agent's sheet and in Room info (§6.2): "The agent follows these limits." when the room list is not held; "Your VTA lets it into only the rooms you offered. The agent follows the limits on what it reads in them." when it is; plus "Removing it from a room takes effect within an hour." only when the cap is read back; and the detail "Your VTA holds the agent to these limits. Anyone who manages your VTA can change them."

### 3.6 Member opt-out

A member's record of kind `agentContextOptOut`, `agentContext: "exclude" | "include"`, newest per member wins, held to the plugin's vector `room-agent-context-opt-out-1.0.json`. Written only in an open room whose profile lists it. Each owner's phone reads opt-outs as a member and sends the list in the next offer's `optedOut`; the plugin also honours an opt-out it reads after its baseline. A post from a member who opted out carries `agentContext: "exclude"` where the profile lists it. Posts by opted-out members are never kept in the window nor returned by the private chat's recall.

### 3.7 The read log

Keyring reads the plugin's `keyring/agent/room-read-report/1.0` (payload `entries`: `roomId`, `shownAt`, `records` of `{ key, version, author }`, optional `grantId` and `mentionKey`; at most 50 entries). A malformed report is refused whole. Only those members are kept, so text a report might carry is dropped. Kept per agent, one per envelope id, newest 200 per agent. Shown as "Posts it was shown here" (§6.2). Never the words.

### 3.8 The ceiling and class rooms

- **The ceiling** is a room-record member `agentReads`: `"recentPosts"` allows "May read recent messages"; any other value, or none, is "See mentions only". "Not allowed" stays the existing `agents: "notAllowed"`. A separate member, because Keyring reads `agents` strictly and an unknown value there refuses every add. In a room the owner curates the owner is the room's governance, so the switch is offered there; in a room someone else curates it is offered only under "May read recent messages". **Conditional on §11 Q4:** nothing writes room-record members in this codebase yet, so the curator's setting (Flow F, step 7.7) waits for that write path.
- **Class rooms.** The first time the switch is turned on in a room, the phone asks "Does anyone under 18 post in this room?". "Yes" keeps the room mentions only, kept on the phone (and as `agentReadsAudience: "minors"` on the room record where the profile lists it). This holds until §11 Q3 is decided.

### 3.9 Compatibility

| Keyring | Plugin | Result |
|---|---|---|
| before this plan (offer 1.2) | any | mentions only in the room |
| this plan | without `roomReadGrant/1` | mentions only; the sheet says to update the agent |
| this plan | with it, VTA without the room list | the plugin holds the window and the end; the first label |
| this plan | with it, VTA with the room list | the VTA holds which rooms; the second label |
| this plan | with it, VTA with the cap read back | as above, plus "within an hour" |

The switch, the room list write and the new screens are behind one feature switch, off in every build until the release gate (§9).

## 4. Constraints (cited)

| Constraint | Source |
|---|---|
| "An owner's mention comes with the room's recent posts only where the owner turned that on (D69)." The order: the notice, then the setting, then the offer. | agent-connect-plan §3.6 |
| "A mention by anyone else gets the mention only (D56)", and the room session "still has no memory tools" (D55 holds). | agent-connect-plan §3.6 (D71) |
| "A writer MUST NOT write `kind` … into a room unless the room's current profile" lists that member. | rooms-chat-plan §6, step 3 (quoting the record format) |
| `acl/update/0.3` needs an Admin caller, an entry that is not the caller's own, one the caller wholly administers, and a result within the caller's authority. | VTI `vta-service/src/trust_tasks/acl.rs`, `operations/acl.rs`, as the earlier proposal read them at `ca2cff429`; not re-read for this draft |
| "Withdrawing an agent's access is withdrawing it *at the VTA*: remove the ACL entry and no further presentations are minted." | VTI `docs/02-vta/data-rooms.md` §7, as quoted in agent-connect-plan §4 |

## 5. Decisions and rejected alternatives

Each item is a decision this plan asks for, with its recommendation first. None is decided (§11).

1. **The layered design (open, §11 Q1).** Recommended: one grant description that Keyring writes and the plugin enforces, the VTA holding which rooms. Pros: Keyring's screens, the notice and the agent cannot drift; the agent already enforces it. Cons: a new offer minor; the window is the plugin's whatever the VTA does. Rejected: D69's bare `recentPosts` boolean alone (nothing the screens and the agent share, no end time).
2. **The private chat's room search (open, §11 Q2).** Recommended: it stays as D71 has it, with the one-time `agentOffered` notice and the plugin's bounds (from the offer notice, at most 256 records, 1000 characters each, 64 KiB per room per call). Pros: no working feature lost; members are told once. Cons: broader than the window, and members are told, not asked. Alternative: the search follows the room's switch (nothing searched without it), which stops the search for everyone until this plan ships.
3. **Minors and class rooms (open, §11 Q3).** No final recommendation on the policy; recommended meanwhile: the room stays mentions only once marked. Only Alberto and Brendan, with the schools, can set it.
4. **The curator's ceiling (open, §11 Q4).** Recommended: owner-curated rooms first, the curator's setting once a room-record write path exists. Rejected: each member opts in (one silent member blocks the room); the owner alone with no room rule (members told, not asked).
5. **The end time (open, §11 Q6).** Recommended: 7 days by default, with 1 day and "Until I turn it off". Rejected: 4 or 24 hours (a room question often comes days after the post).
6. **Not now: a per-question approval card.** The owner approves each read on the phone. Tightest intent, but a round trip per question and new control messages; kept for later.
7. **Rejected: mentions only, and room questions only in the private chat.** It does not answer the question in the room.
8. **Not asked of VTI: a record floor held by the room host.** It would hold "nothing from before the agent was added" at the host; the plugin holds it meanwhile. Not needed to ship.

## 6. UX: screens, states, copy, accessibility

The copy is exact. The strings come from the earlier draft code's English file, except the switch's label, which is D69's. They are not drawn yet (step 7.1).

### 6.1 Flow walkthroughs

#### Flow A: Turn on "Read recent posts here"

**Who:** Owner
**Entry:** Room info, the owner's agent's sheet, under "In this room"
**Preconditions:** the agent is in the room; the room is one the owner curates (or its ceiling allows it, Flow F); the feature switch is on
**Stories:** US-1, US-2, US-8, US-9, US-13

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | Agent's sheet in the room (not drawn) | "Read recent posts here", off | turns it on | checks the agent's capability, the room's profile and whether the room is marked | A2q, A2, A1u, A1n or A1c | 7.4, `RoomReadControls.test.tsx` |
| A1u | Agent's sheet, agent too old (not drawn) | "Update <agent> to let it read recent posts." | nothing | sends offer 1.2 only | end | 7.4, `roomReadSwitch.test.ts` |
| A1n | Agent's sheet, no notice possible (not drawn) | "This room can't show its members a notice, so agents here see only the messages that mention them." | nothing | offers no switch | end | 7.4, `roomReadSwitch.test.ts` |
| A1c | Agent's sheet, class room (not drawn) | "Someone under 18 posts in this room, so agents here see only the messages that mention them." | nothing | offers no switch | end | 7.4, `roomReadSwitch.test.ts` |
| A2q | First time in this room (not drawn) | "Does anyone under 18 post in this room?", "If so, agents here see only the messages that mention them.", "Yes", "No" | taps "Yes" or "No" | keeps the answer for the room | A1c or A2 | 7.4, `roomReadSwitch.test.ts` |
| A2 | Confirm sheet (not drawn) | "Let <agent> read recent messages here?", "When you ask <agent> something, it is given the last 20 messages in this room. Everyone in the room is told, and you can turn this off at any time.", "For 1 day", "For 7 days" (chosen), "Until I turn it off", "Turn on" | picks an end, taps "Turn on" | the phone's lock, then §3.3's order: notice, read-back, setting, offer 1.4 | A3, A2w, A2e or A2x | 7.4, `roomReadSwitch.test.ts` |
| A2w | Confirm sheet, working (not drawn) | "Turn on" busy; no new words | waits | writes and reads back the notice | A3 or A2e | 7.4, `roomReadSwitch.test.ts` |
| A2e | Confirm sheet, not changed (not drawn) | "That didn't change. Try again." | taps "Turn on" again, or closes | nothing sent; an `off` notice follows a notice not read back | A2 | 7.4, `roomReadSwitch.test.ts` (privacy test) |
| A2x | Confirm sheet, lock declined (not drawn) | the sheet as in A2 | closes, or tries again | nothing written | A2 or A1 | 7.4, `roomReadSwitch.test.ts` |
| A3 | Agent's sheet, on (not drawn) | "<agent> reads recent messages here until <date>." (or "… until you turn it off."), and the label of §3.5 | nothing | — | A4 | 7.4, `RoomReadControls.test.tsx` |
| A4 | The room, as every member sees it (not drawn) | "<owner>'s agent can now read the last 20 messages here when <owner> asks it something, until <date>." (or "…, until <owner> turns it off.") | reads it | — | end | 7.4, `roomReadSwitch.test.ts` |

**Alternate states:** empty none, because the sheet always shows the switch or a reason · error A2e · waiting A2w · expired none here, because the end is Flow D · cancel closing A2 or A2q leaves the switch off and sends nothing · permission denied A2x (the phone's lock declined)

#### Flow B: Ask in the room

**Who:** Owner; Member for B3
**Entry:** the room's composer
**Preconditions:** the switch is on for the agent in this room (Flow A)
**Stories:** US-3, US-4

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B1 | The room (existing) | the room's posts | the owner writes "@<agent> what is the homework?" | the host stores it; the agent's reader finds the owner's mention and its headless turn is shown the mention with the window | B2 | 7.8, room leg homework row |
| B2 | The room (existing) | the agent's reply, from the earlier post | reads it | — | end | 7.8, room leg homework row |
| B3 | The room (existing) | another member's "@<agent> what's due?" and the agent's reply from that message alone | reads it | the agent is shown the mention only (D71) | end | 7.8, room leg homework row |
| B2x | The room, after the end (existing) | the agent's reply from the mention alone | reads it | the plugin's clock has passed `endsAt` | end | 7.8, room leg homework row |

**Alternate states:** empty none, because the room has the owner's mention · error none on the phone, because the agent's failures are its own (agent connect plan) · waiting the reply comes when the agent's turn runs (B1 to B2) · expired B2x · cancel none, because a sent mention is a post · permission denied B3 (another member's mention gets no window)

#### Flow C: Keep my posts out

**Who:** Member
**Entry:** Room info
**Preconditions:** an open room whose profile lists the opt-out record
**Stories:** US-5

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| C1 | Room info (not drawn) | "Keep my messages out of agents' context in this room", "Agents that follow this room's rules leave these messages out." | turns it on | writes the opt-out record | C2 or C1e | 7.5, `RoomReadsMemberSettings.test.tsx` |
| C2 | The room (not drawn) | "<member> asked agents to leave their messages here out of their context." | reads it | each owner's phone sends its next offer with `optedOut` | end | 7.5, `roomOptOut.test.ts` |
| C1e | Room info, not saved (not drawn) | "That change wasn't saved. Try again." | tries again | nothing written | C1 | 7.5, `RoomReadsMemberSettings.test.tsx` |
| C3 | The room (not drawn) | "<member> no longer asks agents to leave their messages here out." | turns it off in C1 | writes `include` | end | 7.5, `roomOptOut.test.ts` |

**Alternate states:** empty none, because the switch always shows where the record is listed · error C1e · waiting none, because the write answers or fails · expired none, because an opt-out has no end · cancel turning it off again (C3) · permission denied none, because a member needs no permission

#### Flow D: It ends

**Who:** Owner
**Entry:** the agent's sheet (D1); the end date (D2); Revoke (D3)
**Preconditions:** the switch is on
**Stories:** US-6, US-10, US-14

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| D1 | Agent's sheet (not drawn) | the switch, on | turns it off | offer without the grant first, then the `off` notice | D4 | 7.4, `roomReadSwitch.test.ts` |
| D2 | Agent's sheet, after the end (not drawn) | "<agent> no longer reads messages here." | nothing | the reconcile turns the grant off and writes the `off` notice | D4 | 7.4, `roomReadSwitch.test.ts` |
| D2w | Agent's sheet, offline at the end (not drawn) | "<agent> no longer reads messages here." | nothing | the plugin stops by its clock; the notice waits for the phone to be online | D2 | 7.4, `roomReadSwitch.test.ts` |
| D3 | Revoke (existing, agent connect plan) | the existing Revoke sheet | revokes the agent | withdraws its rooms, then writes the `off` notice for each room that was on | D4 | 7.4, `roomReadSwitch.test.ts` |
| D4 | The room (not drawn) | "<owner>'s agent no longer reads messages here." | reads it | — | end | 7.4, `roomReadSwitch.test.ts` |

**Alternate states:** empty none, because the flow starts from a switch that is on · error a refused `off` notice is retried on each start, and the sheet shows the switch off (D2) · waiting D2w · expired D2 · cancel none, because off asks no confirmation · permission denied none, because turning off needs no check

#### Flow E: What it was shown

**Who:** Owner
**Entry:** Room info, "Posts it was shown here"
**Preconditions:** the agent sends room read reports
**Stories:** US-7

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| E1 | Room info (not drawn) | "Posts it was shown here" | taps it | — | E2 or E2n | 7.6, `RoomReadLogView.test.tsx` |
| E2 | "Posts <agent> was shown in <room>" (not drawn) | "Who wrote each post and when it was shown, as the agent reports it. Never the words.", rows "Shown <time>, with a mention in the room" or "Shown <time>, in your chat with it", the author and "Post <key>" | reads it | — | end | 7.6, `RoomReadLogView.test.tsx` |
| E2n | The same, empty (not drawn) | "<agent> hasn't reported being shown any posts here." | reads it | — | end | 7.6, `RoomReadLogView.test.tsx` |

**Alternate states:** empty E2n · error none, because the log is kept on the phone and a malformed report is refused before it is kept · waiting none, because the list is local · expired none, because entries do not expire (the newest 200 are kept) · cancel back from E2 · permission denied none, because no permission is asked

#### Flow F: What agents may read here

**Who:** Curator
**Entry:** Room info, "What agents may read in this room"
**Preconditions:** the curator administers or curates the room; a room-record write path (§11 Q4)
**Stories:** US-11

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| F1 | Room info (not drawn) | "What agents may read in this room", "Not allowed", "See mentions only", "May read recent messages" | picks one | writes the room record's member | F2 or F1e | 7.7, `RoomAgentReadsCeiling.test.tsx` |
| F2 | Room info (not drawn) | the choice marked | nothing | owners' phones offer the switch only under "May read recent messages" | end | 7.7, `RoomAgentReadsCeiling.test.tsx` |
| F1e | Room info, not saved (not drawn) | "That setting wasn't saved. Try again." | tries again | nothing written | F1 | 7.7, `RoomAgentReadsCeiling.test.tsx` |

**Alternate states:** empty F1 with no choice stated reads as "See mentions only" · error F1e · waiting none, because the write answers or fails · expired none, because the setting has no end · cancel leaving F1 unchanged · permission denied a member who does not curate the room sees no choice

#### Flow G: An agent is added, and the room is told

**Who:** Owner adds; Member reads
**Entry:** the existing add-agent flow (agent connect plan)
**Preconditions:** §11 Q2 decided as recommended
**Stories:** US-12

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| G1 | Add an agent (existing) | the existing add sheet | adds the agent | writes the room list, then the `agentOffered` notice, then the offer with `offerNoticeAt` | G2 or G1e | 7.3, `offerNotice.test.ts` |
| G1e | Add an agent, notice failed (existing) | the existing add result | nothing | the add goes on without the notice; a later start writes it | G2 | 7.3, `offerNotice.test.ts` |
| G2 | The room (not drawn) | "<owner> added their agent <agent>. <owner> can ask <agent> about this room's posts privately." | reads it | — | G3 | 7.3, `offerNotice.test.ts` |
| G3 | Room info (not drawn) | "Agents added here are given the messages that mention them. Their owners can also ask them about this room's posts privately." | reads it | — | end | 7.3, `RoomInfoAgentReads.test.tsx` |

**Alternate states:** empty G3 shows only in a room with an agent · error G1e · waiting none beyond the existing add · expired none, because the notice has no end · cancel the existing add's cancel sends nothing · permission denied a refused room list write stops the add with the existing refusal line (§3.5)

### 6.2 Copy, in one place

The strings of §6.1, under `ConnectedAgents.*` in the three locale files: "Read recent posts here"; "<agent> reads recent messages here until <date>." and "… until you turn it off."; "<agent> no longer reads messages here."; the confirm sheet's title, body, three ends and "Turn on"; the class-room question, its help line, "Yes", "No" and its reason line; the no-notice and update-the-agent lines; the three notices (on, on until off, off); the offer notice; the four labels of §3.5; the opt-out switch, its subline, its two notices and its error; the log's open line, title, subline, empty line, two row forms and "Post <key>"; the ceiling's title, three choices and error; "That didn't change. Try again."; and the Room info line of G3. Dates are the owner's locale's short date. Every switch has an accessibility label equal to its title.

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase. Agree the contract between them first. Where the logic or a backend is not ready, use a simple stand-in, where practical and not onerous, and say so on screen; don't spend time on elaborate stand-ins. Order the steps so that a person can try each flow, as far as it is built, as early as possible. Each step states what a person can newly see or do when it merges, or "nothing visible" with the reason.

The plan drives straight to completion, with no intermediate releases and one release gate at the end (§8). Phases: **1** the mockups (7.1) and the grant and switch (7.2), then the room list and the offer notice (7.3), after which a person can try Flow G; **2** the owner's switch (7.4), after which a person can try Flows A, B and D; **3** opt-out (7.5), the log (7.6) and the ceiling (7.7), after which Flows C, E and F; **4** the tests that need everything (7.8).

| Lane | Owner | Steps |
|---|---|---|
| UI/UX | the UI lane | 7.1 |
| Keyring | not named yet (§11 Q8) | 7.2, 7.3, 7.4, 7.5, 7.6, 7.7 |
| Test | the test lane | 7.8 |
| Plugin | the plugin's maintainers | none: built at `v0.8.4-fork.19` (§2) |
| VTI upstream | VTI's maintainers (asks only, §10) | none |

```mermaid
flowchart LR
    s1["7.1 Mockups"]
    s2["7.2 Grant and switch"]
    s3["7.3 Room list and offer notice"]
    s4["7.4 Owner's switch"]
    s5["7.5 Opt-out"]
    s6["7.6 Read log"]
    s7["7.7 Ceiling"]
    s8["7.8 Room leg and lab run"]
    s2 --> s3
    s3 --> s4
    s2 --> s4
    s4 --> s5
    s4 --> s6
    s4 --> s7
    s4 --> s8
    s5 --> s8
    linkStyle 0 stroke-width:4px
    linkStyle 1 stroke-width:4px
    linkStyle 6 stroke-width:4px
```
The critical path, thick: 7.2, 7.3, 7.4, 7.8. 7.1 runs beside everything; 7.5, 7.6 and 7.7 run in parallel after 7.4.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 8 | 7.1 | feat/room-read | none |
| 2 of 8 | 7.2 | feat/room-read | none |
| 3 of 8 | 7.3 | PR 2 | PR 2 |
| 4 of 8 | 7.4 | PR 3 | PR 2, PR 3 |
| 5 of 8 | 7.5 | PR 4 | PR 4 |
| 6 of 8 | 7.6 | PR 4 | PR 4 |
| 7 of 8 | 7.7 | PR 4 | PR 4 |
| 8 of 8 | 7.8 | PR 5 | PR 4, PR 5 |

### 7.1 Mockups and a clickable mockup

**Owner:** the UI lane

**Visible:** nothing in the app, because it draws the screens; a reviewer can click through Flows A to G.

Draw every "not drawn" frame of §6.1 with `scripts/plans/mockup-kit`, in `room-read-plan/mockups/mockups.ts`, with §6's copy verbatim, regenerate the contact sheet, embed it in the Overview, and link each SVG from its frame. Build a clickable mockup of Flows A to G as `room-read-plan/mockups/room-read.html`, linked from the Overview. Acceptance: `check-plans.ts` passes with the sheet embedded; every frame with a screen links its SVG; Alberto walks through the clickable mockup and his review is recorded in a dated companion.

### 7.2 The read grant and the feature switch

**Owner:** Keyring lane

**Visible:** nothing visible, because nothing calls the grant yet and the switch is off in every build.

`connected-agents/rooms/readGrant.ts`: the writer (whole seconds, `notBefore` rounded up, D69's bounds as the default window; it throws on a grant the plugin would refuse) and the reader (the plugin's order: shape, scope, room, agent, `endsAt` with no grace; it never throws). The plugin's vector copied unchanged, with its source and blob in the vectors README. A feature switch for this plan, off by default and off whenever the rooms switch is off, with a Developer row to turn it on at run time. Start from the earlier draft code for the grant and the switch. Acceptance: every vector case passes; the writer reproduces the vector's grant byte for byte; the switch is off with nothing saved and is read back after a restart.

### 7.3 The agent's room list and the offer notice

**Owner:** Keyring lane

**Visible:** with the switch on, a person adding an agent to a room sees the room told (Flow G), and Room info's line.

§3.5's room list and §3.4's `agentOffered` notice; the Room info line (G3). **Conditional on §11 Q2** for the notice and the line; the room list is built either way. Start from the earlier draft code for the room list and the line. Acceptance, with a fake VTA: the list is written and read back before the offer; a refused write or a mismatched read-back stops the offer with nothing recorded; a withdrawal writes the list first and retries a refused write on the next start; existing `{ roomId, until }` items are re-sent; the backfill writes each agent once; an agent with no rooms gets an empty list; an unreadable list is not written over; the offer notice's `createdAt` is sent as `offerNoticeAt` only to an agent with the capability; a failed notice does not stop the add.

### 7.4 The owner's switch

**Owner:** Keyring lane

**Visible:** with the switch on, an owner can turn on "Read recent posts here" in a room they curate, the room sees the notice, the agent answers from the room, and it ends (Flows A, B, D).

§3.2 (offer 1.4, heartbeat 1.2's `capabilities`), §3.3, §3.4's `agentRecentPosts`, §3.5's labels and cap read-back, §3.8's class-room question, the badge and the system lines. Start from the earlier draft code for the switch. Acceptance:
- **The required privacy test:** the notice is stored and read back before any offer with a grant goes out; a notice that fails to write, or is not read back, sends no grant (and an `off` notice follows one written but not read back); a resend from the reconcile or a restart does the same; each with a control in which the notice succeeds and the grant goes.
- `notBefore` equals the read-back `createdAt`; the grant's window and end match the confirm sheet's choice; the notice's members match the grant.
- An agent without `roomReadGrant/1` gets offer 1.2 and the update line; a room whose profile does not list the notice's members gets no switch and the no-notice line; a class room gets none.
- Off sends the offer before the `off` notice; the end pass turns ended grants off; a Revoke writes the `off` notice for each room that was on.
- The cap line shows only when `acl/show` returns the cap at 3600 or less.

### 7.5 Member opt-out

**Owner:** Keyring lane

**Visible:** with the switch on, a member can keep their posts out, and the room is told (Flow C).

§3.6. The plugin's opt-out vector copied unchanged. Acceptance: every vector case passes; the record is written only where the profile lists it, and the switch is not shown where it cannot be; an opt-out reaches the next offer's `optedOut`; a post from a member who opted out carries the marker where listed; a refused write shows C1e and changes nothing.

### 7.6 "Posts it was shown here"

**Owner:** Keyring lane

**Visible:** with the switch on, an owner can see which posts their agent was shown (Flow E).

§3.7. Acceptance: a malformed report is refused whole; text a report carries is never kept nor shown; a batch sent twice is kept once; the newest 200 per agent are kept; the empty state shows E2n.

### 7.7 The room's ceiling

**Owner:** Keyring lane

**Visible:** with the switch on, a curator can set what agents may read in their room (Flow F).

§3.8. **Conditional on §11 Q4.** The strict reader of `agentReads` and `agentReadsAudience` is built either way (absent is mentions only; an unreadable audience counts as a class room); the setting's screen waits for a room-record write path. Acceptance: strict-reader tests for absent, each value and wrong types; a room another person curates shows the switch only under "May read recent messages"; a refused write shows F1e.

**Fallback:** until VTI-Q31 is answered, the ceiling is a room-record member read by Keyring alone; other clients are not bound by it.

### 7.8 The room leg's homework row and the lab run

**Owner:** the test lane

**Visible:** nothing in the app, because it adds tests; the gate shows the in-room homework answer.

Add to the two-phone room leg the in-room homework row: the owner turns the switch on, another member posts the homework, the owner's "@<agent> what is the homework?" is answered from that post, and another member's mention of the agent is answered from the mention alone. The agent in the leg is the plugin at `v0.8.4-fork.19` or later with a scripted model, named as such in the row. Then one lab run: two members, one agent, a grant with a one-hour end; check the notice comes before the agent is shown any post, the end stops it, and a withdrawn room's `present` is refused by the VTA. Acceptance: the row passes in CI's room leg; the lab run is recorded in a dated companion with the VTA version and the plugin tag.

## 8. Testing

- **Unit (jest, `packages/core`):** 7.2 to 7.7 in `modules/connected-agents/rooms/__tests__/`, `modules/connected-agents/__tests__/` and `modules/rooms/__tests__/`; the plugin's two vectors copied unchanged. Command: `cd packages/core && TZ=GMT yarn jest <the changed test files>`. Negative cases are in each step's acceptance. CI: Code Quality.
- **The required privacy test (7.4):** the three cases of §3.3 with their control. It is the test that proves US-2 and US-8, and it is not skipped or weakened by any later step.
- **The plugin:** its own suites prove the window, the grant gate, the end by its clock, opt-out filtering, one room per turn and the read report; this plan pins the plugin tag its tests use (`v0.8.4-fork.19` or later) and adds none there.
- **Room leg (7.8):** the homework row on emulators, in the room leg's CI job, with a scripted model; it shows the wiring, not a real AI service's answer.
- **Lab (7.8):** the VTA's room list and the leaf lifetime against a VTA that serves them, by hand, recorded.
- **Devices:** nothing here needs hardware.
- **Requested testing requirements:** the privacy test above, and the in-room homework answer.

**Human checkpoints and UAT.** Where people review and test this plan, under [`../TESTING.md`](../TESTING.md), "The regime, and where people review and test".

- **Plan sign-off:** Alberto reads §1.1, §6.1 and the open questions, and walks the clickable mockup (7.1), before 7.2 merges.
- **Security-boundary PRs, read by a person:** 7.3 (the agent's ACL entry) and 7.4 (what leaves the room, and the notice's order).
- **Tryouts, non-blocking:** after 7.3 (Flow G), 7.4 (Flows A, B, D) and 7.5 to 7.7 (Flows C, E, F), on an emulator, a simulator or a phone. No step waits for a tryout.
- **The release gate, once, at the end:** the exit demonstration, the UAT, the person review of every product area and the "fix before release" bar of [`../TESTING.md`](../TESTING.md).
- **Exit demonstration, on real devices** (one iOS and one Android phone, plus a computer running the agent), recorded in a dated companion: Flows A to G, with the notice seen on the other phone before the agent answers.

| Story id | Check | Device(s) |
|---|---|---|
| US-1 | After the confirm sheet and the phone's lock, the sheet shows the switch on with its end date | Any device |
| US-2 | The notice shows in the room before the agent is given any post | Two devices |
| US-3 | "@<agent> what is the homework?" is answered from the earlier post | Any device, agent |
| US-4 | Another member's mention reaches the agent without any earlier post | Two devices, agent |
| US-5 | After opting out, the member's posts are left out and the room is told | Two devices, agent |
| US-6 | Off, or the end date, stops it, and the room sees "no longer reads messages here" | Any device |
| US-7 | "Posts it was shown here" lists author and time, never the words | Any device |
| US-8 | With the notice refused, "That didn't change. Try again." and no grant sent | Any device, lab |
| US-9 | With an older agent, "Update <agent> to let it read recent posts." | Any device |
| US-10 | With the phone offline at the end, the agent stops; the off notice follows when online | Any device, agent |
| US-11 | The curator's choice shows in Room info, and the switch only under "May read recent messages" | Two devices |
| US-12 | Adding an agent shows the room the line naming the owner and the agent | Two devices |
| US-13 | "Yes" to the under-18 question leaves no switch, with the reason | Any device |
| US-14 | After Revoke, each room that was on gets its off notice | Any device, agent |
| US-15 | Not claimed (§11 Q7) | — |

## 9. Security, privacy, migration and rollout

- **What is exposed, to whom:** while a room is on, every member's recent posts there (at most 20, cut as §2 says) go with each of the owner's mentions to the owner's AI service. Members are told by the notice before it happens, and can opt out. The read log keeps keys, authors and times on the owner's phone, never words.
- **What each part holds:** the VTA holds which rooms the agent can reach (the room list) and how long a read leaf lives (the cap); the agent's software holds the window, its start, its end and opt-outs; Keyring holds the order of writes, the ceiling and the class-room mark. The labels say which (§3.5).
- **Threats considered:** members not told (the notice first, the badge, the privacy test); "recent" drifting into "everything" (the window, `notBefore`, the end); a forgotten grant (the end time); one room's posts in another room's reply (one room per turn, in the plugin); a member using someone's agent to read the room (only the owner's mention gets the window); room text read as instructions (posts fenced as data, in the plugin).
- **Migration:** none for stored data. Agents paired before 7.3 get their room list on first start (§3.5). Rooms offered before 7.3 get the offer notice on first start.
- **Rollout and rollback:** behind the feature switch until the release gate; turning it off sends offers without a grant, so every room is mentions only again. Notices already written stay in the rooms as history.

## 10. Upstream asks and blocked on whom

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| A room-level setting for agents, readable from the room profile, that every client is held to | VTI-Q31 | 7.7 | the ceiling as a room-record member read by Keyring alone (§3.8) |

Nothing else is asked of VTI to ship. `rooms/keys/present/0.3` (an earlier `validUntil` and a `grantId`) is already served at VTI `8da87dcc0`; whether the plugin sends them is the plugin maintainers'. A record floor held by the host is not asked (§5 item 8).

Blocked on people: the decisions of §11, all Alberto's except Q3 (Alberto and Brendan, with the schools) and Q5 (with the plugin's maintainers); the Keyring lane's owner (Q8).

## 11. Open questions

| Question | Blocks | Position | Gate |
|---|---|---|---|
| Q1. Is the earlier proposal's layered design (§3) this plan's design? | 7.2 to 7.8 | Recommended yes (§5 item 1) | owner: Alberto |
| Q2. Does the private chat's room search stay, with the offer notice, or follow the switch? | 7.3 (the notice and line) | Recommended: it stays, with the notice (§5 item 2) | owner: Alberto |
| Q3. May a room where minors post ever be turned on? | nothing; the default holds | No policy recommendation; a marked room stays mentions only meanwhile (§5 item 3) | owner: Alberto and Brendan |
| Q4. Build the curator's ceiling setting now, or owner-curated rooms only first? | 7.7 | Recommended: owner-curated first; the setting when a room-record write path exists (§5 item 4) | owner: Alberto |
| Q5. The `ext` name the plugin sends the grant under (`KEYRING_EXT`, §2): keep it, or change it to a reverse-DNS name this project owns? | 7.8 (the plugin tag it pins) | Recommended: a name this project owns, agreed with the plugin's maintainers before the gate; the VTA ignores it, so only the plugin's constant changes | owner: Alberto |
| Q6. Default end time | 7.4 | Recommended: 7 days, with 1 day and "Until I turn it off" (§5 item 5) | owner: Alberto |
| Q7. A second phone of the owner: should it show and change the room's switch? | nothing scheduled | **Assumption:** the setting is the phone's that turned it on; another phone sees the room's notices only. Fallback: US-15 stays not claimed | assumption |
| Q8. Who owns the Keyring lane? | 7.2 to 7.7 | Recommended: name an owner, who starts from the earlier draft code | owner: Alberto |

## 12. Reviews

| Rev | Companion |
|---|---|
| 1 | [`2026-12-28-al.md`](./room-read-plan/2026-12-28-al.md): the first draft: its sources (the agent connect plan's D69 and D71, the earlier proposal for layered room read access and its review, the earlier draft code, the plugin at `v0.8.4-fork.19`), how the leftover items map in, and a light check against the trees |
