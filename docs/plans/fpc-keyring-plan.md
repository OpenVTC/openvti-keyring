# First Person Cooperative capabilities — the Keyring rows of the capabilities sheet, traced to steps

**Status:** Draft. Not yet reviewed. A top-level plan: it traces the sheet's Keyring rows to the CAMP subtask plans and to other plans, and adds three small steps of its own (§7).
<!-- plan-format: steps -->
<!-- plan-ui: yes -->
**Roadmap epic:** none yet.
**Scope:** Every row of the First Person Cooperative's capabilities sheet that the sheet gives to the app, with its status in Keyring today, the plan and step that meets it, and three steps for what no other plan meets and Keyring can meet with what it already has.
**Companions:** [`fpc-keyring-plan/`](./fpc-keyring-plan/), dated reviews (§12).
**Parent / related:** sibling [`camp-keyring-plan.md`](./camp-keyring-plan.md) (the CAMP deliverable, which owns the subtask plans); subtask plans [`agent_access_subtask.md`](./camp-keyring-plan/agent_access_subtask.md) and [`web_space_subtask.md`](./camp-keyring-plan/web_space_subtask.md) (this plan points to them and adds only what the sheet needs beyond CAMP); [`agent-connect-plan.md`](./agent-connect-plan.md), [`openvtc-rooms-plan.md`](./openvtc-rooms-plan.md), [`rooms-chat-plan.md`](./rooms-chat-plan.md), [`community-polls-plan.md`](./community-polls-plan.md), [`push-notifications-plan.md`](./push-notifications-plan.md), [`rich-messaging-plan.md`](./rich-messaging-plan.md), [`editable-multi-profile-plan.md`](./editable-multi-profile-plan.md).

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

The First Person Cooperative keeps a capabilities sheet: a list, row by row, of what the app should let a person and a community do. This plan reads every row the sheet gives to the app and says, for each, whether Keyring does it today, which plan and step will do it, or that nothing plans it yet. Where no other plan meets a row and Keyring can meet it with what it already has, this plan adds a small step: searching contacts, a private note on a contact, and managing the files of the person's web space from the phone (§3.2, §7).

**Who this is for** (§1.1, §3.1)

- A person using Keyring: wants to find a contact, remember something about them, and keep their own files in order from the phone.
- The First Person Cooperative, which keeps the sheet and wants each row traced to a status and a step.
- Stories: 8.

```mermaid
flowchart LR
    list["Contacts"] -->|"types in Search contacts"| filtered["Matching contacts, or 'No contacts match'"]
    filtered --> details["A contact"]
    details -->|"Add a note"| note["Note about the contact: Save"]
    note --> saved["Notes: 'Only you can see this note.'"]
    space["Your web space"] -->|"Add a file, Search files, Delete"| files["Files as your VTA reads them"]
    space -->|"Delete your web space"| gone["Space deleted, grants ended"]
```
The three things this plan adds, in the person's path and the plan's copy: search and notes on contacts, and managing the web space's files. (§6)

![Screens 1–23: 1. Contacts with search; 2. Contacts: no match; 3. Contact details: the Notes section; 4. Note editor; 5. Your web space with file actions; 6. Delete a file; 7. Delete your web space; 8. Contacts: filtered; 9. Contacts with no contacts: no search field (fpc-keyring-plan §6.1, frame A1 (empty)); 10. Contact details: Notes with no note; 11. Note editor: not saved; 12. Your web space: empty (fpc-keyring-plan §6.1, frame C1 (empty)); 13. Your web space: adding; 14. Your web space: the host refused; 15. Your web space: searching; 16. Your web space: no match; 17. Your web space: the host not answering; 18. Replace a file (fpc-keyring-plan §6.1, frame C1 (Replace)); 19. Your web space: replacing; 20. Adding a file whose name is already there; 21. Your web space: deleted (fpc-keyring-plan §6.1, frame C5 (done)); 22. Note editor: at the 2,000-character limit; 23. Delete a note](./fpc-keyring-plan/mockups/sheet.png)

The screens in flow order: search on Contacts and its empty and no-match states, a contact's notes and the note editor with its length count, saving error and deletion, then the web space's files with adding, replacing, a name already there, searching, the host refusing or not answering, deleting a file and deleting the web space. (§6)

Sources (SVG, generated from [`mockups.ts`](./fpc-keyring-plan/mockups/mockups.ts)):
[1 Contacts with search](./fpc-keyring-plan/mockups/01-search-contacts.svg) ·
[2 no match](./fpc-keyring-plan/mockups/02-search-no-match.svg) ·
[3 the Notes section](./fpc-keyring-plan/mockups/03-contact-notes.svg) ·
[4 Note editor](./fpc-keyring-plan/mockups/04-note-editor.svg) ·
[5 Your web space with file actions](./fpc-keyring-plan/mockups/05-web-space-files.svg) ·
[6 Delete a file](./fpc-keyring-plan/mockups/06-delete-file.svg) ·
[7 Delete your web space](./fpc-keyring-plan/mockups/07-delete-web-space.svg) ·
[8 filtered](./fpc-keyring-plan/mockups/08-search-filtered.svg) ·
[9 no search field (fpc-keyring-plan §6.1, frame A1 (empty))](./fpc-keyring-plan/mockups/09-contacts-empty.svg) ·
[10 Notes with no note](./fpc-keyring-plan/mockups/10-notes-empty.svg) ·
[11 not saved](./fpc-keyring-plan/mockups/11-note-not-saved.svg) ·
[12 empty (fpc-keyring-plan §6.1, frame C1 (empty))](./fpc-keyring-plan/mockups/12-web-space-empty.svg) ·
[13 adding](./fpc-keyring-plan/mockups/13-adding-a-file.svg) ·
[14 the host refused](./fpc-keyring-plan/mockups/14-host-did-not-accept.svg) ·
[15 searching](./fpc-keyring-plan/mockups/15-searching-files.svg) ·
[16 no match](./fpc-keyring-plan/mockups/16-no-files-match.svg) ·
[17 the host not answering](./fpc-keyring-plan/mockups/17-host-not-answering.svg) ·
[18 Replace a file (fpc-keyring-plan §6.1, frame C1 (Replace))](./fpc-keyring-plan/mockups/18-replace-confirm.svg) ·
[19 replacing](./fpc-keyring-plan/mockups/19-replacing.svg) ·
[20 Adding a file whose name is already there](./fpc-keyring-plan/mockups/20-name-already-there.svg) ·
[21 deleted (fpc-keyring-plan §6.1, frame C5 (done))](./fpc-keyring-plan/mockups/21-web-space-deleted.svg) ·
[22 at the 2,000-character limit](./fpc-keyring-plan/mockups/22-note-length.svg) ·
[23 Delete a note](./fpc-keyring-plan/mockups/23-delete-a-note.svg)

**Walk through it.**
- *Search contacts (Flow A):* 1. the person opens Contacts and types in "Search contacts"; 2. the list narrows to names that match; with none, "No contacts match" and "Clear".
- *A note on a contact (Flow B):* 1. on a contact, "Add a note"; 2. "Note about <name>", type, "Save"; 3. the note shows under "Notes" with "Only you can see this note."; if it cannot be saved, "The note was not saved. Try again."
- *Manage your web space (Flow C):* on "Your web space", "Add a file" picks a file from the phone and the VTA adds it; "Search files" narrows the names; a file's "Delete" asks first and ends its grants; "Delete your web space" offers an export first. If the host is not answering, nothing changes and the screen says so.
(§6.1)

**What gets built.** Every step of this plan serves a row the sheet requests. The other rows (personal groups and their pages, the network rows, the First Person rows, payments and a few more) are listed as unscheduled in §3.3, with a proposed order, and are not planned in this deliverable (§7.0). It drives straight to completion, with one release gate at the end and no intermediate releases, and each flow can be tried as soon as it is built (§7.0, §8):

- search your contacts by name; the rows met today stay met;
- a private note on a contact that only you can see;
- manage your web space's files from the phone (rows 76 to 79). Recovery after a lost phone (row 15) and the closed-app approval alert (row 13) come from the CAMP subtask plans.

**Timing.** This plan is not scheduled. Its steps are ordered, not dated; when each is done is agreed separately with the First Person Cooperative. The CAMP demonstration comes first, and individual items of this plan can be pulled earlier by agreement, in the order this plan gives (7.1, 7.2, 7.3). This plan builds on the CAMP subtask plans; nothing in them depends on this plan. (§7.0)

**What it claims, and what it does not.** Most of the sheet's rows are met today or by another plan; this plan only points to them. A large set of rows is met by no plan: personal groups and their pages, private introductions, paying for anything, creating a community or a network, every network row, and every First Person membership row. They are listed as unscheduled, with a proposed order (personal groups first), and are not planned in this deliverable. Keyring never opens or edits the contents of a file; "edit" for a web space means adding, replacing or deleting files. (§1.2, §3.2, §3.3)

**How it is built and reviewed.** Agents work on several steps at once, in the order this plan's implementation graph gives. Quick checks run on each change, full journeys and screen comparisons each night, each flow is tried as it becomes usable, on an emulator, a simulator or a phone, without blocking anything, and real phones are needed only at the one release gate at the end. A person reads the security-related changes before they merge and reviews everything else by area of the app. Open questions are settled before the work starts. Much of this testing is still to be set up (camp-keyring-plan §8.5); until it is, changes are tested before they merge, as now.

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Searching contacts filters by name and shows the no-match state | jest, `ListContacts` search test (7.1) | CI | Planned |
| A note on a contact is saved on the phone only, shown with its notice, and removed with the contact | jest, `ContactDetails` notes test (7.2) | CI | Planned |
| Adding, replacing, searching and deleting web space files, and deleting the space, go through the VTA only | jest with a fake port; lab run with the fixture VTA handler and fixture host (7.3) | CI, lab | Planned |
| Each sheet row's status in §3.2 is true at the baseline | the row table, re-walked at each review against the code paths it cites | By hand | Planned |
| The finished plan works on real phones and passes a UAT script with one check per story | release gate: exit demonstration and UAT (§8, "Human checkpoints and UAT") | Real devices, by hand | Planned |
| Rows no plan meets are met | Not covered: listed in §3.3, not claimed | — | Not covered |

**Where it stands:** a draft, not scheduled (its timing is agreed separately; the CAMP demonstration comes first). Two of the three steps need nothing outside Keyring; the third waits on the web space plan's file listing (its step 7.7) and has a fallback for its upstream ask (§7.3, §10).

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| How does Keyring meet the personal-storage rows 76 to 79 (add, edit, search, delete)? | Manage the web space's files through the VTA, never opening a file: add, replace, delete, search names, delete the space (§5 item 1) | Keyring maintainers, with the First Person Cooperative | Blocks 7.3 |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| The plan drives straight to completion of the rows it schedules, with one release gate at the end and non-blocking tryouts before it; real devices are required only at the gate | Keyring maintainers | Rev 3 (§12) | No time is spent on intermediate releases; the trade-off is that there is no guaranteed releasable stopping point before the gate (§7.0) |
| The sheet's plan points to the CAMP subtask plans and adds only what the sheet needs beyond them | Keyring maintainers | Rev 1 (§12) | One owner per screen, and CAMP's deliverable stays whole (§1) |
| A contact's note stays on the phone and is never sent | Keyring maintainers | Rev 1 (§12) | The row asks for the person's own notes; nothing needs to share them (§3.4) |
| This plan is not scheduled: its steps are ordered, its timing is agreed separately with the First Person Cooperative, the CAMP demonstration comes first, and items can be pulled earlier by agreement in this plan's order | Keyring maintainers | Rev 1 (§12) | The CAMP demonstration is the first priority; the sheet's owners may want some items sooner (§7.0) |
| The plan's steps cover the sheet rows it schedules; the rows no step schedules are listed in §3.3 as unscheduled and are not planned in this deliverable. Recommendation: agree the proposed order with the First Person Cooperative when this plan's timing is set: personal groups first, because thirteen other rows depend on them | Keyring maintainers, with the First Person Cooperative | Rev 1 (§12) | Giving about a hundred rows placeholder steps would be a commitment no one could size, since the sheet has no acceptance criteria (§5 item 2) |
| Each screen is drawn, extending the existing one (the contacts list, a contact's details, "Your web space"); §6 gives the exact copy and the drawings copy it | Alberto | Rev 4 (§12) | The answers of 2026-12-22 add states (a note's length and deletion, replacing, a name already there, the host not answering, the deleted space) that a picture settles faster than prose |

**Not doing:** opening or editing a file's contents, personal groups, private introductions, payments, creating a community or a network, network rows and First Person membership rows (§1.2, §3.3).

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

**Scope.** The First Person Cooperative's capabilities sheet ("Capabilities List" tab, read live for the review in this plan's §12) lists capabilities by row, in sections. This plan covers the rows of the three sections the sheet assigns to the app (the client): generic personal capabilities (rows 22 to 89), generic community capabilities (rows 91 to 127) and generic network capabilities (rows 129 to 165), the First Person specific capabilities (rows 167 to 199) and the crowdfunding section (rows 201 to 202), plus the backend rows that need work in the app (rows 13 to 15). For each row it gives the status in Keyring at the baseline and the plan and step that meets it, and it adds three steps for rows no other plan meets (this plan's §7). The CAMP subtask plans are owned by [`camp-keyring-plan.md`](./camp-keyring-plan.md); this plan points to them by step id.

**Assumption:** "Keyring rows" are the rows in the sections the sheet assigns to the client, plus backend rows 13 to 15, which need app screens. The sheet gives no other section to the client. Fallback: a row the First Person Cooperative adds to the Keyring set is traced at the next review.

**Assumption:** the First Person and crowdfunding sections are the app's, because their headers name it ("VTI App (Frontend) - FP specific capabilities", "VTI App (Frontend) - Crowdfunding"), though the sheet's Contract column names the client only on rows 22, 91 and 129. Read live for this plan's review (§12): the First Person section runs from its header at row 167 to row 199, row 200 is blank, and crowdfunding is its header at row 201 and "TODO" at row 202. Fallback: if the Cooperative assigns either section elsewhere, its rows leave the table at the next review.

**Assumption:** where the sheet lists a row under the app but the work is done by another party (rows 70, 71, 93, 94, 97, 98, 103: the community's console, the operator or the VTC), the row is traced to that party and Keyring's part is stated. Fallback: the First Person Cooperative confirms each at the next review, and a row it wants in the app gets a step.

### 1.1 User stories

**Personas:** Member: a person using Keyring who keeps contacts and their own files on the phone and wants to find, remember and tidy them.

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | Member | As a Member, I want to search my contacts by name, so that I can find one in a long list | Typing in "Search contacts" shows only contacts whose name contains the text, ignoring case and accents | A | 7.1, `ListContacts.search.test.tsx` (new) |
| US-2 | Member | As a Member, I want to be told when no contact matches my search, so that I know to change it | With no match, the list shows "No contacts match" and "Clear", which empties the field | A1n | 7.1, `ListContacts.search.test.tsx` (new) |
| US-3 | Member | As a Member with no contacts yet, I want the empty contacts list unchanged, so that first run still tells me how to connect | With no contacts, the search field is not shown and the existing empty state is, in the VRC module's words that `ListContacts.tsx` shows: "No contacts yet" and "Invite Contact" | A1 | 7.1, `ListContacts.search.test.tsx` (new) |
| US-4 | Member | As a Member, I want to add a private note to a contact, so that I remember where we met | The note is saved on the phone, shown under "Notes" with "Only you can see this note.", and never sent | B | 7.2, `ContactDetails.notes.test.tsx` (new) |
| US-5 | Member | As a Member, I want to know when a note could not be saved, so that I do not lose it | On a save error the editor stays open with the text and shows "The note was not saved. Try again." | B2e | 7.2, `ContactDetails.notes.test.tsx` (new) |
| US-6 | Member | As a Member, I want to add, replace, find and delete files in my web space from my phone, so that I keep it in order | Each action goes through the VTA, and the list shows the result as the VTA reads it | C | 7.3, `personalSpaceFiles.test.ts` (new) and the lab run |
| US-7 | Member | As a Member, I want to be warned before deleting a file or my whole web space, so that I do not end a grant by mistake | The confirmation names what ends; "Cancel" sends nothing; a deleted space ends on "Your web space was deleted. Every grant to it has ended." | C3, C5, C5d | 7.3, `personalSpaceFiles.test.ts` (new) |
| US-8 | Member | As a Member, I want to be told when my web space host is not answering, so that I know nothing was changed | A refused action shows "Your host did not accept the change. Nothing was changed." and an unanswered one, after 30 seconds, "Your web space host is not answering.", each with "Try again", and the list is unchanged | C2e, C2u | 7.3, `personalSpaceFiles.test.ts` (new) |

Access revoked during an action and a lost connection apply to the web space through the web space plan's own stories, and a second device through its second-device story (web_space_subtask US-28); Flow C re-reads the listing from the VTA each time "Your web space" opens, so a change made on the other phone shows there; a note is local and has no connection or second-device state (this plan's §3.4).

### 1.2 Non-goals and non-claims

- Keyring does not open, preview or edit a file's contents (web_space_subtask §1.2); row 77 ("edit contents") is met as replacing or deleting files (this plan's §5 item 1).
- No personal groups, group pages, private introductions or payments are designed here (§3.3).
- A contact's note is not shared, synced or backed up; it goes with the phone's wallet.
- No status here is a claim about the sheet's acceptance criteria: the sheet's acceptance, priority and release columns are empty, so each row is traced by its title.
- No change to the VTI stack; one ask is recorded (§10).

### 1.3 Baseline

tessero-keyring's plans branch at `3d50b1324`; code paths in §3.2 verified in that tree (`packages/core/src/…`, `app/src/…`). The CAMP subtask plans measured Keyring on Tessero's branch, `origin/release/tessero` at `2ef03218b`. Both commits are in `tessero-pbc/tessero-keyring`, not in this repository. The sheet was read live for this plan's review (§12); its row numbers are the sheet's own.

### 1.4 Words

- **Group**: the sheet's personal and community "groups" (it sometimes uses another word for the same thing); this plan says group throughout.
- **Personal data room**: the sheet's name for one person's storage; in Keyring, the person's web space (web_space_subtask §1.4).
- **VTC**, **VTA**: as in agent_access_subtask §1.4. **VTN**: a network of communities, in the sheet's sense; no Keyring plan uses it.

## 2. Current state

At the baseline: contacts are listed by `packages/core/src/modules/vrc/screens/ListContacts.tsx`, sorted by name, with no search; a contact's details are `ContactDetails.tsx` there, with no notes; contacts are deleted with `modules/vrc/hooks/useDeleteContact.ts`. Room files can be picked from the phone (`modules/rooms/pickRoomFile.ts`). The web space does not exist yet; its plan lists the space's names ("Your web space", web_space_subtask §6.6, step 7.7).

## 3. Design

### 3.1 Stakeholders

| Stakeholder | What they need | Deliverable | Plan and steps | How we know it works |
|---|---|---|---|---|
| The First Person Cooperative, which keeps the sheet | Every app row traced to a status and a step, and the unplanned rows named | The row table (§3.2) and the gaps (§3.3) | this plan | the row table re-walked at each review |
| A person using Keyring | Contacts, r-cards, groups, chat, polls, storage, agents and recovery on the phone | Screens across the plans in §3.2; this plan's search, notes and web space files | this plan 7.1 to 7.3; the CAMP subtask plans; the other plans named per row | each step's tests |
| A community running a VTC | Members join, are vetted, present their membership and use community rooms | Existing membership screens; the rooms plans | `openvtc-rooms-plan.md`, `agent-connect-plan.md` | those plans' tests |
| Glenn, maintainer of the VTA and the VTC | The backend rows the app relies on (devices, recovery, notifications) traced to their asks | Rows 13 to 15, 24, 25 in §3.2; the ask in §10 | the CAMP subtask plans' asks; this plan 7.3 | the asks' fallbacks |
| An agent host | Personal agents added, understood and given access | Rows 82 to 89 | `agent-connect-plan.md`; the access plan | those plans' tests |

### 3.2 The rows

Status: **met** (Keyring does it at the baseline), **planned** (a step in a named plan), **partly** (met with a stated limit), **FPC step** (this plan's §7), **not Keyring's** (another party does it), **not planned** (no plan; this plan's §3.3). "Access plan" is `agent_access_subtask.md`, "web space plan" `web_space_subtask.md`.

| Rows | Requirement (paraphrased) | Covered by | Status |
|---|---|---|---|
| 13 | Mobile notifications | `app/src/push/`; `push-notifications-plan.md`; approval alerts: access plan 7.15 | partly; planned |
| 14 | More than one device | `modules/trust-tasks/screens/VtaDevices.tsx`, `DevicesCard.tsx` | met |
| 15 | Recovery after a lost device | "Lost a phone?" from a second device (`LostPhoneCard.tsx`); only phone lost: access plan 7.14 (VTI-Q56) | partly; planned |
| 24 | Create a VTA on the first device | `VtaCreateAgent.tsx`, `VtaClaim.tsx` | met |
| 25 | Pair a new device with a VTA | `VtaLink.tsx`, `VtaNewPhoneOffer.tsx` | met |
| 27 | Personal information blocks | the fields of an r-card (`RCardForm.tsx`) | partly (see assumption below) |
| 28 to 30 | Create, edit, delete an r-card | `RCardForm.tsx`, `EditRCard.tsx`, `MyProfiles.tsx`; more in `editable-multi-profile-plan.md` | met |
| 31 | Assign an r-card to a group | — | not planned (personal groups) |
| 33 | Connect by QR code | `screens/Scan.tsx`, the VRC exchange | met |
| 34 | Connect by an invitation link | out-of-band links (`utils/invitationLink.ts`) | partly |
| 35 | Assign a contact to a group | — | not planned (personal groups) |
| 36, 37 | View and sort the address book | `ListContacts.tsx` (by name) | met |
| 38 | Search the address book | this plan 7.1 | FPC step |
| 39 | View a contact's r-card and notes | r-card: `ContactDetails.tsx`; notes: this plan 7.2 | met; FPC step |
| 40 | Add notes to a contact | this plan 7.2 | FPC step |
| 41 | Delete a contact | `hooks/useDeleteContact.ts` | met |
| 43, 44 | Send, accept or reject a private introduction | — | not planned |
| 46 to 52 | Personal groups: default, add, edit, delete, invite, view and remove members | — | not planned |
| 54 to 60 | Group names and group pages, their policy and connection requests | — | not planned (personal groups) |
| 62, 63, 65 | Send, list and view group messages | community rooms (`modules/rooms/`); `openvtc-rooms-plan.md`, `rooms-chat-plan.md` | partly: community rooms, not personal groups |
| 64 | Filter to unread | unread markers in rooms and chat | partly |
| 66, 67 | Mark a message unread or as a to-do | — | not planned |
| 68 | Reply to a message | `rich-messaging-plan.md` (replies, shipped); room threads | met |
| 70, 71 | Create a poll and send it to a group | the community's console (`community-polls-plan.md`: Keyring is the voter) | the sheet lists it under the app; done by the community's console (assumed, this plan's §1) |
| 72, 73 | Vote, view results | `modules/polls/screens/PollBallot.tsx`, `PollResults.tsx` | met |
| 74 | Manage personal data rooms | the person's web space: web space plan 7.2, 7.3 (grants) | planned |
| 75 | Create a personal data room | the VTA provisions the space (web space plan 7.2, VTI-Q59) | planned, as an assumption of that plan |
| 76 to 79 | Add content, edit contents, search, delete a personal data room | this plan 7.3, after the open decision (§5 item 1) | FPC step |
| 80, 81 | Add a personal data room to, or remove it from, a personal group | nearest: copy a draft into a group room, web space plan step 7.6 (not in this plan; in its Appendix) | not planned (personal groups) |
| 82 | Manage personal AI agents | access: the access plan; adding: `agent-connect-plan.md` | planned |
| 83 | Understand what a personal agent can do | `screens/agents/AgentDetailsScreen.tsx`; the guided start, access plan 7.10 | partly; planned |
| 84 | Add a personal agent | `agent-connect-plan.md` (pairing) | planned |
| 85 | Pay for a personal agent | — | not planned |
| 86, 87 | Add an agent to, or remove it from, a personal group | — | not planned (personal groups) |
| 88, 89 | Add an agent to, or remove it from, a community group | `agent-connect-plan.md` 7.13, 7.21 | planned |
| 93, 94 | Create a VTC; pay for its hosting | the community's operator | the sheet lists it under the app; done by the operator (assumed, §1) |
| 95, 96 | Create and edit a VTC's r-card | shown read-only (`CommunityCard.tsx`); editing is the operator's | partly; not Keyring's |
| 97, 98 | Configure and enforce membership policies | the VTC | the sheet lists it under the app; done by the VTC (assumed, §1) |
| 99 | Appoint membership vetters | the operator appoints; Keyring receives the role (`vetterNotice.ts`) | partly |
| 100 | Request membership | `VtiJoin.tsx`, `JoinAs.tsx` | met |
| 101 | Vet a membership request | `module/vtiVetting.ts`, `VtiVetting.tsx` | met |
| 102 | Present membership proofs | `CommunityPassDetails.tsx`, `screens/ProofRequest.tsx` | partly |
| 103 | Issue a membership credential | the VTC issues; Keyring holds it | the sheet lists it under the app; issued by the VTC (assumed, §1); met as holder |
| 105 to 113 | Community groups: create, policies, administration, members | members join and read community rooms; owner actions in `openvtc-rooms-plan.md` | partly; planned |
| 115 to 121 | Community data rooms | room files (`modules/rooms/real/files/`); `openvtc-rooms-plan.md` | partly; planned |
| 123 to 127 | Community AI agents (learn, add, add to and remove from a group) | `agent-connect-plan.md` 7.13, 7.15, 7.21 | planned; paying (row 125) not planned |
| 130 to 165 | Network (VTN) equivalents of rows 92 to 127 | — | not planned |
| 168 to 199 | First Person groups, their verification, memberships and cards; First Person community and network memberships | — | not planned |
| 201, 202 | Crowdfunding | the sheet has no rows yet ("TODO") | nothing to trace |

Rows 4 and 5 (host a VTA, host a data room) are backend rows the app depends on: the VTA is Glenn's; the web space host is the web space plan's contract (web_space_subtask §3.6).

**Assumption:** row 27's "personal information blocks" are the fields a person fills in on an r-card; no separate reusable block was found in the code. Fallback: if the sheet means reusable blocks, row 27 becomes not planned and is added to §3.3.

### 3.3 Rows no plan meets

Rows 31, 35, 43, 44, 46 to 60, 66, 67, 80, 81, 85 to 87, 125, 130 to 165 and 168 to 199. They group into: personal groups and their pages (31, 35, 46 to 60, 80, 81, 86, 87); private introductions (43, 44); message flags (66, 67); payments (85, 125, and the payment rows inside 130 to 199); the network rows (130 to 165); and the First Person rows (168 to 199). They are unscheduled and not planned in this deliverable: none is small or grounded in what Keyring has, and the sheet gives them no acceptance criteria, so this plan adds no step for them. Proposed order, for agreement with the First Person Cooperative when this plan's timing is set (§5 item 2): personal groups first, then the First Person rows, then the network rows; payments and the smaller rows with the group they belong to.

### 3.4 Contact notes (7.2)

A note is plain text, at most 2,000 characters, one per contact: from 1,800 characters a count "<n> of 2,000" shows under the field, and at 2,000 the field takes no more (a longer paste is cut there). A note is deleted only by "Delete note" after one confirmation; an empty note cannot be saved. A note is stored on the phone in the wallet's storage keyed by the contact's connection id, never sent to the contact, the VTA or any server. Deleting the contact deletes its note. **Assumption:** the wallet's generic record storage (the same store the app's other local records use) holds it, so it is encrypted at rest with the wallet. Fallback: the app's existing local settings store, with the note excluded from any export.

### 3.5 Web space files from the phone (7.3)

Built on the "Your web space" screen of web_space_subtask §6.6 (its step 7.7), and only through the VTA, like every other web space call (web_space_subtask §1.5):

| Action | Trust Task to the VTA (draft name) | VTA to host | Effect on grants |
|---|---|---|---|
| Add a file | `pws/files/put` with the target folder, the name and the bytes | write the resource | none |
| Replace a file | `pws/files/put` with an existing path | overwrite the resource | none; grantees read the new bytes |
| Search files | none: Keyring filters the names `pws/files/list` returned | — | — |
| Delete a file | `pws/files/delete` with the path | delete the resource | every capability scoped to that file is revoked by the VTA |
| Delete the web space | `pws/space/delete` | delete the Space | every web space capability is revoked; the pointer is removed |

Adding a file whose name is already in the folder replaces it only after the person confirms. An add, replace or delete with no answer after 30 seconds shows the not-answering state. A host that refuses a file (too large, or a type it does not take) gets C2e's words; there are no words of its own until the host contract names its limits.

**Assumption:** these three task names are served by the web space plan's fixture VTA handler in the lab, under the scope of VTI-Q59 (the VTA acting for an outside web space host). Fallback: option B of §5 item 1: rows 76 to 79 are met by the host's own tools, and the screen keeps the web space plan's listing only. **Assumption:** the PWS draft lets the controller delete a Space; then "Delete your web space" ends on "Your web space was deleted. Every grant to it has ended." with "Done", back to My Agent, and the "Your web space" row then leads to "You have no web space yet." Fallback: "Delete your web space" deletes every file and revokes every grant, leaving the empty space ("Your web space is empty.").

## 4. Constraints (cited)

The capabilities sheet, "Capabilities List" tab, by row number, as read for the review in this plan's §12. The web space's constraints are web_space_subtask §4; this plan adds none.

## 5. Decisions and rejected alternatives

1. **Rows 76 to 79, personal storage (open decision).**
   - **Recommended, option A: manage the files through the VTA, never opening one.** Add a file from the phone, replace a file, search names, delete a file, delete the space (§3.5). Pros: meets the four rows by their titles with phone-sized actions; keeps the rule that Keyring talks only to its VTA; reuses the room-file picker and the web space plan's listing. Cons: three new VTA calls, assumed under VTI-Q59; it waits for the listing of the web space plan's 7.7; "edit contents" is met as replace, not as editing.
   - **Option B: the host's own tools and grantees do it** (the web space plan as written). Pros: no work. Cons: the four rows stay unmet in the app the sheet assigns them to. This is the fallback of 7.3.
   - **Option C: a file manager and editor in Keyring.** Pros: meets "edit contents" literally. Cons: large, contrary to the web space plan's non-goal (Keyring does not open or edit files), and on no stakeholder's path. Rejected.
   - Rows 76 to 79 are in the section the sheet assigns to the app, so they are requested and 7.3 stays in this plan whichever option is taken; option B is its fallback.
2. **The rows no step schedules (decided, Rev 1, §12).** This plan's steps cover the sheet rows it schedules; the rest are listed in §3.3 as unscheduled and are not planned in this deliverable. Rejected: giving each a placeholder step, which would be a commitment no one could size. Proposed order, for agreement with the First Person Cooperative:
   - **Personal groups first (recommended).** Pros: thirteen other rows depend on them (31, 35, 54 to 60, 80, 81, 86, 87); community rooms already give a model to copy. Cons: a large new plan.
   - **The First Person rows next.** Pros: they are the Cooperative's own. Cons: no acceptance criteria to size against yet; several need payments.
   - **The network rows last.** Pros: they mirror the community rows Keyring has. Cons: they wait on network services Keyring does not reach today.
3. **A note is local** (decided). Rejected: storing it on the VTA, which no row asks for and which would need a new VTA record type.

## 6. UX: screens, states, copy, accessibility

Each screen extends an existing one, and the copy below is exact. The screens are drawn in this plan's mockups (see the companion).

### 6.1 Flow walkthroughs

#### Flow A: Search contacts

**Who:** Member
**Entry:** the Contacts tab (`ListContacts.tsx`)
**Preconditions:** onboarded, at least one contact
**Stories:** US-1, US-2, US-3

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | Contacts ([01-search-contacts](./fpc-keyring-plan/mockups/01-search-contacts.svg), [09-contacts-empty](./fpc-keyring-plan/mockups/09-contacts-empty.svg)) | the existing header and list, with a field "Search contacts" above it | types a name | filters the list by name, ignoring case and accents, on each keystroke | A2 or A1n | 7.1, `ListContacts.search.test.tsx` |
| A2 | Contacts, filtered ([08-search-filtered](./fpc-keyring-plan/mockups/08-search-filtered.svg)) | the matching contacts, in the existing order | taps a contact | opens its details | end | 7.1, `ListContacts.search.test.tsx` |
| A1n | Contacts, no match ([02-search-no-match](./fpc-keyring-plan/mockups/02-search-no-match.svg)) | "No contacts match", "Clear" | taps "Clear" | empties the field and shows the full list | A1 | 7.1, `ListContacts.search.test.tsx` |

**Alternate states:** empty A1 with no contacts: the field is hidden and the existing empty state shows, "No contacts yet" and "Invite Contact" (the VRC module's words) · error none, because the search is local · waiting none, because filtering is immediate · expired none, because nothing expires · cancel "Clear" in A1n, or leaving the tab keeps the text until the app restarts · permission denied none, because no permission is asked

#### Flow B: A note on a contact

**Who:** Member
**Entry:** a contact's details (`ContactDetails.tsx`), section "Notes"
**Preconditions:** the contact exists; 7.2 shipped
**Stories:** US-4, US-5

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B1 | Contact details ([03-contact-notes](./fpc-keyring-plan/mockups/03-contact-notes.svg), [10-notes-empty](./fpc-keyring-plan/mockups/10-notes-empty.svg)) | section "Notes" with "Add a note", or the note with "Edit" | taps "Add a note" | opens the editor | B2 | 7.2, `ContactDetails.notes.test.tsx` |
| B2 | Note editor ([04-note-editor](./fpc-keyring-plan/mockups/04-note-editor.svg), [22-note-length](./fpc-keyring-plan/mockups/22-note-length.svg)) | title "Note about <name>", a text field, "Save" (off while the field is empty), "Cancel"; from 1,800 characters the count "<n> of 2,000" under the field; for a saved note, "Delete note" | types and taps "Save", or taps "Delete note" | stores the note locally (§3.4); the field takes no more than 2,000 characters | B3, B2e or B2d | 7.2, `ContactDetails.notes.test.tsx` |
| B2d | Delete this note? ([23-delete-a-note](./fpc-keyring-plan/mockups/23-delete-a-note.svg)) | "Delete this note?", "It is only on this phone, so it cannot be brought back.", "Delete note", "Cancel" | taps "Delete note", or "Cancel" | deletes the note locally; "Cancel" returns to the editor with the note unchanged | B1 or B2 | 7.2, `ContactDetails.notes.test.tsx` |
| B3 | Contact details ([03-contact-notes](./fpc-keyring-plan/mockups/03-contact-notes.svg)) | the note under "Notes", "Only you can see this note.", "Edit" | reads the note | — | end | 7.2, `ContactDetails.notes.test.tsx` |
| B2e | Note editor, error ([11-note-not-saved](./fpc-keyring-plan/mockups/11-note-not-saved.svg)) | "The note was not saved. Try again.", the text kept | taps "Save" again | retries the store | B3 | 7.2, `ContactDetails.notes.test.tsx` |

**Alternate states:** empty B1 with "Add a note", and "Save" off while the field is empty · error B2e · waiting none, because the store is local and immediate · expired none, because nothing expires · cancel "Cancel" in B2 discards the edit and returns to B1 · permission denied none, because no permission is asked

#### Flow C: Manage your web space

**Who:** Member
**Entry:** "Your web space" in the My Agent tab (web_space_subtask §6.6)
**Preconditions:** a web space with its host; the web space plan's 7.7 and this plan's 7.3 shipped
**Stories:** US-6, US-7, US-8

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| C1 | Your web space ([05-web-space-files](./fpc-keyring-plan/mockups/05-web-space-files.svg), [12-web-space-empty](./fpc-keyring-plan/mockups/12-web-space-empty.svg)) | the web space plan's screen, with "Search files" above "Files", "Add a file" beside "Export", and a file row's actions "Replace" and "Delete"; on an empty space "Add a file" above "Import", and no "Export" | taps "Add a file", or "Replace" | "Add a file" opens the phone's file picker, as for room files; "Replace" opens C1r first | C2, C2n or C1r | 7.3, `personalSpaceFiles.test.ts` |
| C1r | Replace a file ([18-replace-confirm](./fpc-keyring-plan/mockups/18-replace-confirm.svg)) | "Replace <file>?", "Anyone you let open it will open the new file instead.", "Choose a file", "Cancel" | taps "Choose a file", or "Cancel" | "Choose a file" opens the file picker; "Cancel" sends nothing | C2 or C1 | 7.3, `personalSpaceFiles.test.ts` |
| C2n | A name already there ([20-name-already-there](./fpc-keyring-plan/mockups/20-name-already-there.svg)) | "<file> is already here", "Replace it? Anyone you let open it will open the new file instead.", "Replace it", "Cancel" | taps "Replace it", or "Cancel" | shown when the picked file's name is already in the folder; "Replace it" sends `pws/files/put`; "Cancel" sends nothing; no renaming | C2 or C1 | 7.3, `personalSpaceFiles.test.ts` |
| C2 | Your web space, adding ([13-adding-a-file](./fpc-keyring-plan/mockups/13-adding-a-file.svg), [19-replacing](./fpc-keyring-plan/mockups/19-replacing.svg)) | "Adding <file name>…" | waits | sends `pws/files/put` to the VTA, then re-reads `pws/files/list`; with no answer after 30 seconds, C2u | C1, C2e or C2u | 7.3, `personalSpaceFiles.test.ts` |
| C2e | Your web space, error ([14-host-did-not-accept](./fpc-keyring-plan/mockups/14-host-did-not-accept.svg)) | "Your host did not accept the change. Nothing was changed.", "Try again" | taps "Try again" | the host refused the change, for any reason (too large, or a type it does not take); "Try again" reads the list again, then resends | C2 | 7.3, `personalSpaceFiles.test.ts` |
| C2u | Your web space, host not answering ([17-host-not-answering](./fpc-keyring-plan/mockups/17-host-not-answering.svg)) | web_space_subtask §6.5: "Your web space host is not answering." with "No one can open your files until it is back. Your VTA still decides who may.", "Try again" | taps "Try again" | an add, replace or delete had no answer after 30 seconds; "Try again" reads the list again before resending | C2 | 7.3, `personalSpaceFiles.test.ts` |
| C3 | Delete a file ([06-delete-file](./fpc-keyring-plan/mockups/06-delete-file.svg)) | "Delete <file name>?", "Anyone you let open it can no longer open it.", "Delete", "Cancel" | taps "Delete" | sends `pws/files/delete`; the VTA revokes the file's grants | C1 or C2e | 7.3, `personalSpaceFiles.test.ts` |
| C4 | Your web space, searching ([15-searching-files](./fpc-keyring-plan/mockups/15-searching-files.svg), [16-no-files-match](./fpc-keyring-plan/mockups/16-no-files-match.svg)) | the names that contain the typed text; with none, "No files match" and "Clear" | types, or taps "Clear" | filters the listed names locally; "Clear" empties the field and shows every file | C1 | 7.3, `personalSpaceFiles.test.ts` |
| C5 | Delete your web space ([07-delete-web-space](./fpc-keyring-plan/mockups/07-delete-web-space.svg)) | "Delete your web space?", "Every file and every grant to it ends. Export it first if you want a copy.", "Export first", "Delete", "Cancel" | taps "Delete", or "Export first" | sends `pws/space/delete` (§3.5 fallback when the host cannot); "Export first" opens the web space plan's export, and back from it (its frame F3) returns here | C5d, C1 empty under §3.5's fallback, or C2e | 7.3, `personalSpaceFiles.test.ts` |
| C5d | Your web space deleted ([21-web-space-deleted](./fpc-keyring-plan/mockups/21-web-space-deleted.svg)) | "Your web space was deleted. Every grant to it has ended.", "Done" | taps "Done" | back to My Agent; the "Your web space" row then leads to "You have no web space yet." | end | 7.3, `personalSpaceFiles.test.ts` |

**Alternate states:** empty C1 shows "Your web space is empty." with "Add a file" above "Import" and no "Export" · error C2e for a refusal, and C2u, the host-not-answering state of web_space_subtask §6.5, for no answer after 30 seconds · waiting C2 · expired none, because nothing here expires · cancel "Cancel" in C3 and C5 sends nothing · permission denied the file picker's own denial returns to C1 with nothing sent

Accessibility: each new field and button has a label naming its target ("Search contacts", "Delete <file name>"); the notice lines are read after the note or the question.

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase. Agree the contract between them first. Where the logic or a backend is not ready, use a simple stand-in, where practical and not onerous, and say so on screen; don't spend time on elaborate stand-ins. Order the steps so that a person can try each flow, as far as it is built, as early as possible. Each step states what a person can newly see or do when it merges, or "nothing visible" with the reason.

The plan drives straight to completion of the rows it schedules, with no intermediate releases; the rows no step schedules are listed in §3.3 and are not planned in this deliverable. There is one release gate at the end (§8); before it, each flow is tried as it becomes usable, on an emulator, a simulator or a real device, and nothing waits for a tryout. The accepted trade-off is that there is no guaranteed releasable stopping point before the gate.

**Timing.** This plan is not scheduled. Its steps are ordered, not dated; when each is done is agreed separately with the First Person Cooperative. The CAMP demonstration comes first, and individual items of this plan can be pulled earlier by agreement, in the order this plan gives (7.1, 7.2, 7.3). This plan builds on the CAMP subtask plans; nothing in them depends on this plan. If the CAMP plan's open decision on how the draft reaches the web space chooses that the phone puts it there, "Add a file" alone moves out of 7.3 into a web space plan step; 7.3 keeps search, replace, delete and deleting the space.

**Phases.** 7.1 and 7.2 need nothing outside this plan and run side by side: after them a person can try searching contacts (Flow A) and a note on a contact (Flow B). 7.3 follows the web space plan's 7.3 and 7.7, with its screens and port calls in one step, after which a person can try managing files (Flow C). Its stand-in is the web space plan's fixture VTA handler and fixture host, in the lab, whose names say they are test ones (web_space_subtask §7.0).

| Lane | Owner | Steps |
|---|---|---|
| Keyring app | Keyring maintainers | 7.1, 7.2, 7.3 |
| CAMP subtask plans | as in `camp-keyring-plan.md` | rows traced in this plan's §3.2 |
| VTI upstream | VTI team (asks only, §10) | none |

<!-- plan-graph:diagram fpc: generated by scripts/plans/graph/plan-graph.ts write; do not edit -->
```mermaid
flowchart LR
    fpc_7_1["7.1 Contact search"]
    fpc_7_2["7.2 Contact notes"]
    fpc_7_3["7.3 Web space files from the phone"]
    pws_7_3["web space plan 7.3"]
    pws_7_7["web space plan 7.7"]
    pws_7_3 --> fpc_7_3
    pws_7_7 --> fpc_7_3
    linkStyle 0 stroke-width:4px
```

Longest chain of PRs in which each can start only after the one before (5 PRs, thick above; counted in PRs, not effort): access plan 7.1 → access plan 7.3 → web space plan 7.3 approve → web space plan 7.3 list → 7.3.
<!-- /plan-graph:diagram -->

Steps 7.1 and 7.2 stand alone and run in parallel with everything; 7.3 builds on the web space plan's screens (its step 7.3) and file listing (its step 7.7).

**Can start after** is what must be done to start a step, and it is authoritative; the graph is checked against it.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 3 | 7.1 | feat/fpc-keyring | none |
| 2 of 3 | 7.2 | feat/fpc-keyring | none |
| 3 of 3 | 7.3 | feat/fpc-keyring | none in this plan; web_space_subtask steps 7.3 and 7.7 merged |

### 7.1 Contact search

**Owner:** Keyring maintainers

**Visible:** a person can type in "Search contacts" and see the list narrow, with "No contacts match" and "Clear".

Flow A, row 38. A "Search contacts" field on `ListContacts.tsx`, shown when there is at least one contact, filtering the grouped contacts and agents by display name. Contact search matches names ignoring case and accents. Acceptance: jest tests for a match (including a name that differs only in case or accents), no match ("No contacts match" and "Clear"), clearing, and no field with no contacts, where "No contacts yet" and "Invite Contact" show; the copy is in the three locale files; the field's accessibility label is "Search contacts"; the existing sort is unchanged.

### 7.2 Contact notes

**Owner:** Keyring maintainers

**Visible:** a person can add and edit a private note on a contact.

Flow B, rows 39 and 40, §3.4. Acceptance: jest tests that a saved note shows with "Only you can see this note.", that editing replaces it, that "Cancel" leaves it unchanged, that a store error shows "The note was not saved. Try again." with the text kept, that the count "<n> of 2,000" shows from 1,800 characters and a longer paste is cut at 2,000, that "Save" is off while the field is empty, that "Delete note" asks once and then deletes the note while "Cancel" keeps it, that deleting the contact deletes the note, and that no network call is made in any of these (spy on the agent's message and fetch layers); the copy is in the three locale files.

### 7.3 Web space files from the phone

**Owner:** Keyring maintainers

**Visible:** a person can add, replace, search and delete files of their web space, and delete the space, from the phone.

Flow C, rows 76 to 79, §3.5, after the open decision. Adds `putFile`, `deleteFile` and `deleteSpace` to the web space plan's `personal-space/port.ts`, the search field, and the row actions. Acceptance: jest with a fake port for each action, its error and "Cancel" (nothing sent), the replace and name-already-there confirmations (nothing sent before "Choose a file" or "Replace it"), no answer after 30 seconds showing the not-answering state, and the deleted-space screen; the search filters names locally and "Clear" shows every file; in the lab, with the fixture VTA handler and the fixture host, a file added from the phone is listed and opened by a grantee, a replaced file is read with its new bytes by that grantee, a deleted file's grantee gets `403` `revoked` at its next request, and deleting the space revokes every web space grant; every call in the run is a Trust Task to the VTA (no call from Keyring reaches the host). Depends on VTI-Q59.

**Fallback:** option B of §5 item 1: the rows are met by the host's own tools, the screen keeps the web space plan's listing, and what is shown at the release gate is the listing with search only.

## 8. Testing

- **Unit (jest, `packages/core`):** 7.1 and 7.2 in `modules/vrc/screens/__tests__/`; 7.3 in `modules/personal-space/__tests__/`. Negative cases: no match, store error, refused write, host not answering, cancel. CI: Code Quality.
- **Lab:** 7.3 against the fixture VTA handler and fixture host of web_space_subtask §8.2, by hand, recorded in a dated companion.
- **Devices:** nothing here needs hardware; the file picker is checked once on a simulator and an emulator.
- **The row table:** re-walked by hand at each review against the cited paths.
- **Requested testing requirements:** the sheet specifies none (its acceptance column is empty).

- **Work types and review areas:** in [`fpc-keyring-plan.graph.json`](./fpc-keyring-plan.graph.json): 7.1 and 7.2 are `UI` in the contacts area, 7.3 is `SEC` in the web space area; every story is proved on an emulator. The layers are [`../TESTING.md`](../TESTING.md), "Layered testing for parallel agent builds". This plan stays unscheduled, and its planning gate has not been run.

**Human checkpoints and UAT.** Where people review and test this plan, under the regime in [`../TESTING.md`](../TESTING.md), "The regime, and where people review and test". Agents review every PR; these are the points a person adds.

- **Plan sign-off:** before 7.1 is built, the stories of this plan's §1.1, the flows of its §6.1 and the row table are read by the maintainers and, where possible, one reader from the First Person Cooperative.
- **Security-boundary PRs, read by a person:** 7.3 (file changes through the VTA, and deleting the space revoking every web space grant). 7.1 and 7.2 cross no boundary; 7.2 is still checked for its no-network claim by its tests. The rows traced to the CAMP subtask plans take those plans' reads (agent_access_subtask §8.6, web_space_subtask §8.5).
- **Tryouts, non-blocking:** each time a flow becomes usable (search after 7.1, notes after 7.2, web space files after 7.3), a maintainer or tester tries it on an emulator, a simulator or a real device. No step waits for a tryout; what it finds goes into ordinary fix PRs. Per-PR and nightly checks run throughout.
- **The release gate, once, at the end:** the exit demonstration, the UAT, the person review of every product area and the "fix before release" bar of [`../TESTING.md`](../TESTING.md). Real devices are required only here.
- **Exit demonstration, on real devices** (one iOS and one Android phone), recorded in a dated companion: search a long contact list, get no match and clear it, and see the unchanged empty list on a fresh install (Flow A; US-1 to US-3), with the CAMP subtask plans' rows of §3.2 re-walked; add, edit and keep a private note on a contact, and see the save error keep the text (Flow B, B2e; US-4, US-5); add, replace, find and delete files of the web space from the phone in the lab, a grantee seeing each change, and delete the space with its warning (Flow C, C2e, C3, C5; US-6 to US-8).
- **UAT:** at the release gate, testers run the rows below. One row per story of this plan's §1.1, from its Acceptance cell. No story involves hardware attestation, push or the closed-app alert.

| Story id | Check | Device(s) |
|---|---|---|
| US-1 | Typing in "Search contacts" shows only contacts whose name contains the text, ignoring case and accents | Any device |
| US-2 | With no match: "No contacts match" and "Clear", which empties the field | Any device |
| US-3 | With no contacts, no search field shows and the existing empty state does: "No contacts yet" and "Invite Contact" | Any device |
| US-4 | A note saved on a contact shows under "Notes" with "Only you can see this note." | Any device |
| US-5 | On a save error the editor stays open with the text and shows "The note was not saved. Try again." | Any device |
| US-6 | Adding, replacing, finding and deleting a file each go through the VTA, and the list shows the result | Any device, lab |
| US-7 | Deleting a file or the whole space first names what ends; "Cancel" sends nothing | Any device, lab |
| US-8 | With the host not answering, after 30 seconds the action shows "Your web space host is not answering." with "Try again", and the list is unchanged | Any device, lab |

- **Freeze and release candidate:** as in camp-keyring-plan §8.4: development ends with a freeze, after which only fixes land; the release candidate then goes through the release gate ([`../TESTING.md`](../TESTING.md), "How a plan ends").
- **Joint runs:** none of this plan's own. The web space rows take the reference host run of web_space_subtask 7.5.

## 9. Security, privacy, migration and rollout

- **Exposure:** a contact's note stays on the phone and is never logged. File names appear on the phone as the VTA returns them; file contents pass from the phone to the VTA on add or replace and are never logged.
- **Threats:** deleting a file someone else is reading (the confirmation names it; the VTA revokes the file's grants); a host that keeps a deleted file (not prevented; the host is trusted with the files, web_space_subtask §1.2).
- **Migration:** none; notes are a new local record.
- **Rollout:** over the air; 7.3 behind the web space plan's remote setting, turned on only after the release gate.

## 10. Upstream asks and blocked on whom

Registered in [`../VTI_UPSTREAM_FINDINGS.md`](../VTI_UPSTREAM_FINDINGS.md) by the web space plan; this plan reuses the ask and adds none. When asked, it goes to Glenn.

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| The VTA acting for an outside web space host; here, also writing and deleting files and deleting the space (§3.5) | VTI-Q59 | 7.3 | the fixture VTA handler in the lab; without it, option B |

Beyond the ask: 7.3 waits for the web space plan's 7.7. What this plan's rows rely on from the VTA, the VTC and the other backend pieces is camp-keyring-plan §10.1.

## 11. Open questions

1. The open decision in the Overview. Owner: Keyring maintainers, with the First Person Cooperative. The order of the unscheduled rows is decided (§5 item 2); when the work is done is agreed separately.
2. Should VTI-Q59 be widened in the findings file to name the write and delete calls, or registered as a new ask? Recommendation: widen it at the web space plan's next revision. Owner: Keyring maintainers.

## 12. Reviews

| Rev | Companion |
|---|---|
| 5 | [`2026-12-24-al.md`](./fpc-keyring-plan/2026-12-24-al.md): brought over from tessero-keyring; the mockups are redrawn in this repository's theme |
| 4 | [`2026-12-22-al.md`](./fpc-keyring-plan/2026-12-22-al.md): Alberto's answers of 2026-12-22 (board D33): search ignoring case and accents, the empty contacts words, a note's length count and deletion, the replace and name-already-there confirmations, "Clear" on files, any refusal as C2e, the deleted-space screen and back from "Export first", the host-not-answering state after 30 seconds; the screens drawn |
| 3 | [`2026-12-22-bam.md`](./fpc-keyring-plan/2026-12-22-bam.md): straight to completion with no intermediate releases, one release gate, non-blocking tryouts, screens and logic in parallel |
| 2 | [`2026-12-16-bam.md`](./fpc-keyring-plan/2026-12-16-bam.md): the implementation graph, work types and review areas |
| 1 | [`2026-12-15-bam.md`](./fpc-keyring-plan/2026-12-15-bam.md): not scheduled, timing agreed separately with the CAMP demonstration first; the plan covers the rows it schedules, the rest unscheduled with a proposed order; sheet ranges re-read; rows done by other parties marked as an assumption; no mockups recorded as a decision; the second-device story referenced |

The human checkpoints and UAT of this plan's §8, "Human checkpoints and UAT" follow the subtask plans' own, recorded in agent_access_subtask's companion [`2026-12-15-bam.md`](./camp-keyring-plan/agent_access_subtask/2026-12-15-bam.md); this plan's companion records the check that followed.

The **Decisions made** register credits the Keyring maintainers and dates each decision by the review that adopted it (§12); the person and the day are in that review's companion and its commit.
