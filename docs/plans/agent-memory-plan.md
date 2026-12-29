# Agent memory — one store for what a person tells their agents, and nothing lost when an agent is linked again

**Status:** Draft. Proposed for review; nothing here is built beyond what the agent connect plan already built, and nothing is decided beyond its D55, D59, D67 and D68.
<!-- plan-format: steps -->
<!-- plan-ui: yes -->
**Roadmap epic:** none yet.
**Scope:** Three gaps in how an agent's memory works today: a plain fact told to an agent is only offered as a profile note and never reaches another agent; the profile notes and the memories are two stores; and an agent linked again starts with an empty memory while its earlier one stays on the VTA, unseen.
**Companions:** [`agent-memory-plan/`](./agent-memory-plan/), dated reviews (§12).
**Parent / related:** [`agent-connect-plan.md`](./agent-connect-plan.md) (D55, D59, D61, D67, D68, agent-connect-plan §3.15 and agent-connect-plan §3.19, which this plan builds on and does not change); sibling `room-read-plan.md`, a separate draft (an agent reading a room's posts; memory in rooms is not that plan's either).

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

A person who tells their agent a plain fact about themselves ("I prefer short answers") today gets a card offering to add it to their profile, but it is never saved where their agents remember things, so a second agent can't recall it; only "Remember that …" saves. What they add lands in "Your profile", while what agents save lands in "Your memories": two stores, neither showing the other. And when a person erases this phone's link and pairs their agent again, the agent starts with a new, empty memory; the old one stays on their VTA, where no screen shows it. (§2)

This plan makes the profile and the memories one store: the person picks one memory as their shared memory, and a fact they add from an agent's suggestion goes there, where every agent they give that memory to can recall it. And it lists the memories of agents that are no longer connected, so the person can give one to an agent again or delete it. (§3)

**Who this is for** (§1.1)

- Person: someone with one or more AI agents linked to their VTA, who wants what they tell any agent remembered once, kept in one place, and never silently lost.
- Stories: 12.

```mermaid
flowchart LR
    chat["Agent's chat: a suggested note, 'Add' / 'Don't add'"] -->|"Add"| shared["Saved in the shared memory"]
    shared --> other["Another agent given the shared memory recalls it"]
    mem["Your memories"] -->|"opens a memory"| use["'Use as shared memory'"]
    use -->|"Share"| tagged["The row tagged 'Shared memory'"]
    mem --> earlier["'From agents no longer connected'"]
    earlier -->|"Change memories on an agent"| given["Given to an agent again"]
    earlier -->|"Delete memory"| gone["Deleted"]
```
The person's path, in this plan's copy: choosing the shared memory, adding a suggested fact to it, and finding an earlier agent's memory. (§6.1)

**Screens.** Not drawn yet; drawing them and a clickable mockup of Flows A to C is step 7.1, for the UI lane. (§6, §7.1)

**Walk through it.**
- *Choose the shared memory (Flow A):* 1. in "Your memories", the person opens a memory and taps "Use as shared memory"; 2. the sheet says sites and tools they allow will read what they saved there, and nothing is deleted; 3. "Share" tags the row "Shared memory", and the VTA moves the old profile notes into it. On a VTA that can't share memories, the screen says so.
- *A fact told to an agent (Flow B):* 1. the agent suggests a note in its chat; 2. the person taps "Add"; 3. it is saved in the shared memory, and the card says which agents can read it; 4. another agent that has the shared memory recalls it. If the VTA doesn't answer, the card says it doesn't know if it was added.
- *An earlier agent's memory (Flow C):* 1. "Your memories" shows "From agents no longer connected"; 2. the person opens one, gives it to an agent with "Change memories", or deletes it.
(§6.1)

**What it does not claim.** A fact is saved only when the person taps "Add"; an agent never saves one for them from this plan. Nothing here lets an agent use a person's memories in a room: that is a separate, open decision (§11 Q1). (§1, §5)

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Choosing the shared memory sets it on the VTA and is read back; a VTA without the setting says so | jest with a fake VTA (7.2) | CI | Planned |
| A suggested fact added by the person lands in the shared memory and another agent with that memory recalls it | jest (7.3); the two-agent row (7.6) | CI, lab | Planned |
| An earlier agent's memory is listed, can be given to an agent and deleted, and one still in use is not listed as earlier | jest (7.5); the re-pair row (7.6) | CI, lab | Planned |
| The agent's own words say where a fact goes | the plugin's tool-text tests (7.4) | the plugin's CI | Planned |
| The finished plan works on real phones and passes a UAT script with one check per story | release gate (§8) | Real devices, by hand | Planned |

**Where it stands:** a draft. The VTA serves the one store; Keyring has not built the setting. The open decisions below are Alberto's. (§2, §11)

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Is memory in rooms (an earlier proposal: memory slices, recall in a room on the owner's mention) part of this plan? | No: keep this plan to the three gaps; take that proposal up after room read ships, as its own revision, since it reverses D55 and D59 (§5 item 4) | Alberto | Nothing in this plan |
| Does this plan build the agent connect plan's "Use as shared memory" (its step 7.31, part 7)? | Yes, here; its design stays in the agent connect plan (§5 item 1) | Alberto | Blocks 7.2 |
| How does a second agent come to recall a fact the person added? | The person gives the agent the shared memory with "Change memories"; the card says which agents can read it now (§5 item 2) | Alberto | Blocks 7.3 |
| What happens to an earlier agent's memory? | List it under "From agents no longer connected", to give or delete; nothing automatic (§5 item 3) | Alberto | Blocks 7.5 |
| Should the agent also save a plain fact to its own memory, without a tap? | No: the person's "Add" is the save (§5 item 5) | Alberto, with the plugin's maintainers | Blocks 7.4 |
| Who builds Keyring's part | Name an owner for the Keyring lane (§10) | Alberto | Blocks 7.2 |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| A reply to a mention in a room never uses the owner's memories, and no onward-sharing report is sent into rooms (agent connect D55, D59) | Alberto | 2026-11-29, 2026-11-30 | The owner's memories stay in the private agent chat |
| Memories live in one store, with one shared memory that sites and tools the person allows can read (agent connect D67) | Alberto | 2026-12-05 | "yes to the general plan" |

**Not doing:** memory in rooms; an agent saving facts without the person's tap; one access screen per consumer (§1, §5).

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

**Scope.** Three gaps left by the agent connect work:
1. **A plain fact is not saved.** The plugin routes every fact a person states about themselves to `suggest_note`, a card in the agent's chat whose "Add" writes a profile note; it is never a memory item, so `memory_recall` (any agent's) never finds it, and only a fact the model chooses to `memory_save` ("Remember that …") is kept in the agent's own memory (§2).
2. **Two stores.** Profile notes ("Your profile", HCP entries) and memories ("Your memories", VTA contexts) are separate; one does not show in the other, and the card's confirmation names a third place ("Notes about you") that no screen is titled (§2).
3. **An earlier agent's memory is lost from view.** Each pairing makes the agent its own memory (D68). When the phone's agent records go (an erase of this phone's link, a new phone) and the person pairs again, the new pairing gets a new memory; the old one stays on the VTA, kept by the sweep because it holds items, and no screen lists it (§2).

The fix for 2 is the agent connect plan's one store (D67, agent-connect-plan §3.19), whose last unbuilt part this plan schedules; 1 and 3 are new here.

**Non-goals.** Memory in rooms: an agent recalling the person's memories when mentioned in a room reverses D55 and D59 and is an open decision (this plan's §5 item 4, this plan's §11 Q1). One access screen per consumer (agents, rooms, sites) is not built. Who saved an item, "Keep as mine" and the one-time review stay the agent connect plan's (agent-connect-plan §3.19).

**Non-claims.** The plan does not make a model provider forget what an agent recalled. It does not make a name an identity: an earlier agent's memory is never matched to a new pairing by name.

**Baseline.** Keyring: this repository's `feat/demo-leftovers-clean` at `2b477db83`. The plugin (`vta-agent-memory`): tag `v0.8.4-fork.19`, commit `19ef9ede8`. VTI: upstream main at `8da87dcc0` (vta-service 0.114.0, 2026-12-28).

### 1.1 User stories

**Personas:** Person: someone with one or more AI agents linked to their VTA, who wants what they tell any agent remembered once, kept in one place, and never silently lost.

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | Person | As a Person, I want to choose which memory sites and tools I allow can read, so that my profile and my memories are one place | After "Share", the memory's row is tagged "Shared memory" and the VTA returns it as the source | A | 7.2, `sharedMemory.test.ts` |
| US-2 | Person | As a Person, I want a fact I tell one agent and add to be saved once where my agents can recall it, so that I don't repeat myself | After "Add", the fact is an item in the shared memory, and the card says which agents can read it | B | 7.3, `suggestNote.test.ts` |
| US-3 | Person | As a Person, I want another agent to recall a fact I added from the first, so that switching agents loses nothing | An agent given the shared memory answers from the added fact | B3 | 7.6, two-agent row |
| US-4 | Person | As a Person who erased this phone's link and paired again, I want to find my agent's earlier memory, so that nothing it saved is lost | "Your memories" lists it under "From agents no longer connected" | C | 7.5, `earlierMemories.test.ts` |
| US-5 | Person | As a Person, I want to give an earlier memory to an agent, so that it can use what it saved before | "Change memories" on an agent offers the earlier memory, and after approval the agent can read it | C3 | 7.5, `earlierMemories.test.ts`; 7.6, re-pair row |
| US-6 | Person | As a Person, I want to delete an earlier memory I don't need, so that it doesn't stay on my VTA | "Delete memory" removes it, and it leaves the list | C4 | 7.5, `earlierMemories.test.ts` |
| US-7 | Person | As a Person whose VTA doesn't serve the shared-memory setting, I want to be told, so that I know why there is no choice | The screen shows "Your VTA doesn't share memories with sites or tools." and no "Use as shared memory" | A1v | 7.2, `sharedMemory.test.ts` |
| US-8 | Person | As a Person whose VTA needs a shared memory before notes can be added, I want to be told, so that "Add" doesn't fail silently | With no shared memory chosen on such a VTA, the card and "Add a note" say a shared memory must be chosen first | B1n | 7.3, `suggestNote.test.ts` |
| US-9 | Person | As a Person whose VTA doesn't answer, I want to know whether my fact was added, so that I don't lose it or add it twice | With no answer, "Your VTA didn't answer, so we don't know if it was added."; a refusal, "Couldn't add it. Nothing was sent. Try again." | B2w, B2e | 7.3, `suggestNote.test.ts` |
| US-10 | Person | As a Person with a second phone, I want a memory in use by an agent linked from that phone not shown as an earlier agent's, so that I don't delete it by mistake | A memory a live grant on the VTA names is not listed under "From agents no longer connected" | C1 | 7.5, `earlierMemories.test.ts` |
| US-11 | Person | As a Person with no earlier agents, I want no empty section, so that the list stays simple on first run | With none, "From agents no longer connected" is not shown | C1e | 7.5, `earlierMemories.test.ts` |
| US-12 | Person | As a Person who revoked an agent, I want its memory kept and listed, so that revoking doesn't lose what it saved | After Revoke, the agent's memory is listed under "From agents no longer connected" | C1 | 7.5, `earlierMemories.test.ts` |

A lost connection is US-9. Access revoked is US-12. A second device is US-10. First run and the empty state are US-11.

## 2. Current state

**The plugin, at `v0.8.4-fork.19`.**
- The channel's instructions say "Use `suggest_note` for every fact the person shares about themselves (…), one fact per note" (`src/channel.rs`, `INSTRUCTIONS`), and the skill says the same (`skills/agent-memory/SKILL.md`, "Suggesting a note for the person's profile"). `suggest_note` only sends a card; nothing is saved until the person taps Add.
- `memory_save` saves "a durable memory" when the model judges it so, "into the default memory (the one the person chose in Keyring, else the one named General if there is one)" (`src/server.rs`, its tool description); the agent connect plan's D68 made each agent's own memory its default and creates no "General".
- `context_query` "reads their profile notes only, never room posts" (`src/server.rs`), through a separate HCP identity; `memory_recall` reads `vta/memory` contexts and the offered rooms.

**Keyring, at `2b477db83`.**
- The suggestion card: `packages/core/src/modules/connected-agents/chat/suggestNote.ts`. "Add" is "Add a note"'s own save, `hcp/entries/create` in `general_preferences`; the card shows "Apps and schools you approve will be able to read it." and, after Add, "Added. It's under Notes about you." (`ConnectedAgents.AddToProfileDone`). The profile screen is titled "Your profile", with "On your profile" (`ConnectedAgents.YourProfile`, `ProfileOnIt`); no screen is titled "Notes about you".
- "Your memories" (`ConnectedAgents.MemoriesTitle`) lists every context but the persona context, the VTA's default and agents' own contexts, plus an agent's own context only when an agent record on this phone names it (`memories.ts` `listedMemories`); the picker never offers an agent's own context (`memories.ts` `pickerMemories`, `isMemoryContext`).
- Each pairing creates `keyring-agent-<10 base32>`, named "<name>'s memory" (`memories.ts` `createAgentContext`, `ConnectedAgents.AgentOwnMemory`). The leftover sweep deletes an agent context only when nothing names it and it holds nothing: "a context holding anything is a memory" (`agentContextSweep.ts`).
- No code sets the shared memory: nothing calls `hcp/context-sources/set` (a search of `packages` and `app` finds no `context-sources`). The agent connect plan's step 7.31 part 7 is unbuilt.

**VTI, at `8da87dcc0`.** The VTA serves the one store (`vta-service/src/operations/hcp_one_store.rs`). While no source is set, profile entries recorded before it are still served, and a create "has nowhere to go" and is refused (the test `legacy_entries_are_served_and_no_source_refuses`, `NotPermittedCause::NoContextSource`). Once a source is set, the VTA moves the earlier entries into it at boot and after each changed setting, leaving the old table as it was (`migrate_legacy`).

**The risk this creates.** On a VTA with the one store and no source set, "Add a note" and the card's "Add" are refused; Keyring sets no source. Which VTA versions the lab and the Farm run is not re-measured for this draft (§11 Q6).

## 3. Design

### 3.1 The shared memory (gap 2)

As agent-connect-plan §3.19 designs it, with no change: the person picks one of their memories as the shared memory ("Use as shared memory"), Keyring sets it with `hcp/context-sources/set`, found by discovery and failing closed, and the VTA's value is the truth. The memory's row is tagged "Shared memory". Once set, "Add a note" writes `user/note-<10 base32>` into the shared memory, and the VTA moves the earlier profile notes into it (this plan's §2). On a VTA that does not serve the setting, the row line is "Your VTA doesn't share memories with sites or tools." and "Add a note" keeps writing `hcp/entries/create`. On a VTA that serves the one store and has no source, "Add a note" and the card's "Add" are not offered as working actions; they say a shared memory must be chosen first, with a way to choose one (this plan's §6.2).

### 3.2 A fact the person adds lands in the shared memory (gap 1)

- The card's "Add" writes where "Add a note" writes (§3.1): the shared memory once one is set; `hcp/entries/create` on a VTA without the one store. Nothing else changes in the card's checks (`suggestNote.ts`).
- After Add, the card says where it went and who can read it (§6.2): in the shared memory, the agents whose grant names that memory, by name; on the older path, "Added. It's on your profile." (the confirmation now names a screen that exists).
- **How another agent recalls it.** An agent recalls through `memory_recall` over the memories its grant names. Each agent's grant names its own memory (D68) and any the person added with "Change memories" (D34's widening). **Conditional on §11 Q3:** recommended, a second agent recalls a fact once the person gives it the shared memory with "Change memories"; no agent gets the shared memory by default.
- **The plugin's words (7.4).** The tool text and skill say that a fact the person states goes to `suggest_note`, that once added it is in the person's shared memory, and that `memory_recall` reads it where the agent has that memory; `memory_save`'s text drops "else the one named General"; `context_query`'s text says it reads the shared memory as sites see it. The agent does not also `memory_save` a plain fact (§5 item 5).

### 3.3 An earlier agent's memory (gap 3)

- **Which memories are earlier agents'.** A context with the agent-context prefix (`keyring-agent-`) that holds at least one item, that no agent record on this phone names (`contexts`, `memoryContexts`), and that no live ACL entry on the VTA names (`act.contexts`). One a live entry names is in use, perhaps by an agent linked from another phone, and is not listed as earlier. Nothing is decided on a listing that failed or came back partial: "don't know" lists nothing new, as the sweep does.
- **Where.** "Your memories" gains a section "From agents no longer connected", after the other memories, shown only when it has a row. Each row is the context's name ("<name>'s memory"), with the tag "No longer connected"; opening it shows the existing memory screen with the line "No agent can use this memory now." and its items.
- **Giving it to an agent.** "Change memories" on an agent's details offers earlier agents' memories in the picker, under the same heading; choosing one is the existing widening (D34), with the owner's approval. Then it is named by that agent's grant and leaves the section.
- **Deleting it.** The existing "Delete memory" flow, unchanged.
- **Nothing automatic.** No memory is matched to a new pairing by name, offered at pairing, or deleted with a revoke. The sweep is unchanged.
- **Re-pairing quickly.** A pairing's key swap moves the agent's access entry to the new key, and the VTA moves an entry at most twice in ten minutes (§4), so a third re-pair within ten minutes is refused by the VTA. This plan adds no re-pair path of its own; the existing pairing's refusal stands.

### 3.4 Compatibility

| VTA | Result |
|---|---|
| without the one store | as today: "Add" writes a profile note; "Use as shared memory" is not offered; the row line says the VTA doesn't share memories |
| with the one store, no source set | "Add" and "Add a note" ask for a shared memory first; earlier profile notes still served |
| with a source set | "Add" writes into the shared memory; the VTA moves earlier notes into it |

Earlier agents' memories (§3.3) work on any VTA that serves memory.

## 4. Constraints (cited)

| Constraint | Source |
|---|---|
| "HCP sees exactly one memory, the person's **shared memory**; every other memory stays `vta/memory`-only." | agent-connect-plan §3.19 |
| A create with no source set "has nowhere to go" and is refused; earlier entries are "still served, once". | VTI `vta-service/src/operations/hcp_one_store.rs`, the test `legacy_entries_are_served_and_no_source_refuses`, at `8da87dcc0` |
| Earlier entries are moved into the source "at boot and after each changed setting"; "Skipped, and still served from `hcp_entries`: everything while no source is set". | the same file, `migrate_legacy`, at `8da87dcc0` |
| The sweep keeps a context that holds anything: "a context holding anything is a memory". | `packages/core/src/modules/connected-agents/agentContextSweep.ts` |
| "an access entry moves to a new key at most twice in ten minutes"; a pairing's swap moves the entry, so a third re-pair within ten minutes is refused. | VTI upstream `2a0e89ee` |
| Each newly paired agent gets a memory of its own; "the connect form offers no memory, and other memories are added later from the agent's details". | agent-connect-plan §5, D68 |

## 5. Decisions and rejected alternatives

Each item is a decision this plan asks for, with its recommendation first. None is decided (§11).

1. **Build "Use as shared memory" here (open, this plan's §11 Q2).** Recommended: this plan schedules the agent connect plan's step 7.31 part 7, whose design stays in agent-connect-plan §3.19; when it merges, both plans name the PR. Pros: one owner for the memory gaps. Cons: two plans name one step. Alternative: leave it in the agent connect plan and make this plan wait on it.
2. **How a second agent recalls a fact (open, §11 Q3).** Recommended: (a) the person gives the agent the shared memory with "Change memories", and the card names the agents that can read it now. Alternatives: (b) every new agent gets read access to the shared memory at pairing (changes D68's "no choice at pairing" and widens every agent by default); (c) the card's "Add" asks which agents may read it (a choice before the person knows what each agent is for, which D68 rejected for pairing).
3. **An earlier agent's memory (open, §11 Q4).** Recommended: list it, to give or delete (§3.3). Rejected: match it to a new pairing by the agent's name (a name is not an identity); delete it with the revoke (loses what the person may want, and the sweep deliberately keeps it); offer it at pairing (D68's "no choice at pairing").
4. **Memory in rooms (open, §11 Q1).** An earlier proposal (2026-12-07) makes memory "one store with switchable slices": a slice is an HCP category over the shared memory, each consumer (the private chat, an agent in one room, a site) has its own grant naming the categories it may read, and in a room the agent may recall only on the owner's own mention, in a room where the owner turned on "Use my memories here", under the room's ceiling, with a notice and an end time, from low-sensitivity categories only, with the reply held for the owner's "Post" and nothing saved from rooms. It reverses D55 and D59 for rooms. Recommended: not in this plan's build; take it up after the room read plan ships, as a revision of this plan, since it builds on that plan's ceiling, notice and end time. Its unification of the accidental silos is this plan's §3.1, and its listing of other agents' memories in the picker is this plan's §3.3.
5. **No save without a tap (open, §11 Q5).** Recommended: the agent suggests and the person adds; it does not also `memory_save` a plain fact. Rejected: saving each plain fact to the agent's own memory as inferred (saved without the person's tap, kept in one agent's memory only, so a second agent still cannot recall it); keeping "Remember that …" as the only way (the gap itself).
6. **Not now: one access screen per consumer.** One place for every grant by category; for later, with memory in rooms.

## 6. UX: screens, states, copy, accessibility

The copy is exact. Strings named as existing are the app's today; the others are proposed in this draft. None is drawn yet (step 7.1).

### 6.1 Flow walkthroughs

#### Flow A: Choose the shared memory

**Who:** Person
**Entry:** "Your memories", a memory's screen
**Preconditions:** the VTA serves the shared-memory setting
**Stories:** US-1, US-7

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | A memory (existing; not drawn) | the memory's items, and "Use as shared memory" | taps "Use as shared memory" | — | A2 | 7.2, `sharedMemory.test.ts` |
| A1v | Your memories, VTA without the setting (existing; not drawn) | "Your VTA doesn't share memories with sites or tools." | nothing | offers no "Use as shared memory" | end | 7.2, `sharedMemory.test.ts` |
| A2 | Share sheet (not drawn) | with a shared memory already: "Share "<memory>" instead of "<old>"?", "Sites and tools you allow will read the memories you saved in "<memory>". Memories in "<old>" stop being shared. Nothing is deleted."; with none: "Share "<memory>"?", "Sites and tools you allow will read the memories you saved in "<memory>". Nothing is deleted."; "Share", "Not now" | taps "Share" | `hcp/context-sources/set`, then reads it back | A3, A2w or A2e | 7.2, `sharedMemory.test.ts` |
| A2w | Share sheet, waiting (not drawn) | "Share" busy; no new words | waits | — | A3 or A2e | 7.2, `sharedMemory.test.ts` |
| A2e | Share sheet, not changed (not drawn) | "That didn't change. Try again." | tries again, or "Not now" | nothing changed on the VTA | A2 | 7.2, `sharedMemory.test.ts` |
| A3 | Your memories (existing; not drawn) | the row tagged "Shared memory", "Sites and tools you allow can read the ones you saved yourself." | nothing | the VTA moves the earlier profile notes into it | end | 7.2, `sharedMemory.test.ts` |

**Alternate states:** empty none, because the action is on a memory that exists · error A2e · waiting A2w · expired none, because the setting has no end · cancel "Not now" leaves the setting as it was · permission denied none, because agent-connect-plan §3.19 asks no check for this setting

#### Flow B: A fact told to an agent

**Who:** Person
**Entry:** an agent's chat, a suggested note card
**Preconditions:** the agent sent `suggest_note`
**Stories:** US-2, US-3, US-8, US-9

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B1 | Agent's chat, the card (existing; not drawn) | the suggested text, who will be able to read it, "Add", "Don't add" | taps "Add" | writes it where "Add a note" writes (§3.1) | B2, B2w or B2e | 7.3, `suggestNote.test.ts` |
| B1n | The card, no shared memory chosen (not drawn) | "Choose a shared memory first, so this can be saved where your agents can find it.", "Choose" | taps "Choose" | opens "Your memories" | A1 | 7.3, `suggestNote.test.ts` |
| B2 | The card, added (not drawn) | in the shared memory: "Added to "<memory>". <agents> can read it." (or "Added to "<memory>". No agent can read it yet."); on the older path: "Added. It's on your profile." | reads it | — | B3 | 7.3, `suggestNote.test.ts` |
| B2w | The card, no answer (existing) | "Your VTA didn't answer, so we don't know if it was added." | waits, or looks in the memory | — | B1 | 7.3, `suggestNote.test.ts` |
| B2e | The card, refused (existing) | "Couldn't add it. Nothing was sent. Try again." | taps "Add" again | — | B1 | 7.3, `suggestNote.test.ts` |
| B3 | Another agent's chat (existing) | the person asks; the agent answers from the added fact | asks | the agent's `memory_recall` over the shared memory, which its grant names | end | 7.6, two-agent row |
| B3n | Another agent's details (existing) | "Change memories" | adds the shared memory | the existing widening, with approval | B3 | 7.6, two-agent row |

**Alternate states:** empty none, because a card exists only with a suggestion · error B2e · waiting B2w · expired none, because a suggestion has no end · cancel "Don't add" writes nothing · permission denied B3n (an agent without the shared memory cannot recall it until the person gives it)

#### Flow C: An earlier agent's memory

**Who:** Person
**Entry:** "Your memories"
**Preconditions:** a memory of an agent no longer connected, holding items
**Stories:** US-4, US-5, US-6, US-10, US-11, US-12

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| C1 | Your memories (not drawn) | the section "From agents no longer connected", rows "<name>'s memory" tagged "No longer connected" | taps a row | lists per §3.3: prefix, items, no record here, no live entry | C2 | 7.5, `earlierMemories.test.ts` |
| C1e | Your memories, none (existing) | no such section | nothing | — | end | 7.5, `earlierMemories.test.ts` |
| C2 | A memory (existing; not drawn) | "No agent can use this memory now.", its items, "Delete memory" | reads it, or deletes it | — | C3 or C4 | 7.5, `earlierMemories.test.ts` |
| C3 | An agent's details, "Change memories" (existing; not drawn) | the picker with "From agents no longer connected" | picks the memory, approves | the existing widening (D34) | end | 7.5, `earlierMemories.test.ts`; 7.6, re-pair row |
| C4 | Delete memory (existing) | the existing delete sheet | confirms | the existing delete | C1 | 7.5, `earlierMemories.test.ts` |

**Alternate states:** empty C1e · error the existing load error, "Couldn't load your memories." · waiting the existing loading state of "Your memories" · expired none, because a memory has no end · cancel the existing cancel of the picker and the delete sheet · permission denied the existing approval in C3, declined, leaves the memory listed

### 6.2 Copy, in one place

Existing, unchanged: "Your memories", "Your VTA doesn't share memories with sites or tools.", "Sites and tools you allow can read the ones you saved yourself.", the share sheet with an old shared memory, "Share", "Not now", "Add", "Don't add", "Your VTA didn't answer, so we don't know if it was added.", "Couldn't add it. Nothing was sent. Try again.", "Change memories", "Couldn't load your memories.", the delete sheet. Changed: "Added. It's under Notes about you." becomes "Added. It's on your profile.". New, proposed in this draft: "Use as shared memory" as the action's label; "Share "<memory>"?" and its body; "That didn't change. Try again."; "Choose a shared memory first, so this can be saved where your agents can find it." and "Choose"; "Added to "<memory>". <agents> can read it." and "Added to "<memory>". No agent can read it yet."; "From agents no longer connected"; "No longer connected"; "No agent can use this memory now.". `<agents>` is the agents' names joined in the locale's list form. All under `ConnectedAgents.*` in the three locale files; each new action has an accessibility label equal to its words.

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase. Agree the contract between them first. Where the logic or a backend is not ready, use a simple stand-in, where practical and not onerous, and say so on screen; don't spend time on elaborate stand-ins. Order the steps so that a person can try each flow, as far as it is built, as early as possible. Each step states what a person can newly see or do when it merges, or "nothing visible" with the reason.

The plan drives straight to completion, with no intermediate releases and one release gate at the end (§8). Phases: **1** the mockups (7.1), the shared memory (7.2), earlier agents' memories (7.5) and the plugin's words (7.4), side by side, after which a person can try Flows A and C; **2** the card into the shared memory (7.3), after which Flow B; **3** the tests across agents (7.6).

| Lane | Owner | Steps |
|---|---|---|
| UI/UX | the UI lane | 7.1 |
| Keyring | not named yet (§11 Q7) | 7.2, 7.3, 7.5 |
| Plugin | the plugin's maintainers | 7.4 |
| Test | the test lane | 7.6 |

```mermaid
flowchart LR
    s1["7.1 Mockups"]
    s2["7.2 Shared memory"]
    s3["7.3 The card into it"]
    s4["7.4 Plugin words"]
    s5["7.5 Earlier memories"]
    s6["7.6 Two agents, and re-pair"]
    s2 --> s3
    s3 --> s6
    s4 --> s6
    s5 --> s6
    linkStyle 0 stroke-width:4px
    linkStyle 1 stroke-width:4px
```
The critical path, thick: 7.2, 7.3, 7.6. 7.1, 7.4 and 7.5 run in parallel with it.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 6 | 7.1 | feat/agent-memory | none |
| 2 of 6 | 7.2 | feat/agent-memory | none |
| 3 of 6 | 7.3 | PR 2 | PR 2 |
| 4 of 6 | 7.4 | the plugin's repository | none |
| 5 of 6 | 7.5 | feat/agent-memory | none |
| 6 of 6 | 7.6 | PR 3 | PR 3, PR 4, PR 5 |

### 7.1 Mockups and a clickable mockup

**Owner:** the UI lane

**Visible:** nothing in the app, because it draws the screens; a reviewer can click through Flows A to C.

Draw every "not drawn" frame of §6.1 with `scripts/plans/mockup-kit`, in `agent-memory-plan/mockups/mockups.ts`, with §6's copy verbatim, regenerate the contact sheet, embed it in the Overview, and link each SVG from its frame. Build a clickable mockup of Flows A to C as `agent-memory-plan/mockups/agent-memory.html`, linked from the Overview. Acceptance: `check-plans.ts` passes with the sheet embedded; Alberto walks through the clickable mockup and his review is recorded in a dated companion.

### 7.2 The shared memory on the VTA

**Owner:** Keyring lane

**Visible:** a person can choose their shared memory, and see it tagged (Flow A).

§3.1; the agent connect plan's step 7.31 part 7 (§11 Q2). Acceptance, with a fake VTA: the setting is found by discovery and fails closed; "Share" sets it and reads it back, and the row is tagged only after the read-back; a refusal shows A2e and changes nothing; a VTA without the setting shows A1v and no action; on a VTA with the one store and no source, "Add a note" says a shared memory must be chosen first; once set, "Add a note" writes `user/note-<10 base32>` with `expectedVersion: 0` into the shared memory.

**Fallback:** if VTI-Q54's task is not served by the person's VTA, "Add a note" keeps writing profile notes and no shared memory is offered (§3.4).

### 7.3 A suggested fact into the shared memory

**Owner:** Keyring lane

**Visible:** a person who taps "Add" on an agent's suggestion sees it saved in their shared memory and which agents can read it (Flow B).

§3.2. Acceptance: with a source set, "Add" writes the trimmed text as a `user/note-…` item in the shared memory and the card shows B2 with the agents whose grant names it; with none on a one-store VTA, B1n and nothing written; on a VTA without the one store, `hcp/entries/create` as today and "Added. It's on your profile."; no answer shows B2w and a retry writes under the same key; a refusal shows B2e; "Don't add" writes nothing; a copy of one suggestion is still one card.

### 7.4 The plugin's words

**Owner:** the plugin's maintainers

**Visible:** nothing on the phone, because it changes the agent's tool text; the agent says where a fact goes.

§3.2, "The plugin's words": the channel instructions, the skill, and the descriptions of `suggest_note`, `memory_save`, `memory_recall` and `context_query`. Acceptance: the plugin's tool-text tests updated; no tool behaviour changes; a plugin release that Keyring's tests pin.

### 7.5 Earlier agents' memories

**Owner:** Keyring lane

**Visible:** a person can see the memories of agents no longer connected, give one to an agent, or delete it (Flow C).

§3.3. Acceptance, with a fake VTA: an agent context with items and no record and no live entry is listed; one a live entry names is not (a second phone's agent); an empty one is not; a failed or partial listing lists nothing new; the picker offers listed ones under the heading and choosing one goes through the existing widening; deleting one uses the existing delete; with none, no section; after a Revoke, the agent's memory is listed.

### 7.6 Two agents, and a re-pair

**Owner:** the test lane

**Visible:** nothing in the app, because it adds tests; the gate shows a fact recalled by a second agent and an earlier memory found again.

Two rows, in the lab with the plugin at the release 7.4 pins and a scripted model: (1) agent A suggests "I prefer short answers", the person adds it, agent B, given the shared memory, recalls it; agent C, not given it, does not; (2) a paired agent saves a memory, the phone's link is erased and the agent paired again, the earlier memory is listed under "From agents no longer connected" and, given to the new pairing, recalled by it. Row (2) pairs again at most twice within ten minutes, so the run never meets the VTA's limit on moving an entry to a new key (§4). Acceptance: both rows pass and are recorded in a dated companion with the VTA version and the plugin tag.

## 8. Testing

- **Unit (jest, `packages/core`):** 7.2, 7.3 and 7.5 in `modules/connected-agents/__tests__/` and `modules/connected-agents/chat/__tests__/`, with a fake VTA. Command: `cd packages/core && TZ=GMT yarn jest <the changed test files>`. Negative cases are in each step's acceptance. CI: Code Quality.
- **The plugin (7.4):** its own tool-text tests, in its CI.
- **Lab (7.6):** the two rows against a VTA with the one store, by hand, recorded; a scripted model shows the wiring, not a real AI service's answer.
- **Devices:** nothing here needs hardware.
- **Requested testing requirements:** none beyond this plan's stories.

**Human checkpoints and UAT.** Where people review and test this plan, under [`../TESTING.md`](../TESTING.md), "The regime, and where people review and test".

- **Plan sign-off:** Alberto reads §1.1, §6.1 and the open questions, and walks the clickable mockup (7.1), before 7.2 merges.
- **Security-boundary PRs, read by a person:** 7.2 (what sites and tools can read) and 7.5 (giving a memory to an agent).
- **Tryouts, non-blocking:** after 7.2 (Flow A), 7.5 (Flow C) and 7.3 (Flow B), on an emulator, a simulator or a phone. No step waits for a tryout.
- **The release gate, once, at the end:** the exit demonstration, the UAT, the person review of every product area and the "fix before release" bar of [`../TESTING.md`](../TESTING.md).
- **Exit demonstration, on real devices** (one iOS and one Android phone, plus a computer running two agents), recorded in a dated companion: Flows A to C, with the fact recalled by the second agent.

| Story id | Check | Device(s) |
|---|---|---|
| US-1 | After "Share", the row is tagged "Shared memory" | Any device |
| US-2 | After "Add", the fact is in the shared memory and the card names who can read it | Any device, agent |
| US-3 | An agent given the shared memory answers from the added fact | Any device, two agents |
| US-4 | After an erase and a re-pair, the earlier memory is listed | Any device, agent |
| US-5 | "Change memories" offers the earlier memory and, after approval, the agent can read it | Any device, agent |
| US-6 | "Delete memory" removes an earlier memory from the list | Any device |
| US-7 | A VTA without the setting shows "Your VTA doesn't share memories with sites or tools." | Any device, lab |
| US-8 | With no shared memory on a one-store VTA, the card asks to choose one first | Any device, lab |
| US-9 | No answer and a refusal each show their line | Any device, lab |
| US-10 | A memory a live grant names is not listed as an earlier agent's | Two devices |
| US-11 | With no earlier agents, no section shows | Any device |
| US-12 | After Revoke, the agent's memory is listed | Any device, agent |

## 9. Security, privacy, migration and rollout

- **What is exposed, to whom:** choosing the shared memory lets sites and tools the person approves read what the person saved there (D67); facts added from cards land there, so the card names who can read it. Giving an earlier memory to an agent widens that agent's grant, with the person's approval. Nothing leaves the person's VTA without an approval it already needs.
- **Threats considered:** a memory deleted by mistake (only earlier agents' memories are listed, never one a live grant names; delete asks first); a memory shared by mistake (the share sheet says what is shared and that nothing is deleted); a fact attributed to the wrong place (the card says where it went).
- **Migration:** the VTA moves earlier profile notes into the shared memory once it is set (§2); Keyring migrates nothing itself. Earlier agents' memories need no migration: they are listed from what the VTA holds.
- **Rollout and rollback:** over the air, behind the agent connect switches already in place. Rolling back leaves the VTA's setting as the person set it; the VTA keeps serving.

## 10. Upstream asks and blocked on whom

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| The shared-memory setting and who counts as the person | VTI-Q54 | 7.2 | profile notes as today; no shared memory offered (§3.4) |

Nothing else is asked of VTI. Blocked on people: the decisions of §11, all Alberto's (Q5 with the plugin's maintainers); the Keyring lane's owner (Q7); the plugin release that 7.4 makes.

## 11. Open questions

| Question | Blocks | Position | Gate |
|---|---|---|---|
| Q1. Memory in rooms: is the earlier memory-slices proposal part of this plan? | nothing in this plan | Recommended: no; a revision after the room read plan ships (§5 item 4) | owner: Alberto |
| Q2. Does this plan build "Use as shared memory" (the agent connect plan's step 7.31 part 7)? | 7.2 | Recommended: yes, design unchanged (§5 item 1) | owner: Alberto |
| Q3. How does a second agent come to recall an added fact? | 7.3 | Recommended: the person gives it the shared memory with "Change memories"; the card names who can read it (§5 item 2) | owner: Alberto |
| Q4. What happens to an earlier agent's memory? | 7.5 | Recommended: listed, to give or delete; nothing automatic (§5 item 3) | owner: Alberto |
| Q5. Should the agent also save a plain fact without a tap? | 7.4 | Recommended: no (§5 item 5) | owner: Alberto |
| Q6. Which VTA versions do the lab and the Farm run, given that a one-store VTA with no source refuses new notes? | 7.2 | **Assumption:** some VTAs people use already serve the one store. Fallback: 7.2's B1n and A1 handle it, and 7.2 ships before any upgrade past the one-store release for people who use profile notes | assumption |
| Q7. Who owns the Keyring lane? | 7.2, 7.3, 7.5 | Recommended: name an owner | owner: Alberto |

## 12. Reviews

| Rev | Companion |
|---|---|
| 1 | [`2026-12-28-al.md`](./agent-memory-plan/2026-12-28-al.md): the first draft: its sources (the agent connect plan's D55, D59, D67, D68 and its one-store design, the earlier memory-slices proposal, the plugin at `v0.8.4-fork.19`, VTI's one store), how the three leftover items map in, and a light check against the trees |
