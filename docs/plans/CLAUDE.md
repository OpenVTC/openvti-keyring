# CLAUDE.md — `docs/plans/`

Guidance for writing and maintaining planning documents in this directory. The
root `CLAUDE.md` covers the repo itself; this covers only how plans are written,
and exists because these documents are read twice — once by a human deciding, and
once by an agent implementing, months apart and with no shared memory.

## Layout

One plan is one file plus a companion folder:

```
<plan-name>.md                       the plan
<plan-name>/
  <YYYY-MM-DD>-<initials>.md         findings and decisions, dated and attributed
  <topic>_subtask.md                 a sub-plan owned by the parent
  mockups/mockups.ts                 the spec that draws the mockups (see "Diagrams and mockups")
  mockups/<NN>-<screen>.svg          UI mockups, generated from mockups.ts (the editable source)
  mockups/sheet.png                  the contact sheet of all of them, which the plan embeds
  mockups/sheet.manifest.json        what the sheet was built from (SVG hashes, token fingerprint)
```

A starting skeleton for a plan and for a companion is in
[`PLAN_TEMPLATE.md`](./PLAN_TEMPLATE.md).

## Two parts: an overview for people, a precision section for implementers

Every plan, subtask plan and dated companion has two parts, in this order in the
file:

1. **Overview** — the human section. A single `## Overview` directly under the
   header block, unnumbered, ending with a `---` rule. It says what this is, why,
   what it changes for a person, where it stands and what is needed from whom,
   with the diagrams, the mockups (when there is UI) and a summary of how it will
   be tested. It is about one screen of prose plus its pictures. It is written by
   the [`technical-plan-humanizer`](../../.claude/skills/technical-plan-humanizer/SKILL.md)
   skill **from** the precision section, and adds nothing normative: every claim
   in it is traceable to a numbered section below.
2. **Precision section** — `## 1.` onward, numbered, for an implementer with no
   memory of the conversation. Everything needed for full correctness lives
   here: scope and non-goals, current state, design, constraints with citations,
   decisions and rejected alternatives, steps with acceptance criteria, the
   detailed test plan, what is blocked on whom, and open questions. If the
   overview and the precision section ever disagree, the precision section wins
   and the overview is the bug.

The overview is unnumbered so it can be added to an existing plan without
renumbering, and so `§` references always point into the precision section.

### Telling the two parts apart

Each part opens with a machine-readable marker and a visible banner, so a person
and a tool can both tell which is which without guessing from headings:

```markdown
## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

…

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. …
```

- The human marker is the first line after `## Overview` (a companion: after
  `## Summary`). The precision marker sits after the Overview's closing `---` and
  before `## 1.` (a companion: before its first `##` heading after the Summary,
  `## Precision check` or `## Findings and decisions`).
- Each marker is followed by its banner, a blockquote starting
  `> **Human part` or `> **Precision part`. Keep the template's wording unless
  the part needs a sentence more; a companion's banners say "findings" for
  "precision part" and "the plan's section n" for a bare `§n`.
- **To split a file**, take the human part from `<!-- plan-part: human -->` up
  to `<!-- plan-part: precision -->`, and the precision part from there to the
  end. The header block above the human marker is metadata.
- The checker requires both markers and banners in every file it checks; legacy
  files are skipped as before.

### Reading a plan (for agents)

Read the header block, then the human part for orientation only: it tells you
what the plan is for and where each topic lives (the `§` at each paragraph's end).
Then implement from the precision part. Never act on a claim that appears only in
the human part. If the two disagree, the precision part is right; say so in your
report, because the overview needs fixing. A step's acceptance criteria and the
test plan are in the precision part, never in the human part's summary table.

The header block above the overview is metadata only (title, status, roadmap
epic, one line of scope, the companion folder, parent/related plans) and stays
short. Dependency tables and the review index belong in the precision section,
not above the overview. Where they go when an existing plan migrates is in
"Existing plans".

## The order of work

A new plan, and any substantive revision of one, goes through these steps in
order. Do not start a later step on a precision section that has not passed step 2.

1. **Draft the precision section.** Precision first: the overview is a summary of
   something, and summarising a draft just produces a confident summary of gaps.
   When the plan has a user-facing flow, write the user stories (§1.1, below,
   "User stories") before the design, the mockups and the flows: they say who the
   plan is for and what each person needs, including when things go wrong, and
   the flows are then written to carry them.
2. **Check it for completeness and correctness.** Run the checklist below.
   The check scales with the plan (below, "How much checking a plan
   needs"). Correctness means checking claims against their sources, not re-reading
   prose: every file path, symbol and line against the tree at the stated
   baseline commit; every upstream claim against the pinned clone in `external/`
   (root `CLAUDE.md`, "OpenVTC/TSP upstream clones"); every citation against its
   source text. Prefer a fresh reviewer (a separate agent given only the plan and
   the repo, not your conclusions). Record what was checked, against which
   commits, and what was fixed, in that session's dated companion. The PR that
   adds or substantively changes the plan links that companion (the PR
   template has the checkbox), so a reviewer can see the check was run.
3. **Humanize.** Write or update the overview with the
   `technical-plan-humanizer` skill.
4. **Diagrams, mockups and flow walkthroughs.** Draw the flows and architecture,
   and the mockups if the plan has UI, per the convention below. Then write the
   flow walkthroughs (below, "Flow walkthroughs") from the stories, the mockups and
   the copy: each user-facing flow frame by frame, with its waiting, error, empty,
   expired, cancel and permission-denied frames, naming the stories it walks
   through. A story no flow carries is a missing flow or a story to drop. They are part of the overview but a
   separate step because they need their own check against the precision section
   (every arrow, every string and every frame must exist there).
5. **Review.** A human reviews the overview, mockups and walkthroughs; an agent
   or a second person reviews the precision section. The walkthrough is read
   step by step against the acceptance criteria (below, "Reviewing a
   walkthrough"). Findings go in a dated companion, and changes they cause start
   again at step 1 for the sections they touch.

For a revision, steps 3–4 can be limited to the parts of the overview that
summarise the sections changed, but they are not skipped: a stale overview is the
failure this ordering most often produces, because it is read first and changed
last.

### How much checking a plan needs

The completeness and correctness check scales with the plan's size and risk. A
**light check** is enough for a small plan: one with at most about three numbered
sections of design, no external specification it must conform to, and no
security, privacy or migration consequence. A light check still includes, at
minimum: every checklist item below present or marked "not applicable" with a
reason; every file path and symbol checked against the tree at the baseline
commit; every quoted citation checked against its source; and the record in a
dated companion (a small companion is enough). Anything larger, anything with
external constraints, and anything touching keys, credentials, attestation or
stored data gets the full check, preferably by a fresh reviewer.

## Completeness checklist for the precision section

Each item is either present or explicitly marked "not applicable" with a reason.

- [ ] **Baseline.** The commits the plan was measured at (Keyring, bifold, and any
      upstream pins), so "current state" can be re-checked.
- [ ] **Scope and non-goals**, including what the plan does *not* claim.
- [ ] **User stories, when a user-facing flow is added or changed** (§1.1): the
      personas, each named once; a story per thing a person needs, as "As a …,
      I want …, so that …", each with a stable `US-n` id, one observable
      acceptance sentence, the flow that walks it through and the step and test
      that prove it (or "not claimed, because …"). **Not only the happy path:**
      stories for failure and edge states, at least access revoked during an
      action, a lost connection, a second client or device, the empty state and
      first run, each present or stated as not applying. Written before the
      flows; or the line "User stories: not applicable, because <reason>"
      (below, "User stories").
- [ ] **Current state**, with file paths and symbols at the baseline.
- [ ] **Design**, including data formats, message shapes, state, and error
      behaviour, specific enough to implement without asking.
- [ ] **External constraints** quoted with citations (see "Citing external
      specifications").
- [ ] **Decisions and rejected alternatives** as standing rationale; open
      decisions with pros, cons and a recommendation first (or a plain statement
      that there is none, and why).
- [ ] **Conditional designs** flagged at the point of use.
- [ ] **Security and privacy**: what is exposed, to whom, and the threats
      considered (state "none" only if that is a finding).
- [ ] **Migration and compatibility**: existing data, older app versions, rollout
      and rollback.
- [ ] **UX, when there is UI**: every screen and state including errors, empty and
      loading states, the exact copy (including each screen's header title and
      main action, or that it has none), where each screen sits in the
      navigation (in a tab or above the tabs), and accessibility. The mockups
      are drawn from this, not the other way round.
- [ ] **Flow walkthroughs, when a user-facing flow is added or changed**: each
      flow named, with who does it, its entry point and preconditions, and its
      frames in order (screen, exact copy, action, what the system does, next
      frame, and the step and test behind it), including the empty, error,
      waiting, expired, cancel and permission-denied frames; as a screen
      sequence, or a linked video with a timestamped transcript; each flow
      naming the stories it walks through; or the line "Flow walkthroughs: not
      applicable, because <reason>" (below, "Flow walkthroughs").
- [ ] **Steps with acceptance criteria**, each checkable, each with an owner and
      a `**Visible:**` line (next items).
- [ ] **Screens and logic together** (§7): each user flow's screens and business
      logic are built in parallel, in the same phase, and the order lets a person
      try each flow as early as possible ("Steps, lanes and upstream asks").
- [ ] **Lanes and order** (§7.0): the lanes with their owners; a Mermaid
      dependency graph with the critical path marked; and the stack table.
- [ ] **One release gate** (§8): the exit demonstration, UAT, the person review
      of every product area and the real-device runs, plus the non-blocking
      tryout of each flow ("Tryouts and the release gate").
- [ ] **Decisions made**, a register beside the open decisions: decision, who,
      when, why.
- [ ] **Planning gate, graph and review areas**, when the plan is built in
      parallel ("Building in parallel"): the gate table in the open-questions
      section, a `.graph.json` that passes its checker, each node's work type and
      review area, the stories that need a device or a judgement, and, with UI,
      the screen strings and the speed budgets of the main flows.
- [ ] **Test plan** (below).
- [ ] **Upstream asks and blocked on whom**, and **open questions** with an owner each.
- [ ] **Upstream gaps.** Every gap in upstream (VTI, the mediator, a
      specification) that the plan's flow meets is registered in
      [`../VTI_UPSTREAM_FINDINGS.md`](../VTI_UPSTREAM_FINDINGS.md): as a
      `VTI-QN` question once it has been read against the pinned clone, as a
      `VTI-NN` finding once a lab measurement shows it, and in the PR of the step
      that meets it, never kept in the plan alone. The findings file's "Findings
      by feature" index carries one row per feature, so a plan's gaps are read
      as that feature's sub-findings; the plan's blocked-on section names each
      `VTI-QN` it depends on, with the step it blocks and the fallback
      used meanwhile. A plan with no upstream contact says so.

### The test plan

Detailed test guidance lives in the precision section, either per step or in one
`Testing` section the steps reference. For each claim the plan makes, say:

- which tier proves it: unit (jest, which package), a package's own suite, a
  reference rung, simulator/emulator e2e, the lab stack, the VTA Farm, or
  physical phones (`vti-lab-and-field` skill for which claims each can support);
- the command that runs it and where the tests live or will live;
- the negative and failure cases, not only the happy path;
- what only real devices can prove (attestation, BLE, background behaviour), and
  so what simulator runs do **not** show;
- which CI gate or release gate runs it, or that it is run by hand;
- any testing requirements the request, ticket or reviewer asked for, and how
  each is met.
- its human checkpoints and UAT, under "Human checkpoints and UAT": the
  security-boundary steps a person reads, what the person does on real devices
  at each tryout and at the release gate, the UAT script as a
  `Story id | Check | Device(s)` table (one row per story, from its Acceptance
  cell), and any joint
  runs with other parties ([`../TESTING.md`](../TESTING.md), "The regime, and
  where people review and test").

The overview carries a short "How we'll know it works" summary of this, one row
per claim, never more than the precision section says.

## Diagrams and mockups

**Diagrams are Mermaid, inline in the plan.** GitHub and VS Code render fenced
` ```mermaid ` blocks, the source is text that diffs and reviews like the rest of
the plan, and there is no rendered copy to fall out of date. Use `flowchart` for
architecture (what talks to what) and for a person's journey through screens,
`sequenceDiagram` for protocol and ceremony flows, `stateDiagram-v2` for screen and
lifecycle states. ASCII drawings are only for what Mermaid cannot express (byte
layouts, a screen sketched in a companion); existing ASCII diagrams stay until
their plan migrates. Every diagram has a one-sentence caption saying what to look
at, and uses the precision section's names for components and messages. Render
each one before committing; the skill has the offline command and the syntax
traps (`;` and `#` in sequence messages, unquoted brackets in labels).

**Mockups are SVG files in `<plan-name>/mockups/`, drawn with the app's real
theme and component shapes by `scripts/plans/mockup-kit`.** They exist so a
person can review the flow and the words, and they should look like Keyring
while doing it, so a reviewer is not judging a wireframe that the real screen
will contradict.

- **The mechanism.** `scripts/plans/mockup-kit/tokens.ts` holds the theme values
  the app renders (palette, Source Sans 3 sizes, spacing, the gradient header,
  `Button` tiers, `ContactCard`, `RelationshipLayers` rows, the bottom sheet,
  `InfoBox`, the tab bar and its labels), each with an anchor into the real
  source (`app/src/keyring-theme/theme.ts`, `GradientHeaderBackground.tsx`, the
  bifold components and the English strings). Its test fails when
  the source no longer says what the token says. `kit.ts` draws screens from
  fragments named after the components they imitate (`header`, which includes
  the status bar, `tabBar`, `primaryButton`, `secondaryButton`,
  `tertiaryButton`, `cardRow`, `layerRow`, `bottomSheet`, `errorNotice` (an
  `InfoBox` error), `heading`, `body`, `display`, `placeholder`). Notes and the
  legend are wrapped for the widest likely system font, and the kit refuses notes
  that would run into the legend or past the canvas.
- **The app's chrome, or a declared reason.** What makes a screen read as
  Keyring is its header title (centred, white, bold, on the gradient), a filled
  primary button with its shadow for the main action, and the dark tab bar. Each
  mockup accounts for each of the three, and the SVG records how
  (`<!-- mockup-chrome: title=… tabBar=… primary=… -->`):
  - *drawn*, from the plan's copy or the code. The tab bar is drawn only where
    the code puts the screen in a tab: a screen in a stack above the tab
    navigator (`MainStack.tsx`, e.g. `ConnectStack`) has none;
  - *assumed*, when the screen has the element but the plan defines no words
    for it: a stand-in in angle brackets (`<title>`, `<action>`), outlined
    with an orange "assumed" tag and listed in the notes and in an "Assumed in
    these mockups" list under the sheet;
  - *omitted*, declared in the spec's `omits` with the reason, which the notes
    show and the SVG records (`<!-- mockup-omits tabBar: … -->`).

  The kit refuses to render a mockup that does none of these, or a stand-in that
  is not `<…>`, and the checker flags a linked SVG without the record.
- **The contact sheet is what reviewers see; the SVGs are source.** An SVG alone
  may not render correctly in some viewers: in VS Code the mockups were reported
  with no purple at all (header gradient and primary buttons), while the same
  files render correctly in Chromium. So every plan with mockups commits
  `mockups/sheet.png`, one PNG of all its screens side by side with their notes
  and file-name captions in the app's real Source Sans 3 (about 2000 px wide,
  three to a row), and embeds that, not the SVGs:
  `node --experimental-strip-types scripts/plans/mockup-kit/kit.ts sheet
  docs/plans/<plan-name>/mockups` (needs Chromium; `CHROMIUM=` overrides its
  path). It writes `sheet.manifest.json` beside it, recording the sha256 of each
  SVG, the kit's token fingerprint, the sheet layout version and the PNG's own
  hash. The checker compares those hashes, without a browser, and fails a sheet
  that is missing, not embedded, or stale, with the command to regenerate it.
- **Viewers.** The SVGs are still opened as images (GitHub's `<img>`, VS Code's
  Markdown preview, file viewers) by anyone editing them, so they use only
  presentation attributes and SVG 1.1
  features: no `<style>`, CSS variables, `foreignObject`, scripts, links or
  external fonts, and no filter but a Gaussian blur, applied only to a separate
  shadow shape so a viewer without filters loses the shadow, not the shape. The
  kit's test checks every committed mockup for this.
- **One spec per plan.** `<plan-name>/mockups/mockups.ts` lists the screens and
  writes the SVGs: `node --experimental-strip-types
  docs/plans/<plan-name>/mockups/mockups.ts`. Edit the spec, never the SVG.
- **Each SVG names what it uses**: a `<title>` naming the screen and the plan
  section, a `<desc>` and a visible legend listing the components and tokens,
  the theme, and a `mockup-kit tokens:` fingerprint comment.
- **Theme.** Keyring has one theme, light (`app/src/theme.ts`); every mockup
  shows it and says so in its legend. If a dark theme is ever added, the kit
  gains a second token set and each plan states which theme its mockups show, or
  draws both for screens where the difference matters.
- **Fonts.** The SVGs ask for Source Sans 3 and fall back to `system-ui`, since an
  SVG on GitHub cannot load the app's font. The contact sheet (`kit.ts sheet`)
  loads the real font from `app/src/assets/fonts/`.
- **Words.** Every visible string is copied verbatim from the precision section's
  copy for that screen; a mockup never introduces wording. A screen whose copy is
  not defined is not drawn: list it under the mockups as "not drawn, because its
  copy is not defined (§n)". A title or main action whose words are not defined
  is an assumed `<…>` stand-in (above), never invented copy. An existing
  screen's own title (e.g. "Contact Details") is the app's string, taken from a
  token anchored to the localization file. Grey bars (`placeholder`) stand for
  content that is not the subject, never for undefined copy on the subject. Notes beside the
  phone are annotations, not copy, and say where the mockup made a choice the
  plan does not (a button tier, a sheet rather than a screen).
- One file per screen or state, `NN-<screen>[-<state>].svg`, numbered in flow
  order. Self-contained: no scripts, external fonts, images or links.
- In the overview, the sheet is embedded as
  `![Screens 1–N: 1. <caption>; 2. <caption>; …](./<plan-name>/mockups/sheet.png)`,
  with alt text naming every screen (one `;`-separated item per SVG, which the
  checker counts), a one-line caption, and a link to each SVG as its source
  (the template shows the form). The SVGs are not embedded one by one.
- A screen that needs a component the kit lacks gets a new fragment in `kit.ts`,
  with its tokens anchored in `tokens.ts` and a test, in the same change.
- An interactive prototype, when a flow genuinely needs one, is an additional
  self-contained `<plan-name>/mockups/<flow>.html`, linked (not embedded) from
  the overview. The sheet and its SVGs remain the reviewed record, because
  GitHub does not render HTML.

**Maintenance.** A change to the theme or to a component the kit imitates fails
the token test: update `tokens.ts` (and the fragment if the shape changed), then
regenerate every plan's mockups from their specs. The checker flags any linked
mockup whose fingerprint is not the current one, so a stale mockup cannot pass
unnoticed. A change to a screen's copy or states in the precision section
regenerates that plan's mockups in the same commit. **Any change to a mockup,
its spec, the kit or the theme means regenerating the contact sheet
(`kit.ts sheet`) and committing `sheet.png` and `sheet.manifest.json` with the
SVGs**: the sheet is what reviewers see, so a sheet older than its SVGs shows
them the wrong screens, and the checker fails it.

**Keeping them current.** A change to a flow, component name, screen, state or
copy string in the precision section updates the matching diagram or SVG in the
same commit. A superseded mockup is not kept in the folder: the dated companion
that records the change links the old version by commit permalink.

**Dates go on point-in-time artifacts, not on living ones.** A dated companion
records what someone concluded on a day and, once others could have seen it, is
never revised afterwards (beyond the mechanical fixes in "Collaborative plan
branches"), so the date is part of
its identity. A plan — including a subtask plan — is revised
continuously, so a date in its filename is wrong the moment it is edited, and
worse, it advertises a currency the file may not have.

**One dated file per author per day, not per topic.** The initials are of the
person or people behind it. A day that produces both a review of the plan and
design decisions for a subtask writes *one* file with two parts — splitting by
topic instead duplicates whatever the two share, and the reader has no way to
tell which file is authoritative on the overlap. A later session the same day
extends that file. Until others could have seen the plan, its author keeps one
companion for it, re-dated as it is rewritten ("Writing a dated companion").

**There is no running changelog, and do not add one.** Three artifacts already
cover the ground: the plan holds current design, the dated documents hold
reasoning with an author's name and a date on it, and `git log` holds the
sequence of edits. A changelog is a fourth thing that duplicates the third
without attribution and the second without argument. If you find yourself writing
"what changed on <date>", write a dated document saying what you concluded and
why instead.

Cross-link them explicitly in the headers — parent → subtask and subtask →
parent. A plan that does not name its companions gets read alone and acted on
alone.

## User stories

A plan or subtask plan that adds or changes a user-facing flow says who it is
for and what each person needs, in `### 1.1 User stories` of the precision
section, right after scope and non-goals (a migrated plan that cannot renumber
puts it as the next free subsection of its scope section; the checker finds it
by its title). The stories come first and guide everything after them: the
design serves them, the mockups draw them and the flow walkthroughs carry them.
A plan that starts from screens tends to build a whole feature for one person on
one good day; a story list makes the other people and the bad days visible
before anything is drawn.

**What the section holds.**

- `**Personas:**` a short list, each persona named once with a line on who they
  are and what they want, then used by that name in the table. The product word
  is "group", never "circle".
- The table `| Story id | Persona | Story | Acceptance | Flow | Step / test |`,
  one row per story:
  - **Story id**: `US-1`, `US-2`, …, unique and stable. Ids are never renumbered;
    a dropped story keeps its row, with `dropped: <why and when>` under Step /
    test, like a step id.
  - **Story**: "As a <persona>, I want <goal>, so that <reason>".
  - **Acceptance**: one observable sentence, what the person sees or can do.
  - **Flow**: the §6.1 flow id (`A`) or frame id (`A2e`) that walks the story
    through; several separated by commas.
  - **Step / test**: the §7 step that builds it and the §8 test that proves it,
    or "not claimed, because <reason>" (a story this plan does not build, say).

**Stories for the bad days, not only the happy path.** Include a story for each
failure and edge state a person can meet: access revoked while they are using
it, a lost or slow connection, a second client or device, the empty state, and
first run, plus any the feature adds (an expired invitation, a declined request).
A state that cannot occur is left out with a reason in the section's text. These
stories are what the walkthrough's alternate frames carry.

**Traceability, both ways.** Every live story names a flow or frame that exists
in §6.1 and a step and test (or "not claimed"); every flow in §6.1 names the
stories it walks through on a `**Stories:**` line. A story no flow carries is a
missing flow; a flow that carries no story is a flow nobody asked for.

**Exemption.** A plan with no user-facing flow says so in one line, where the
section would be: `User stories: not applicable, because <one-line reason>.` A
plan whose flow walkthroughs are not applicable needs no stories either.

## Flow walkthroughs

A plan or subtask plan that adds or changes a user-facing flow walks through each
flow step by step, in `### 6.1 Flow walkthroughs` of the precision section (a
migrated plan that cannot renumber puts it under its existing UX section, or as a
new last numbered section; the checker finds it by its title). Mockups show
screens and §6 lists states, but neither says in what order a person meets them,
what they do on each, or where a failure, a wait or an expiry takes them; those
gaps tend to surface only once the screens are built. Writing the walkthrough at
plan time is where they are found.

**What a walkthrough holds.** One `#### Flow <id>: <name>` per flow, then:

- `**Who:**` the role doing it, `**Entry:**` where it starts (screen and control,
  a scanned code, a notification) and `**Preconditions:**` what is true before
  the first frame, then `**Stories:**` the §1.1 story ids the flow walks through.
- A frames table, one row per frame, alternate frames included:
  `| Frame | Screen | Sees | Does | System does | Next | Step, test |`. **Screen**
  links the frame's mockup SVG when one is drawn (or names the screen and says it
  is not drawn); **Sees** quotes the exact copy, as §6 defines it; **Does** is the
  person's action; **System does** is what the app and any server do; **Next** is
  the next frame's id or "end"; **Step, test** names the stack-table step that
  builds the frame and the test that covers it, so no frame is untested. Frame ids
  are the flow's letter and a number (`A1`, `A2`), with a suffix for an alternate
  frame (`A2w` waiting, `A2e` error, `A2x` expired).
- `**Alternate states:**`, one line accounting for each of **empty, error,
  waiting, expired** (or timed out), **cancel** (and back), and **permission
  denied**: the frame that shows it, or "none, because …".

**The default medium is the screen sequence**, built from the mockup kit: the
frames link the SVGs, and the contact sheet (`sheet.png`, with its manifest) is
the strip a reviewer reads in order. It is text and SVG, so it diffs and reviews
in git like the rest of the plan. Draw a mockup for each main frame; an alternate
frame that only changes a line of copy may share its main frame's mockup.

**A video is accepted instead of, or as well as, the frames table** where motion,
timing, haptics, a biometric prompt or device-only behaviour matters (a scan, an
attestation prompt, a BLE exchange): a recording of a prototype or of the running
app. The recording is **linked, never committed**, to keep the repository small,
and the plan carries what a reviewer comments on and the checker reads:

- `**Video:** [<title>](<link>), kept by <who keeps it>, recorded <YYYY-MM-DD>,
  sha256 <hash of the file>` (the date or the hash at least; both pin the
  recording, so a replaced file is noticed).
- A transcript of timestamped steps:
  `| Time | Frame | Sees | Does | System does | Step, test |`, times as `m:ss`.

**Assumption:** recordings live in an organisation-owned location (a
shared folder the maintainers keep, `plans/<plan-name>/`), never a personal account, so a plan's
evidence outlives whoever recorded it; the "kept by" names that location. If the
organisation settles on another store, the link and "kept by" change and nothing
else does.

**Exemptions.** A plan with no user-facing flow says so in one line, where the
section would be: `Flow walkthroughs: not applicable, because <one-line reason>.`
A flow whose screens are unchanged from a walkthrough already written gives its
`#### Flow` heading and `**Unchanged from:** [<plan> Flow <x>](<link>)` instead of
frames.

### Reviewing a walkthrough

The reviewer reads the walkthrough one frame at a time against the acceptance
criteria in §7, and checks that:

- every story in §1.1 is carried by the frames its Flow cell names, failure and
  edge stories included, and each flow's `**Stories:**` line is the stories it
  actually carries;
- every frame's copy is §6's copy, and every frame with a mockup matches it;
- every frame maps to a stack-table step and a test in its "Step, test" cell, and
  every acceptance criterion that a person sees is reached by some frame;
- every alternate state is a frame or a stated "none, because …", and each one
  leads somewhere (no frame without a Next);
- a video's transcript matches the recording at the timestamps given.

What the review finds goes in the dated companion, like any other finding.

## Every substantive change writes a companion

**Changing a plan — or adding a subplan — is not done until a dated companion
records why.** Write it *with* the change, not afterwards: the argument is
cheapest to capture while it is still live, and batching it up later is how it
gets lost. That is the failure this rule exists to prevent, and the reason the
obligation is on the change rather than on the author's discretion.

- **Same author, same day → update that day's file.** A second change that
  afternoon extends the morning's document rather than starting a new one.
  Before others could have seen the plan, the author's one companion for it is
  updated instead, whatever the day.
- **Otherwise → create one**, `<YYYY-MM-DD>-<initials>.md`.
- **Never inside someone else's companion.** On a shared plan branch, a change
  you make is recorded in your own companion, even when it follows from theirs
  ("Collaborative plan branches", below).
- **Add the pointer to the plan's review index** in the same commit, so the
  companion is reachable from the document it explains. A companion nothing
  links to is a file nobody opens.

**Substantive** means: a new or restructured subplan, a design position adopted
or rejected, a phase's scope or acceptance criteria changed, or an external
constraint that moved under us. Mechanical edits — a typo, a dead link, a
reflow, renumbering a list — do not need one, and demanding a companion for them
devalues the ones that matter.

The content rule is unchanged: state what was concluded, the evidence, and what
position it supersedes. Once others could have seen the plan, a change that
only reverses something you wrote an hour ago still counts — a superseded
position of your own is exactly what the next reader needs, because otherwise
the corrected version reads as though it were obvious from the start. Before
then, a position nobody else has read may simply be dropped.

## Collaborative plan branches

A plan PR's branch is shared: anyone on the team may push commits directly to
another person's plan branch, to fix, extend or answer it, rather than only
commenting.

- **Fast-forward only.** Never rewrite another person's commits. A force-push
  needs the word of every person whose commits it would rewrite, each named
  (the stacked-PR process below, "When a lower PR merges", avoids needing one).
- **Before pushing,** fetch and merge (never rebase) the others' new commits,
  then check your new decision numbers, review-index rows and companion
  filenames against the branches stacked above yours, so two stacked PRs do not
  both claim `D42` or `2026-11-25-bam.md`.
- **Attribution comes from three things that must agree:** the commit's author,
  the companion's initials, and the person's name in the decisions register and
  any credits. So whoever makes a substantive change on a shared branch records
  it in their **own** dated companion in the same push, with its review-index
  row ("Every substantive change writes a companion", above), never inside
  someone else's.
- **A dated companion is edited only by its author**, except for mechanical
  renumbering and link fixes (a decision renumbered to avoid a collision, a
  renamed companion's link). A correction to someone else's companion goes in a
  new companion that says what it corrects.
- **Name the person, never the role.** A decision, review, rule or ask is
  credited to the person who made it, by name ("Brendan", "Alberto", "Brendan
  and Alberto"), never as "the user", "the product owner" or "the owner".
  Several people and their agents write these plans, and to each agent "the
  user" is whoever it is working for, so the same title names a different
  person depending on who wrote the line, and a later reader cannot tell whose
  decision it was. In a plan's own text "the owner" still means the product's
  user (the person who owns an agent, a room or a VTA), never a plan's author.
  The checker flags a role in a `**Decisions made**` table's Who cell, and
  enforces the rule in decision credits, rationale and companions dated after
  2026-11-25: a phrase that credits a role ("the product owner", "decided with
  the user", "the user's word", "(the user,") or a Who, Owner, Decided by or By
  cell that is only a role (text in backticks or double quotes is not read).

## Three kinds of content, kept apart

| Kind | Where | Voice |
|---|---|---|
| **Current design** — what we are building and why | the plan | present tense |
| **Reasoning and superseded positions** — why we decided this, what it replaced | a dated, attributed companion | past tense, dated |
| **External constraints** — what a spec requires of us | the plan, or a constraints companion for large sets | quoted, with citation |

The mistake this file exists to prevent is putting change history in the plan.
It accumulates fast, it lands at the top where it is read first, and it is the
least useful content in the document for anyone implementing.

## The test for any note

**Would an implementer with no memory of the conversation make a wrong decision
without this?**

- Yes → it belongs in the plan, as standing rationale.
- It only explains how we got here → it belongs in a dated companion.

Rejected alternatives usually pass this test, which is why "just delete
superseded material" is wrong. If an option is silently removed, the next
implementer re-proposes it, because the reason it fails is exactly the context
that was deleted. Worked example from this directory: an early draft had the
r-card delivered by the same Trust Task as the relationship credential. Delete
that and the design looks obvious again — it is only wrong if you know the r-card
is a verifiable data structure rather than a `DTGCredential` subtype, which is a
fact about an external spec, not about our history.

## Writing the plan

- **Present tense, no revision markers.** No "revised 2026-08-05", no "an earlier
  version of this section said", no pass-by-pass header. Those go in a dated
  companion.
- **A disposition index is not a changelog.** A plan may carry a short map from
  each revision to the review that drove it — that keeps companions discoverable
  from the plan. It must name the companion, not restate what changed.
- **Rejected alternatives stay, rewritten as standing rationale.** State the
  constraint that rules the option out, not the fact that we changed our minds.
  *"RCard does not ride this task: it is a VDS, not a `DTGCredential` subtype
  [quote], so it fails the Base Structure `type` requirement"* is checkable.
  *"An earlier version had RCard sharing this task; corrected"* is not.
- **Every normative constraint carries a citation.** Name the document and the
  section, and quote the operative sentence. An uncited MUST cannot be verified
  at implementation time and will either be ignored or over-applied.
- **Every implementation step carries acceptance criteria.** "Author the specs"
  and "implement layer C" are not actionable — say what makes each done
  (schemas validate against the meta-schema; the witness e2e passes; a credential
  round-trips with its outcome evidence retained). Without this an agent stops
  short or gold-plates, and the gap only surfaces at review.
- **Name what is blocked and on whom.** Distinguish "not decided" from "decided,
  waiting on someone else" — they need different follow-up.
- **Flag conditional designs.** If an approach depends on a decision that has not
  been made, say so at the approach, not only in an open-questions list. A plan
  that quietly assumes its own precondition reads as settled.

## Writing a dated companion

One document, one point in time, one author. Structure it as findings or
decisions — what was concluded, the evidence, and what position it supersedes —
so it can be evidence-checked and adopted or rejected on its own terms.

Once someone else could have seen a document — it is pushed, shared, or
reviewed by another person — preserve superseded reasoning in full. The argument
is the point: a conclusion that moved is cheap to record, but re-deriving why it
moved is expensive. Before then, the author rewrites, merges and drops superseded
reasoning freely, since no reader has relied on it yet; a document first shown
to others carries that first review as its Rev 1. When a
proposal is applied, mark it applied rather than deleting it, so the document
reads as current status rather than as a stale snapshot.

A companion has the same two parts as a plan, sized to the companion:

- **`## Summary`** (human section): what was concluded, what it changes in the
  plan, and any decision it asks for and from whom. A diagram or mockup only
  when the companion changes a flow, architecture or screen, and then usually a
  link to the plan's updated one plus the superseded version (copied inline for
  a diagram, a commit permalink for a mockup). It does not re-summarise the
  plan.
- **The findings or decisions** (precision section): each with its evidence,
  citations, the position it supersedes, the plan sections it touches, and its
  effect on the test plan. A session that ran the completeness and correctness
  check records it here: what was checked, at which commits, and what changed.

The human section is always headed `## Summary`, never `## Overview`, and is
never a full overview. How long it is depends on the companion's size:

- **A small companion gets a one-paragraph Summary**, with no diagram, mockup
  or test table. A companion is small when it changes no flow, architecture or
  screen **and** touches at most three numbered sections of the plan: most
  review notes, a precision check that fixed a few claims, a single decision,
  a "plan done" record with few deviations.
- **Any other companion** gets a Summary of up to a few short paragraphs, plus
  the diagram or mockup described above when it changes one.

Write the summary last, with the humanizer skill, as for a plan.

## Implementing a plan: stacked PRs

A plan is a feature, and it is implemented on one **feature branch**
(`feat/<plan-name>`, cut from `main`) as a **stack of PRs**, so a person can
review the whole plan one step at a time, in the order the plan was written,
and `main` takes the feature in one merge. This applies once the one-codebase
fold has landed on `main` (see [`../DEVELOPMENT.md`](../DEVELOPMENT.md), "When
this applies").

- **One PR per step,** or the several the plan's split table lists for it. Each
  PR implements one reviewable step of the plan's steps section (§7 in
  [`PLAN_TEMPLATE.md`](./PLAN_TEMPLATE.md)), or one listed part of it, in the
  plan's order. Keep it small.
- **Each major phase is a PR stacked on the previous phase's work, opened as you
  go.** A major phase (a group of steps the plan names as a phase: a vertical
  slice of flows a person can try, screens and logic together) has
  its own PR, or the several the plan's split table lists, on top of the previous
  phase's branch, so a reviewer takes one phase at a time. Open each stacked PR
  when its phase is finished and checked, while the next phase is being built. Do
  not build everything first and cut the stack at the end: a late stack hides
  problems from review until they are costly. A plan's stack table and phases
  section say which steps make up each phase.
- **Each PR is based on the previous PR's branch**; the first is based on the
  feature branch. A PR's diff is then its own step only. When every step has
  merged into the feature branch, one PR merges the feature branch into `main`.
- **The description says where it sits.** It links the plan section it
  implements (path and `§`, at a commit permalink when the plan may move), and
  gives its place in the stack: `Stack: 2 of 5. Base: <branch> (#N), at <sha8>.`,
  plus the PRs above and below it, its lane, owner and "can start after" from
  the plan's stack table, and what a person can newly see or do (the step's
  `**Visible:**` line). PRs that do not depend on each other proceed in
  parallel. The `Base:` line is the form already used on
  stacked PRs in this repo (e.g. #931).
- **Checks before opening each PR, and no PR if any fail.** Run, as the change
  needs: `yarn lint`, `yarn prettier` and `yarn typecheck` at the root; the
  tests related to the files the PR changes, not the whole suite (for example
  `cd app && TZ=GMT yarn jest --findRelatedTests <changed files>`, or the
  changed test files under `packages/*`); and the build the change could
  break (a native build when it touches `app/ios`, `app/android`, native
  modules or patches). Tests stay minimal: they cover what the PR changes. CI
  runs the broad suites. The
  tiers and exact commands are in [`../TESTING.md`](../TESTING.md). Put what
  you ran, and its result, in the PR description (the PR template,
  `.github/pull_request_template.md`, has the stack fields and this
  checklist). Code Quality and Commit Requirements also run on a PR whose base
  is another PR's branch, but the `main` ruleset only blocks merges into
  `main`, so on a mid-stack PR a red check must be fixed before review rather
  than being enforced; see [`../TESTING.md`](../TESTING.md), "Before opening a
  PR".
- **A plan-only PR runs no app tests locally.** A PR whose changed files are all
  plans and their assets (Markdown, and the `mockups/` SVG, PNG and manifest,
  under `docs/`) skips the lint, prettier, typecheck, build and jest steps
  above: nothing they check has changed. Run the structure checker
  (`node --experimental-strip-types scripts/plans/check-plans.ts`) and, if a
  mockup changed, regenerate and commit its sheet. CI is the check for the
  rest: Code Quality still runs on the PR. The `pre-push` hook runs the whole
  `yarn test` regardless, so push such a PR with `git push --no-verify`; that
  skips only the push hook, and the commit hooks and signing still apply. A PR
  that also changes anything outside `docs/` (a script, a workflow, app or
  bifold code) is not plan-only and follows the checks above.
- **Heavy operations follow the rules of the machine they run on.** On a shared
  machine, run one heavy suite or build at a time with few workers, and send
  broad runs to CI.
- **Commits** follow the root `CLAUDE.md` "Commit conventions" (conventional
  commits, signed, `Signed-off-by:`). The framework's packages are part of this
  repository, at `packages/*`, since the one-codebase fold, so a step that
  changes them is one PR here, with no paired PR and no pin to bump.
- **Hot fixes and quick fixes are exempt.** A hot fix, a quick fix or a small
  ask from the Keyring feedback channel goes straight to its own PR against the
  branch it fixes (`main`, or a `hotfix/*` branch), without a plan or a stack,
  ships over the air when `tier.mjs` allows, and needs only minimal tests with a
  control (see [`../DEVELOPMENT.md`](../DEVELOPMENT.md), "Hot fixes and quick
  fixes").

**When a lower PR merges.** Merge bottom-up into the feature branch. The repos
do not delete branches on merge, so GitHub does not retarget the PR above it;
do it by hand, without rewriting history. After PR 1 merges into the feature
branch:

```sh
git fetch origin
gh pr edit <PR-2> --base <feature branch>
git switch <PR-2 branch>
git merge -S --signoff origin/<feature branch>   # a signed merge commit with sign-off
git push origin <PR-2 branch>              # a fast-forward; no force-push
```

Then update PR 2's `Base:` line, and do the same for each PR above it.
Each step's PR merges by a merge commit or by a squash. A merge commit keeps
every commit as its author signed it, sign-off included, and the feature branch's
history shows one merge per step. **Privacy:** a PR whose commits carry something
that must stay out of the history (a security detail not yet shipped, or text the
PR removes for that reason) is squashed, and the PR says so, naming who decided
it. Every merge or squash commit carries one `Co-authored-by:` line for each human
contributor other than its own author, never an agent line, with
`Signed-off-by:` last. A force-push needs the word of every person whose
commits it would rewrite, each named, every time ("Collaborative plan branches"), so the default
path never needs one; `git rebase --onto` with `--force-with-lease` is for when
that word has been given.

When every step has merged, open the feature branch's PR into `main` and merge
it once, after its required checks pass and it has been reviewed.

### When the plan is done

A plan is done when its feature branch has merged into `main`, and that PR
(or one straight after it) does two things:

- updates the plan's `**Status:**` line, and its row in
  [`README.md`](./README.md), to `Implemented`, naming the merged PRs; and
- records every deviation from the plan in a dated companion: each step that
  was built differently, cut, split or deferred, with the reason and the PR,
  and the precision section updated to describe what was built (the plan
  states current design). If nothing deviated, the companion says so in one
  line; it is a small companion.

Until both are in, the plan is "Accepted, building", however much has merged.

## Steps, lanes and upstream asks

A plan with `<!-- plan-format: steps -->` in its header block (every new plan
carries it; it is opt-in so older plans keep passing until converted) follows
these rules, and the checker enforces what it can.

**A plan drives straight to completion.** Everything requested is built in one
run, with no intermediate releases or stages. The accepted tradeoff is that
there is no guaranteed releasable point before the end.

**Stretch work is kept in full, unscheduled** ("Not in this plan", below).

**Screens and logic together.** Every plan follows this instruction:

> Build each user flow's screens and business logic in parallel, in the same
> phase. Agree the contract between them first. Where the logic or a backend is
> not ready, use a simple stand-in, where practical and not onerous, and say so
> on screen; don't spend time on elaborate stand-ins. Order the steps so that a
> person can try each flow, as far as it is built, as early as possible. Each
> step states what a person can newly see or do when it merges, or "nothing
> visible" with the reason.

So a step, or a set of steps in one phase, is a vertical slice of a flow that a
person can see: not all the logic first and all the screens later. A stand-in is
temporary, and the step that replaces it says so. Each step carries a
`**Visible:**` line: what a person can newly see or do when it merges, or
"nothing visible, because <reason>" (checked).

**Fallback for upstream-dependent items.** A step that needs an upstream change
says (`**Fallback:**`) what works without the backend change (checked: a step
that names a `VTI-` id has a `**Fallback:**` line).

**Upstream asks are recorded, not filed.** The plan records each ask in §10,
"Upstream asks and blocked on whom", as `| Ask | Id | Blocks (step) |
Fallback meanwhile |`: the id (`VTI-Qn` or `VTI-NN`, registered in
[`../VTI_UPSTREAM_FINDINGS.md`](../VTI_UPSTREAM_FINDINGS.md) under the plan's
feature, per the checklist), what it blocks, and the fallback. The plan does
not have to file it upstream or track a response, and has no filed, link,
status or response columns. The checker fails a `VTI-` id the findings file
does not contain, a step's id missing from the table, and a row with no step
or fallback.

**Lanes, owners and the graph.** §7.0, `### 7.0 Lanes and order`, opens §7
with: the lanes table `| Lane | Owner | Steps |` (parallel workstreams such as
UI/UX, core, plugin or another repo, upstream, test); a ` ```mermaid `
dependency graph with the critical path marked; and the stack table
`| PR n of N | Step | Base | Can start after |`, one row per step, cells like
`3 of 7`, `7.3` and `PR 1, PR 2` or `none` (with contract and "merges after"
forms for a plan with a graph: "Building in parallel"). Two steps can proceed
in parallel when neither is in the other's "can start after". A step "can start
after" only what it really builds on, never a stage or a review. Every other
`###` heading in §7 is a step, `### 7.3 Step title`, and has an
`**Owner:** <name or role>` line and its `**Visible:**` line. Every step has a
row.

**Decisions made.** The Overview carries `**Decisions made**` beside the open
decisions: `| Decision | Who | When | Why |` (one row "None yet" is allowed).
Open decisions move there when decided; the argument stays in a dated
companion.

Plans not yet converted carry `<!-- plan-format: tiers -->`; the checker still
holds them to that older format (described at the top of `check-plans.ts`). Do
not use it for a new plan.

## Not in this plan: stretch work

Work that is valuable but that no stakeholder asked for is **stretch**. It is
kept **in full**, not reduced to a line: its stories, flows, mockups and steps
with acceptance criteria and tests are written to the same standard as the rest,
so it can be scheduled later without being designed again. It is unscheduled:
outside the build graph, the stack table, the phases, §7 and the release gate,
and no scheduled step depends on it. No label ranks it.

- **§1** carries the index: `**Not in this plan:**`, one line per item, pointing
  to where it is written up.
- **Design and UX sections** that are wholly stretch stay in their numbered
  place, opening with `**Not in this plan.** Unscheduled; nothing scheduled
  depends on it.`
- **Everything else** goes in one trailing `## Appendix — Not in this plan`: the
  stories (a table of 5 columns, `| Story id | Persona | Story | Acceptance |
  Flow, step, test |`), the flows (`#### Flow <id>: <name>` with their frames
  tables), the steps (`### Step 7.n — <title>`, each saying what it builds on),
  their tests and UAT rows, their upstream asks, and what they would change in
  scheduled screens or code.
- **Ids stay unique** (step, story, flow, frame, mockup number) and never change
  when an item is scheduled; scheduling moves it into §1.1, §6.1, §7, the stack
  table and the graph.
- **In the §1.1 stories table** the story keeps a row marked `dropped: not in
  this plan; in the Appendix`.
- **Mockups** are in the same spec and contact sheet, marked "Not in this plan"
  in their notes and alt text.

The `### Step` heading and the 5-column table are what keep the checker and the
graph tool from reading stretch work as scheduled; `### 7.n` in the appendix
would be read as a step.

## Tryouts and the release gate

- **Tryouts, non-blocking.** Each time a flow becomes usable, a person tries it
  on an emulator, a simulator or a real device, and what they find goes into
  ordinary fix PRs. No step waits for a tryout.
- **One release gate, at the end.** The exit demonstration, UAT, the person
  review of every product area, the real-device runs and the quality bar of
  what must be fixed before release
  ([`../TESTING.md`](../TESTING.md), "The regime, and where people review and
  test"). Real devices are not required before this gate; what only a real
  device can prove (hardware attestation, biometrics) is proven here.
- Per-PR and nightly checks run throughout.

## Building in parallel: the planning gate, the graph and review areas

A plan meant to be built by agents in parallel carries `<!-- plan-format: steps -->`
and also the things in this section. The test layers they lead to are in
[`../TESTING.md`](../TESTING.md), "Layered testing for parallel agent builds".

### Questions are resolved at plan time

**An open question is resolved when the plan is written, not during the build.**
A plan passes its **planning gate** before any of its work is ready to start:

- every open question has been investigated with evidence: the code, the spec,
  upstream `main` (commit and date), or a small spike;
- each is then resolved in the plan, or recorded as a flagged **Assumption:**
  with a fallback;
- the questions only a maintainer or another named person can answer
  (architecture, a security boundary, a public interface) are answered before the
  work they block starts.

Three things enforce it: a **plan investigator** (an independent agent with no
stake in the plan, which hunts for unresolved questions, hidden assumptions,
steps with no story and stories with no step; the author closes each item with
evidence), the graph checker, and a named person who answers the owner-only
questions. The result is recorded in the plan's `## … Open questions` section as
a table `| Question | Blocks | Position | Gate |`, and the graph's `gate` field
moves from `pending` to `passed`. A row's Gate is `passed`; `assumption` (its
Position has an **Assumption:** and a Fallback, and it blocks nothing);
or `owner: <who>` (only that person can answer, and it blocks the nodes that
name it in `blockedBy`, not the rest). The gate is not marked passed until the
investigator's pass has run. During the build, each surprise is logged with
the step it hit, and the weekly review asks whether the gate could have caught
it.

### Decisions made while building

An agent that meets such a surprise makes the reasonable assumption, records it
in `<plan-name>/decision-log.md` and continues:
`| Step | Assumption | Recommendation, with the alternative | Blocking | Cost to reverse | Built on it |`.
Three classes block that step (the agent moves to another and asks):
**security boundary** (what a grant covers, what revoke reaches, keys, signing,
consent wording), **public interface** (a protocol message, an API another party
builds on, a stored format) and **irreversible** (a data migration, anything
published or sent outside the team). **Assumption:** a non-blocking entry nobody
rejects by the next weekly review is accepted; fallback: entries stay open until
a maintainer marks each one.

### The implementation graph

One `<plan-name>.graph.json` beside each plan file says what can be built when.
`scripts/plans/graph/plan-graph.ts` reads them all:

```sh
node --experimental-strip-types scripts/plans/graph/plan-graph.ts check          # agrees with the plans
node --experimental-strip-types scripts/plans/graph/plan-graph.ts ready          # what can start now
node --experimental-strip-types scripts/plans/graph/plan-graph.ts mermaid access # one plan's diagram
```

- **A node is one PR.** `id` (`<plan>:<step>`, then `:<part>` when a step is
  several PRs, or `:contract` for a contract PR), `step`, `type` (the work
  type), `area` (the review area), `title`, and `repo` when the PR is in another
  repository. A demo-page node is `FLOW` or `BACKEND` and names its repo. A node
  that touches security code is `SEC`.
- **A step too big for one agent splits** into several nodes under its step id,
  and the plan lists them in a table after its stack table. The step keeps one
  heading and one stack row; a reference to the step means all its PRs.
- **A step that gathers fixes** has one node per round and review area, marked
  `fix` with its `round` (1 is the first, and the one the stack row describes).
  A later round follows later tryouts.
- **Start order and merge order** are both in the stack table's "Can start
  after" column, which is authoritative: `PR 1, PR 4 contract; merges after PR 3,
  PR 4`. What comes before "merges after" must be done to start (`startNeeds`);
  `needs` is the merge order: the whole PRs named before it and after it. Edges
  are **contract first** only where a step builds on the contract alone, and the
  plan says why. `needs` may name another plan's step.
- `touches` lists shared files (the VTA client, locale files, navigation, the DI
  container); `ready` warns when two open nodes share one.
- `state` is `in-progress` or `done`; `blockedBy` names the owner-only question
  that holds a node back.
- `storyModes` marks the stories that are not proved on an emulator. Story test
  nodes are derived from the plan's stories table, never listed by hand.
- `links` (on the graph, not a node) names plans in other repositories of the
  same owner: `"links": {"farm": "<owner>/<name>"}`. `needs` may then name
  `farm:7.4`, and the stack table writes it the same way (`farm:7.4`, or
  `farm:7.4 contract`). A linked id is not also a plan here.
- `waitsFor` (at most 8 on a node) holds a node for something in a public
  repository, ours or not. Each entry has `repo` (`owner/name`) and exactly one
  of:

  | Field | Met when |
  |---|---|
  | `pull` + `until: "merged"` | it is merged into `branch` (default: the default branch), and that branch contains the merge commit |
  | `pull` + `until: "tagged"` + `tags` | as above, and a tag `<tags><major>.<minor>.<patch>` contains the merge commit |
  | `commit` (40 hex digits) + the same `until` | as for a pull request, from that commit |
  | `tag` (exact name) | the tag exists |

  Tag names, prefixes and branch names are at most 100 letters, digits, `.`,
  `_`, `/`, `+` and `-`, start with a letter or digit, and have no `..` or `//`.
  A field that a graph, node or wait does not have is an error.

  Use `tagged` for code we build on and `merged` for code we only read.
  `before: "merge"` lets the step start early and holds only its merge (the
  default, `"start"`, holds both). `expected` (`YYYY-MM-DD`) is a forecast date
  and meets nothing. Waits are not in the stack table; the step's own section
  names each one, by repository and pull request number (`#12`), commit (its
  first 8 digits or more) or tag.
- `plan-graph.ts` reads only this repository's files and never calls GitHub: it
  checks the form of `links` and `waitsFor`, not whether they are met. `ready`
  lists a node that a linked step or a wait holds back on a `waiting:` line,
  never as ready, and diagrams draw both as dashed boxes. The graphs are public:
  do not link to a plan whose existence is private.
- **Diagrams are generated.** A plan's §7.0 carries `<!-- plan-graph:diagram
  <plan> -->` and `<!-- /plan-graph:diagram -->`; `plan-graph.ts write` fills the
  diagram and the longest chain between them, and `check` fails when
  they are stale. Chains are counted in PRs, not effort.

The checker fails on a cycle; an unknown dependency; a step with no node or a
node with no step; a stack table that disagrees with the graph; a start edge that
is neither in `needs` nor a contract of a needed step; an unknown state, or a
node `done` before what it needs; a story that no step builds; a badly formed
gate row; a passed gate on a plan that still says TBD; and a stale diagram.
`ready` lists nodes in the order the graph holds them, so the file is written in
the order a person can try each flow soonest. The graph is the order of work;
the precision section still says what each step does, and wins any
disagreement.

### Review areas

People review by area of the app, not by PR: **ask-approve** (asking and
approving), **who-can-read**, **web-space**, **activity**, **start-recover**,
**demo-page**, and **contacts** where a plan has it; **journeys** covers runs
across areas, read from their run records. For each area an agent builds a
**review packet**: story-test screenshots beside the mocks and flows, a short
recording, the speed trend, new and changed screen text, the decisions logged
since the last packet and the open flags. A person approves a packet at a commit;
the next one shows only what changed. The security read is done the same way,
area by area, and is finished before the release gate. An area may be looked at
during a tryout, without blocking anything. **The release gate passes only when
every area's packet has been approved at the release-candidate commit.**

### The readable plan

The plan's Overview stays the one place a person starts: what a person can do,
the main flows, the decisions with the recommendation first, the risks, how we
know it works and where people review. Detail is linked, not repeated: the
precision section, the graph, the screen strings, the mockups and the
companions.

## Checking a plan's structure

`scripts/plans/check-plans.ts` checks the mechanical parts of the two-part
format, so a reviewer can spend their time on the content:

- **Plans and subtask plans:** one `## Overview`, unnumbered, as the first `##`
  heading, closed by a `---` rule; every `##` after it numbered `## 1.`, `## 2.`,
  … without gaps (a trailing `## Appendix …` is allowed); every local `§N`,
  `§N.M` or range `§N–§M` resolves to a heading carrying that number in the same
  file.
- **Dated companions:** `## Summary` is the first `##` heading. Their bare `§`
  references mean the parent plan's and are not resolved.
- **Both:** the part markers and banners ("Telling the two parts apart"); no
  bare `§` on a line that also names another document (below); every
  ` ```mermaid ` block is non-empty and opens with a diagram type (`flowchart`,
  `sequenceDiagram`, `stateDiagram-v2`, …); every relative image, `.svg` or
  `mockups/` path exists, every linked mockup carries the current
  `mockup-kit tokens:` fingerprint, and it records its header title, tab bar
  and primary button as drawn, assumed or omitted with a reason. A file that
  links a `mockups/` folder (an SVG or the sheet) embeds that folder's
  `sheet.png` with alt text naming each screen, links every SVG in it, and its
  `sheet.manifest.json` matches the SVGs' hashes, the token fingerprint and the
  sheet layout; otherwise it fails with the regeneration command. This is a
  hash compare: the check needs no browser, and regenerating is a local step.

- **Flow walkthroughs:** a plan or subtask plan with a user-facing flow has a
  numbered "Flow walkthroughs" section ("Flow walkthroughs" above) in which each
  `Flow …` heading gives `**Who:**`, `**Entry:**` and `**Preconditions:**`; a
  frames table, or a `**Video:**` line (a link, "kept by", and a date or sha256)
  with a transcript in `m:ss`; a filled "Step, test" cell on every frame; and an
  `**Alternate states:**` line naming empty, error, waiting, expired, cancel and
  permission. `**Unchanged from:**` with a link replaces the frames, and the line
  "Flow walkthroughs: not applicable, because <reason>" replaces the section. A
  plan is taken to have a user-facing flow when it carries `<!-- plan-ui: yes -->`
  in its header block, links anything in a `mockups/` folder, or has a numbered
  `UX` section whose body does not open with "Not applicable". Plans written
  before the rule (2026-12-15) that have UI and no walkthrough yet are listed in
  `FLOW_WALKTHROUGH_ALLOW` in the checker, each a follow-up removed in the PR that
  adds its walkthroughs; the checker prints the list on every run.

- **User stories:** the same plans have a numbered "User stories" section
  ("User stories" above) with a `**Personas:**` line or list and the table
  `| Story id | Persona | Story | Acceptance | Flow | Step / test |`. Story
  ids read `US-n` and are unique; each live story reads "As a …, I want …, so
  that …" (or is marked `dropped`, which keeps the row and skips the rest), an
  acceptance sentence, flow or frame ids that exist in the
  walkthrough, and a step id with its test or "not claimed, because …". At
  least one live story names a failure or edge state in its Story or Acceptance
  (a broad word list: revoked, lost, offline, connection, expired, cancel,
  empty, first run, second device, denied, declined, error, and the like; the
  checker cannot judge whether the set of such stories is complete, which is
  the checklist's and the reviewer's job). Every `Flow …` in the walkthrough
  cites at least one live story id, and only ids in the table. The line "User
  stories: not applicable, because <reason>", or a walkthrough that is not
  applicable, replaces the section. Plans written before the rule (2026-12-15)
  that have UI and no stories yet are listed in `USER_STORIES_ALLOW`, each a
  follow-up removed in the PR that adds its stories; the checker prints the list
  on every run.

- **Plans with `<!-- plan-format: steps -->`:** the extra rules in "Steps, lanes
  and upstream asks" above, and a person's name, not a role, in each Who cell of
  `**Decisions made**` ("Collaborative plan branches"). Plans without the marker
  are not asked for them.

**Which files it checks.** A plan or subtask plan is checked once it has a
`## Overview` heading, which is exactly what migrating it adds; a dated
companion is checked when its date is 2026-11-20 or later. Every other file
under `docs/plans/` is legacy and skipped, as are this file, `README.md` and
`PLAN_TEMPLATE.md`. So the checker never fails an unmigrated plan.

**§ references to other documents.** A `§` is read as another document's when
what comes right before it is a link, a code span, a file name (`*.md`), a name
ending in `-plan` or `_subtask`, an RFC, or a version number, or when "there" or
"of <document>" follows it: `[release-flow-plan.md](./release-flow-plan.md) §5`,
`locality-plan §2.1`, `framework 0.3 §7.3`, `RFC 9110 §15`, `§5.3 there`. A line
break between the name and the `§` does not matter. A range or list continues
the first reference's document: `locality-plan.md §5.1–§5.4` and
`locality-plan §9.1, §9.2` are all the locality plan's.

A bare `§N` means this file (in a companion, the parent plan), **except that it
is an error on a line that also names another document**, because a reader
cannot tell which one it means. Write it explicitly: the other document's as
`locality-plan §2.1`, this file's as "this plan's §2" (or "§2 of this plan",
"§2 here", "§2 above"), and in a companion the parent's as "plan §2". The plan's
own name and its companion folder do not count as another document.

It does not check that mockup text matches the plan's copy; the humanizer
self-check covers that.

```sh
node --experimental-strip-types scripts/plans/check-plans.ts            # all of docs/plans/
node --experimental-strip-types scripts/plans/check-plans.ts <file.md>  # one file
node --experimental-strip-types --test scripts/plans/check-plans.test.ts scripts/plans/mockup-kit/*.test.ts
```

The repository's Node 24 runs it as shown, or
`bun scripts/plans/check-plans.ts`. CI runs it as **Plan structure**
(`.github/workflows/plans.yml`) on PRs touching `docs/plans/**`; it is not a
required check.

## Existing plans

Plans written before this structure migrate **on their next substantive edit**
(as defined above), not in a bulk rewrite: that edit adds the overview and the
part markers, and fills checklist gaps in the sections it touches.

**Where things go when a plan migrates, without renumbering.** Existing numbered
sections keep their numbers, because other plans and companions cite them.
Anything that sat above the old first section (a dependency table, a review
index, a scope paragraph, a pass-by-pass header) moves to the **end** of the
precision section as new numbered sections after the last existing one, in the
template's order: blocked-on-whom, then open questions, then reviews. Scope and
non-goal prose merges into the existing section 1 if it has a scope section,
otherwise it also becomes a new last section. Nothing is inserted before an
existing number. Record the moves in the migration's dated companion, so links
to the old positions can be followed. Existing dated companions are point-in-time records and are
never retrofitted; new ones (dated 2026-11-20 or later) follow the two-part
form.

## Citing external specifications

Cite **by name with a pinned `MAJOR.MINOR`**, not by item ordinal. Ordinals shift
when a spec adds requirements, and nothing in anyone's CI guards them — the Trust
Tasks framework moved its §7.3 item numbering between 0.2 and 0.3, which silently
invalidates any citation written as "§7.3 item 8". Prefer *"the proof-requirement
declaration (framework 0.3)"*.

Where a plan depends on more than a handful of external requirements, extract
them into a constraints companion: quotes and citations only, no design. That
half is stable while the design churns, and it lets conformance be checked
without re-reading the source specs.
