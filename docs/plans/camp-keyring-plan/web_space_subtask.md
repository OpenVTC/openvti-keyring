# Personal web space — one person's files, shared by grants the VTA controls, beside group rooms

**Status:** Draft. Not yet reviewed; the precision check and the flow walkthroughs are recorded in the dated companion [`web_space_subtask/2026-12-15-bam.md`](./web_space_subtask/2026-12-15-bam.md).
<!-- plan-format: steps -->
**Roadmap epic:** none yet.
**Scope:** A person keeps files in their own web space and lets a tool, an agent or a person open a folder or a file for a set time; their VTA issues and ends that access, Keyring approves and revokes it on the same grant screen as context grants, and groups keep sharing in rooms.
**Companions:** [`web_space_subtask/`](./web_space_subtask/) — review index in §12
**Parent / related:** parent [`camp-keyring-plan.md`](../camp-keyring-plan.md) (the CAMP deliverable plan; this is one of its two subtask plans), [`agent_access_subtask.md`](./agent_access_subtask.md) (owns the grant layer this plan builds on: the grant record, the one "Who can read it" screen, the approve sheet and the revoke outcomes; this plan depends on it only), [`openvtc-rooms-plan.md`](../openvtc-rooms-plan.md) (group rooms; this plan adds nothing to rooms), [`agent-connect-plan.md`](../agent-connect-plan.md) (an agent's VTA entry and its revoke)

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

A person's web space holds their own files: drafts, notes, documents. When a tool or an agent wants to open a folder there, Keyring shows who is asking, what for, what it can open, what it can do and for how long, and the person taps "Approve" or "Decline". Every grant then appears on one "Who can read it" screen, next to the tools that read the person's context, and "Revoke" ends it: the next attempt to open the folder is refused. Groups do not share through a web space; they share in group rooms (§1, §3.5, §6).

**Context.** Together with [`agent_access_subtask.md`](./agent_access_subtask.md), this plan is the Keyring part of the CAMP plan (Context, Agents, Models, Protections: an open, interoperable stack in which people control their own context and the agents that act for them), for a 90-day demonstration related to the Pro-Human AI effort. That plan owns the shared grant layer (the grant record, the one "Who can read it" screen, the approve sheet and the revoke outcomes); this plan depends on it only and adds what is specific to a web space. Other extensions, for example other web space hosts, agent hosts, enforcement extensions or other collaborators, can be added later through the plan's extension points and the extension contracts of agent_access_subtask §3.9 (this plan's §1, §3.9). The web space follows the W3C CCG Portable Web Spaces draft where it can (a Space, its Collections as folders, a host any implementer can run), and says where it does not (this plan's §1.3, §3.3, §3.6). Where this plan differs from the CAMP plan is listed in this plan's §1.2.1.

**Who this is for** (§1.1)

- Space owner: a person who keeps their own files in a web space and decides, from Keyring, who may open which folder, for what and for how long, and can take it back.
- Grantee: a tool, an agent or another person the owner lets open a folder; it may pass a narrower share to a sub-agent.
- Group member (not in this plan): a member of a group room the owner copies a draft into; they read the copy in the room, not in the web space.
- Stories: 29, of which 3 are not in this plan (in the Appendix). They include the bad days: a lost connection, an answer whose confirmation was lost, a second linked phone that answered or revoked first, an export link already used, a revoke while a grantee is mid-way through a folder, a revoked grantee asking again, a second grantee on the same folder, an empty list on first run, a host that is down, and an import that is not signed.

```mermaid
flowchart LR
    ask["A tool asks to open a folder"] --> approve["Approve a request: who, what for, what it can open, what it can do, how long"]
    approve -->|Approve| opens["The tool opens the folder"]
    approve -->|Decline or expired| none["Nothing was shared"]
    approve -->|no confirmation in 30 seconds| check["We couldn't confirm your answer. Check again"]
    check -->|the VTA says where it stands| approve
    opens --> list["Who can read it: Your context, Your web space"]
    list --> revoke["Revoke"]
    revoke --> refused["Revoked. Its next request will be refused."]
    list -->|host not answering| down["Your web space host is not answering."]
    list --> activity["Activity: You let the tool open the folder, For: purpose"]
```
The person's path, in the plan's copy: a request, the decision, the shared grant screen with its two sections, revoke, and the host-down state, and the record in Activity. (§3.4, §6)

![Screens 1–49: 1. Approve a request: web space; 2. Who can read it: both grant types; 3. Who can read it: empty; 4. A web space grant's details; 5. Who can read it: host not answering; 6. Your web space; 7. Export your web space; 8. Export your web space: ready; 9. Export your web space: error; 10. Import a web space; 11. Choose a group room (not in this plan); 12. Choose a group room: empty (not in this plan); 13. Copy to a group room: confirm (not in this plan); 14. Copy to a group room: done (not in this plan); 15. Copy to a group room: error (not in this plan); 16. Activity with web space events; 17. Approve a request: a grantee revoked earlier; 18. Import a web space: unsigned export; 19. Approve a request: answer not confirmed; 20. Import a web space: link used or expired; 21. Approve a request: answered on the other phone; 22. Approve a request: sending; 23. Approve a request: checking; 24. Approve a request: approved, read or read and change; 25. Who can read it: no web space yet; 26. Who can read it: two grantees on one folder; 27. Who can read it: one of two grantees revoked; 28. Who can read it: a grant of an unknown type; 29. Who can read it: a read-and-change grant; 30. A web space grant's details: read, no sub-agent, with Activity; 31. The revoke sheet for a web space grant; 32. The revoke sheet: revoking; 33. Who can read it: a row revoking; 34. The revoke sheet: the VTA not reached; 35. Revoke: done, without the told line; 36. Revoke: done, host without the per-request check; 37. Revoke incomplete: a sub-agent remains; 38. Who can read it: host not answering, reading again; 39. Your web space: empty; 40. Your web space: a folder opened; 41. Export your web space: working; 42. Export your web space: link copied; 43. Import a web space: importing; 44. Import a web space: done; 45. Import a web space: the space is not empty; 46. Import a web space: the new host refused; 47. Import a web space: the export could not be checked; 48. Your web space: a file row with "Copy to a group room" (web_space_subtask Appendix, frame F1) (not in this plan); 49. Copy to a group room: copying (web_space_subtask Appendix, frame G2) (not in this plan)](./web_space_subtask/mockups/sheet.png)

The screens in flow order: the approval, the shared grant screen full and empty, a grant's details, the host-down state, then the web space with export and import; then the screens for copying a draft into a group room (11 to 15, not in this plan); then the Activity view with web space events; then the request from a grantee revoked earlier and the warning before importing an unsigned export; last, the answer that could not be confirmed, the import from a used or expired export link and the request answered on the other phone. Screens 22 to 47 draw every further state of each story, in the words Alberto decided on 2026-12-22 (the companion [`2026-12-22-al.md`](./web_space_subtask/2026-12-22-al.md) lists each with its frame), and 48 and 49 the copy to a group room, not in this plan; the web page is the browser at a used or old export link. (this plan's §6)
Sources (SVG, generated from [`mockups.ts`](./web_space_subtask/mockups/mockups.ts)):
[1 web space](./web_space_subtask/mockups/01-approve-folder-grant.svg) ·
[2 both grant types](./web_space_subtask/mockups/02-who-can-read-it.svg) ·
[3 empty](./web_space_subtask/mockups/03-who-can-read-it-empty.svg) ·
[4 A web space grant's details](./web_space_subtask/mockups/04-grant-details.svg) ·
[5 host not answering](./web_space_subtask/mockups/05-host-unreachable.svg) ·
[6 Your web space](./web_space_subtask/mockups/06-your-web-space.svg) ·
[7 Export your web space](./web_space_subtask/mockups/07-export.svg) ·
[8 ready](./web_space_subtask/mockups/08-export-ready.svg) ·
[9 error](./web_space_subtask/mockups/09-export-error.svg) ·
[10 Import a web space](./web_space_subtask/mockups/10-import.svg) ·
[11 Choose a group room](./web_space_subtask/mockups/11-room-picker.svg) (not in this plan) ·
[12 empty](./web_space_subtask/mockups/12-room-picker-empty.svg) (not in this plan) ·
[13 confirm](./web_space_subtask/mockups/13-copy-confirm.svg) (not in this plan) ·
[14 done](./web_space_subtask/mockups/14-copy-done.svg) (not in this plan) ·
[15 error](./web_space_subtask/mockups/15-copy-error.svg) (not in this plan) ·
[16 Activity with web space events](./web_space_subtask/mockups/16-activity-web-space.svg) ·
[17 a grantee revoked earlier](./web_space_subtask/mockups/17-approve-revoked-earlier.svg) ·
[18 unsigned export](./web_space_subtask/mockups/18-import-unsigned.svg) ·
[19 answer not confirmed](./web_space_subtask/mockups/19-approve-not-confirmed.svg) ·
[20 link used or expired](./web_space_subtask/mockups/20-import-link-used.svg) ·
[21 answered on the other phone](./web_space_subtask/mockups/21-answered-on-other-phone.svg) ·
[22 sending](./web_space_subtask/mockups/22-approve-sending.svg) ·
[23 checking](./web_space_subtask/mockups/23-approve-checking.svg) ·
[24 approved, read or read and change](./web_space_subtask/mockups/24-approve-approved.svg) ·
[25 no web space yet](./web_space_subtask/mockups/25-no-web-space.svg) ·
[26 two grantees on one folder](./web_space_subtask/mockups/26-two-grantees.svg) ·
[27 one of two grantees revoked](./web_space_subtask/mockups/27-after-revoking-one.svg) ·
[28 a grant of an unknown type](./web_space_subtask/mockups/28-grant-not-shown.svg) ·
[29 a read-and-change grant](./web_space_subtask/mockups/29-write-row.svg) ·
[30 read, no sub-agent, with Activity](./web_space_subtask/mockups/30-details-no-sub-agent.svg) ·
[31 The revoke sheet for a web space grant](./web_space_subtask/mockups/31-revoke-sheet.svg) ·
[32 revoking](./web_space_subtask/mockups/32-revoking.svg) ·
[33 a row revoking](./web_space_subtask/mockups/33-row-revoking.svg) ·
[34 the VTA not reached](./web_space_subtask/mockups/34-vta-not-reached.svg) ·
[35 done, without the told line](./web_space_subtask/mockups/35-revoked.svg) ·
[36 done, host without the per-request check](./web_space_subtask/mockups/36-revoked-within-a-minute.svg) ·
[37 a sub-agent remains](./web_space_subtask/mockups/37-revoke-incomplete.svg) ·
[38 host not answering, reading again](./web_space_subtask/mockups/38-host-retrying.svg) ·
[39 empty](./web_space_subtask/mockups/39-empty-space.svg) ·
[40 a folder opened](./web_space_subtask/mockups/40-folder-opened.svg) ·
[41 working](./web_space_subtask/mockups/41-exporting.svg) ·
[42 link copied](./web_space_subtask/mockups/42-link-copied.svg) ·
[43 importing](./web_space_subtask/mockups/43-importing.svg) ·
[44 done](./web_space_subtask/mockups/44-imported.svg) ·
[45 the space is not empty](./web_space_subtask/mockups/45-not-empty.svg) ·
[46 the new host refused](./web_space_subtask/mockups/46-host-refused.svg) ·
[47 the export could not be checked](./web_space_subtask/mockups/47-not-checked.svg) ·
[48 a file row with "Copy to a group room" (web_space_subtask Ap](./web_space_subtask/mockups/48-file-row-copy.svg) (not in this plan) ·
[49 copying (web_space_subtask Appendix, frame G2)](./web_space_subtask/mockups/49-copying.svg) (not in this plan)

Web pages (SVG, from the same `mockups.ts`): [web 01 the browser at a used or hour-old export link](./web_space_subtask/web/01-export-link-used-or-expired.svg).

Not drawn here: the sending, approved, declined and expired states and the revoke outcomes, which are the delegated-access screens 2 to 5, 9, 10 and 27 with the grantee's name; "Your VTA could not be reached." on the list, which is that plan's frame D0e, drawn in its mockups; loading spinners. (§6)

**Walk through it.** Seven flows, frame by frame in §6.1.
- *Approve (Flow A):* 1. a tool asks to open a folder, and Keyring shows "Approve a request" (screen 1); 2. the person taps "Approve" and unlocks; 3. the grant appears in "Who can read it" (screen 2). Declined or expired, nothing is shared, as on the delegated-access screens. If the answer is not confirmed within 30 seconds, "We couldn't confirm your answer." with "Check again", which asks the VTA what happened before anything is sent again (screen 19). A grantee the person revoked earlier is shown as refused, with only "Done" (screen 17). A request already answered on the person's other phone reads "Answered on your other phone." (screen 21).
- *Who can read it (Flow B):* context readers and web space grants in one list (screen 2), two grantees on one folder as two rows, or the empty lines (screen 3), or "You have no web space yet." before one is set up, or "Your VTA could not be reached." with "Try again". The list is read again on every open and refresh, so a grant revoked on the other phone is gone.
- *A sub-agent (Flow C):* the person approves nothing new; a narrower grant shows indented under its parent (screen 2) and in the parent's details (screen 4).
- *Revoke (Flow D):* a grant's details, "Revoke" (screen 4); then "Revoked. Its next request will be refused." ("… within a minute." on a host without the per-request check), or "Revoke incomplete" with "Try again" while a sub-agent still has access; "Revoking…" until the VTA confirms; "Already revoked" when the other phone revoked it first.
- *Host down (Flow E):* "Your web space host is not answering." above the rows, with "Try again" (screen 5).
- *Export and import (Flow F):* screens 6 to 10; the export link comes from the VTA and works once, for one hour; "Copy link" keeps it unused for the import, and a link already used reads "This link was already used or has expired. Export again." (screen 20); an export not signed by the person's VTA is imported only after a warning whose main button is "Don't import" (screen 18); after an import, "Your files are in the new space. Your old space and its grants are unchanged."
- *Activity (Flow H):* "You let <grantee> open <folder>" with "For: <purpose>", a sub-agent under its parent, "You revoked <grantee>", and "File opens are not listed." (screen 16).

**What it claims, and what it does not.** The VTA decides who may open what: the host checks every request with the VTA, so a revoked grant is refused at its next request (within a minute on a host that cannot check each request, §3.6). A grantee the person revoked cannot be given access again by asking anew: the VTA refuses it until the block is lifted (§3.3). A grant can be passed on to a sub-agent only narrower than its own, and revoking the grant ends what was passed on, or Keyring says which parts remain. **The host can read the files it stores**: this plan does not encrypt files against the host, keeps no version history and does not sync. A copy someone already downloaded stays with them (§1.2, §3.3, §3.4, §9).

**How it works underneath.** The rule everything follows: other software connects to the person's VTA, or to a community's VTC (the community service that runs on a VTA, and that hosts group rooms), and never to Keyring. Keyring never talks to the host or to the tool. It manages the person's VTA; the VTA issues each grant as a signed capability to the grantee, and the host asks the VTA about every capability it is shown. Any host that implements the contract in §3.6 can be the person's web space (§1.5, §3.1, §3.6, §3.9).

```mermaid
flowchart LR
    K["Keyring (management client, admin key)"] -->|"approve, list, revoke over the mediator"| V["Person's VTA (issues and revokes capabilities)"]
    G["Grantee: tool, agent or person"] -->|"capability request"| V
    V -->|"signed capability"| G
    G -->|"signed request with the capability"| H["Web space host (any host on the §3.6 contract)"]
    H -->|"status check on every request"| V
    V -->|"host status"| K
```
What talks to what. The host and the grantee are extension points; with neither connected, the lab uses our fixture host and fixture grantee. Every arrow from them ends at the VTA. (§3.1, §3.6, §3.9)

**Two levels of control.** *Standard control* is this plan's scope and needs nothing outside it: the host asks the VTA about every request, a revoke makes the capability refused at its next request (within a minute on a host without the per-request check), and the VTA records the revoke in its audit log. *Extended control* is optional: someone else may supply an enforcement extension that acts outside the VTA. It connects only as a client or subscriber of the VTA, through contracts we define; our product is complete without it, and we make no claim about what it would block. So the screens say plainly what is not enforced: a copy someone already downloaded stays with them, and work already running is not guaranteed to stop (§1.5, §6).

**How it is built and reviewed.** Agents work on several steps at once, in the order this plan's implementation graph gives. Quick checks run on each change, full journeys and screen comparisons each night, each flow is tried as it becomes usable, on an emulator, a simulator or a phone, without blocking anything, and real phones are needed only at the one release gate at the end. A person reads the security-related changes before they merge and reviews everything else by area of the app. Open questions are settled before the work starts. Much of this testing is still to be set up ([CAMP plan](../camp-keyring-plan.md), §8.5); until it is, changes are tested before they merge, as now.

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| Existing profile grants look and behave the same on the generic grant record | jest, built and proved by agent_access_subtask step 7.19 | CI | Planned |
| An approval names who, what it can open, what it can do and how long, and fails closed on expiry | jest, approve screen with a web space request (§8.1) | CI | Planned |
| An answer whose confirmation was lost is never sent again before Keyring reads the request's state from the VTA, and the screen never says nothing was shared when it may have been | jest, `approveRows.test.tsx` (A1e, A1k; §8.1) | CI | Planned |
| On two linked phones, a request answered or a grant revoked on one shows so on the other, and nothing is sent twice | jest; lab, two linked devices (7.9) | CI, lab | Planned |
| A revoked capability is refused at the host's next request, including the next request of an operation already under way | lab run, fixture grantee against the fixture host (§8.2) | Lab stack | Planned |
| A grantee the person revoked is refused when it asks again, and Keyring says so | jest, approve rows; lab, the fixture VTA handler (7.2, 7.3) | CI, lab | Planned |
| A sub-agent's capability is never wider than its parent's, and revoking the parent ends it or reports it as remaining | jest with a fake VTA; lab sweep (§8.1, §8.2) | CI, lab | Planned |
| An approval shows what the access is for, and the VTA records it | jest, approve rows; lab, the fixture VTA's audit event (§8.1, §8.2) | CI, lab | Planned |
| Approvals, sub-agents and revokes show in Activity; file opens are not listed | jest with a fixture VTA audit log (7.8) | CI | Planned |
| Two grantees on one folder: revoking one leaves the other working | jest, two rows (7.3) and the PWS journey; proved against the reference host in 7.5's journey | CI, lab stack; reference host by hand | Planned; reference host not run |
| The journey works with the PWS draft's reference host | lab run against the reference host, and the draft's conformance suite (7.5) | Lab stack, by hand | Not run |
| The finished plan works on real phones, and passes a UAT script with one check per story | release gate: exit demonstration and UAT (§8.5) | Real devices, by hand | Planned |
| A signed export is checked on import, a changed one is refused, and an unsigned one is imported only after the person is warned | fixture host to fixture host (7.7) | Lab stack | Planned |
| "Copy link" leaves the export link usable for an import, and a used or expired link says so and offers "Export again" | jest, `export.test.tsx`; fixture host to fixture host (7.7) | CI, lab stack | Planned |
| The host cannot read the files | Not covered: not claimed (§1.2) | — | Not covered |

**Where it stands:** a draft with no code. The VTA tasks that issue and revoke a web space capability do not exist upstream yet (VTI-Q59); until they do, the plan runs on our fixture VTA handler and fixture host in the lab (§2, §10).

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Should a web space capability ever be issued without a request, from the person's side ("share this folder with a contact")? | Not in this plan: it needs a contact picker and a delivery path, and request-first covers tools and agents (§11) | Keyring maintainers | Not stated |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| The plan drives straight to completion of everything the CAMP plan and the capabilities sheet request, with one release gate at the end and non-blocking tryouts before it; copying a draft into a group room, valuable but not requested, is not in this plan | Keyring maintainers | Rev 3 (§12) | No time is spent on intermediate releases; the trade-off is that there is no guaranteed releasable stopping point before the gate (§7.0) |
| A grantee the person revoked stays refused when it asks again, until the block is lifted on the VTA; Keyring does not lift it | Keyring maintainers | Rev 1 (§12) | The VTA keeps a revocation record (VTI-ACL-083 to -087), and no online lift is served yet (§3.3, VTI-Q66) |
| The VTA controls access to the web space; the host checks every request with the VTA | Keyring maintainers | Rev 1 (§12) | One place decides and can end access at once (§3.1) |
| Fit the W3C CCG PWS draft: a folder is a Collection, the reference host is what 7.5 runs against, and where the draft has no answer (status check, purpose, pointer digest) we assume and ask its editors (VTI-Q64) | Keyring maintainers | Rev 1 (§12) | A host anyone can run, without waiting on the draft (§1.3, §3.6) |
| Keyring is the management interface: it holds the VTA admin key, approves and revokes, and never talks to the host | Keyring maintainers | Rev 1 (§12) | The phone manages; the VTA enforces (§3.1) |
| Context grants and web space grants share one grant screen with two grant types | Keyring maintainers | Rev 1 (§12) | One place answers "who can read it" (§3.5) |
| The grant layer belongs to the delegated-access plan; this plan depends on it only and adds the `pws` type, its rows and its section | Keyring maintainers | Rev 1 (§12) | One owner per shared screen, and a dependency in one direction only (§3.2) |
| A web space is one person's; groups share in rooms, as the rooms plan sets out | Keyring maintainers | Rev 1 (§12) | No second group-sharing system (§1.2) |
| Every integration and extension point connects to a VTA or a VTC; nothing connects to Keyring, and no third party gets a private channel into the app | Keyring maintainers | Rev 1 (§12) | The VTA and the VTC are where access is decided and recorded (§1.5) |
| Standard control is ours and complete; extended control is an optional extension on the VTA's contracts, and we claim nothing about what it blocks | Keyring maintainers | Rev 1 (§12) | No screen may promise what we do not enforce (§1.5) |
| An import copies files only: it does not move the web space's pointer to the new host or retire the old space, and says so | Keyring maintainers | Rev 1 (§12) | The person leaves on their own terms, and a failed import never loses the files it copied from (§1.2, §3.7) |
| After a lost confirmation Keyring reads the request's state from the VTA before anything is sent again | Keyring maintainers | Rev 1 (§12) | The approval may have landed; a re-send or "Nothing was shared." could be false at a security boundary (§3.4) |

**Not doing:** encryption of files against the host, version history, sync between devices, opening, previewing or editing files in Keyring (the space screen lists names only), group sharing from a web space, moving the web space's pointer to a new host or retiring the old space after an import, and a production host (§1.2).

**Not in this plan, but drawn and written up** in the [Appendix](#appendix--not-in-this-plan): copying a draft into a group room (screens 11 to 15). Unscheduled; nothing scheduled depends on it.

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

**Context.** Together with `agent_access_subtask.md`, this plan is the Keyring part of the CAMP plan (Context, Agents, Models, Protections: an open, interoperable stack in which people control their own context and the agents that act for them), for a 90-day demonstration related to the Pro-Human AI effort. That plan owns the shared grant layer; this plan depends on it only. The scope below stands on its own. Other extensions, for example other web space hosts, agent hosts, enforcement extensions or other collaborators, can be added later through the extension points of this plan's §3.9 and the extension contracts X-1 to X-4 of agent_access_subtask §3.9; none is on any step's path.

1. **The `pws` grant type** on the grant layer that `agent_access_subtask.md` owns (agent_access_subtask §3.3 and step 7.19): an adapter, the "Your web space" section and the web space rows of the approve sheet (this plan's §3.2).
2. **Web space capabilities issued and revoked by the VTA**: per folder or per file, read or read-and-change, time-limited, bound to the grantee (§3.3, §3.4).
3. **Approval** of a web space request on the shared approve sheet, and the web space section of the shared **"Who can read it"** screen (§3.5, §6).
4. **Sub-agents**: a grantee may ask the VTA for a narrower capability for its sub-agent; Keyring shows it under its parent and revoke sweeps it (§3.3, §3.4).
5. **A host contract** any web space host can implement (§3.6), with our fixture host as the default.
6. **Export and import** of a whole space (§3.7).
7. **Extension points** (§3.9), each ending at the VTA or a VTC (§1.5).

**Not in this plan:**

- Copying a draft from the web space into a group room ("Copy to a group room"), with a copy rather than a reference as the recommended answer; no one asked for it. Design in this plan's §3.8 and this plan's §6.7, screens 11 to 15, and the stories, Flow G, step 7.6, tests and the rest in the [Appendix](#appendix--not-in-this-plan).

### 1.1 User stories

The stories come first: every flow of §6.1 walks through the stories on its **Stories:** line, and every story names the flow or frame that carries it and the step and test that build and prove it. Failure and edge stories are included. A state left out: a grantee's capability expiring while it is in use is the same as a revoke at the host (its next request is refused `expired`) and needs no screen in Keyring, because an expired capability is no longer listed.

**Personas:** Space owner: a person who keeps their own files in a web space and decides, from Keyring, who may open which folder, for what and for how long · Grantee: a tool, an agent or another person the space owner lets open a folder · Group member: a member of a group room the space owner copies a draft into

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | Space owner | As a space owner, I want to see who is asking, what for, which folder, what it can do and for how long before I answer, so that I share only what I mean to | The approve screen shows "Who is asking", "What for", "What it can open", "What it can do" and "For how long", with "Approve" and "Decline" | A1 | 7.3, `approveRows.test.tsx` |
| US-2 | Space owner | As a space owner, I want approving to need my phone lock, so that no one else holding my phone can share my files | Cancelling or failing the phone lock sends nothing and leaves the request on screen | A1p | 7.3, `approveRows.test.tsx` (lock refused sends nothing) |
| US-3 | Space owner | As a space owner, I want a request I decline or leave until it expires to share nothing, so that silence never opens a folder | "Declined." or "This request has expired." with "Nothing was shared.", and no approve sent | A1d, A1x | 7.3, `approveRows.test.tsx` (expired sends nothing), `port.test.ts` |
| US-4 | Space owner | As a space owner whose answer was not confirmed because the connection was lost, I want Keyring to find out what my VTA did with it before anything is sent again, so that I never answer twice or am told nothing was shared when it was | "We couldn't confirm your answer." with "Tap "Check again" to see whether your VTA has it." and "Check again"; "Check again" shows the request's state as the VTA reads it (still waiting, approved, declined or expired) and sends no answer before that read | A1e, A1k | 7.3, `approveRows.test.tsx` (timeout, then the read before any re-send) |
| US-5 | Space owner | As a space owner, I want one list of every tool that reads my context and every grantee of my web space, so that I can answer "who can read it" in one place | "Who can read it" shows a "Your context" section and a "Your web space" section with a row per grantee | B1 | 7.3, `WhoCanReadIt.test.tsx` |
| US-6 | Space owner | As a space owner opening "Who can read it" for the first time, I want to see plainly that nothing is shared yet, so that an empty list is not mistaken for an error | "No tool can read your context." and "No one can open your web space." | B1n | 7.3, `WhoCanReadIt.test.tsx` (each empty section) |
| US-7 | Space owner | As a space owner with no web space set up, I want the list to say so, so that I know why no one has asked | "You have no web space yet." in the web space section, with no host error | B1z | 7.3, `WhoCanReadIt.test.tsx` (status `none`) |
| US-8 | Space owner | As a space owner, I want to revoke a grantee and be told its next request will be refused, so that I know when access ends and what is not undone | "Revoked. Its next request will be refused." and "Work it already started is not guaranteed to stop." | D1, D2w, D3 | 7.3, `revoke.test.ts`; lab "PWS journey" |
| US-9 | Space owner | As a space owner, I want a revoke to stop a grantee that is part-way through reading a folder, so that revoking during an action does not wait for the action to finish | The grantee's next file after the revoke is refused `revoked`; a file already served stays served | D3 | 7.2, lab: revoke during an in-flight action (§8.2) |
| US-10 | Space owner | As a space owner who revokes while offline, I want the revoke kept and retried until it lands, so that a lost connection does not leave access open without my knowing | The open sheet says 'We couldn't reach your VTA, so "<grantee>" can still open <folder>.' with "Try again" and "Close"; the row reads "Revoking…" until the VTA confirms, and the revoke resumes after a restart | D2e | 7.4, `revoke.test.ts` (offline, restart resumes) |
| US-11 | Space owner | As a space owner, I want to know when my web space host is not answering, so that I understand why grantees cannot open files | "Your web space host is not answering." above the rows, with "Try again" | E1, E1w | 7.3, `WhoCanReadIt.test.tsx` (host-down state) |
| US-12 | Space owner | As a space owner, I want a grantee I revoked to be refused if it asks again, and to be shown that, so that a revoke cannot be undone by asking anew | "You revoked <grantee> earlier, so your VTA will not give it access again." with only "Done" | A1r | 7.2, 7.3, `approveRows.test.tsx` (`subjectRevoked`); lab, fixture VTA handler |
| US-13 | Space owner | As a space owner who shares one folder with two grantees, I want to revoke one and leave the other working, so that ending one share does not end another | Two rows for the folder; after revoking one, the other's row stays and it still opens the folder | B1, D3 | 7.3, `WhoCanReadIt.test.tsx` (two grantees); 7.5, the reference-host journey |
| US-14 | Space owner | As a space owner, I want to see when a grantee passed a narrower share to a sub-agent, so that I know every party that can open my files | The sub-agent row "<sub-agent>, through <grantee>" under its parent, and "Passed on to" in the parent's details | C2, C3 | 7.4, `WhoCanReadIt.test.tsx` (nesting), `GrantDetails.test.tsx` |
| US-15 | Space owner | As a space owner, I want revoking a grantee to end its sub-agents too, or tell me which still have access, so that I am never told a revoke worked when it did not | "Revoked." only when no sub-agent remains; otherwise "Revoke incomplete" naming them, with "Try again" and "Close" | D4 | 7.4, `revoke.test.ts` (incomplete, never revoked) |
| US-16 | Grantee | As a grantee, I want to pass a narrower share to my sub-agent without asking the owner again, so that I can split work while never giving more than I hold | The VTA issues a narrower share and refuses one wider in path, action or expiry | C1, C1r | 7.4, lab: the fixture VTA refuses a wider request in each axis |
| US-17 | Space owner | As a space owner, I want Activity to show whom I let in, for what, and whom I revoked, so that I can reconstruct what happened later | "You let <grantee> open <folder>" with "For: <purpose>", "You revoked <grantee>", and "File opens are not listed." | H2 | 7.8, `activity.test.ts` |
| US-18 | Space owner | As a space owner, I want an empty or unloadable Activity to say so, so that a gap is not read as nothing happened | "Nothing has been read yet." when empty; "Activity could not be loaded." with "Try again" on error | H2n, H1e | 7.8, `activity.test.ts` (empty log) |
| US-19 | Space owner | As a space owner using a host anyone can run, I want revoke to work there too, and be told when it can take up to a minute, so that I am not promised more than the host does | Against the reference host the revoked grantee is refused, and the outcome reads "… refused within a minute." | D3m | 7.5, lab against the reference host; `revoke.test.ts` (check mode picks the line) |
| US-20 | Space owner | As a space owner, I want to export my whole space through a link that works once, so that I can leave a host with my files | "Your export is ready." with "Open link" and "Copy link"; a used or hour-old link answers "This link was already used or has expired. Export again." | F1, F2, F2w, F3, F3c, F3x, F2e | 7.7, `export.test.tsx`; fixture host to fixture host |
| US-21 | Space owner | As a space owner, I want an import into a new host to be checked, and a changed export refused, so that I get back exactly what I exported | Byte-identical files after import, then "Your files are in the new space. Your old space and its grants are unchanged."; a changed export shows "The export could not be checked. Nothing was changed." | F5, F5e, F6 | 7.7, `export.test.tsx`; lab byte-identical import |
| US-22 | Space owner | As a space owner importing an export my VTA did not make, I want to be warned before anything is written, so that I import an unsigned archive only knowingly | "This export was not made by your VTA, so it cannot be checked." with "Don't import" as the primary action and "Import anyway"; nothing is written before "Import anyway" | F5u | 7.7, `export.test.tsx` (unsigned writes nothing first) |
| US-23 | Space owner | As a space owner with an empty space, I want to be told it is empty, so that I can import into it rather than wonder | "Your web space is empty." with "Import" | F1n | 7.7, `YourWebSpace.test.tsx` |
| US-24 | Space owner | As a space owner, I want to copy a draft from my web space into a group room I write to, so that my group can work on it under the room's rules | — | — | dropped: not in this plan; in the Appendix |
| US-25 | Group member | As a group member, I want to read a copied draft in the room without being given access to the owner's web space, so that the room's membership is all I need | — | — | dropped: not in this plan; in the Appendix |
| US-26 | Space owner | As a space owner, I want to be told when there is no room I can write to, or the room refused the copy, so that I know nothing was posted | — | — | dropped: not in this plan; in the Appendix |
| US-27 | Space owner | As a space owner whose list holds a grant of a type this app version does not know, I want the rest of the list to keep working, so that one unknown row does not hide the others | The other rows show; the unknown one is skipped, and the list ends with "One grant is not shown. Update Keyring to see it." | B1u | 7.3 (built by agent_access_subtask 7.19), `grantRecord.test.ts` |
| US-28 | Space owner | As a space owner with two linked phones, I want each phone to show what I already did on the other, so that I do not answer a request twice or revoke a grant that is already gone | A request answered on one phone reads "Answered on your other phone." on the other, with only "Done"; a grant revoked on one phone is gone from the other's "Who can read it" on its next refresh, or, if revoked there first, reads "Already revoked" | A1o, B1, D3o | 7.9, `approveRows.test.tsx` (`answeredBy` another device), `revoke.test.ts` (`alreadyRevoked`); lab, two linked devices on the fixture VTA handler |
| US-29 | Space owner | As a space owner, I want to copy my export link for an import without using it up, and be told plainly when a link was already used or has expired, so that exporting and importing never ends in a dead end | "Copy link" puts the link on the clipboard and the link still works; importing from a used or expired link reads "This link was already used or has expired. Export again." with "Export again", which opens the export screen | F3, F3c, F5x | 7.7, `export.test.tsx` (copy does not fetch; used and expired links); fixture host to fixture host |

### 1.2 Non-goals and non-claims

- **No encryption against the host.** The host stores and can read the files. A later plan may add client-side encryption; nothing here prevents it.
- No version history, no sync, no conflict handling. The host keeps one version of each file.
- Keyring does not preview, open or edit files. It shows grants, host status and the names of the folders and files in the space (§6.6), all from the VTA.
- No group sharing from a web space. A group is people and agents sharing a room (`openvtc-rooms-plan.md`); this plan adds nothing to rooms.
- A copy a grantee already downloaded stays with it; revoke refuses the next request only.
- No production host. The plan ships the contract and a fixture host for tests.
- **Import does not move the space.** After an import (§3.7) the person's `#pws` pointer still names the old host, the old space is not changed or retired, and its grants stay live until revoked or expired; F6 says "Your old space and its grants are unchanged." Moving the pointer (a DID document update by the VTA) and retiring the old space (the host's own tools, or a later VTA task) are not in this plan. Reason: the person leaves on their own terms, and a failed or partial import can never lose the files it copied from. The person revokes the old grants in "Who can read it" (Flow D).
- No change to the VTI stack; gaps are upstream asks (§10).
- **Not every personal-storage capability.** **Assumption AS-13:** of the First Person Cooperative's capabilities sheet's personal-storage rows (74 to 81: manage a space, create one, add content, edit contents, search, delete the whole space, add to and remove from a personal group; the sheet and its rows are traced in [`fpc-keyring-plan.md`](../fpc-keyring-plan.md), not here), rows 74 and 75 count as met by a web space whose grants fit this plan's model, because the grant and the host contract are what Keyring owns. Rows 76 to 79 (add content, edit contents, search, and row 79, delete a personal data room, which is the whole space and not a file) are not met by this plan: Keyring does not open or edit files (above), and a grantee or the host's own tools do those. Rows 80 and 81 (add a personal data room to a personal group, and remove it) are personal-group rows, not met here and met by no plan yet (step 7.6's **Source:** line, in the Appendix). Fallback: if the sheet needs rows 76 to 79 in Keyring, they go to the First Person Cooperative plan's own step (fpc-keyring-plan §5 item 1); that plan depends on this one, never the reverse, and no step here changes.
- Individual file opens are not logged or shown (step 7.8): the PWS draft (§1.3) has no access logging, only write attribution at the host.

#### 1.2.1 Where this differs from the CAMP plan

Each difference below is a choice of this plan, not a limit of the stack. Each could be addressed through the extension points (this plan's §3.9, and the extension contracts X-1 to X-4 of agent_access_subtask §3.9), possibly with external collaborators.

- **No hard stop.** CAMP's plan has revoke stop running work. Here revoke refuses the grantee's next request at the host, and a copy already downloaded stays with it (this plan's §1.2, §6.1 frame D3). Could be addressed through X-3 (a permission-change feed an enforcer subscribes to).
- **No encryption against the host.** CAMP's plan describes encrypted personal storage. Here the host stores and can read the files (§1.2). The PWS draft supports, without requiring, client-side encryption (its Encrypted Collections profile); a host on that profile can be connected at 3.9.1 without a change to the grant model.
- **The capability format and the host's status check are ours.** The PWS draft authorizes with zCaps and keeps revocation at the host; this plan's per-request check with the VTA is an assumption with a fallback (§3.3, §3.6), asked of the draft's editors as VTI-Q64.
- **Steps that rely on a product outside this plan are not part of it; they can be added through the extension points.** The plan works without any of them; an enforcement extension (§1.5 principle 2) is one such product. Could be addressed through X-1 to X-4.
- **Revoke is one tap from the list, then a confirmation.** Each grantee's row of the shared screen carries "Revoke" (agent_access_subtask step 7.24), which opens the same revoke sheet as a grant's details (Flow D); a sub-agent's row has none of its own.

### 1.3 Baseline

Keyring, measured on Tessero's branch: `origin/release/tessero` at `2ef03218b` (paths below verified there). That commit is in `tessero-pbc/tessero-keyring`, not in this repository. VTI specification `trustoverip/dtgwg-vti-spec` main at `1719ed49ecef`, read from upstream through the GitHub API (not from a local checkout, because `scripts/openvtc/PINS.json` does not pin it); the quotes of VTI-ACL-070, -073, -080 and -082 in §4 are unchanged from the earlier baseline `416899c`, and VTI-ACL-083 to -089 (revocation records, added at `afd792629418`) are new since that baseline (**Assumption AS-12**, §5.1). The VTA: `OpenVTC/verifiable-trust-infrastructure` main at `7dc6564ffecc`, read the same way; revocation records are implemented there from `3f2a8411e303` (`vti-common/src/acl/revocation.rs`, the refusal `subjectRevoked`, a lift only offline through `vta acl lift-revocation`). **The lab's pinned VTA 0.100.0 predates them**, so a re-grant to a revoked subject succeeds in the lab VTA and is refused at VTA main; this plan's fixture VTA handler follows VTA main (§3.3, step 7.2). The rooms plan as on `origin/release/tessero` at `2ef03218b`.

**The PWS draft.** W3C CCG "Portable Web Spaces v0.5" (formerly "Wallet Attached Storage"), an experimental draft under regular revision, read at <https://github.com/w3c-ccg/portable-web-spaces-spec> commit `f5239966c22d` (still the head of main when read for this plan's review, §12), with its Authorization Profile v0.1 (which, from `254c80f776dc`, also allows a DID URL as a capability's invocation target; this plan's mapping uses the HTTP URL target), Encrypted Collections and Replication companions. It is cited by commit because it still takes breaking changes. **The reference host** is `interop-alliance/web-spaces-server`, pinned for step 7.5 at `bdf48c80e5fc` (the draft's own text still calls it by its former name); **the conformance suite** is `interop-alliance/pws-conformance-suite`, pinned at `e1c3972c1810` (v0.40.1), whose `pws-conformance` command runs against any PWS server by URL. 7.5 records the commit of each in its run's companion; a newer commit is adopted deliberately, by changing these pins. The draft's companion App Connect profile (`interop-alliance/app-connect-spec` at `f9472acaf399`), by which a web application gets delegated storage capabilities from a PWS wallet in one exchange, is not used: here the grantee asks the person's VTA (§3.4). What it says that this plan uses: a Space is a namespace for Collections created by a controller DID (`POST {base}spaces/`); a Collection is a flat folder of Resources at `{base}space/{space_id}/{collection_id}/{resource_id}`; authorization is zCaps over HTTP Signatures, rooted at the Space controller, with delegation that may set `expires`; revocation is not yet defined by the profile (the reference host keeps revocations it is sent, at `POST /space/{space_id}/zcaps/revocations/{revocation_id}`); export is an optional archive, which the reference host makes at `POST /space/{space_id}/export` and restores at `POST /space/{space_id}/import`, and which a server with a signing key accompanies with signed provenance; a DID document may name the service, with the service `type` not yet specified.

### 1.4 Words

- **VTA** (Verifiable Trust Agent): the person's agent service; custodian of the keys, DIDs and access control entries of one identity. Here it also issues, lists, checks and revokes web space capabilities. **Keyring**: the mobile management interface; holds the VTA admin key.
- **VTC** (Verifiable Trust Community): a community service (`vtc-service`) that runs on top of a VTA, which mints its DID and keys: members, join policy, credentials, directory, a member portal, and the community's group rooms. A separate service with its own API (openvti-starter `docs/VTC.md`, "What a VTC is"; `docs/ROOMS.md`: a room's host is the community's VTC or a standalone room host).
- **Web space** (PWS, personal web space): one person's files at a host the person chose; a **Space** in the PWS draft (§1.3). **Host**: the server that stores them and serves them to capability holders.
- **Folder**: a capability's `path` (§3.3). On a host on the PWS draft, a folder is one **Collection** and a file one Resource in it; Collections are flat, so a folder path is one level deep there (`<collection>/`), and deeper paths are for hosts that allow them.
- **Capability**: a signed, time-limited permission the VTA issues to one grantee for one folder or file.
- **Grantee**: the tool, agent or person a capability is issued to. **Sub-agent**: an agent a grantee passes a narrower capability to.
- **Group**: people and agents sharing a room. Never another word for it.
- **Enforcement extension**: optional software supplied by a third party that enforces something outside the VTA (§1.5, principle 2).

### 1.5 Design principles

1. **The VTA and the VTC are the connection points.** Every integration or extension point connects to a VTA or a VTC. Nothing connects to Keyring directly, and no third party gets a private channel into the app. Keyring's traffic is Trust Tasks to the person's VTA over the mediator; the host, the grantee and the export are reached only by the VTA, and nothing else. §3.9 names where each point terminates; the companion's "VTA and VTC mediation check" audits them.
2. **Control levels.** *Standard control* is this plan's scope and is complete on its own: the host's status check with the VTA on every request (§3.6), the revoked capability refused at once with its whole lineage (§3.4), and a revocation event in the VTA's audit log, all through the VTA. A web space capability has no revocation notice: the grantee learns at its next request (`403` `{"error":"revoked"}`). *Extended control* is optional: an enforcement extension, supplied by a third party, that acts outside the VTA. It may connect only as a client or subscriber of the VTA, through a Trust Task contract we define and serve at the VTA; it is never on any step's path, and we make no claim about anything it would block.
3. **The screens say what is not enforced.** The revoke outcomes are `agent_access_subtask.md` §6.5, which say that work already started is not guaranteed to stop; this plan's §6.2 says the host checks with the VTA, and this plan's §1.2 non-claims (the host can read the files; a downloaded copy stays) are not presented as protected anywhere. The copy is the same whether or not an enforcement extension is connected.

## 2. Current state

Paths under `packages/core/src/modules/` at the baseline.

| Area | Exists | Missing |
|---|---|---|
| Grant list | "Who can read it" is a section of the Your profile screen (`src/screens/agents/YourProfileScreen.tsx`, string `ProfileWhoReads`), one `connected-agents/components/MemoryAccessRow.tsx` per `HcpConnection` (`connected-agents/hcp/types.ts` line 176) from `useHcpConnections()` (`connected-agents/hcp/hooks.ts` line 162) | a grant type; any non-HCP grant |
| Approve and revoke | `connected-agents/hcp/screens/HcpApproveView.tsx`, `hcp/revoke.ts`, `hcp/reconcile.ts`, copy in `hcp/copy.ts`; extended by `agent_access_subtask.md` steps 7.3 and 7.4 | web space rows |
| VTA client | Trust Tasks to the VTA over the mediator (`trust-tasks/module/vtaAgent.ts`) | any `pws/*` task |
| Rooms | `rooms/` module (for example `rooms/screens/RoomInfo.tsx`); member write is `openvtc-rooms-plan.md` phase R3 | nothing for this plan |
| Web space | nothing in Keyring; nothing in VTI at `1719ed49ecef` (a search of `spec/` at that commit for storage and web space terms found none; its "capability" is a power named in an access control entry, VTI-ACL-030 onward, not a token for an outside host) | everything in §3 |

## 3. Design

### 3.1 Actors and trust model

- **The VTA** issues every capability, keeps the list of live capabilities and their lineage, revokes them, and answers the host's status check. It is the only party that decides access.
- **Keyring** is the VTA's management client: it holds the VTA admin key, approves or declines pending web space requests, lists grants, revokes, and reads the host status the VTA reports. It never contacts the host or a grantee.
- **The host** stores the files. It serves a request only when the request carries a capability the VTA signed, the request is signed by the capability's grantee, the path is inside the capability's scope, and the VTA's status check for that capability says `active`, on every request.
- **The grantee** asks the VTA for a capability, presents it to the host, and may ask the VTA for a narrower one for a sub-agent.

**Assumption AS-1:** the VTA issuing, checking and revoking the capability is what "the VTA controls access" means here; the host enforces only what the VTA answers. Fallback: until VTI-Q59 is answered, our fixture VTA handler on the draft task names in §3.6 does this in the lab.

### 3.2 The `pws` grant type

The generic grant record, `useGrants()`, `GrantRow` and the one "Who can read it" screen are `agent_access_subtask.md` §3.3, built by its step 7.19 (this plan's 7.1 is a stub pointing there). This plan adds:

- `grants/adapters/pws.ts`: maps a listed capability to a `GrantRecord` with `grantType: 'pws'`, `id` the capability id, `scope.path` the Collection or file (§3.3), `actions` from `act`, `purpose` from the approved request, `parentId` from `par`; supplies `list()` (`pws/capabilities/list`), `revoke(id)` (`pws/capabilities/revoke`) and the section title "Your web space".
- The web space rows of the approve sheet (§6.2) and of a grant's details (§6.4).
- Web space events in Activity (step 7.8, §3.4 step 6).

### 3.3 The web space capability

A compact JWS signed by the VTA's assertion key, with these claims:

| Claim | Meaning | Rule |
|---|---|---|
| `iss` | the VTA's DID | must resolve to the key that signed |
| `sub` | the grantee's DID | the host requires a request signature by this DID's key |
| `jti` | capability id | unique per VTA |
| `space` | the space id at the host | from the person's pointer (§3.6) |
| `path` | a folder (ending `/`) or a file | normalised: no `.` or `..` segments, no `//`, UTF-8 NFC |
| `act` | `["read"]` or `["read","write"]` | |
| `exp` | expiry | at most 30 days after issue; default 24 hours |
| `par` | parent capability id, for a sub-agent's | absent on a capability the person approved |
| `purpose` | the purpose text of the approved request (§3.4 step 1) | shown on the approve screen (§6.2) and recorded in the VTA's audit event (§3.4 step 6); hosts ignore it |

**An access control entry.** The VTA issues each capability as an access control entry of its own (VTI-ACL-070: delegated authority must be expressed as an entry), and the token is that entry's presentable form. The `par` chain is therefore the entries' delegation chain, and VTI-ACL-073, -080 and -082 (§4) and VTI-Q55 apply to it. **Assumption AS-2**, asked as part of VTI-Q59; fallback: if the VTA keeps capabilities apart from its entries, Keyring sweeps by `par` as in 7.4's fallback and the screens do not change.

**Revocation records.** Because a capability is an access control entry (AS-2), revoking it is a revocation under VTI-ACL-083 to -089: the VTA keeps a durable record for the grantee's DID that never expires (VTI-ACL-085) and refuses any later write that would give that DID an entry overlapping the revoked scope (VTI-ACL-086), until the record is lifted (VTI-ACL-087). A revoked grantee that asks again is therefore refused: the VTA marks its request `subjectRevoked` when it lists it (§3.4 step 1), and an approve that reaches the issue anyway is refused with `subjectRevoked` (§3.4 step 2); Keyring shows frame A1r (§6.1, §6.2), whose only action is "Done". Keyring does not lift a record: at VTA main the lift is an offline operator command only, and the online lift task is not yet served (VTI-Q66, shared with the delegated-access plan; VTI-Q70 from this plan is folded into it); a lift from Keyring is not claimed by this plan. A grantee that comes back under a new DID is a new request, shown like any other. **Assumption AS-5:** the record's reach is the web space only, so revoking a tool's web space access does not bar the same tool's context grants. Under VTI-ACL-084 the reach is `all` where the entry names no context, which would refuse every later access control entry for that DID on the VTA; the fixture VTA handler scopes each capability entry to a context for the person's web space, and VTI-Q71 asks how the VTA scopes it. What a record reaches at the VTA, read at VTI main `61e6a2707`: records are written and checked only on access control entry writes (`vti-common/src/acl/revocation.rs`, "Which removals are revocations"; `vta-service/src/operations/acl.rs`, the revoke that writes the record and the `subjectRevoked` refusal of a later write), and nothing in `vta-hcp/` reads them. Fallback: if the reach is `all`, A1r's copy is unchanged; the record then refuses any later access control entry for that DID (a later web space capability, or an agent's entry made through agent connect), but not that DID's HCP grant requests, so the delegated-access plan's context grants from the same tool are not refused by it. The lab's pinned VTA 0.100.0 keeps no records (§1.3): there the refusal comes from the fixture handler only.

**Assumption AS-3:** the format is a compact JWS with these claims against our fixture host, because no VTI format exists (VTI-Q59). The PWS draft (§1.3) instead authorizes with zCaps invoked over HTTP Signatures and rooted at the Space controller's key, and has no `purpose` field. Against a host on the draft, the VTA, which holds the controller key, issues the capability as a zCap delegation from that key: `sub` as the invoker, `space` and `path` as the invocation target, `act` as the allowed HTTP methods (`GET`; `GET`, `PUT`, `POST`, `DELETE`), `exp` as `expires`, `par` as the parent capability; `purpose` stays at the VTA. Fallback: keep the JWS against the fixture host and record the reference host run (7.5) as not run; whatever format is used is parsed behind the same `PwsCapability` type in `personal-space/capability.ts`, and Keyring never parses the token itself (it reads the fields the VTA lists).

**Optional term tie.** When a tool asks for a web space capability alongside a context grant (an HCP grant from the same tool), the request may name that grant (`hcpGrantId`), and the VTA then sets `exp` no later than that grant's term and revokes the capability when the grant is revoked. Without it, the two are separate grants on the same screen.

**Assumption AS-4:** 30 days at most and 24 hours by default, so that a forgotten grant ends on its own. Fallback: the VTA's own limit, whichever is shorter, shown on the approve screen as the VTA returns it.

**Narrowing.** A grantee asks the VTA for a sub-agent capability. The VTA refuses unless the parent permits re-delegation and the new capability is within the parent in every axis: `path` equal to or under the parent's, `act` a subset, `exp` no later (VTI-ACL-073). Keyring does not approve narrowings; it shows them under the parent (§6.3) and they end with it (§3.4).

### 3.4 Flows: request, approve, list, revoke

1. **Request.** The grantee sends `pws/capabilities/request` to the VTA with `space`, `path`, `act`, a requested `exp` and a `purpose` text. The VTA holds it as pending and notifies Keyring as it does for HCP grant requests. A pending request never opens a screen by itself; it waits in "Requests" until it is answered or expires. Its alert follows the existing notifications switch; Keyring asks for the permission nowhere new. When the grantee's DID has a revocation record whose reach overlaps the request (§3.3, "Revocation records"), the VTA answers the grantee `subjectRevoked` at once and still lists the request, marked `refusal: "subjectRevoked"`, so the person sees that it was refused (frame A1r); "Done" there sends `pws/capabilities/decline`, which only clears it from the list.
2. **Approve.** Keyring shows this plan's §6.2. "Approve" (after the phone lock) sends `pws/capabilities/approve` with the request id; the VTA issues the capability to the grantee. "Decline" sends `pws/capabilities/decline`. No answer by the request's expiry means declined; Keyring sends nothing and shows the expired state of `agent_access_subtask.md` §6.2. An approve the VTA refuses with `subjectRevoked` (a record written after the request was listed) issues nothing, and Keyring shows A1r. Keyring waits up to 30 seconds for the VTA to confirm an answer. With no confirmation, it cannot know whether the answer landed (the approval may have been applied with only the confirmation lost), so it shows A1e and never sends the answer again on its own: "Check again" first reads the request's state with `pws/requests/get` (draft, this plan's §3.6), which returns `state` (`pending`, `approved`, `declined` or `expired`), `answeredBy` (the DID of the management client that answered, when it was answered) and `refusal` (`subjectRevoked`, when marked). Keyring then shows the frame for that state (this plan's §6.1, A1k). The VTA treats an answer to a request that is no longer `pending` as a no-op and replies `notPending` with the same fields, so a second answer, from this phone or another, never issues a second capability or turns an approval into a decline. *Two linked phones:* each linked phone is its own management client of the VTA, with its own DID (at the baseline, `trust-tasks/module/vtaDevices.ts`: a device is an admin row of the VTA's access list, one per DID). A phone that did not answer a request, and finds it answered (on the pending list's refresh, on "Approve" or "Decline" answered `notPending`, or on "Check again"), compares `answeredBy` with its own DID and shows A1o, "Answered on your other phone.", whatever the answer was (step 7.9, beside the delegated-access plan's step 7.23); a phone whose own answer landed shows that answer's frame (A2 or A1d). Before 7.9, a request no longer pending shows the frame for its state (A2, A1d or A1x), which is true but does not say which phone answered.
3. **List.** `pws/capabilities/list` returns every live capability with `par`, so Keyring nests sub-agent rows under their parent.
4. **Revoke.** A sub-agent's access ends only with its grantee's revoke; its row carries no "Revoke" of its own. Keyring sends `pws/capabilities/revoke` once with the capability id. The VTA marks it and every capability whose `par` chain reaches it as revoked and appends a revocation event to its audit log; the host's next status check for any of them returns `revoked` (VTI-ACL-080). Keyring then re-lists: the record becomes `revoked` only when no capability in the revoked lineage is listed live (VTI-ACL-082); otherwise `incomplete`, with `remaining` set to the grantees' names, and "Try again" repeats the revoke and the re-list. Offline: the local `revoking` record is the queue, retried at app start, on opening the list and on "Try again", as for HCP. A revoke of a capability that is already revoked (by the person's other linked phone, say) is answered `alreadyRevoked` and changes nothing at the VTA; Keyring re-lists and treats a queued retry answered `alreadyRevoked` as done; on the sheet it shows D3o, "Already revoked" (step 7.9; before it, the revoked outcome D3). The list is re-read on opening "Who can read it", on returning to it and on pull to refresh, so a grant revoked on the other phone drops off there.
5. **Host status.** `pws/host/status` returns `reachable`, `unreachable` (with the time of the VTA's last successful check) or `none` when the person's DID document names no web space. Keyring shows §6.5 when it is `unreachable`, and the line "You have no web space yet." (§6.3) when it is `none`. Setting up a web space is not a Keyring screen (§3.6, "Provisioning").
6. **Audit events.** The VTA appends an event to its audit log for each approve (grantee, `path`, `act`, `exp` and `purpose`), decline, narrowing (with `par`) and revoke (with the lineage it ended). The `pws` adapter reads them for the Activity view of agent_access_subtask §6.6 (this plan's step 7.8, Flow H). Opens of individual files are not events: the host serves them, and the PWS draft has no access logging (this plan's §1.2). The events are asked as part of VTI-Q59; meanwhile the fixture VTA handler writes them in the lab.

### 3.5 The shared grant screen

The one "Who can read it" screen is `agent_access_subtask.md` §3.3 and §6.3, in the My Agent tab, with its "Your context" section (`hcp`). This plan's adapter adds the section "Your web space" (`pws`) below it. A web space row opens the web space grant's details (this plan's §6.4), whose action is "Revoke"; the outcomes are agent_access_subtask §6.5. A future grant type adds an adapter and a section, not a screen (this plan's §3.9).

### 3.6 The web space host contract

**Draft task names (VTA side), pending VTI-Q59:** `pws/capabilities/request/0.1` (refused or marked `subjectRevoked` under §3.3's revocation records), `approve/0.1` (refused with `subjectRevoked` likewise; answered `notPending` for a request no longer pending, §3.4 step 2), `decline/0.1` (likewise), `list/0.1`, `revoke/0.1` (answered `alreadyRevoked` for a capability already revoked), `status/0.1` (the host's check), `pws/requests/get/0.1` (a request's `state`, `answeredBy` and `refusal`, §3.4 step 2) and `pws/host/status/0.1`; for export and import, `pws/files/list/0.1` (the names under a path, which the VTA reads from the host under a one-use read capability, as for export), `pws/export/request/0.1` and `pws/import/request/0.1`. Our fixture VTA handler implements them in the lab.

**Provisioning.** **Assumption AS-6:** the person's VTA creates the Space as its controller (the PWS draft's `POST {base}spaces/` with the controller DID, §1.3) and creates a Collection for each folder a grant names, with the controller key it holds; Keyring never calls the host. Fallback: the Space and its Collections are created once with the host's own tools and the VTA is given the controller key; the fixture host creates them on first write.

**The pointer.** The person's DID document carries one service entry, `{"id": "#pws", "type": "PersonalWebSpace", "serviceEndpoint": "<host URL>/<space id>/"}`. **Assumption AS-7:** a DID service entry is the convention, asked as part of VTI-Q59; the PWS draft allows a DID document to point at the service but has not specified the entry's `type`, so `PersonalWebSpace` is ours until it does. Fallback: the VTA returns the endpoint in `pws/host/status`.

**A file pointer.** A memory item, an HCP entry or a room record names a stored file as `{"space": "<space id>", "path": "<collection>/<file>", "sha256": "<hex digest>"}`, so that a reader can check it got the same bytes. **Assumption AS-8:** the PWS draft has no pointer convention (a SHA-256 digest appears only in its request `Digest` header and its archive provenance), so this form is ours. Fallback: the VTA returns the path and the SHA-256 of the file it reads (`pws/files/list` carries both), and a pointer is that pair.

**Host HTTP interface:**

| Request | Needs | Answer |
|---|---|---|
| `GET <endpoint><path>` | `Authorization: Capability <jws>` and an HTTP message signature (RFC 9421) by the `sub` key | `200` and the file; `200` and a JSON listing for a folder path |
| `PUT <endpoint><path>` | the same, with `write` in `act` | `201` or `204` |
| any | | `401` bad signature or unknown `iss`; `403` `{"error":"out-of-scope"}` path outside `path`; `403` `{"error":"revoked"}` or `{"error":"expired"}` from the status check; `503` when the VTA cannot be asked (fail closed) |

On a host on the PWS draft, `<endpoint><path>` is `{base}space/{space_id}/{collection_id}/{resource_id}` and the request carries the draft's `Capability-Invocation` and `Authorization: Signature` headers in place of the two above (§3.3); the answers are the same.

The host calls `pws/capabilities/status` on every request and caches nothing; a status it cannot obtain is a refusal. **Assumption AS-9:** a per-request check, mirroring VTI-ACL-080. The PWS draft does not have one: its revocation is local to the host and not yet defined by the profile (the reference host records revocations it is sent at `POST /space/{space_id}/zcaps/revocations/{revocation_id}`). This is asked of the draft's editors as VTI-Q64. Fallback: on revoke, the VTA posts the revocation of the capability and of its lineage to the host's revocation endpoint, or the host pulls a revocation list from the VTA at most every 60 seconds; either way the revoke outcome reads "Revoked. Its next request will be refused within a minute." (frame D3m, §6.1), and 7.2's lab check waits up to 60 seconds.

**Fixture host:** `e2e/pws-fixture-host/` (new), a Node server implementing the table above over a temporary folder, with its own `node --test` suite.

### 3.7 Export and import

Export: Keyring sends `pws/export/request` to the VTA; the VTA issues itself a one-use read capability for the space root and asks the host for an archive (`GET <endpoint>?export=tar` on the fixture host; `POST {base}space/{space_id}/export` on the reference host, §1.3), then serves that archive at a link on the VTA's own endpoint, valid once, for one hour, and returns the link to Keyring. The link never points at the host, so neither Keyring nor the browser it opens talks to the host. **Assumption AS-10:** the VTA can serve a one-use download link (asked as part of VTI-Q59; our fixture VTA handler does it in the lab). Fallback: Keyring reads the archive from the VTA in chunks over Trust Tasks (`pws/export/chunk`, draft), as room blobs are read, and saves it on the phone. Import: the person gives an export address and a host address; the VTA fetches the archive at the export address (an unused export link of its own, or an archive made with a host's own tools and put at an address the VTA can read) and `export.sig.json` beside it, checks it as below, and writes it into an empty space at the named host with a one-use write capability (`POST {base}space/{space_id}/import` on the reference host). **Assumption AS-15:** import takes the archive by address, because Keyring sends the VTA nothing but Trust Tasks and carries no file. Fallback: Keyring sends the archive to the VTA in chunks over Trust Tasks (`pws/import/chunk`, draft), the mirror of the export fallback.

**Using the link for an import.** The export link is used up by the first fetch of the archive, so "Open link" (a download in the browser) uses it. To import elsewhere, the person takes "Copy link" (frame F3c), which only puts the link on the phone's clipboard, marked sensitive where the OS allows (Android's sensitive-clip flag; an expiry of one hour on iOS), and pastes it as the export address. There is no "Share" action: a share target such as a messaging app may fetch a link to draw its preview, which would use up a one-use link before the import. When the export address is one of the VTA's own export links and it was already fetched or is older than an hour, `pws/import/request` answers `linkUsedOrExpired`, nothing is written, and Keyring shows F5x with "Export again".

**What import does not do.** Import copies files only. It moves no grant, does not change or retire the old space, and does not move the person's `#pws` pointer (§3.6) to the new host: the pointer still names the old host, the old space's capabilities stay live there until they are revoked or expire, and "Who can read it" keeps listing them. F6 says so ("Your old space and its grants are unchanged."). Moving the pointer and retiring the old space are not in this plan (§1.2).

**Signed archive.** The VTA computes the SHA-256 of the archive it serves and signs `{space, digest, createdAt}` with its assertion key, served beside the archive as `export.sig.json`. On import the VTA checks the signature against the person's DID and the digest against the archive, and refuses a mismatch ("The export could not be checked. Nothing was changed.", §6.6). The PWS draft lets the *host* sign what it exports, one attestation per object by the host's DID; where the host does, the VTA also keeps those attestations and checks them on import. The VTA's signature is ours and is additional: it says the person's VTA made the export. Keyring's export is one route: a second team may export with the host's own tooling. An archive with no `export.sig.json` is **unsigned**: the VTA reports it as such before writing anything (`pws/import/request` answers `unsigned: true`), Keyring shows frame F5u ("This export was not made by your VTA, so it cannot be checked."), and the VTA writes it only on "Import anyway", with the host's attestations checked when present. A signature that is present but does not match is refused, never offered as unsigned.

### 3.8 Copy a draft into a group room

**Not in this plan.** Unscheduled; nothing scheduled depends on it.

From a file's row, "Copy to a group room" lists the rooms the person is a member of with write access (`openvtc-rooms-plan.md`, phase R3) whose host is a community's VTC; Keyring then sends `pws/copy/request` (draft, pending VTI-Q59) to its VTA, and the VTA reads the file under a one-use capability and writes it as a room record through the rooms member path (`rooms/keys/act` at the VTA, which presents to the room's VTC). A room on a standalone room host is not offered: it is neither a VTA nor a VTC (this plan's §1.5). **Assumption AS-11:** member write in a VTC-hosted room is the rooms plan's supported path (its R1 record scopes R2 to community-hosted rooms). Fallback: the action is hidden, as when the write phase has not shipped. The file stays in the web space. The room record carries the file's name and the file pointer of this plan's §3.6 (with its SHA-256), so a member can check the bytes. The VTA records the copy in its audit log (room, path, digest); Activity rows for copies are not in this plan. **Assumption AS-14:** the open decision (this plan's §5) goes as recommended, a copy and not a reference, and step 7.6 is specified and built on that answer. Fallback: if the decision goes the other way, step 7.6 posts a reference (the pointer only) and each member who opens it is a grantee asked for under Flow A; the picker and the error frames stay, and the confirm copy changes to "A link goes to <room>. Each member who opens it asks you first."

### 3.9 Extension points

Each point is generic: any party may connect. With nothing connected, the default applies and everything in this plan still works. Each point terminates at the VTA or a VTC (§1.5 principle 1); none reaches Keyring.

| # | Point | Contract | Terminates at | Initiates | Default when nothing is connected | On/off for the person | Stub test |
|---|---|---|---|---|---|---|---|
| 3.9.1 | Web space host | §3.6; a host on the PWS draft (§1.3) through the mapping of §3.3 and §3.6 | VTA: the host's status check on every request (or, in §3.6's fallback, the VTA's revocation post); the host never contacts Keyring | grantee's request; the host checks with the VTA | our fixture host | which host the pointer names | the fixture host's suite; the reference host in 7.5 |
| 3.9.2 | Grant types on one grant screen | a `GrantRecord` adapter (§3.2): `list`, `revoke`, a section title; an adapter's calls are Trust Tasks to the VTA (or to a VTC), and an adapter that calls anything else is not accepted | VTA (both adapters: `hcp/*` and `pws/*` tasks) | Keyring | two types, `hcp` and `pws` | none | a fake third adapter in jest |
| 3.9.3 | Export and import | §3.7: an archive from one host, written into another, both by the VTA; the export link is on the VTA's endpoint | VTA | person, through the VTA | no export | the export action | fixture host to fixture host |
| 3.9.5 | Grantee | `pws/capabilities/request` to the VTA and the host interface | VTA (the request and every narrowing); the host, which checks with the VTA | grantee | our fixture grantee in the lab | approve, decline, revoke | the fixture grantee script |

**An enforcement extension (optional).** Extended control (§1.5 principle 2) attaches only as a client or subscriber of the VTA, through a Trust Task contract we define and serve at the VTA. It has no route to Keyring or to the host on the person's behalf, no step waits on it, and no screen changes when one is connected.

**Other extensions.** Other extensions, for example other web space hosts, agent hosts or enforcement extensions, can be added later through these extension points, each as a host on the §3.6 contract, a grantee at 3.9.5, or a client or subscriber of the VTA. Keyring needs no specific code for one, and no step names one.

## 4. Constraints (cited)

Quoted from `trustoverip/dtgwg-vti-spec` `spec/03a-access-control.md` at `1719ed49ecef` (this plan's §1.3).

- VTI 03a, VTI-ACL-070: "Delegated authority MUST be expressed as an access control entry. A node MUST NOT infer authority from the fact that a subject is able to execute a protocol, hold a key, or reach an endpoint." A node here is a VTA or a VTC, not an outside host, so the requirement binds the VTA that issues the capability and is applied to the host by analogy: a host that served a request only because it carried a well-formed token, without asking the VTA, would infer authority from holding a key; hence the status check. The binding ask to hosts is VTI-Q64.
- VTI-ACL-073: "Re-delegation MUST be refused unless the delegating entry explicitly permits it, and a re-delegated entry MUST NOT be wider in any axis than the entry it derives from."
- VTI-ACL-080: "Removing or narrowing an entry MUST take effect at the next authorization decision made under it. A node MUST NOT defer the effect to the expiry of an existing session, token or cached decision."
- VTI-ACL-082: "A node MUST NOT report a revocation as successful while any entry granting authority within the revoked scope remains effective. Where a sweep cannot remove such an entry, the node MUST report the revocation as incomplete and MUST identify the entries that remain."
- VTI-ACL-083: "A node that removes an entry by revocation MUST, in the same atomic operation, write a **revocation record** for the entry's subject." VTI-ACL-085: "A revocation record MUST be durable. It MUST NOT expire […]"
- VTI-ACL-086: "A node MUST refuse any write that would leave a subject holding an entry whose reach overlaps that subject's revoked scope […] an operation that defines a code for it MUST use that code, named `subjectRevoked`."
- VTI-ACL-087: "A node MUST remove a revocation record only by **lifting** it, in an operation that does nothing else. […] A node MUST NOT lift a record implicitly […]" Hence frame A1r, and no lift in Keyring (§3.3).

## 5. Decisions and rejected alternatives

1. **The VTA issues and checks; the host enforces only what the VTA answers.** Rejected: a host with its own access list managed by Keyring, because Keyring would then talk to the host, and access would be decided in two places.
2. **Per-request status check.** Rejected: trusting `exp` alone, because a revoke would wait for expiry (VTI-ACL-080).
3. **Grants bound to the grantee's key.** Rejected: bearer links, because a forwarded link would open the folder for anyone.
4. **One grant screen with two grant types.** Rejected: a separate web space list, because a person would have two places to look and could miss a live grant.
5. **Groups share in rooms.** Rejected: group grants on a web space, because rooms already carry membership, epochs and their own access rules (`openvtc-rooms-plan.md`).
6. **Not in this plan.** **Copy, not reference, when moving a draft into a room** (open, recommended): with a copy, the room's rules govern it and no member needs a capability; a reference would make every member a web space grantee, revoked separately from their room membership. Who decides: Keyring maintainers. step 7.6 is planned on the recommended answer (AS-14), with the other answer's fallback stated there.
7. **The export link is on the VTA** (§3.7). Rejected: a one-use link at the host, because Keyring or the browser it opens would then talk to the host directly, against §1.5 principle 1.
8. **Not in this plan.** **Copy only into rooms a VTC hosts** (§3.8). Rejected: also offering rooms on a standalone room host, which is neither a VTA nor a VTC.
9. **A revoked grantee stays refused, and Keyring does not lift the block** (§3.3). Rejected: a "Let it in again" action in Keyring, because the VTA serves no online lift yet (VTI-Q66) and a lift is an administrator's separate act (VTI-ACL-087); a person who wants the tool back can approve it under a new identity.

### 5.1 Assumptions

Every assumption in this plan, where it is used, why, and its fallback. "Investigated" means the fact around it was read (upstream source, spec or Keyring code) and only the remainder is assumed.

| Id | Assumption | Where | Reason | Fallback | Investigated or assumed |
|---|---|---|---|---|---|
| AS-1 | The VTA issuing, checking and revoking the capability is what "the VTA controls access" means | §3.1 | VTI places access decisions at the VTA (VTI-ACL-070) | the fixture VTA handler does it in the lab until VTI-Q59 is answered | investigated: no VTI task for an outside host exists (§2) |
| AS-2 | Each capability is an access control entry at the VTA | §3.3 | VTI-ACL-070 requires delegated authority to be an entry | Keyring sweeps by `par` (7.4's fallback); screens unchanged | investigated: VTI-ACL-070, -073, -080, -082 read; the VTA's choice is asked (VTI-Q59) |
| AS-3 | A compact JWS against the fixture host; a zCap delegation from the controller key against a host on the PWS draft | §3.3 | no VTI format; the draft uses zCaps over HTTP Signatures | JWS against the fixture host; the reference host run recorded as not run | investigated: the draft and the reference host's routes read (§1.3) |
| AS-4 | At most 30 days, 24 hours by default | §3.3 | a forgotten grant ends on its own | the VTA's own limit, whichever is shorter, shown as returned | assumed: a product choice |
| AS-5 | A revocation record's reach is the web space only | §3.3 | under VTI-ACL-084 an entry naming no context reaches `all` | if the reach is `all`, A1r's copy is unchanged; any later access control entry for that DID is refused, but not its HCP grant requests, which the VTA does not check against records | investigated: VTI-ACL-083 to -089 read; at VTI main `61e6a2707`, `vti-common/src/acl/revocation.rs` and `vta-service/src/operations/acl.rs` write and check records only on entry writes, and nothing in `vta-hcp/` reads them; the scoping is asked (VTI-Q71) |
| AS-6 | The VTA provisions the Space and its Collections with the controller key | §3.6 | the draft creates a Space by `POST {base}spaces/` with the controller DID | the host's own tools create them once and the VTA is given the key; the fixture host creates them on first write | investigated: the draft and the reference host's provisioning gate read |
| AS-7 | A DID service entry of type `PersonalWebSpace` names the host | §3.6 | the draft leaves the service `type` unspecified | the VTA returns the endpoint in `pws/host/status` | investigated: the draft read |
| AS-8 | A file pointer is `{space, path, sha256}` | §3.6 | the draft has no pointer convention | the path and SHA-256 that `pws/files/list` returns | investigated: the draft read |
| AS-9 | The host checks a capability's status with the VTA on every request | §3.6 | VTI-ACL-080; the draft keeps revocation at the host | the VTA posts revocations to the host, or the host pulls a list within 60 seconds; copy "within a minute" (D3m) | investigated: the reference host's revocation route read; asked as VTI-Q64 |
| AS-10 | The VTA can serve a one-use download link | §3.7 | keeps the browser off the host (§1.5) | Keyring reads the archive in chunks over Trust Tasks | assumed: asked as part of VTI-Q59 |
| AS-12 | The VTI requirement texts quoted in §4 are unchanged at the release VTI ships | §1.3 | the spec is read at main, not at a release | re-quote at the registration of §10's asks | investigated: re-read at `1719ed49ecef` |
| AS-13 | Of the First Person Cooperative sheet's personal-storage rows 74 to 81, rows 74 and 75 count as met by this grant model; rows 76 to 79 (row 79 deletes the whole space) are not met here, and rows 80 and 81 are personal-group rows met by no plan yet | this plan's §1.2 | Keyring owns the grant and the host contract, not file editing or personal groups | rows 76 to 79 go to fpc-keyring-plan's own step; no step here changes | investigated: the rows read |
| AS-15 | Import takes the archive by address | §3.7 | Keyring carries no file | Keyring sends the archive in chunks (`pws/import/chunk`, draft) | assumed |

## 6. UX: screens, states, copy, accessibility

All screens are in the My Agent tab's stack (`MyAgentStack.tsx`), so the tab bar shows with My Agent active. Copy is English; French and Brazilian Portuguese are added in the same step. Screen readers read each row as "label, value". Mockups: [`web_space_subtask/mockups/mockups.ts`](./web_space_subtask/mockups/mockups.ts), numbered in the order of the walkthroughs below.

### 6.1 Flow walkthroughs

Seven flows, A to F and H (Flow G, copying into a group room, is not in this plan and is in the Appendix). The two-phone frames A1o and D3o are built by 7.9, C by 7.4, F by 7.7 and H by 7.8; the rest by 7.3. Every frame names the step that builds it and the test that covers it ("new" tests are added by that step). Test paths are under `packages/core/src/modules/`. Frames that reuse a screen of `agent_access_subtask.md` link that plan's mockups and keep its copy.

#### Flow A: Approve a folder grant

**Who:** the person.
**Entry:** a pending web space request. It never opens a screen by itself: it waits under the "Requests" row on the "Your agent" home of the My Agent tab ("1 waiting"), as the agent's other requests do; "Requests" lists them oldest first, this one as "<grantee> asks to open <folder>" with "Answer by <time>", and the row opens "Approve a request" (§3.4 step 1). With notifications on, the delegated-access plan's alert says a request is waiting (its frame J1), one alert for read, action and web space requests.
**Preconditions:** a web space at a host on this plan's §3.6 contract, named in the person's DID document; a grantee (in the lab, the fixture grantee) has sent `pws/capabilities/request` to the VTA; this plan's 7.2 and 7.3 shipped, and the approve sheet (agent_access_subtask step 7.3) and the grant screen (its step 7.19) shipped.
**Stories:** US-1, US-2, US-3, US-4, US-12, US-28

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | [01 approve](./web_space_subtask/mockups/01-approve-folder-grant.svg) | "Approve a request"; "Who is asking" / "<grantee>"; "What for" / "<purpose>"; "What it can open" / "<folder>"; "What it can do" / "Read"; "For how long" / "For <n> hours"; "Answer by <time>"; "Your VTA gives this access and can end it. Your web space host checks with your VTA every time."; "Approve"; "Decline" | taps "Approve" | asks for the phone lock | A1w | 7.3; `personal-space/__tests__/approveRows.test.tsx` (new) |
| A1p | the OS phone-lock prompt (not drawn) | the OS's own prompt | cancels it, or it fails | nothing is sent | A1 | 7.3; `approveRows.test.tsx` (new: lock refused sends nothing) |
| A1w | delegated-access mockup 02 (sending), with A1's rows | "Sending your answer to your VTA…", both buttons disabled | waits | sends `pws/capabilities/approve` and waits up to 30 seconds for the VTA to confirm; the VTA issues the capability to the grantee | A2, A1e, A1r or A1o | 7.2, 7.3; `personal-space/__tests__/port.test.ts` (new) |
| A1e | [19 not confirmed](./web_space_subtask/mockups/19-approve-not-confirmed.svg) | A1's rows; "We couldn't confirm your answer.", "Tap "Check again" to see whether your VTA has it.", "Check again" | taps "Check again" | sends no answer: the approval may have reached the VTA with only the confirmation lost (§3.4 step 2) | A1k | 7.3; `approveRows.test.tsx` (new: a 30-second timeout shows A1e; "Check again" sends no approve or decline before the read, spy on the port) |
| A1k | [19 not confirmed](./web_space_subtask/mockups/19-approve-not-confirmed.svg), checking | as A1e, "Check again" reading "Checking…" and disabled | waits | reads `pws/requests/get` (§3.4 step 2) and shows the frame for the state it returns: `pending`, A1 again (a new "Approve" asks for the phone lock again); `approved` by this phone, A2; `declined` by this phone, A1d; answered by another phone, A1o (from 7.9; before it, the frame for its state); `expired`, A1x; marked `subjectRevoked`, A1r; the VTA not reached, A1e again | A1, A2, A1d, A1o, A1x, A1r or A1e | 7.2, 7.3; `approveRows.test.tsx` (new: one case per state, including an approval that landed with its confirmation lost showing A2, never "Nothing was shared."); `port.test.ts` (new: `notPending` answers map to the same states) |
| A1o | [21 answered elsewhere](./web_space_subtask/mockups/21-answered-on-other-phone.svg) | "Approve a request"; "Who is asking" / "<grantee>"; "What it can open" / "<folder>"; "Answered on your other phone.", "Nothing more to do here."; "Done"; no "Approve" or "Decline" | taps "Done" | shown when the request is no longer `pending` and its `answeredBy` is not this phone's DID: found on the pending list's refresh, on "Approve" or "Decline" answered `notPending`, or by A1k; sends nothing; the answer given on the other phone stands | end | 7.9; `approveRows.test.tsx` (new: `answeredBy` another DID shows A1o and sends nothing); lab: two linked devices on the fixture VTA handler (§8.2) |
| A1x | delegated-access mockup 05 (expired) | "This request has expired.", "Nothing was shared.", "Done" | taps "Done" | sends nothing (§3.4 step 2) | end | 7.3; `approveRows.test.tsx` (new: expired sends nothing, spy on the port) |
| A1d | delegated-access mockup 04 (declined) | "Declined.", "Nothing was shared.", "Done" | taps "Done" after "Decline" | sends `pws/capabilities/decline` | end | 7.3; `port.test.ts` (new) |
| A1r | [17 revoked earlier](./web_space_subtask/mockups/17-approve-revoked-earlier.svg) | "Approve a request"; "Who is asking" / "<grantee>"; "What for" / "<purpose>"; "What it can open" / "<folder>"; "You revoked <grantee> earlier, so your VTA will not give it access again."; "Nothing was shared."; "Done" | taps "Done" | shown when the VTA lists the request marked `subjectRevoked`, or answers an approve from A1w with `subjectRevoked` (§3.3, "Revocation records"); "Done" sends `pws/capabilities/decline`, which clears it; nothing is issued | end | 7.2, 7.3; `approveRows.test.tsx` (new: a `subjectRevoked` request shows no "Approve"; an approve answered `subjectRevoked` shows A1r and issues nothing); lab: the fixture VTA handler refuses a revoked grantee's new request (§8.2) |
| A2 | delegated-access mockup 03 (approved), with "<grantee>" | "Approved.", "<grantee> can open <folder> until <time>." for a read grant, or "<grantee> can open <folder> and change it until <time>." when `act` has `write`; "Done" | taps "Done" | the grantee opens the folder at the host; the host checks the capability with the VTA on the request; the VTA logs the approval with its purpose (§3.4 step 6) | B1 | 7.2, 7.3; `approveRows.test.tsx` (new: both approved lines); lab "PWS journey" (§8.2) |

**Alternate states:** empty none, because the flow starts from one request · error A1e (answer not confirmed), and A1r for a grantee revoked earlier · waiting A1w, A1k · expired A1x · cancel A1d, and back on A1, which leaves the request pending until it expires · permission denied A1p, and A1r (the VTA refuses the grantee) · second device A1o, the request answered on the person's other linked phone

#### Flow B: See who can read it

**Who:** the person.
**Entry:** the My Agent tab, row "Who can read it" (§3.5).
**Preconditions:** agent_access_subtask step 7.19 (the screen) and this plan's 7.3 shipped.
**Stories:** US-5, US-6, US-7, US-13, US-27, US-28

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B0 | Who can read it, loading (not drawn) | the existing spinner | waits | `useGrants()` merges the `hcp` and `pws` adapters' lists; reads `pws/host/status`; runs on opening the screen, on returning to it and on pull to refresh (this plan's §3.4 step 4) | B1, B1n, B1z, B0e or E1 | 7.3 (on agent_access_subtask 7.19); `grants/__tests__/useGrants.test.ts` (new) |
| B0e | Who can read it, not loaded (the delegated-access frame D0e, drawn in that plan's mockups) | "Your VTA could not be reached. Nothing is shown until it answers.", "Try again" | taps "Try again" | lists again; no row is shown from a stale copy | B0 | 7.3 (on agent_access_subtask 7.19); `WhoCanReadIt.test.tsx` (new: the VTA not reached shows no rows) |
| B1 | [02 who can read it](./web_space_subtask/mockups/02-who-can-read-it.svg) | "Who can read it"; "Your context": "<client>" / "Reads <categories> until <time>"; "Your web space": "<grantee>" / "Opens <folder> until <time>" (or "Opens and changes <folder> until <time>" for a write grant), "<sub-agent>, through <grantee>" / "Opens <folder> until <time>", a row in the state "Revoke incomplete"; two grantees on the same folder show as two rows | taps a row, or pulls to refresh | a grant revoked on the person's other linked phone is not listed after the refresh | D1 or B0 | 7.3; `grants/__tests__/WhoCanReadIt.test.tsx` (new: includes two grantees on one folder, and after revoking one the other's row stays; a capability missing from a re-list drops its row) |
| B1n | [03 empty](./web_space_subtask/mockups/03-who-can-read-it-empty.svg) | "No tool can read your context.", "No one can open your web space." | goes back | each section is empty on its own | end | 7.3; `WhoCanReadIt.test.tsx` (new: each empty section) |
| B1z | [03 empty](./web_space_subtask/mockups/03-who-can-read-it-empty.svg), the web space line changed | "No tool can read your context." (or the context rows), "You have no web space yet." | goes back | `pws/host/status` answers `none`: the person's DID document names no web space (§3.4 step 5); no web space request can arrive | end | 7.3; `WhoCanReadIt.test.tsx` (new: status `none` shows the line and no host error) |
| B1u | Who can read it, an unknown grant type (drawn as [28-grant-not-shown](./web_space_subtask/mockups/28-grant-not-shown.svg)) | the other rows, without the unknown one, and at the end of the list "One grant is not shown. Update Keyring to see it." ("<n> grants are not shown." for more) | nothing | a record with an unknown `grantType` is skipped and logged without its contents | B1 | 7.3 (built by agent_access_subtask 7.19); `grants/__tests__/grantRecord.test.ts` (that step's) |

**Alternate states:** empty B1n, and B1z when no web space is set up · error B0e (the VTA not reached), E1 (host not answering) and B1u · waiting B0, and the row state "Revoking…" (D2w) · expired none, because a capability past its `exp` is no longer listed live by the VTA and drops off the list · cancel back, which changes nothing · permission denied none, because the list asks no permission

#### Flow C: A grantee narrows its grant for a sub-agent

**Who:** the grantee (a tool or agent); the person only sees the result.
**Entry:** the grantee sends a narrowing request to the VTA (§3.3, "Narrowing"); there is no Keyring screen to start it.
**Preconditions:** a live capability that permits re-delegation; 7.4 shipped.
**Stories:** US-14, US-16

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| C1 | none in Keyring | nothing: the person is not asked | nothing; the grantee asks for a narrower capability | the VTA checks path, action and expiry against the parent (VTI-ACL-073); Keyring does not approve narrowings | C2 or C1r | 7.4; lab: the fixture VTA refuses a request wider than its parent in each axis |
| C1r | none in Keyring | nothing | nothing | the VTA refuses a wider request; nothing changes in Keyring | end | 7.4; same lab case |
| C2 | [02 who can read it](./web_space_subtask/mockups/02-who-can-read-it.svg) | the sub-agent row "<sub-agent>, through <grantee>" / "Opens <folder> until <time>", indented under its parent | opens the parent row | `pws/capabilities/list` returns `par`; Keyring nests the row | D1 | 7.4; `WhoCanReadIt.test.tsx` (new: nesting from a fake VTA listing) |
| C3 | [04 grant details](./web_space_subtask/mockups/04-grant-details.svg) | "Passed on to" / "<sub-agent>" | reads it, or taps "Revoke" (Flow D) | — | end | 7.4; `personal-space/__tests__/GrantDetails.test.tsx` (new) |

**Alternate states:** empty "Passed on to" absent when there is no sub-agent (C3) · error C1r · waiting none, because Keyring shows only what the VTA lists · expired none, because a sub-agent capability ends no later than its parent and drops off with it · cancel none, because the person takes no action here; revoking the parent is Flow D · permission denied C1r

#### Flow D: Revoke a web space grant, and the sweep

**Who:** the person.
**Entry:** "Who can read it" (B1), a web space row, its details.
**Preconditions:** a live capability; 7.3 shipped (7.4 for the sweep of sub-agents).
**Stories:** US-8, US-9, US-10, US-13, US-15, US-19, US-28

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| D1 | [04 grant details](./web_space_subtask/mockups/04-grant-details.svg) | "<grantee>"; "What it can open" / "<folder>"; "What it can do" / "Read and change"; "Until" / "<time>"; "Passed on to" / "<sub-agent>"; "Revoke" | taps "Revoke" | opens the revoke sheet of `agent_access_subtask.md` (its Flow D, frame D1) with this plan's words (this plan's §6.4): 'Revoke "<grantee>"?', "Its next request will be refused. Work it already started is not guaranteed to stop.", "Revoke" (drawn as [31-revoke-sheet](./web_space_subtask/mockups/31-revoke-sheet.svg)) | D2w | 7.3; `GrantDetails.test.tsx` (new) |
| D1c | revoke sheet, dismissed | the details again | dismisses the sheet | nothing is sent | D1 | 7.3; `GrantDetails.test.tsx` (new) |
| D2w | Revoke sheet, revoking (drawn as [32-revoking](./web_space_subtask/mockups/32-revoking.svg)); the row in "Who can read it" reads "Revoking…" | "Revoking…" with the existing spinner, "Revoke" disabled | waits | sends `pws/capabilities/revoke` once; the VTA revokes the capability and every capability whose `par` chain reaches it, and logs the event; Keyring re-lists, and "Revoking…" stays until the re-list confirms the sweep (§3.4 step 4) | D3, D3m, D4 or D3o | 7.3, 7.4; `personal-space/__tests__/revoke.test.ts` (new: "Revoking…" until the re-list shows no capability in the revoked lineage) |
| D2e | the revoke sheet, the VTA not reached (drawn as [33-row-revoking](./web_space_subtask/mockups/33-row-revoking.svg), [34-vta-not-reached](./web_space_subtask/mockups/34-vta-not-reached.svg)); then the row "Revoking…" | 'We couldn't reach your VTA, so "<grantee>" can still open <folder>.', "Try again" (primary), "Close"; after "Close", the row "Revoking…" stays | taps "Try again", or "Close" and leaves | the `revoking` record is the queue, retried at app start, on opening the list and on "Try again" | D2w | 7.4; `revoke.test.ts` (new: offline, restart resumes) |
| D3 | delegated-access mockup 09 (revoked), without the told line | "Revoked. Its next request will be refused.", "Work it already started is not guaranteed to stop.", "Done" | taps "Done" | the host's next status check returns `revoked`; the grantee gets `403` `{"error":"revoked"}`, including on the next request of an operation it had under way (a folder read file by file); a request the host already served stays served; a later request from the same grantee for a new capability is refused (A1r) | end | 7.2, 7.3; lab: next request refused, audit event in the fixture VTA's log; revoke during an in-flight action: the fixture grantee reads a folder file by file, the revoke lands after the first file, and the next file is refused `revoked` while the first stays read (§8.2) |
| D3m | delegated-access mockup 09 (revoked), without the told line, first line changed (drawn as [36-revoked-within-a-minute](./web_space_subtask/mockups/36-revoked-within-a-minute.svg)) | "Revoked. Its next request will be refused within a minute.", "Work it already started is not guaranteed to stop.", "Done" | taps "Done" | §3.6's fallback: the host has no per-request check; the VTA posts the revocation to the host, or the host pulls the list within 60 seconds | end | 7.2, 7.3; `revoke.test.ts` (new: the host-reported check mode picks this line); lab against the reference host (7.5) |
| D3o | delegated-access mockup 27 (already revoked), with "<grantee>" | "Already revoked", "Access for "<grantee>" was already revoked, for example from your other phone. Nothing more to do.", "Done" | taps "Done" | the VTA answered `alreadyRevoked`: the capability was revoked before, on the person's other linked phone; nothing changes at the VTA; Keyring re-lists and the row is gone | B1 | 7.9; `revoke.test.ts` (new: `alreadyRevoked` shows D3o and drops the row; a queued retry answered `alreadyRevoked` ends as done); lab: two linked devices (§8.2) |
| D4 | delegated-access mockup 10 (incomplete), with each remaining entry named (drawn as [37-revoke-incomplete](./web_space_subtask/mockups/37-revoke-incomplete.svg)); the row reads "Revoke incomplete" | "Revoke incomplete", "These still have access:", one row per remaining entry as its row reads ("<sub-agent>, through <grantee>"), "Work it already started is not guaranteed to stop.", "Try again", "Close" | taps "Try again", or "Close" | repeats the revoke and the re-list (in 7.4's fallback, revokes each listed derived capability) | D2w | 7.4; `revoke.test.ts` (new: a live sub-agent capability yields `incomplete`, never `revoked`) |

A web space capability has no revocation notice (§1.5 principle 2), so the told / not-told line of the delegated-access outcome is not shown.

**Alternate states:** empty none, because a revoke starts from one grant · error D2e · waiting D2w, and D3m for a host without the per-request check · expired none, because an expired capability is no longer listed and cannot be opened · cancel D1c · permission denied none, because revoking asks no permission · second device D3o, the grant revoked first on the person's other linked phone

#### Flow E: The web space host is not answering

**Who:** the person.
**Entry:** "Who can read it" (B0), when `pws/host/status` returns `unreachable`.
**Preconditions:** 7.3 shipped.
**Stories:** US-11

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| E1 | [05 host unreachable](./web_space_subtask/mockups/05-host-unreachable.svg) | "Your web space host is not answering.", "No one can open your files until it is back. Your VTA still decides who may.", the rows below, "Try again" | taps "Try again" | re-reads `pws/host/status` | E1w | 7.3; `WhoCanReadIt.test.tsx` (new: host-down state) |
| E1w | E1, re-reading | the existing spinner on "Try again" | waits | — | B1 or E1 | 7.3; `WhoCanReadIt.test.tsx` (new) |

While the host is down, grantees get `503` from it or cannot reach it; nothing is served (fail closed, §3.6).

**Alternate states:** empty none, because the section keeps its rows under the error · error E1 · waiting E1w · expired none, because the state lasts only while the host is down · cancel back, which changes nothing · permission denied none, because no permission is asked

#### Flow F: Export and import a web space

**Who:** the person.
**Entry:** the My Agent tab, row "Your web space", then "Export" or "Import" (§6.6).
**Preconditions:** 7.7 shipped; the VTA can serve a one-use link (or the chunked fallback of §3.7).
**Stories:** US-20, US-21, US-22, US-23, US-29

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| F1 | [06 your web space](./web_space_subtask/mockups/06-your-web-space.svg) | "Your web space"; "Host" / "<host URL>"; "Files" with "<folder>/" and "<file>" rows; "Export"; "Import" | taps "Export", or a folder | — | F2 or F1o | 7.7; `personal-space/__tests__/YourWebSpace.test.tsx` (new) |
| F1o | a folder opened (drawn as [40-folder-opened](./web_space_subtask/mockups/40-folder-opened.svg)) | the folder's name as the title; its names listed as "Files" lists them | taps a name, or goes back | lists the folder with `pws/files/list`; back returns to the level above | F1 | 7.7; `YourWebSpace.test.tsx` (new: a folder opens to its names, back returns) |
| F1n | [06 your web space](./web_space_subtask/mockups/06-your-web-space.svg), empty | "Your web space is empty."; "Import" ("Export" is hidden on an empty space) | taps "Import", or goes back | — | F5 or end | 7.7; `YourWebSpace.test.tsx` (new) |
| F2 | [07 export](./web_space_subtask/mockups/07-export.svg) | "Export your web space", "Your VTA asks your host for a copy of every file. You get a link that works once, for one hour.", "Export" | taps "Export" | sends `pws/export/request` | F2w | 7.7; `personal-space/__tests__/export.test.tsx` (new) |
| F2w | [07 export](./web_space_subtask/mockups/07-export.svg), working | "Your VTA is making your export…" | waits | the VTA reads the space under a one-use capability and serves the archive at a link on its own endpoint | F3 or F2e | 7.7; `export.test.tsx` (new) |
| F3 | [08 export ready](./web_space_subtask/mockups/08-export-ready.svg) | "Your export is ready.", "Open link", "Copy link" | taps "Open link" to download the export, or "Copy link" to import it elsewhere | "Open link": the browser fetches the archive and its signature (`export.sig.json`, §3.7) from the VTA, never from the host, which uses the link; "Copy link": no fetch | end or F3c | 7.7; fixture host to fixture host (§8.2) |
| F3c | [08 export ready](./web_space_subtask/mockups/08-export-ready.svg), copied (drawn as [42-link-copied](./web_space_subtask/mockups/42-link-copied.svg)) | the line "Link copied. It works once, for one hour." under "Your export is ready.", not a passing notice | goes back, then "Import" on "Your web space" | puts the link on the clipboard, marked sensitive where the OS allows (§6.6); fetches nothing, so the link stays unused | F1 or F5 | 7.7; `export.test.tsx` (new: "Copy link" makes no request to the VTA's link, spy on fetch and the port) |
| F3x | the browser, link used or older than an hour (drawn as [01-export-link-used-or-expired](./web_space_subtask/web/01-export-link-used-or-expired.svg)) | "This link was already used or has expired. Export again." | starts a new export | the VTA refuses the link | F2 | 7.7; acceptance "works once and not after an hour" |
| F2e | [09 export error](./web_space_subtask/mockups/09-export-error.svg) | "Your host could not make the export. Nothing was shared.", "Export" | taps "Export" | — | F2w | 7.7; `export.test.tsx` (new) |
| F5 | [10 import](./web_space_subtask/mockups/10-import.svg) | "Import a web space", "Your VTA copies an export into an empty space at the host you name. Grants are not copied.", "Export address" / "<export URL>", "Host address" / "<host URL>", "Import" | enters both (pasting a copied export link, F3c) and taps "Import" | sends `pws/import/request`; the VTA fetches the archive and its signature, checks them (§3.7) and writes the archive with a one-use write capability; "Importing…" while it does | F6, F5u, F5x or F5e | 7.7; `export.test.tsx` (new); byte-identical import in the lab |
| F5u | [18 unsigned import](./web_space_subtask/mockups/18-import-unsigned.svg) | "This export was not made by your VTA, so it cannot be checked.", "Import it only if you know where it came from.", "Don't import" (the primary action), "Import anyway" | taps "Don't import", or "Import anyway" | the VTA found no `export.sig.json` and wrote nothing; "Import anyway" sends `pws/import/request` again with `acceptUnsigned: true`, and the VTA checks the host's attestations when present; "Don't import" sends nothing | F5, F6 or F5e | 7.7; `export.test.tsx` (new: unsigned writes nothing until "Import anyway"; "Don't import" is the primary action and sends nothing; a present but wrong signature goes to F5e, never F5u); lab: an archive made with the host's own tools |
| F5x | [20 link used](./web_space_subtask/mockups/20-import-link-used.svg) | "Import a web space"; "This link was already used or has expired. Export again."; "Export again" | taps "Export again", or goes back | the VTA answered `linkUsedOrExpired`: the export address is one of its own export links, already fetched once or older than an hour (§3.7); nothing was written | F2 or F5 | 7.7; `export.test.tsx` (new: `linkUsedOrExpired` shows F5x, and "Export again" opens F2); fixture host to fixture host: export, open the link, then import from it |
| F6 | [10 import](./web_space_subtask/mockups/10-import.svg), done (drawn as [44-imported](./web_space_subtask/mockups/44-imported.svg)) | "Your files are in the new space. Your old space and its grants are unchanged."; "Done" | taps "Done", back to "Your web space" | no grant moves, the old space is not changed or retired, and the person's `#pws` pointer still names the old host (§3.7, §1.2); "Who can read it" lists the old space's grants until they are revoked or expire | end | 7.7; acceptance "the old space and its grants are unchanged" |
| F5e | [10 import](./web_space_subtask/mockups/10-import.svg), error | "That space is not empty. Choose an empty one.", "The new host refused the import. Nothing was changed." or "The export could not be checked. Nothing was changed." | changes the host, or goes back | nothing written | F5 | 7.7; `export.test.tsx` (new) |

**Alternate states:** empty F1n · error F2e, F5e, F5x for a used or expired export link, and F5u for an unsigned export · waiting F2w, and "Importing…" on F5 · expired F3x, F5x · cancel back from F2 or F5, and "Don't import" on F5u, which send nothing · permission denied none, because no OS permission is asked (the link opens in the browser)

#### Flow H: Web space events in Activity

**Who:** the person.
**Entry:** the My Agent tab, row "Activity", or "Activity" in a web space grant's details (agent_access_subtask §6.6).
**Preconditions:** agent_access_subtask step 7.8 and this plan's 7.8 shipped; the VTA writes the events of this plan's §3.4 step 6 (or the fixture VTA handler does, in the lab).
**Stories:** US-17, US-18

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| H1 | Activity, loading (not drawn) | the existing spinner | waits | the `pws` adapter reads the VTA audit log's web space events beside the context events | H2, H2n or H1e | 7.8; `personal-space/__tests__/activity.test.ts` (new) |
| H1e | Activity, not loaded (delegated-access Flow E, frame E1e) | "Activity could not be loaded.", "Try again" | taps "Try again" | reads again | H1 | 7.8 (agent_access_subtask 7.8) |
| H2 | [16 activity with web space](./web_space_subtask/mockups/16-activity-web-space.svg) | "Activity"; "You let <grantee> open <folder>" with "For: <purpose>" and the time; "<sub-agent>, through <grantee>, can open <folder>"; "You revoked <grantee>"; a context row "<client> read <category>"; "File opens are not listed." | reads, scrolls, goes back | no path below the granted folder or file, and no file content, in any row or log line | end | 7.8; `activity.test.ts` (new: fixture audit log; the sub-agent row under its parent; no path below the grant, asserted) |
| H2n | delegated-access mockup 12 (activity empty) | "Nothing has been read yet." | goes back | no context or web space events | end | 7.8; `activity.test.ts` (new: empty log) |
| H2u | [16 activity with web space](./web_space_subtask/mockups/16-activity-web-space.svg) without the web space rows | the context rows only | reads, goes back | the VTA writes no web space events and the fixture handler is absent (7.8 fallback) | end | 7.8; `activity.test.ts` (new: no `pws` events) |

**Alternate states:** empty H2n · error H1e · waiting H1 · expired none, because an ended grant's events stay listed · cancel back, which changes nothing · permission denied none, because no permission is asked; H2u when the events are not served

### 6.2 Approve a request (web space)

The approve screen of `agent_access_subtask.md` §6.2, with these rows for a `pws` request:

- Title: "Approve a request". Rows: "Who is asking" / "<grantee>"; "What for" / "<purpose>" (the request's purpose text, §3.4 step 1); "What it can open" / "<folder>" or "<file>"; "What it can do" / "Read" or "Read and change"; "For how long" / "For <n> hours" or "For <n> days". Under the rows, the line "Answer by <time>", from the request's expiry, as on the delegated-access plan's approve screens.
- Notice: "Your VTA gives this access and can end it. Your web space host checks with your VTA every time." Under §3.6's fallback (a host without the per-request check) it reads "Your VTA gives this access and can end it. Your web space host checks with your VTA within a minute."
- Actions: primary "Approve" (phone lock), secondary "Decline". Sending, declined and expired: as in that plan's §6.2, with "<grantee>" for "<client>".
- Not confirmed within 30 seconds (§3.4 step 2): A1's rows; error "We couldn't confirm your answer." with body "Tap "Check again" to see whether your VTA has it."; one action, "Check again", which reads "Checking…" and is disabled while Keyring reads the request's state from the VTA, and sends no answer before that read. The same copy as the delegated-access plan's not-confirmed state.
- Answered on the other phone (§3.4 step 2; step 7.9): the same title and the rows "Who is asking" and "What it can open"; heading "Answered on your other phone." with body "Nothing more to do here."; one action, "Done", which sends nothing; no "Approve" or "Decline". The same copy as the delegated-access plan's frame A3o. Approved: "Approved." with "<grantee> can open <folder> until <time>." for a read grant, or "<grantee> can open <folder> and change it until <time>." when `act` has `write`.
- Refused, a grantee revoked earlier (§3.3, "Revocation records"): the same title and the rows "Who is asking", "What for" and "What it can open"; error "You revoked <grantee> earlier, so your VTA will not give it access again." with body "Nothing was shared."; one action, "Done" (no phone lock; it clears the request). No "Approve".

### 6.3 Who can read it

- Entry: on the "Your agent" home of the My Agent tab, the rows after "Requests" in this order: "Who can read it", "Activity", "Safety settings", "Your web space".
- Title: "Who can read it". Sections: "Your context" (agent_access_subtask §6.3), "Your web space".
- Rows: context, "<client>" / "Reads <categories> until <time>"; web space, "<grantee>" / "Opens <folder> until <time>", or "Opens and changes <folder> until <time>" for a grant whose `act` has `write`; a sub-agent's, indented under its parent, "<sub-agent>, through <grantee>" / "Opens <folder> until <time>". A sub-agent's row has no "Revoke" of its own and opens its grantee's details; revoking the grantee ends it too (the sweep). When two rows have the same name, each also reads "Approved <time>". A grant of a type this app version does not know is not shown, and the list ends with the line "One grant is not shown. Update Keyring to see it." ("<n> grants are not shown." for more).
- Row states: "Revoking…", "Revoke incomplete".
- Empty sections: "No tool can read your context." (agent_access_subtask §6.3) and "No one can open your web space." With no web space set up (`pws/host/status` answers `none`, this plan's §3.4 step 5), the web space section reads "You have no web space yet." in its place.
- Two grantees on the same folder are two rows, one each; revoking one leaves the other's row.
- Loading: the existing spinner, on opening the screen, on returning to it and on pull to refresh. Not loaded: "Your VTA could not be reached. Nothing is shown until it answers." with "Try again" (the delegated-access plan's frame D0e). No main action; a row opens its details (§6.4).

### 6.4 A web space grant's details

- Title: the grantee's name. Rows: "What it can open" / "<folder>" or "<file>"; "What it can do" / "Read" or "Read and change"; "Until" / "<time>"; "Passed on to" / "<sub-agent>", one per sub-agent, absent when there is none.
- Action: "Revoke", which opens the revoke sheet and outcomes of `agent_access_subtask.md` §6.5, without the told / not-told line, because a web space capability has no revocation notice. For a web space grant the sheet reads 'Revoke "<grantee>"?' with "Its next request will be refused. Work it already started is not guaranteed to stop." and "Revoke"; it promises no notice to the grantee. If the VTA cannot be reached, the open sheet shows 'We couldn't reach your VTA, so "<grantee>" can still open <folder>.' with "Try again" (primary) and "Close"; "Close" leaves the row "Revoking…", retried as this plan's §3.4 step 4 says. "Revoke incomplete" lists "Try again" and "Close", and names each remaining entry as its row reads ("<sub-agent>, through <grantee>"). While the revoke is on its way the sheet reads "Revoking…" (the row too) until the re-list confirms the sweep. A capability already revoked on the person's other linked phone (step 7.9) reads heading "Already revoked" with body "Access for "<grantee>" was already revoked, for example from your other phone. Nothing more to do." and "Done", as the delegated-access plan's frame D2o. "Revoke" is the app's critical (destructive) button style. Row "Activity" (step 7.8, this plan's §6.8) opens Activity filtered to this grant.

### 6.5 Host not answering

On the "Your web space" section: error "Your web space host is not answering." with body "No one can open your files until it is back. Your VTA still decides who may." Action: "Try again" (re-reads `pws/host/status`, with the existing spinner). The rows stay below the error.

### 6.6 Your web space, export and import

- Entry: a row "Your web space" in the My Agent tab. Title "Your web space"; row "Host" / "<host URL>"; section "Files" with the names at the top of the space as the VTA reads them (`pws/files/list`, §3.6), a folder opening to its names: the folder's name as the title, its names listed as "Files" lists them, and back returns to the level above. Empty: "Your web space is empty.", with "Import" only ("Export" is hidden on an empty space; with the First Person capabilities plan's step 7.3, "Add a file" sits above "Import"). Actions: "Export", "Import".
- Export: title "Export your web space"; body "Your VTA asks your host for a copy of every file. You get a link that works once, for one hour."; action "Export". Working: "Your VTA is making your export…". Done: "Your export is ready." with actions "Open link" and "Copy link"; after "Copy link", the line "Link copied. It works once, for one hour." under "Your export is ready.", not a passing notice (the link on the clipboard, marked sensitive where the OS allows; no "Share", §3.7). Error: "Your host could not make the export. Nothing was shared." The VTA answers a used or old link with "This link was already used or has expired. Export again."
- Import: title "Import a web space"; body "Your VTA copies an export into an empty space at the host you name. Grants are not copied."; fields "Export address" and "Host address"; action "Import", reading "Importing…" while it works. Unsigned (§3.7): a sheet with "This export was not made by your VTA, so it cannot be checked." and body "Import it only if you know where it came from.", actions "Don't import" (primary) and "Import anyway" (secondary). A used or expired export link (§3.7): error "This link was already used or has expired. Export again." with action "Export again", which opens the export screen. Done: "Your files are in the new space. Your old space and its grants are unchanged." with "Done", back to "Your web space". Errors: "That space is not empty. Choose an empty one.", "The new host refused the import. Nothing was changed." and, when the archive's signature or digest does not match (§3.7), "The export could not be checked. Nothing was changed."

### 6.7 Copy to a group room

**Not in this plan.** Unscheduled; nothing scheduled depends on it.

Row action "Copy to a group room"; picker title "Choose a group room", empty "You are not a member of a group room you can write to."; confirm body "A copy goes to <room>. Members of the group can read it. The file stays in your web space."; actions "Copy to room" (reading "Copying…" while it works) and "Cancel". Done: "Copied to <room>." with "Done". Error: "The room did not take the copy. Nothing was posted." with "Try again" and "Cancel". This copy assumes the recommended answer to the open decision (§5) and changes if the decision goes the other way.

### 6.8 Web space events in Activity

- In the Activity view of agent_access_subtask §6.6, beside its context rows: "You let <grantee> open <folder>" (or "… open <folder> and change it" when `act` has `write`) with "For: <purpose>" and the time; a sub-agent's row under its parent, "<sub-agent>, through <grantee>, can open <folder>"; "You revoked <grantee>".
- One line at the end of the web space rows: "File opens are not listed." Empty, not loaded and the check line: as in that plan's §6.6.
- Revoke outcome when the host has no per-request check (§3.6 fallback): "Revoked. Its next request will be refused within a minute." in place of "Revoked. Its next request will be refused."

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase. Agree the contract between them first. Where the logic or a backend is not ready, use a simple stand-in, where practical and not onerous, and say so on screen; don't spend time on elaborate stand-ins. Order the steps so that a person can try each flow, as far as it is built, as early as possible. Each step states what a person can newly see or do when it merges, or "nothing visible" with the reason.

**How it is applied here.** The contract is 7.2's small first PR (the capability task messages and the fixture schema): 7.3's and 7.7's screens start from it while 7.2 builds the port, the fixture host and the fixture VTA handler. The one stand-in is that fixture handler and fixture host, standing in for the VTA tasks that do not exist upstream yet (VTI-Q59). They are needed for the tests anyway; their names say they are test ones (the fixture grantee "Test tool", a fixture host URL with "test" in it), so a person trying a flow can tell. No other stand-in is built. It is replaced when the port is re-pointed at the VTA's own tasks.

The plan drives straight to completion, with no intermediate releases. There is one release gate at the end (this plan's §8.5); before it, each flow is tried as it becomes usable, on an emulator, a simulator or a real device, and nothing waits for a tryout. The accepted trade-off is that there is no guaranteed releasable stopping point before the gate, and the feature stays off (§9) until it passes.

The named journeys, each a lab run with the fixture VTA handler and fixture host on emulator and simulator: **"PWS journey"** (fixture grantee: request, approve, open, revoke, the refusal, with a second fixture grantee on the same folder that keeps access), **"PWS reference-host journey"** (7.5: the same with a narrowed sub-agent, against the reference host of §1.3) and **"PWS export journey"** (export, import into a fresh fixture host, the check passing).

| Lane | Owner | Steps |
|---|---|---|
| Keyring app | Keyring app team | 7.3, 7.4, 7.7, 7.8, 7.9 |
| VTA handler and host fixtures | Keyring app team | 7.2 |
| Test | Test lane | 7.5 |
| Grant layer (agent_access_subtask) | Keyring app team | agent_access_subtask steps 7.1, 7.3, 7.4, 7.8, 7.19 and 7.23, which this plan's 7.3, 7.8 and 7.9 build on; 7.1 here is a stub |
| VTI upstream and the PWS draft's editors | VTI team; the PWS draft's editors (asks only, §10) | none |

<!-- plan-graph:diagram pws: generated by scripts/plans/graph/plan-graph.ts write; do not edit -->
```mermaid
flowchart LR
    pws_7_2["7.2 VTA capability calls against a fixture host, 3 PRs"]
    pws_7_3["7.3 Web space grants on the shared grant screen, 2 PRs"]
    access_7_3["access plan 7.3"]
    access_7_19["access plan 7.19"]
    access_7_4["access plan 7.4"]
    pws_7_7["7.7 Signed export and import of a space, 3 PRs"]
    pws_7_4["7.4 Sub-agent narrowing shown, and the revoke sweep, 2 PRs"]
    pws_7_8["7.8 Web space events in Activity"]
    access_7_8["access plan 7.8"]
    pws_7_9["7.9 Two linked phones: answered and revoked on the other phone"]
    access_7_23["access plan 7.23"]
    pws_7_5["7.5 The journey against the reference host, 2 PRs"]
    pws_7_2 -. contract .-> pws_7_3
    access_7_3 --> pws_7_3
    access_7_19 --> pws_7_3
    access_7_4 --> pws_7_3
    pws_7_2 -. contract .-> pws_7_7
    pws_7_2 --> pws_7_4
    pws_7_3 --> pws_7_4
    pws_7_3 --> pws_7_8
    access_7_8 -. contract .-> pws_7_8
    pws_7_3 --> pws_7_9
    access_7_23 --> pws_7_9
    pws_7_3 --> pws_7_5
    linkStyle 1,6 stroke-width:4px
```

Longest chain of PRs in which each can start only after the one before (6 PRs, thick above; counted in PRs, not effort): access plan 7.1 → access plan 7.3 → 7.3 approve → 7.3 list → 7.4 rows → 7.4 sweep.
<!-- /plan-graph:diagram -->

7.3 uses the access plan's grant screen (agent_access_subtask step 7.19), approve sheet (its step 7.3) and revoke sheet with its outcome frames (its step 7.4, which Flow D's D1 to D4 reuse), so it cannot start before them; this plan's 7.2 runs beside them. 7.7 needs only 7.2 and can be built, and tried, beside 7.3 and before the access steps land. 7.5's journey sweeps a sub-agent, so it runs after 7.4; it comes last because the reference host is outside our control and its fit to this plan's §3.6 is assumed (AS-3, AS-9). Step 7.1 is built by the delegated-access plan and builds nothing here.

**Can start after** is what must be done to start a step, and it is authoritative: "contract" means only that step's small contract PR (a type, a message or a fixture schema), and "merges after" gives the rest of the merge order. The graph is checked against this column.

**This plan and the CAMP plan's steps.** This plan serves the CAMP plan's personal storage: a person approving and revoking another party's access to a folder of their own web space on our stack, a second grantee on the same folder revoked on its own, sub-agents, Activity and export. It does not claim the CAMP plan's data room (step 5, the rooms plan's) or encryption against the host (this plan's §1.2.1). A joint run with other implementers is outside this plan. `agent_access_subtask` §7.0 maps the other steps.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 8 | 7.1 | none (moved to agent_access_subtask step 7.19) | none |
| 2 of 8 | 7.2 | feat/personal-web-space | none |
| 3 of 8 | 7.3 | PR 2 | PR 2 contract; agent_access_subtask steps 7.3, 7.4 and 7.19 merged; merges after PR 2 |
| 4 of 8 | 7.7 | PR 2 | PR 2 contract; merges after PR 2 |
| 5 of 8 | 7.4 | PR 3 | PR 2, PR 3 |
| 6 of 8 | 7.8 | PR 3 | PR 3; agent_access_subtask step 7.8 contract; merges after agent_access_subtask step 7.8 merged |
| 7 of 8 | 7.9 | PR 3 | PR 3; agent_access_subtask step 7.23 merged |
| 8 of 8 | 7.5 | PR 5 | PR 3; merges after PR 5 |

**Phases.** Each is a slice a person can try, opened as its stacked PRs when it is finished, while the next is built.

| Phase | Steps | A person can then try |
|---|---|---|
| 1. Share a folder and take it back | 7.2, 7.3 | Flows A, B, D and E: approve or decline a request, see it beside context readers, revoke it, with a second grantee keeping access; the revoked-earlier, not-confirmed and host-down states |
| 2. Take your space with you (can run beside phase 1) | 7.7 | Flow F: the file list, export, import into another host |
| 3. Every party and every revoke, in view | 7.4, 7.8, 7.9, 7.5 | Flows C and H and frames A1o and D3o: sub-agent rows and the sweep, Activity, two linked phones; the reference-host run |

**Steps built as more than one PR.** Each keeps its step id and its one stack row; its PRs merge in this order.

| Step | PRs |
|---|---|
| 7.2 | the port and adapter; the fixture host; the fixture VTA handler and lab run |
| 7.3 | the approve rows and states; the list rows, details, revoke and host-down state |
| 7.4 | the sub-agent rows; the revoke sweep |
| 7.5 | the mapping to the reference host and its conformance run; the journey |
| 7.7 | the file list; export; import with its checks |

**Step ids are stable.** Other documents refer to these steps by id. A step that splits keeps its id with a letter (7.3a, 7.3b); a step that is dropped keeps its id with "(dropped)" in its heading; a step that moves to another plan keeps its id here as a stub; ids are never reused or renumbered.

| Step | Title | Lane |
|---|---|---|
| 7.1 | Generic grant record (moved to agent_access_subtask step 7.19) | none (stub) |
| 7.2 | VTA capability calls against a fixture host | VTA handler and host fixtures |
| 7.3 | Web space grants on the shared grant screen | Keyring app |
| 7.4 | Sub-agent narrowing shown, and the revoke sweep | Keyring app |
| 7.5 | The journey against the reference host | Test |
| 7.7 | Signed export and import of a space | Keyring app |
| 7.8 | Web space events in Activity | Keyring app |
| 7.9 | Two linked phones: answered and revoked on the other phone | Keyring app |

### 7.1 Generic grant record (moved to agent_access_subtask step 7.19)

**Owner:** Keyring app team (in `agent_access_subtask.md`)

**Visible:** nothing visible, because nothing is built under this id in this plan.

Moved to the delegated-access plan. The generic grant record, the `hcp` adapter, `useGrants()`, `GrantRow` and the one "Who can read it" screen are built by agent_access_subtask step 7.19, with the acceptance written there. This id is kept so that references resolve; nothing is built under it in this plan, and its PR row is empty.

### 7.2 VTA capability calls against a fixture host

**Owner:** Keyring app team

**Visible:** nothing visible in Keyring, because this step is the port, the fixture host and the fixture VTA handler behind the screens of 7.3; in the lab, the fixture grantee can read a file under an approved capability and is refused after a revoke.

The `pws` adapter and `personal-space/port.ts` (request list, approve, decline, list, revoke, host status) over Trust Tasks to the VTA, with the fixture VTA handler and the fixture host of §3.6. Acceptance: jest with a fake port for each call and its errors; the fixture host's `node --test` suite covers every row of the §3.6 table, including path traversal (`/a/../b`) refused as `out-of-scope` and a status it cannot obtain refused with `503`; in the lab, a fixture grantee reads a file under an approved capability and, after revoke, its next request gets `403` `revoked` (within 60 seconds in §3.6's fallback mode) and the fixture VTA's audit log holds the approval event with its `purpose` and the revocation event; revoke during an in-flight action: the fixture grantee reads a folder file by file, the revoke lands after the first file, the next file is refused `revoked` and the first stays read; revocation records (§3.3): after a revoke, the fixture VTA handler keeps a record for the grantee's DID scoped to the web space, answers that DID's next `pws/capabilities/request` with `subjectRevoked` and lists it marked so, refuses an approve of it with `subjectRevoked`, still accepts a request from a new DID, and still lets the same DID's context grants work (AS-5); the port maps `subjectRevoked` (in the code or in `details.reason`, as the VTA's pinned tasks send it) to one result type; answers and the request state (§3.4 step 2): the fixture VTA handler serves `pws/requests/get` with `state`, `answeredBy` and `refusal`, answers a second approve or decline of a request no longer pending with `notPending` and the same fields, and issues no second capability for it (an approve repeated after a lost confirmation issues exactly one); two linked devices, each with its own DID, approve on one and see `answeredBy` set to the first's DID on the other; a revoke of a capability already revoked is answered `alreadyRevoked` and changes nothing; no message from the grantee or the host reaches Keyring (every call in the run is a Trust Task to the VTA). Depends on VTI-Q59; the revocation-record behaviour follows VTA main (§1.3), not the lab's pinned VTA 0.100.0, and its scoping depends on VTI-Q71.

**Fallback:** the fixture VTA handler implements the draft task names of §3.6 in the lab; the flows are tried and demonstrated there, and the port is re-pointed when VTI-Q59 is answered.

### 7.3 Web space grants on the shared grant screen

**Owner:** Keyring app team

**Visible:** a person can approve or decline a request to open a folder, see the grant in "Who can read it" beside context readers, open its details and revoke it, and see the revoked-earlier, not-confirmed and host-down states, in the lab against the fixture handler and host.

§3.5, §6.2 to §6.5, Flows A, B, D and E of §6.1: the approve rows for a `pws` request, the refused state for a grantee revoked earlier (A1r), the "Who can read it" screen with both sections, the no-web-space line (B1z), the not-confirmed state and its check (A1e, A1k), the VTA not reached (B0e), a grant's details, revoke through the shared outcome copy without the told line, and the host-down state. Acceptance: A1r shows no "Approve" for a request marked `subjectRevoked` and appears too when an approve is answered `subjectRevoked`, issuing nothing; "You have no web space yet." shows when the host status is `none`; after 30 seconds with no confirmation the approve screen shows A1e ("We couldn't confirm your answer.", "Check "Who can read it" before trying again.", "Check again"), and "Check again" sends no answer before `pws/requests/get` has answered, then shows A1, A2, A1d, A1x or A1r for the state read (A1o from 7.9), or A1e again when the VTA is not reached; a request no longer pending shows the frame for its state and sends nothing; a revoke answered `alreadyRevoked` shows the revoked outcome and drops the row; "Who can read it" re-lists on opening, on return and on pull to refresh, and shows B0e with no rows when the VTA is not reached; the revoke sheet reads "Revoking…" until the re-list confirms; two grantees on the same folder are two rows, and revoking one leaves the other's; screen tests for each row (including "What for" with the request's purpose, and both approved lines, read and read-and-change), empty section, row state, the details with and without "Passed on to", and the host-down state with "Try again" re-reading the status; a dismissed phone lock sends nothing; the sending, approved and declined states use the delegated-access copy with the grantee's name; an expired request sends nothing (spy on the port); the three locale files carry every key; accessibility labels read "label, value".

### 7.4 Sub-agent narrowing shown, and the revoke sweep

**Owner:** Keyring app team

**Visible:** a sub-agent's narrower share shows under its parent and in "Passed on to", and a revoke that leaves one reads "Revoke incomplete".

§3.3 narrowing and §3.4 step 4, Flows C and D of §6.1. Acceptance: with a fake VTA listing, a sub-agent row appears under its parent and in the parent's "Passed on to"; revoking the parent with a sub-agent capability still listed live yields `incomplete` naming it, never `revoked`; "Try again" re-sweeps; restart resumes `revoking`; in the lab, the fixture VTA refuses a sub-agent request wider than its parent in each axis (path, action, expiry). Depends on VTI-Q55.

**Fallback:** if the VTA does not end derived capabilities with their parent, Keyring revokes each listed capability whose `par` chain reaches the parent, then re-lists, and reports `incomplete` for any that remain.

### 7.5 The journey against the reference host

**Owner:** Test lane

**Visible:** nothing visible, because this is a run against the reference host and its conformance suite; it adds no screen (the "within a minute" outcome it expects is built in 7.3).

Run the PWS journey, with a sub-agent and a second grantee on the same folder, against the PWS draft's reference host, `interop-alliance/web-spaces-server` at `bdf48c80e5fc` (§1.3), through the mapping of §3.3 and §3.6, and run the draft's conformance suite, `interop-alliance/pws-conformance-suite` at `e1c3972c1810` (v0.40.1, its `pws-conformance` command against the host's URL), against the host as deployed. Acceptance: both grantees open the folder; revoking the first refuses its next request (within a minute under §3.6's fallback, frame D3m) while the second still opens it; the sub-agent is swept with its parent; three passes in a row recorded in a dated companion with the host's commit, the conformance suite's commit and result, the VTA version and logs. Depends on VTI-Q64 for the per-request status check at the host (AS-9); meanwhile the VTA posts each revocation to the reference host's `POST /space/{space_id}/zcaps/revocations/{revocation_id}`, the run expects the "within a minute" outcome (frame D3m) and the lab check waits up to 60 seconds.

**Fallback:** if the reference host cannot be run or cannot be mapped (§3.3's zCap fallback), run against our fixture host deployed on a separate machine from the VTA, and record the run as a fixture run, not as interoperability.

### 7.7 Signed export and import of a space

**Owner:** Keyring app team

**Visible:** a person can open "Your web space" and see the names of their folders and files, export the space through a one-use link, and import it into another host.

§3.7 and §6.6, Flow F of §6.1, with `pws/files/list` for the "Your web space" screen and its file rows. Acceptance: the screen lists the space's names from the VTA and its empty line; an export error and each import error show their copy; import takes an export address and a host address (AS-15); an archive with no signature file shows F5u and writes nothing until "Import anyway", while a present but wrong signature is refused (F5e) and never offered as unsigned; export from one fixture host and import into a fresh one yields byte-identical files (hashes compared); the export carries `export.sig.json` and import checks it; a changed byte or a wrong signer is refused with "The export could not be checked. Nothing was changed." and nothing written; an archive made with the host's own tooling imports, after F5u, as unsigned; the export link is on the VTA's endpoint, works once and not after an hour; "Copy link" makes no request to the link, and an import from the copied link succeeds; an import from a link already used or older than an hour shows F5x and writes nothing, and "Export again" opens F2; F5u's primary action is "Don't import"; no grant is copied to the new space, and after the import the old space, its grants and the `#pws` pointer are unchanged (F6). Depends on VTI-Q59 (`pws/files/list`, `pws/export/request`, `pws/import/request` and the one-use link, AS-10).

**Fallback:** the fixture VTA handler serves those tasks in the lab; without the one-use link, AS-10's chunked read; without import by address, AS-15's chunked import.

### 7.8 Web space events in Activity

**Owner:** Keyring app team

**Visible:** web space approvals, sub-agent shares and revokes show in Activity, with "File opens are not listed."

This plan's §3.4 step 6, §6.8 and Flow H of this plan's §6.1: the `pws` adapter supplies web space approvals and revokes from the VTA audit log to the Activity view of agent_access_subtask §6.6 (its step 7.8), filtered per grantee and per grant like context grants. Acceptance: jest with a fixture VTA audit log shows "You let <grantee> open <folder>" with "For: <purpose>" and "You revoked <grantee>" rows beside context rows; a sub-agent's capability shows under its parent (lineage); individual file opens are not shown, and the view says so once ("File opens are not listed."); no path below the granted Collection or file and no file content appears in any row or log line (asserted). Depends on VTI-Q59 for the VTA's audit events.

**Fallback:** with the fixture VTA handler, the events come from its audit log in the lab; without either, the web space rows are absent and the view is the context-only Activity of the delegated-access plan.

### 7.9 Two linked phones: answered and revoked on the other phone

**Owner:** Keyring app team

**Visible:** a request answered on the other linked phone reads "Answered on your other phone.", and revoking a grant already revoked there reads "Already revoked".

§3.4 steps 2 and 4 ("Two linked phones", `alreadyRevoked`), frames A1o and D3o of §6.1, the "Answered on your other phone." and "Already revoked" copy of §6.2 and §6.4, beside the delegated-access plan's step 7.23, whose frames A3o and D2o (mockups 26 and 27) this plan's copy follows. Builds on 7.2 (`pws/requests/get` with `answeredBy`, and the `notPending` and `alreadyRevoked` answers) and 7.3. Acceptance, jest: a request whose `answeredBy` is another DID than this phone's shows A1o with no "Approve" or "Decline", found on the pending list's refresh, on an answer answered `notPending` and through A1k, and sends nothing; a request this phone answered shows that answer's frame, never A1o; a revoke answered `alreadyRevoked` shows D3o and drops the row; the three locale files carry every key. Lab: two devices linked to one VTA on the fixture VTA handler: a request approved on the first shows A1o on the second; a grant revoked on the first is gone from the second's "Who can read it" after a refresh, and a revoke from the second's open sheet shows D3o. Depends on VTI-Q59 (the request state and the no-op answers), as 7.2.

**Fallback:** with VTI-Q59 unanswered, the fixture VTA handler serves the request state and the no-op answers in the lab; until 7.9 ships, 7.3's behaviour stands: a request no longer pending shows the frame for its state, and an already revoked grant the revoked outcome (§3.4).

## 8. Testing

### 8.1 Unit (jest, `packages/core`)

`cd packages/core && yarn jest src/modules/grants src/modules/personal-space src/modules/connected-agents`. Negative cases: expired request, unknown grant type, refused approve, a request or approve answered `subjectRevoked` (A1r), host status `none` (B1z), an answer not confirmed in 30 seconds and the state read before any re-send (A1e, A1k), a request answered on another device (A1o, `notPending`), a revoke answered `alreadyRevoked` (D3o), the VTA not reached on the list (B0e), revoke with remaining sub-agents, offline revoke, host unreachable, an unsigned import (F5u), a wrongly signed one (F5e) and an export link already used or expired (F5x). CI: Code Quality.

### 8.2 Fixture host and lab

`node --test e2e/pws-fixture-host` for the host contract. Lab: the lab stack (VTA, mediator and VTC) with the fixture VTA handler, the fixture host and the fixture grantee, on emulator and simulator: approve, open, revoke and the refusal, revoke during an in-flight action (7.2), a revoked grantee asking again (A1r, 7.2), two linked devices on one VTA (a request answered on one shows A1o on the other; a grant revoked on one drops off the other's list and reads "Already revoked" if revoked there, US-28), the sub-agent sweep, export and import (with "Copy link" leaving the link usable, and a used link refused, F5x). The revocation-record cases run against the fixture VTA handler only: the lab's pinned VTA 0.100.0 keeps no records (§1.3). By hand; results in a dated companion.

### 8.3 What simulators do not show

Nothing in this plan needs hardware: no attestation, push or BLE. The phone lock before "Approve" is proven by the existing approve tests.

### 8.4 Requested testing requirements

The CAMP plan's shared tests name edge cases. Each maps to a test here, to the delegated-access plan, or is not claimed:

| CAMP edge case | Where it is tested |
|---|---|
| Timeout (a request no one answers) | frame A1x; `approveRows.test.tsx` (expired sends nothing) |
| Revoke during an action | the grantee's next request in an operation under way is refused (frame D3; 7.2's lab case: a folder read file by file, revoked after the first file); a request the host already served is not undone, and work already started is not guaranteed to stop |
| Reconnect after revoke (a revoked grantee asks again) | frame A1r; `approveRows.test.tsx` and 7.2's fixture VTA case (`subjectRevoked`); a new DID is a new request |
| A second grantee on the same folder | frame B1, `WhoCanReadIt.test.tsx` and the PWS journey; proved against the reference host in 7.5's journey: revoking one leaves the other able to open the folder |
| Stopping sub-agents | the sweep of 7.4 (Flow D, frame D4): sub-agent capabilities are refused at their next request; stopping the sub-agent itself is not claimed |
| Lost connection | frames A1e and A1k (the answer's state is read from the VTA before anything is sent again), D2e and E1; `approveRows.test.tsx` (timeout, then the read), `revoke.test.ts` (offline, restart resumes) |
| Authorize, revoke and reconstruct | the PWS reference-host journey (§7.0); reconstruct is the Activity view from the VTA audit log (7.8, Flow H) |

### 8.5 Human checkpoints and UAT

Where people review and test this plan, under the regime in [`docs/TESTING.md`](../../TESTING.md), "The regime, and where people review and test". Agents review every PR; these are the points a person adds.

**Plan sign-off.** Before 7.2 is built, the stories of §1.1, the flows of §6.1 and the mockups are read by the maintainers and, where possible, one reader from outside the team, recorded in a dated companion.

**Security-boundary PRs, read by a person.** 7.9 (that a request answered on the other phone, or a grant revoked there, sends nothing from this one); 7.2 (the capability calls, the fixture VTA handler's issue and revoke, and revocation records), 7.3 (what approve, decline and revoke send, the phone lock, and that nothing is sent again after a lost confirmation before the request's state is read), 7.4 (a sub-agent never wider than its parent, and the sweep), 7.7 (the export's signature and the import's check). The grant layer these build on is read under agent_access_subtask §8.6. Findings go to agent_access_subtask 7.18.

**Tryouts, non-blocking.** Each time a flow becomes usable (§7.0's phases: share and revoke after 7.3; export and import after 7.7; sub-agents after 7.4; Activity after 7.8; two linked phones after 7.9), a maintainer or tester tries it on an emulator, a simulator or a real device. No step waits for a tryout, and what it finds goes into ordinary fix PRs. Per-PR and nightly checks run throughout.

**The release gate, once, at the end.** The exit demonstration and the UAT below, the person review of every product area, and the "fix before release" bar of [`docs/TESTING.md`](../../TESTING.md). Real devices are required only here.

**Exit demonstration, on real devices.** Nothing in this plan needs hardware (§8.3), but the finished flows are shown by a maintainer on one iOS and one Android phone and recorded in a dated companion:

- **Share and take back:** a fixture grantee asks for a folder; the person reads the five rows and approves after the phone lock (Flow A, A1, A1p; US-1, US-2); "Who can read it" shows both sections (Flow B, B1; US-5); a second grantee is approved on the same folder, the first is revoked, its next request is refused at the host and the second still opens the folder (Flow D, D1 to D3; US-8, US-13); the revoked grantee asks again and is refused (A1r; US-12); the host is stopped and the screen says so (Flow E, E1; US-11).
- **Sub-agents, Activity and two phones:** against the reference host (7.5): a grantee passes a narrower share to a sub-agent, shown under it (Flow C, C2, C3; US-14); revoking the parent sweeps the sub-agent (D4; US-15) and the outcome reads "… refused within a minute." (D3m; US-19); Activity shows the approvals and revokes (Flow H, H2; US-17); with both phones linked to the person's VTA, a request answered on one reads "Answered on your other phone." on the other, and a grant revoked on one is gone from the other's list after a refresh (A1o, B1, D3o; US-28).
- **Export and import:** the space is exported, its link copied (F3c), and imported from that link into a fresh fixture host with the check passing; the same link then reads F5x (Flow F, F1 to F6; US-20, US-21, US-29).

**UAT.** At the release gate, testers run the rows below; its findings go to agent_access_subtask 7.17 (use) or 7.18 (security). One row per live story of this plan's §1.1, from its Acceptance cell. No story involves hardware attestation, push or the closed-app alert, so every row runs on any device.

| Story id | Check | Device(s) |
|---|---|---|
| US-1 | The approve screen shows "Who is asking", "What for", "What it can open", "What it can do" and "For how long", with "Approve" and "Decline" | Any device |
| US-2 | Cancelling the phone lock sends nothing and leaves the request on screen | Any device with a phone lock set |
| US-3 | Declining, or letting the request expire, shows "Declined." or "This request has expired." with "Nothing was shared." | Any device |
| US-4 | With the connection lost after "Approve": "We couldn't confirm your answer." with "Tap "Check again" to see whether your VTA has it." and "Check again"; with the connection back, "Check again" shows "Approved." when the approval landed, or the approve screen again when it did not, and sends nothing before | Any device |
| US-5 | "Who can read it" shows a "Your context" section and a "Your web space" section with a row per grantee | Any device |
| US-6 | On first open: "No tool can read your context." and "No one can open your web space." | Any device |
| US-7 | With no web space: "You have no web space yet." and no host error | Any device |
| US-8 | After revoke: "Revoked. Its next request will be refused." and "Work it already started is not guaranteed to stop." | Any device |
| US-9 | A grantee reading a folder file by file is refused at its next file after the revoke; a file already served stays served | Any device, lab |
| US-11 | With the host stopped: "Your web space host is not answering." above the rows, with "Try again" | Any device |
| US-12 | A revoked grantee asking again shows "You revoked <grantee> earlier, so your VTA will not give it access again." with only "Done" | Any device |
| US-13 | Two rows for one folder; after revoking one, the other's row stays and it still opens the folder | Any device |
| US-27 | A grant of a type the app does not know is skipped and the other rows show (fixture) | Any device |
| US-10 | A revoke made offline reads "Revoking…" and completes after the app restarts online | Any device |
| US-14 | A sub-agent shows as "<sub-agent>, through <grantee>" under its parent, and in "Passed on to" | Any device |
| US-15 | Revoking a parent with a sub-agent left shows "Revoke incomplete" naming it, never "Revoked." | Any device |
| US-16 | The VTA issues a narrower share to a sub-agent and refuses one wider in path, action or expiry | Any device, lab |
| US-17 | Activity shows "You let <grantee> open <folder>" with "For: <purpose>", "You revoked <grantee>", and "File opens are not listed." | Any device |
| US-18 | An empty Activity reads "Nothing has been read yet."; an unloadable one "Activity could not be loaded." with "Try again" | Any device |
| US-19 | Against the reference host the revoked grantee is refused, and the outcome reads "… refused within a minute." | Any device, reference host |
| US-28 | A request approved on one phone reads "Answered on your other phone." on the other; a grant revoked on one is gone from the other's "Who can read it" after a refresh, and revoking it there first reads "Already revoked" | Any two devices linked to one VTA |
| US-20 | "Your export is ready." with "Open link" and "Copy link"; the link used once, or an hour later, answers "This link was already used or has expired. Export again." | Any device |
| US-21 | An import into a fresh host gives the same files and reads "Your files are in the new space. Your old space and its grants are unchanged."; a changed export shows "The export could not be checked. Nothing was changed." | Any device |
| US-22 | An unsigned archive shows "This export was not made by your VTA, so it cannot be checked." with "Don't import" as the primary action; nothing is written before "Import anyway" | Any device |
| US-23 | An empty space reads "Your web space is empty." with "Import" | Any device |
| US-29 | "Copy link", then an import from the pasted link, succeeds; a second import from the same link reads "This link was already used or has expired. Export again.", and "Export again" opens the export screen | Any device |

**Joint runs.** The web space against the reference host (7.5): the PWS draft's reference host and its conformance suite, at the commits of §1.3, with the draft's editors invited to repeat the run; recorded in a dated companion naming both commits. The CAMP walk with other implementers is outside this plan (§7.0) and recorded in `camp-keyring-plan.md`'s companion.

**Upstream check.** Weekly while this plan is built, a maintainer reads upstream `main` of the PWS draft, the reference host, the conformance suite and the VTA for changes touching §3.6 or the asks of §10, and records any in a dated companion with the commit and the date read.

### 8.6 Work types, review areas and test marks

Each step's work type and review area are in [`web_space_subtask.graph.json`](./web_space_subtask.graph.json), which also gives the start order ([`../CLAUDE.md`](../CLAUDE.md), "Building in parallel"; the layers are [`../../TESTING.md`](../../TESTING.md), "Layered testing for parallel agent builds"). Review areas: web space and Activity. No story is marked `device` or `judgement` (this plan's §8.3). Every other story is proved on an emulator by a scenario written from its Acceptance sentence; a step is done when those pass. The security-boundary reads and the release gate above apply as well. A step is done when its scenarios pass **and** its own acceptance in this plan's §7 does, including its lab and reference-host runs: the scenarios add to that acceptance and replace none of it.

## 9. Security, privacy, migration and rollout

- **Exposure:** the host sees the files and who opened them; the VTA sees grants, paths and status checks; Keyring sees grants, paths and host status, never file contents. No file content is logged anywhere in Keyring.
- **Threats:** a capability copied to another party (refused: the host requires a request signature by `sub`); path traversal (refused: normalised path checked against scope); a revoked capability replayed (refused at the status check); a sub-agent capability wider than its parent (refused by the VTA, VTI-ACL-073); a host that ignores the status check or leaks files (not prevented: the host is trusted with the files, a non-claim in §1.2, and the person chooses the host).
- **Migration:** none for stored data; `HcpConnection` is mapped on read (agent_access_subtask §3.3). Older app versions ignore web space requests (they do not list them).
- **Rollout:** over the air, behind a remote setting, default off, the same setting as `agent_access_subtask.md` step 7.1; it is turned on only after the release gate passes.

## 10. Upstream asks and blocked on whom

Each id is registered in [`../../VTI_UPSTREAM_FINDINGS.md`](../../VTI_UPSTREAM_FINDINGS.md) under this plan's feature. None has been asked upstream; when asked, the VTI asks go to Glenn, who maintains the VTA and the VTC, and VTI-Q64 goes to the PWS draft's editors.

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Could the VTA issue, list, revoke and status-check a capability for an outside web space host, with a convention for where a person's host is named? (Here this includes reading a request's state with who answered it, `pws/requests/get`, and answering a repeated answer or revoke as a no-op, §3.4.) | VTI-Q59 | 7.2; also 7.8 (the audit events) and 7.7 (`pws/files/list`, the export link and import) | the fixture VTA handler on the draft task names (§3.6) |
| Does revoking an entry end the entries derived from it, or must the caller sweep? | VTI-Q55 | 7.4 | Keyring revokes each listed derived capability and reports "incomplete" |
| Will the VTA serve the online lift of a revocation record (`acl/lift-revocation`), and may the person's management client call it? (shared with the delegated-access plan; VTI-Q70 is folded into it) | VTI-Q66 | informs 7.3 (frame A1r offers no lift); a lift from Keyring is not claimed (§3.3) | a revoked grantee stays refused (A1r); the person may approve it under a new DID |
| When the VTA revokes a capability entry it issued for an outside host, what is the record's revoked scope: the web space's context, or `all` because the entry names no context (VTI-ACL-084)? | VTI-Q71 | 7.2 (the scoping the fixture handler mirrors) | the fixture handler scopes the record to the web space (AS-5); if the VTA answers `all`, AS-5's fallback: any later access control entry for that DID is refused, not its HCP grant requests |
| To the PWS draft's editors (not to VTI): could the draft let a host check a capability's status with its issuer on every request, or pull a revocation list from it at most every 60 seconds? | VTI-Q64 | 7.5 (the reference host run) | the VTA posts revocations to the host's revocation endpoint, or the host pulls the list; the revoke outcome reads "within a minute" (frame D3m) |

The reference host for 7.5 is outside our control; its fallback is in 7.5. Nothing else blocks this plan. Every backend function this plan relies on, with its owner, when it is needed and its fallback, is in camp-keyring-plan §10.1; the fixture VTA handler is a lab fixture of ours, not a change to the VTA.

## 11. Open questions

1. Copy or reference for a draft moved into a room: not in this plan; the open decision is in the Appendix.
2. Should a web space capability ever be issued without a request, from the person's side ("share this folder with a contact")? Recommendation: not in this plan; it needs a contact picker and a delivery path, and request-first covers tools and agents. Owner: Keyring maintainers.

**Planning gate:** not yet passed (camp-keyring-plan §8.5, S8). Question 2 builds on its recommendation: **Assumption:** no capability is issued without a request. Fallback: a capability issued without a request would be a step of its own.

## 12. Reviews

| Rev | Companion |
|---|---|
| 5 | [`2026-12-24-al.md`](./2026-12-24-al.md), the parent plan's: brought over from tessero-keyring; the product name is "Keyring", the mockups are redrawn in this repository's theme |
| 4 | [`2026-12-22-al.md`](./web_space_subtask/2026-12-22-al.md): Alberto's answers of 2026-12-22 (board D33): the web space revoke sheet's words, requests waiting under "Requests", the list's write and hidden-grant lines, "Try again" and "Close" on the offline and incomplete revokes, one used-link sentence, the opened folder, "Done" after import, "Export" hidden on an empty space, and the frames that had words but no drawing |
| 3 | [`2026-12-22-bam.md`](./web_space_subtask/2026-12-22-bam.md): straight to completion with no intermediate releases, one release gate, non-blocking tryouts, screens and logic in parallel, and copying a draft into a group room moved out of the plan |
| 2 | [`2026-12-16-bam.md`](./web_space_subtask/2026-12-16-bam.md): the implementation graph, work types, review areas, test marks and the planning gate |
| 1 | [`2026-12-15-bam.md`](./web_space_subtask/2026-12-15-bam.md): the precision check (with the VTA and VTC mediation check and the upstream reads) and the flow walkthroughs; the fit to the W3C CCG PWS draft; the grant layer moved to the delegated-access plan; a revoked grantee stays refused; the human checkpoints and UAT; copying a draft into a group room (step 7.6, now in the Appendix); an unconfirmed answer checked before anything is sent again; two linked phones (7.9); the export link kept usable for import and import's limits stated; revocation records' reach; the sheet rows |

The **Decisions made** register credits the Keyring maintainers and dates each decision by the review that adopted it (§12); the person and the day are in that review's companion and its commit.

## Appendix — Not in this plan

Unscheduled: in no step list, stack table, graph, phase, release gate or UAT run, and nothing scheduled depends on it. Kept in full so that it can be scheduled later. Ids, frame ids and screen numbers are kept.

### Copy a draft into a group room

The design is in §3.8 and the screens and copy in §6.7 (screens 11 to 15). The rejected alternatives are §5 items 6 and 8.

**Personas:** Space owner, as in §1.1 · Group member: a member of a group room the space owner copies a draft into

| Story id | Persona | Story | Acceptance | Flow, step, test |
|---|---|---|---|---|
| US-24 | Space owner | As a space owner, I want to copy a draft from my web space into a group room I write to, so that my group can work on it under the room's rules | "Copy to a group room", a room picker, "A copy goes to <room>…", then "Copied to <room>." | Flow G (G1, G2, G3); step 7.6, `copyToRoom.test.tsx`; lab room on the lab VTC |
| US-25 | Group member | As a group member, I want to read a copied draft in the room without being given access to the owner's web space, so that the room's membership is all I need | A second member reads the copy, byte for byte; no member holds a web space capability | Flow G (G3); step 7.6, lab acceptance (second member, capability list unchanged) |
| US-26 | Space owner | As a space owner, I want to be told when there is no room I can write to, or the room refused the copy, so that I know nothing was posted | "You are not a member of a group room you can write to." or "The room did not take the copy. Nothing was posted." with "Try again"; "Cancel" sends nothing | Flow G (G1n, G2e, G2c); step 7.6, `copyToRoom.test.tsx` |

#### Flow G: Copy a draft into a group room

**Who:** the person, a member with write access of a group room hosted by a community's VTC.
**Entry:** "Your web space" (F1), a file row, "Copy to a group room".
**Preconditions:** the open decision (§5) taken as recommended; the rooms plan's write phase shipped; step 7.6 shipped. Otherwise the action is hidden.
**Stories:** US-24, US-25, US-26

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| G1 | [11 room picker](./web_space_subtask/mockups/11-room-picker.svg) | "Choose a group room", "<room>" rows | taps a room | lists only rooms with write access whose host is a community's VTC (§3.8) | G2 | step 7.6; `personal-space/__tests__/copyToRoom.test.tsx` (new) |
| G1n | [12 picker empty](./web_space_subtask/mockups/12-room-picker-empty.svg) | "You are not a member of a group room you can write to." | goes back | — | end | step 7.6; `copyToRoom.test.tsx` (new) |
| G2 | [13 confirm](./web_space_subtask/mockups/13-copy-confirm.svg) | "A copy goes to <room>. Members of the group can read it. The file stays in your web space.", "Copy to room", "Cancel" | taps "Copy to room" | sends `pws/copy/request` to the VTA; "Copying…" while the VTA reads the file under a one-use capability and writes it through `rooms/keys/act` to the room's VTC | G3 or G2e | step 7.6; `copyToRoom.test.tsx` (new); lab room on the lab VTC |
| G2c | [11 room picker](./web_space_subtask/mockups/11-room-picker.svg) | the picker again | taps "Cancel" | nothing sent | G1 | step 7.6; `copyToRoom.test.tsx` (new) |
| G3 | [14 copied](./web_space_subtask/mockups/14-copy-done.svg) | "Copied to <room>.", "Done" | taps "Done" | a second member can read it; no capability is issued to any member | end | step 7.6; lab acceptance (step 7.6) |
| G2e | [15 copy error](./web_space_subtask/mockups/15-copy-error.svg) | "The room did not take the copy. Nothing was posted.", "Try again", "Cancel" | taps "Try again" or "Cancel" | — | G2 or G1 | step 7.6; `copyToRoom.test.tsx` (new) |

**Alternate states:** empty G1n · error G2e · waiting "Copying…" on G2 · expired none, because the one-use capability is issued and used inside the VTA in one step; a failure there is G2e · cancel G2c · permission denied G2e, shown too when membership or write access ended since the picker opened

### Step 7.6 — Copy a draft into a group room

**Builds on:** step 7.3 and step 7.7 (the "Your web space" file rows), and the rooms plan's write phase. It would merge after both.

**Owner:** Keyring app team

**Source:** ours. The CAMP plan's step 5 (the data room) is the rooms plan's, and its agreement on how a room record points to a stored file is a pointer convention for the VTI team and the HCP editor; neither it nor the capabilities sheet asks Keyring to copy a file from the web space into a room (the sheet's rows 80 and 81 add a whole personal data room to a personal group, which no plan meets yet). Not in this plan; the first candidate to schedule if the CAMP plan's partners want the web space and the room joined in step 5.

§3.8, the "Copy to a group room" action on a file row of §6.6 (the rows themselves are step 7.7's), §6.7, Flow G of §6.1, on the recommended answer to the open decision (AS-14). Builds: the row action; the picker (rooms the person is a member of, with write access, whose host is a community's VTC, read from the rooms module); the confirm sheet; the `pws/copy/request` port call (draft, VTI-Q59) and its result mapping; the fixture VTA handler's copy (read under a one-use capability, write through `rooms/keys/act` to the lab VTC); the three locale files. Acceptance, jest (`personal-space/__tests__/copyToRoom.test.tsx`, new): the picker lists only rooms with write access hosted by a community's VTC, and a room on a standalone room host is not listed; the empty line when there is none; "Cancel" on the confirm sheet sends nothing (spy on the port); "Copying…" while the call is pending; a refused write, and a write refused because membership or write access ended since the picker opened, show G2e with "Try again" and "Cancel"; "Try again" sends once more; with the rooms write phase absent, the action is hidden; every key is in the three locale files; accessibility labels read "label, value". Lab: a file copied into an `attributed` room hosted by the lab VTC is read by a second member, byte for byte (its SHA-256 equals the pointer's); the file remains in the web space; no capability is issued to any room member (the VTA's capability list is unchanged); the VTA's audit log holds the copy event. Depends on VTI-Q59 (`pws/copy/request`) and on the rooms plan's write phase (AS-11).

**Fallback:** with VTI-Q59 unanswered, the fixture VTA handler serves `pws/copy/request` in the lab; with the rooms write phase absent, the action is hidden; if the open decision goes the other way, AS-14's fallback applies.

**Tests and checks**

- Unit and lab: step 7.6's own acceptance above (`personal-space/__tests__/copyToRoom.test.tsx`, and a lab room on the lab VTC).
- Journey: the PWS export journey plus a file copied into a lab room and read there by a second member.
- Demonstration: a draft is copied into a lab group room and read there by a second member on another phone (Flow G, G1 to G3; US-24, US-25).
- Security-boundary read, by a person: the one-use capability behind a copy, and the room write.

| Story id | Check | Device(s) |
|---|---|---|
| US-24 | "Copy to a group room", a room, "A copy goes to <room>…", then "Copied to <room>." | Any device |
| US-25 | A second member reads the copy in the room, with no web space access of their own | Any two devices |
| US-26 | With no room to write to, or a refused copy, the matching line shows; "Cancel" sends nothing | Any device |

**Upstream ask.** Part of VTI-Q59: the task `pws/copy/request/0.1` (draft).

| Ask | Id | Would block | Fallback meanwhile |
|---|---|---|---|
| The VTA reading a file under a one-use capability and writing it into a group room for the person (`pws/copy/request`) | VTI-Q59 | step 7.6 | the fixture VTA handler on the draft task name (§3.6) |

**Assumptions**

| Id | Assumption | Where | Reason | Fallback | Investigated or assumed |
|---|---|---|---|---|---|
| AS-11 | Member write in a VTC-hosted room is the rooms plan's supported path | §3.8 | the rooms plan scopes its write phase to community-hosted rooms | the action is hidden | investigated: the rooms plan read at the baseline |
| AS-14 | The open decision goes as recommended: copy, not reference | §3.8, §5 item 6 | the room's rules then govern the copy | step 7.6 posts a reference; each opener asks under Flow A | assumed: the maintainers' decision |

**Open decision**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| Moving a draft into a group room: copy the file, or post a reference to it in the web space? | Copy: the room's own access rules then govern it, and no room member needs a web space capability (§5) | Keyring maintainers | step 7.6 is planned on the recommended answer (AS-14); the other answer changes step 7.6's send and its confirm copy |

**What it would change in scheduled screens and code**

- §1 scope: the plan would add copying a draft into a group room beside export and import.
- §1.2: a person could pick a file in "Your web space" to copy into a room they are already a member of; still no group sharing from a web space.
- §1.5, principle 1: a group room is reached only through the VTA to the room's VTC.
- §3.1: a community's VTC hosts the group room a draft is copied into; only the person's VTA reaches it, through the rooms member path, and Keyring sends it nothing for a copy.
- §3.6: the VTA would also serve `pws/copy/request/0.1`.
- §3.9: one more extension point:

| # | Point | Contract | Terminates at | Initiates | Default when nothing is connected | On/off for the person | Stub test |
|---|---|---|---|---|---|---|---|
| 3.9.4 | Copy a draft into a group room | §3.8: `pws/copy/request` to the VTA, then the rooms member write path (`rooms/keys/act`) to the room's host | VTA, then the community's VTC that hosts the room | person, through the VTA | the action is hidden | the action | a lab room hosted by the lab VTC |

- §6.6: a file row in "Your web space" (step 7.7's screen) would offer "Copy to a group room" (§6.7).
