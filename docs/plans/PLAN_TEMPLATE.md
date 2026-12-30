# Plan template

Copy the block for what you are writing. Rules are in [`CLAUDE.md`](./CLAUDE.md);
the overview is written last, with the
[`technical-plan-humanizer`](../../.claude/skills/technical-plan-humanizer/SKILL.md)
skill. Delete any heading that does not apply only after writing "not applicable"
and the reason in its place once, so the omission is a decision.

## A plan (or a subtask plan)

````markdown
# <Name> — <what it does, in a few words>

**Status:** Draft | Proposed | Accepted, building | Implemented. <one line on where it stands>   <!-- Implemented only when the last stacked PR has merged and a companion records the deviations (CLAUDE.md, "When the plan is done") -->
<!-- opt-in marker, alone on its line in the header block: the checker then enforces lanes, owners, visible outcomes and upstream asks (CLAUDE.md, "Steps, lanes and upstream asks"). Every new plan carries it -->
<!-- plan-format: steps -->
<!-- only when the plan has a user-facing flow but no mockups and no §6 UX section yet: the checker then asks for user stories and flow walkthroughs (CLAUDE.md, "User stories", "Flow walkthroughs") -->
<!-- plan-ui: yes -->
**Roadmap epic:** <link, if any>
**Scope:** <one sentence>
**Companions:** [`<plan-name>/`](./<plan-name>/) — review index in §<n>
**Parent / related:** <links>

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

<2–4 plain sentences: what a person does and sees, and why. No protocol terms. (§n)>

**Who this is for** (§1.1)

- <Persona>: <who they are and what they want, in the words of §1.1's personas line>
- <Persona>: <…>
- Stories: <n><, and <n> dropped>. Or "No user-facing flow (§1.1)."

```mermaid
flowchart LR
    <the journey: what each person taps and sees, screen by screen, in the plan's copy>
```
<Caption: what to look at. (§n)>

![Screens 1–2: 1. <one-line caption>; 2. <one-line caption>](./<plan-name>/mockups/sheet.png)

<Caption: what the screens show, in flow order, in one line. (§n)>
Sources (SVG, generated from [`mockups.ts`](./<plan-name>/mockups/mockups.ts)):
[1 <screen>](./<plan-name>/mockups/01-<screen>.svg) ·
[2 <screen>](./<plan-name>/mockups/02-<screen>-<state>.svg)

<Assumed in these mockups, when any: each `<…>` stand-in and why. Or delete.>

<Not drawn, because their copy is not defined yet: <screens> (§n). Or delete when every screen is drawn.>

**Walk through it.** <For each flow in §6.1, one line per main frame, in order, naming
the screen number on the sheet: "1. <who> opens <entry> and sees <screen 1>; 2. taps
<action> and sees <screen 2>; …", then one line for what happens when it fails, waits
or expires. Or the video link and its length. Or "No user-facing flow (§6.1)." (§6.1)>

<What it does not claim, and what it adds. (§n)>

<When the reader needs it: "How it works underneath", with the sequence or architecture diagram and its caption. (§n)>

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|

**Where it stands:** <status in a line; blockers and on whom. (§n)>

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| <question> | <recommendation and a short reason, or "None yet, because …"> | <name or role, or "Not named"> | <date, step or "Not stated"> |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| <decision taken, in the present tense> | <name or role> | <date> | <the reason, in a clause; the argument lives in a dated companion> |

**Not doing:** <non-goals and non-claims. (§n)>

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

<Scope, non-goals and what the plan does not claim; the baseline commits.>

**Not in this plan:** <stretch work nobody asked for: one line each, pointing to its full write-up (the Appendix below, or a numbered design section). Unscheduled, never only a line (CLAUDE.md, "Not in this plan: stretch work"). Or delete.>

### 1.1 User stories

<!-- Required when the plan adds or changes a user-facing flow (CLAUDE.md, "User stories"). Written before the design, the mockups and the flow walkthroughs: each flow in §6.1 walks through one or more of these stories. With none, replace this subsection's body with the one line:
User stories: not applicable, because <one-line reason>. -->

**Personas:** <persona>: <one line, who they are and what they want> · <persona>: <…>   <!-- each persona named once, then used by that name in the table. Say "group", never "circle" -->

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | <persona> | As a <persona>, I want <goal>, so that <reason> | <one observable sentence: what the person sees or can do> | A | 7.1, <test file or e2e name> |
| US-2 | <persona> | As a <persona>, I want <to be told when access is revoked while I am using it>, so that <…> | <…> | A2e | 7.2, <test> |
| US-3 | <persona> | As a <persona>, I want <to open the app for the first time and see where to start>, so that <…> | <…> | A1 | 7.3, <test> |
| US-4 | <persona> | As a <persona>, I want <…>, so that <…> | <…> | B | not claimed, because <reason> |
| US-5 | <persona> | <the story as it was> | — | — | dropped: <why and when> |

<!-- Story ids are stable: never renumber; a dropped story keeps its row, marked "dropped:" under Step / test. Flow names a §6.1 flow id (A) or frame id (A2e); Step / test names the §7 step and the §8 test, or "not claimed, because …". Include stories for failure and edge states, not only the happy path: access revoked during an action, a lost connection, a second client or device, the empty state, first run. -->
## 2. Current state
## 3. Design
## 4. Constraints (cited)
## 5. Decisions and rejected alternatives
## 6. UX: screens, states, copy, accessibility   <!-- when there is UI; mockups: <plan-name>/mockups/mockups.ts, drawn with scripts/plans/mockup-kit. With no UI, the body opens "Not applicable" and the reason -->

### 6.1 Flow walkthroughs

<!-- Required when the plan adds or changes a user-facing flow (CLAUDE.md, "Flow walkthroughs"). Each flow walks through the §1.1 stories it names on its **Stories:** line, and every live story is walked through by some flow or frame. With none, replace this subsection's body with the one line:
Flow walkthroughs: not applicable, because <one-line reason>. -->

#### Flow A: <what the person does, e.g. Connect an agent>

**Who:** <the role doing it: holder, room owner, witness operator>
**Entry:** <where it starts: the screen and control, a scanned code, a notification>
**Preconditions:** <what is true before frame A1: onboarded, online, has a contact>
**Stories:** <the §1.1 story ids this flow walks through: US-1, US-2>

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | [01 <screen>](./<plan-name>/mockups/01-<screen>.svg) | "<exact header title>", "<exact body copy>", "<button label>" | taps "<button label>" | <what the app and any server do> | A2 | <7.n>, <test file or e2e name> |
| A2 | [02 <screen>](./<plan-name>/mockups/02-<screen>-<state>.svg) | "<exact copy>" | <action> | <…> | end | <7.n>, <test> |
| A2w | <screen>, waiting | "<exact waiting copy>" | waits | <what it waits for, and for how long> | A2 or A2x | <7.n>, <test> |
| A2e | <screen>, error | "<exact error copy>" | taps "<Try again>" | <…> | A1 | <7.n>, <test> |

**Alternate states:** empty <frame, or "none, because …"> · error <A2e> · waiting <A2w> · expired <frame, or "none, because …"> · cancel <frame where back or Cancel leads> · permission denied <frame, or "none, because no permission is asked">

<!-- A video instead of, or as well as, the frames table, when motion, timing, haptics, a biometric prompt or device-only behaviour matters. The recording is linked, never committed:
**Video:** [<title>](<organisation-owned link>), kept by <who keeps it>, recorded <YYYY-MM-DD>, sha256 <hash of the file>

| Time | Frame | Sees | Does | System does | Step, test |
|---|---|---|---|---|---|
| 0:00 | A1 | "<exact copy>" | <action> | <…> | <7.n>, <test> |
-->

<!-- A flow whose screens are unchanged from a walkthrough already written:
#### Flow B: <name>
**Unchanged from:** [<plan> Flow <x>](./<plan>.md#flow-<x>) -->

### 6.2 <Screen, state, copy and accessibility detail, one subsection per screen or group>
## 7. Steps and acceptance criteria   <!-- one step = one PR in the stack (CLAUDE.md, "Implementing a plan: stacked PRs"); the plan drives straight to completion, with no intermediate releases (CLAUDE.md, "Steps, lanes and upstream asks") -->

### 7.0 Lanes and order

<!-- Keep this instruction in the plan. -->
Build each user flow's screens and business logic in parallel, in the same phase.
Agree the contract between them first. Where the logic or a backend is not ready,
use a simple stand-in, where practical and not onerous, and say so on screen;
don't spend time on elaborate stand-ins. Order the steps so that a person can try
each flow, as far as it is built, as early as possible. Each step states what a
person can newly see or do when it merges, or "nothing visible" with the reason.

| Lane | Owner | Steps |
|---|---|---|
| <UI/UX, core, plugin or another repo, upstream, test> | <name or role> | <7.1, 7.3> |

```mermaid
flowchart LR
    <the steps as nodes, the dependencies as arrows, the critical path drawn thick (`linkStyle … stroke-width:4px`) and named in the caption>
```
<Caption: which path is critical and which steps can run in parallel.>

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 3 | 7.1 | feat/<plan-name> | none |
| 2 of 3 | 7.2 | feat/<plan-name> | none |
| 3 of 3 | 7.3 | PR 1 | PR 1, PR 2 |

<Each major phase (a group of steps this plan names as a phase: a vertical slice
of flows a person can try) is built as a PR, or the several the table lists,
stacked on top of the previous phase's work, so a reviewer sees one phase at a
time. Open each stacked PR as its phase is finished, while the next phase is
being built; do not hold them all until the end of the development work. Say here
which steps make up each phase and which flows a person can try after it.>

<A step is one PR and can proceed in parallel with another when neither is in the
other's "can start after". Name only what a step really builds on.>

### 7.1 <Step title>

**Owner:** <name or role>

**Visible:** <what a person can newly see or do when this merges, or "nothing visible, because <reason>">

<What changes, and the acceptance criteria, each checkable.>

**Fallback:** <only when the step names a VTI-Qn or VTI-NN: what works without the backend change>
## 8. Testing   <!-- built in parallel: also say which stories are `device` or `judgement`, the review areas, the speed budget of each main flow, where the screen strings are listed, and the setup items (../TESTING.md, "Layered testing for parallel agent builds"). -->
<!-- the test tiers that prove each claim (CLAUDE.md, "The test plan"), ending with "Human checkpoints and UAT": security-boundary steps, the non-blocking tryout of each flow as it becomes usable (emulator, simulator or real device), and the one release gate: exit demonstration on real devices, the UAT table `Story id | Check | Device(s)` (one row per §1.1 story), the person review of every product area and joint runs (../TESTING.md, "The regime, and where people review and test") -->
## 9. Security, privacy, migration and rollout
## 10. Upstream asks and blocked on whom   <!-- every VTI-Qn / VTI-NN is registered in docs/VTI_UPSTREAM_FINDINGS.md under its feature (CLAUDE.md checklist, "Upstream gaps"). An ask is recorded here, not filed or tracked: no link, status or response columns -->

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| <what we want from upstream> | <VTI-Qn or VTI-NN> | <7.3> | <what works without the backend change> |

Anything else this plan is blocked on, and on whom (people, decisions, devices), follows the table.
## 11. Open questions

<!-- When the plan is built in parallel (CLAUDE.md, "Building in parallel"), record the planning gate here: one row per question, each resolved or an assumption with a fallback before the work it blocks starts. Also add <plan-name>.graph.json beside this file. -->

| Question | Blocks | Position | Gate |
|---|---|---|---|
| <question, with the evidence read> | <steps> | <resolved: … / **Assumption:** … Fallback: …> | <passed, assumption, or owner: <name>> |
## 12. Reviews

| Rev | Companion |
|---|---|

## Appendix — Not in this plan

<!-- Only when the plan holds stretch work (CLAUDE.md, "Not in this plan: stretch work"). Kept in full and unscheduled: outside the graph, stack table, phases, §7 and the release gate; nothing scheduled depends on it. Delete when there is none. -->

| Story id | Persona | Story | Acceptance | Flow, step, test |
|---|---|---|---|---|
| US-9 | <persona> | As a <persona>, I want <goal>, so that <reason> | <observable sentence> | X, step 7.9, <test> |

#### Flow X: <name>

<The same fields, frames table and alternate states as in §6.1; its screens are mockups marked "Not in this plan".>

### Step 7.9 — <title>

**Owner:** <name or role>

**Builds on:** <scheduled steps it would follow>

<What changes, the acceptance criteria, the tests and UAT rows, any upstream ask with what works without it, and what it would change in scheduled screens or code.>
````

## A dated companion (`<plan-name>/YYYY-MM-DD-<initials>.md`)

````markdown
# YYYY-MM-DD — <topic>

Companion to [`../<plan-name>.md`](../<plan-name>.md). Not revised afterwards.

## Summary
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What was concluded and what it
> asks for. The findings below are authoritative; if the two disagree, the findings win.

<A few sentences: what was concluded, what it changes in the plan (§n), and any
decision it asks for, from whom. A diagram or mockup only if this changes one.>

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Each finding with its evidence,
> the position it supersedes and the plan sections it changes. A bare `§n` means
> the plan's section n.

## Precision check   <!-- when this session ran it -->

Checked at Keyring `<sha>`, bifold `<sha>`, external pins `<sha>`. <What was
checked, by whom, and what was fixed.>

## Findings and decisions

### 1. <finding>

- **Concluded:**
- **Evidence:** <file:line at sha, command output, quoted citation>
- **Supersedes:**
- **Plan sections changed:** §n
- **Test impact:**
````
