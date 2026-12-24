# Delegated agent access — approvals, the grant screen, safety settings, activity and revocation over HCP

**Status:** Draft. Not yet reviewed; the precision check and the flow walkthroughs are recorded in [`agent_access_subtask/2026-12-15-bam.md`](./agent_access_subtask/2026-12-15-bam.md), and later changes in the other companions (this plan's §12).
<!-- plan-format: steps -->
**Roadmap epic:** none yet.
**Scope:** A person approves, limits, watches and revokes what an AI agent may read and ask for through their own VTA, using Keyring as the VTA's management interface, with every rule enforced by the VTA over HCP, proven end to end with our own demo client. This plan also owns the grant layer every grant type shares: the grant record, the one "Who can read it" screen, the approve sheet and the revoke outcomes.
**Companions:** [`agent_access_subtask/`](./agent_access_subtask/) — review index in §12
**Parent / related:** parent [`camp-keyring-plan.md`](../camp-keyring-plan.md) (the CAMP deliverable plan; this is one of its two subtask plans), [`agent-connect-plan.md`](../agent-connect-plan.md) (pairing, the HCP increments this plan builds on, and the revoke in agent-connect-plan §3.9), [`web_space_subtask.md`](./web_space_subtask.md) (the second grant type on this plan's grant layer; it depends on this plan, never the reverse), [`openvtc-rooms-plan.md`](../openvtc-rooms-plan.md) (group rooms), [`openvtc-integration-plan.md`](../openvtc-integration-plan.md) (Trust Tasks, the VTA client)

## Overview
<!-- plan-part: human -->

> **Human part: for people deciding and reviewing.** What this is, what a person
> sees, how we'll know it works, and what is needed from whom. It adds nothing: the
> numbered precision part below is authoritative, and if the two disagree, the
> precision part wins and this part is the bug.

A person's AI tool asks to read some of their saved context, for a stated purpose and a stated time. Keyring shows who is asking, what for, what it can read and for how long, and the person taps "Approve" or "Decline". Later they can set "Safety settings" once for every tool, open "Activity" to see what each tool read and when, and revoke a tool: its next request is refused and the tool is sent a notice, which it may not receive. Keyring holds the key that manages the person's VTA (the server that keeps their keys, memory and grants); the VTA does the enforcing (§1.1, §3.1, §6).

**Who this is for** (§1.6)

- Person: someone whose AI tools ask for their saved context through their own VTA, managed with Keyring; they want to share only what they mean to and end it when they choose.
- Tool operator: whoever runs an AI tool or agent host that asks the person's VTA for context; they want a clear yes or no and to follow the person's settings.
- Stories: 33, including the bad days (expiry, a lost connection, a second phone, a revoked agent coming back).

**Context.** Together with [`web_space_subtask.md`](./web_space_subtask.md), this plan is the Keyring part of the CAMP plan (Context, Agents, Models, Protections: an open, interoperable stack in which people control their own context and the agents that act for them), for a 90-day demonstration related to the Pro-Human AI effort. This plan owns the shared grant layer (the grant record, the one "Who can read it" screen, the approve sheet and the revoke outcomes); the web space plan adds its own grant type to it and depends on this plan only. Other extensions, for example other agent hosts, enforcement extensions or other collaborators, can be added later through the plan's extension points and the four extension contracts X-1 to X-4 (this plan's §1.1, §3.9). Where this plan differs from the CAMP plan, and how each difference could be addressed, is listed in this plan's §1.2.1.

```mermaid
flowchart LR
    page["Demo assistant page: asks to read context"] --> approve["Approve a request: who, what for, what, how long"]
    approve -->|Approve| reads["The page reads, under the grant"]
    approve -->|Decline or expired| none["Nothing was shared"]
    reads --> activity["Activity: what it read, when, for what"]
    settings["Safety settings: Save"] --> reads
    activity --> revoke["Revoke"]
    revoke --> refused["Revoked. Its next request will be refused. Work it already started is not guaranteed to stop."]
    revoke -->|a sub-agent entry remains| incomplete["Revoke incomplete. Try again"]
```
The person's path, in the plan's copy: a request, the decision, what the tool then does, and the two revoke outcomes. (§3.2, §3.5, §6)

![Screens 1–98: 1. Approve a request; 2. Approve a request: sending the answer; 3. Approve a request: approved; 4. Approve a request: declined; 5. Approve a request: expired; 6. Approve a request: the answer could not be confirmed; 7. Safety settings; 8. Safety settings: not saved; 9. Revoke: done; 10. Revoke incomplete; 11. Activity; 12. Activity: empty; 13. Activity: the log check failed; 14. Guided start: first page; 15. Keys on your VTA (not in this plan); 16. Approve a request: an action; 17. Approve a request: approved, a client's first approval; 18. Choose simple limits; 19. Who can read it; 20. Who can read it: empty; 21. Approve a request: read and add notes (not in this plan); 22. What tools added (not in this plan); 23. What tools added: the note changed meanwhile (not in this plan); 24. Connect an agent: refused, revoked before; 25. What tools added: a tool reached its limit (not in this plan); 26. Approve a request: answered on the other phone; 27. Revoke: already revoked; 28. Who can read it: revoke from the list; 29. Approve a request: asks to add notes, not approvable; 30. "Which VTA?"; 31. "Which VTA?": sending; 32. "Which VTA?": sent, waiting for the request; 33. "Which VTA?": not sent; 34. "Which VTA?": the code has expired; 35. Agent settings: your VTA's address (agent_access_subtask §6.1, frame A2 (fallback)); 36. Approve a request: checking; 37. Approve a request: an action with no recipient stated; 38. Approve a request: an action approved; 39. Your agent: a waiting request under Requests, then the new rows; 40. Requests: a tool's request and a web space request, oldest first; 41. Safety settings: loading; 42. Safety settings: not loaded; 43. Safety settings: saving; 44. Safety settings with "Start from an example"; 45. Safety settings: the picker for "Share"; 46. Safety settings: the picker for "Never give my context to"; 47. Safety settings: the VTA serves only some; 48. Choose simple limits: saving; 49. Choose simple limits: not saved; 50. Who can read it: loading; 51. Who can read it: not loaded; 52. Who can read it: two tools with one name, and a sub-agent; 53. A grant's details with "Activity" and "Revoke"; 54. The revoke sheet; 55. The revoke sheet: revoking; 56. The revoke sheet: the VTA not reached; 57. The revoke sheet: refused; 58. Revoked: the tool was not told; 59. Revoked: telling the tool; 60. The revoke sheet: already ended; 61. Activity: loading; 62. Activity: not loaded; 63. Activity: the VTA offers no log check; 64. Activity: an action approved, then revoked, with no read; 65. Activity: opened from a grant's details; 66. Sign-in: confirm; 67. Sign-in: the number; 68. Sign-in: review; 69. Sign-in: done; 70. Sign-in: not a member; 71. Sign-in: not signed in, scan a new code; 72. Sign-in: not signed in, unreachable or declined; 73. "Lost a phone?"; 74. "Lost a phone?": changing the keys; 75. "Lost a phone?": the agent not reached; 76. "Lost a phone?": the agent is too old; 77. "Lost a phone?": done; 78. "Lost a phone?" on the only linked phone; 79. Guided start: scan the demo page's code; 80. Guided start: the practice revoke; 81. The closed-app alert on the lock screen; 82. Approve a request: a term Keyring refuses; 83. Your agent with "Keys on your VTA" and "What tools added" (agent_access_subtask Appendix, frame M0) (not in this plan); 84. A write grant's details with "What it added" (agent_access_subtask Appendix, frame D0d) (not in this plan); 85. Keys on your VTA: loading (agent_access_subtask Appendix, frame I1) (not in this plan); 86. Keys on your VTA: empty (agent_access_subtask Appendix, frame I2n) (not in this plan); 87. Keys on your VTA: not loaded (agent_access_subtask Appendix, frame I1e) (not in this plan); 88. Approve a request: a write grant approved (agent_access_subtask Appendix, frame K0s) (not in this plan); 89. What tools added: loading (agent_access_subtask Appendix, frame K1) (not in this plan); 90. What tools added: not loaded (agent_access_subtask Appendix, frame K1e) (not in this plan); 91. What tools added: empty (agent_access_subtask Appendix, frame K2n) (not in this plan); 92. What tools added: the sheet of a note only you can see (agent_access_subtask Appendix, frame K2h) (not in this plan); 93. What tools added: sending (agent_access_subtask Appendix, frame K3w) (not in this plan); 94. What tools added: after an answer (agent_access_subtask Appendix, frame K3c, K3r, K4s) (not in this plan); 95. What tools added: the note is gone (agent_access_subtask Appendix, frame K3g) (not in this plan); 96. What tools added: the answer not confirmed (agent_access_subtask Appendix, frame K3e) (not in this plan); 97. "Add to my profile?" (agent_access_subtask Appendix, frame K4) (not in this plan); 98. "Add to my profile?": not saved (agent_access_subtask Appendix, frame K4e) (not in this plan)](./agent_access_subtask/mockups/sheet.png)

The screens: approving and its outcomes (waiting, approved, declined, expired, not confirmed), safety settings and their save error, the two revoke outcomes, the activity view empty and with a failed check, and the guided start (1 to 14); then the action approval, the first-approval limits and the one grant screen (16 to 20); then a revoked agent refused on reconnect (24), a second linked phone's two states and revoking from the list (26 to 28); and a request that asks to add notes, which can only be declined (29). Screens 30 to 82 draw every further state of each story, in the words Alberto decided on 2026-12-22 (the companion [`2026-12-22-al.md`](./agent_access_subtask/2026-12-22-al.md) lists each with its frame); the web pages are the demo page's. Screens 15, 21 to 23, 25 and 83 to 98 (the key view, a write approval and the review of a tool's notes) are not in this plan. (this plan's §6)
Sources (SVG, generated from [`mockups.ts`](./agent_access_subtask/mockups/mockups.ts)):
[1 Approve a request](./agent_access_subtask/mockups/01-approve-request.svg) ·
[2 sending the answer](./agent_access_subtask/mockups/02-approve-sending.svg) ·
[3 approved](./agent_access_subtask/mockups/03-approve-approved.svg) ·
[4 declined](./agent_access_subtask/mockups/04-approve-declined.svg) ·
[5 expired](./agent_access_subtask/mockups/05-approve-expired.svg) ·
[6 the answer could not be confirmed](./agent_access_subtask/mockups/06-approve-not-sent.svg) ·
[7 Safety settings](./agent_access_subtask/mockups/07-safety-settings.svg) ·
[8 not saved](./agent_access_subtask/mockups/08-safety-settings-error.svg) ·
[9 done](./agent_access_subtask/mockups/09-revoke-done.svg) ·
[10 Revoke incomplete](./agent_access_subtask/mockups/10-revoke-incomplete.svg) ·
[11 Activity](./agent_access_subtask/mockups/11-activity.svg) ·
[12 empty](./agent_access_subtask/mockups/12-activity-empty.svg) ·
[13 the log check failed](./agent_access_subtask/mockups/13-activity-check-failed.svg) ·
[14 first page](./agent_access_subtask/mockups/14-guided-start.svg) ·
[15 Keys on your VTA](./agent_access_subtask/mockups/15-key-view.svg) (not in this plan) ·
[16 an action](./agent_access_subtask/mockups/16-approve-action.svg) ·
[17 approved, a client's first approval](./agent_access_subtask/mockups/17-approved-set-limits.svg) ·
[18 Choose simple limits](./agent_access_subtask/mockups/18-choose-limits.svg) ·
[19 Who can read it](./agent_access_subtask/mockups/19-who-can-read-it.svg) ·
[20 empty](./agent_access_subtask/mockups/20-who-can-read-it-empty.svg) ·
[21 read and add notes](./agent_access_subtask/mockups/21-approve-write.svg) (not in this plan) ·
[22 What tools added](./agent_access_subtask/mockups/22-what-tools-added.svg) (not in this plan) ·
[23 the note changed meanwhile](./agent_access_subtask/mockups/23-what-tools-added-conflict.svg) (not in this plan) ·
[24 refused, revoked before](./agent_access_subtask/mockups/24-reconnect-refused.svg) ·
[25 a tool reached its limit](./agent_access_subtask/mockups/25-what-tools-added-limit.svg) (not in this plan) ·
[26 answered on the other phone](./agent_access_subtask/mockups/26-answered-elsewhere.svg) ·
[27 already revoked](./agent_access_subtask/mockups/27-already-revoked.svg) ·
[28 revoke from the list](./agent_access_subtask/mockups/28-who-can-read-it-revoke.svg) ·
[29 asks to add notes, not approvable](./agent_access_subtask/mockups/29-approve-write-refused.svg) ·
[30 "Which VTA?"](./agent_access_subtask/mockups/30-which-vta.svg) ·
[31 sending](./agent_access_subtask/mockups/31-sending-address.svg) ·
[32 sent, waiting for the request](./agent_access_subtask/mockups/32-address-sent.svg) ·
[33 not sent](./agent_access_subtask/mockups/33-address-not-sent.svg) ·
[34 the code has expired](./agent_access_subtask/mockups/34-code-expired.svg) ·
[35 your VTA's address (agent_access_subtask §6.1, frame A2 (fal](./agent_access_subtask/mockups/35-vta-address.svg) ·
[36 checking](./agent_access_subtask/mockups/36-checking.svg) ·
[37 an action with no recipient stated](./agent_access_subtask/mockups/37-no-recipient.svg) ·
[38 an action approved](./agent_access_subtask/mockups/38-action-approved.svg) ·
[39 a waiting request under Requests, then the new rows](./agent_access_subtask/mockups/39-your-agent.svg) ·
[40 a tool's request and a web space request, oldest first](./agent_access_subtask/mockups/40-requests.svg) ·
[41 loading](./agent_access_subtask/mockups/41-settings-loading.svg) ·
[42 not loaded](./agent_access_subtask/mockups/42-settings-not-loaded.svg) ·
[43 saving](./agent_access_subtask/mockups/43-settings-saving.svg) ·
[44 Safety settings with "Start from an example"](./agent_access_subtask/mockups/44-start-from-example.svg) ·
[45 the picker for "Share"](./agent_access_subtask/mockups/45-share-picker.svg) ·
[46 the picker for "Never give my context to"](./agent_access_subtask/mockups/46-never-give-picker.svg) ·
[47 the VTA serves only some](./agent_access_subtask/mockups/47-settings-not-offered.svg) ·
[48 saving](./agent_access_subtask/mockups/48-limits-saving.svg) ·
[49 not saved](./agent_access_subtask/mockups/49-limits-not-saved.svg) ·
[50 loading](./agent_access_subtask/mockups/50-who-loading.svg) ·
[51 not loaded](./agent_access_subtask/mockups/51-who-not-loaded.svg) ·
[52 two tools with one name, and a sub-agent](./agent_access_subtask/mockups/52-same-name-and-sub-agent.svg) ·
[53 A grant's details with "Activity" and "Revoke"](./agent_access_subtask/mockups/53-grant-details.svg) ·
[54 The revoke sheet](./agent_access_subtask/mockups/54-revoke-sheet.svg) ·
[55 revoking](./agent_access_subtask/mockups/55-revoking.svg) ·
[56 the VTA not reached](./agent_access_subtask/mockups/56-vta-not-reached.svg) ·
[57 refused](./agent_access_subtask/mockups/57-refused.svg) ·
[58 the tool was not told](./agent_access_subtask/mockups/58-not-told.svg) ·
[59 telling the tool](./agent_access_subtask/mockups/59-telling.svg) ·
[60 already ended](./agent_access_subtask/mockups/60-already-ended.svg) ·
[61 loading](./agent_access_subtask/mockups/61-activity-loading.svg) ·
[62 not loaded](./agent_access_subtask/mockups/62-activity-not-loaded.svg) ·
[63 the VTA offers no log check](./agent_access_subtask/mockups/63-not-checked.svg) ·
[64 an action approved, then revoked, with no read](./agent_access_subtask/mockups/64-approved-then-revoked.svg) ·
[65 opened from a grant's details](./agent_access_subtask/mockups/65-one-tool.svg) ·
[66 confirm](./agent_access_subtask/mockups/66-sign-in-confirm.svg) ·
[67 the number](./agent_access_subtask/mockups/67-sign-in-number.svg) ·
[68 review](./agent_access_subtask/mockups/68-sign-in-review.svg) ·
[69 done](./agent_access_subtask/mockups/69-signed-in.svg) ·
[70 not a member](./agent_access_subtask/mockups/70-not-a-member.svg) ·
[71 not signed in, scan a new code](./agent_access_subtask/mockups/71-not-signed-in-scan-again.svg) ·
[72 not signed in, unreachable or declined](./agent_access_subtask/mockups/72-not-signed-in.svg) ·
[73 "Lost a phone?"](./agent_access_subtask/mockups/73-lost-a-phone.svg) ·
[74 changing the keys](./agent_access_subtask/mockups/74-changing-keys.svg) ·
[75 the agent not reached](./agent_access_subtask/mockups/75-agent-not-reached.svg) ·
[76 the agent is too old](./agent_access_subtask/mockups/76-agent-too-old.svg) ·
[77 done](./agent_access_subtask/mockups/77-keys-changed.svg) ·
[78 "Lost a phone?" on the only linked phone](./agent_access_subtask/mockups/78-only-linked-phone.svg) ·
[79 scan the demo page's code](./agent_access_subtask/mockups/79-first-request.svg) ·
[80 the practice revoke](./agent_access_subtask/mockups/80-practice-revoke.svg) ·
[81 The closed-app alert on the lock screen](./agent_access_subtask/mockups/81-closed-app-alert.svg) ·
[82 a term Keyring refuses](./agent_access_subtask/mockups/82-refused-term.svg) ·
[83 Your agent with "Keys on your VTA" and "What tools added" (a](./agent_access_subtask/mockups/83-your-agent-not-in-plan.svg) (not in this plan) ·
[84 A write grant's details with "What it added" (agent_access_s](./agent_access_subtask/mockups/84-grant-details-not-in-plan.svg) (not in this plan) ·
[85 loading (agent_access_subtask Appendix, frame I1)](./agent_access_subtask/mockups/85-keys-loading.svg) (not in this plan) ·
[86 empty (agent_access_subtask Appendix, frame I2n)](./agent_access_subtask/mockups/86-no-other-keys.svg) (not in this plan) ·
[87 not loaded (agent_access_subtask Appendix, frame I1e)](./agent_access_subtask/mockups/87-keys-not-loaded.svg) (not in this plan) ·
[88 a write grant approved (agent_access_subtask Appendix, frame](./agent_access_subtask/mockups/88-write-approved.svg) (not in this plan) ·
[89 loading (agent_access_subtask Appendix, frame K1)](./agent_access_subtask/mockups/89-added-loading.svg) (not in this plan) ·
[90 not loaded (agent_access_subtask Appendix, frame K1e)](./agent_access_subtask/mockups/90-added-not-loaded.svg) (not in this plan) ·
[91 empty (agent_access_subtask Appendix, frame K2n)](./agent_access_subtask/mockups/91-nothing-to-review.svg) (not in this plan) ·
[92 the sheet of a note only you can see (agent_access_subtask A](./agent_access_subtask/mockups/92-only-you-sheet.svg) (not in this plan) ·
[93 sending (agent_access_subtask Appendix, frame K3w)](./agent_access_subtask/mockups/93-saving.svg) (not in this plan) ·
[94 after an answer (agent_access_subtask Appendix, frame K3c, K](./agent_access_subtask/mockups/94-answered.svg) (not in this plan) ·
[95 the note is gone (agent_access_subtask Appendix, frame K3g)](./agent_access_subtask/mockups/95-note-gone.svg) (not in this plan) ·
[96 the answer not confirmed (agent_access_subtask Appendix, fra](./agent_access_subtask/mockups/96-not-confirmed.svg) (not in this plan) ·
[97 "Add to my profile?" (agent_access_subtask Appendix, frame K](./agent_access_subtask/mockups/97-add-to-profile.svg) (not in this plan) ·
[98 not saved (agent_access_subtask Appendix, frame K4e)](./agent_access_subtask/mockups/98-not-added.svg) (not in this plan)

Web pages (SVG, from the same `mockups.ts`): [web 01 the demo chat asks her to connect when it first ne](./agent_access_subtask/web/01-demo-page-code.svg) · [web 02 the demo chat waits for her answer](./agent_access_subtask/web/02-demo-page-waiting.svg) · [web 03 two instances of the demo page after one is revoke](./agent_access_subtask/web/03-refused-after-revoke.svg) · [web 04 the demo page refuses to share under "Share: Never](./agent_access_subtask/web/04-share-never-refused.svg) · [web 05 the demo page answering with either of two model p](./agent_access_subtask/web/05-two-providers.svg) · [web 06 the community's member portal shows the sign-in co](./agent_access_subtask/web/06-portal-code.svg) · [web 07 the demo chat with the member the community report](./agent_access_subtask/web/07-signed-in-member.svg) · [web 08 an approved action revoked before use, refused at ](./agent_access_subtask/web/08-action-refused-at-use.svg) · [web 09 the demo chat before any connect, sign-in optional](./agent_access_subtask/web/09-chat-start.svg) · [web 10 the demo chat answers from what it read](./agent_access_subtask/web/10-chat-answered.svg) · [web 11 the demo chat after she declines](./agent_access_subtask/web/11-chat-declined.svg) · [web 12 the demo chat after the request expires](./agent_access_subtask/web/12-chat-expired.svg) · [web 13 the demo chat after she revokes](./agent_access_subtask/web/13-chat-revoked.svg) · [web 14 the second tool as a different app](./agent_access_subtask/web/14-research-assistant.svg).

![Extra screens 1–5: 1. "Which VTA?": the request has arrived; 2. "Which VTA?": no request yet; 3. What a category holds; 4. "Which VTA?" opened from a link on this phone; 5. Approve a request: a tool the VTA has no registration of](./agent_access_subtask/extra/mockups/sheet.png)

Sources (SVG, from the same [`mockups.ts`](./agent_access_subtask/mockups/mockups.ts), in `extra/mockups/` because screens 01 to 98 are all numbered): [extra 01 the request has arrived](./agent_access_subtask/extra/mockups/01-review-request.svg) · [extra 02 no request yet](./agent_access_subtask/extra/mockups/02-request-not-yet.svg) · [extra 03 What a category holds](./agent_access_subtask/extra/mockups/03-category-entries.svg) · [extra 04 "Which VTA?" opened from a link on this phone](./agent_access_subtask/extra/mockups/04-which-vta-from-link.svg) · [extra 05 a tool the VTA has no registration of](./agent_access_subtask/extra/mockups/05-approve-no-registration.svg).

Not drawn: screens that exist today and do not change (the scanner, community sign-in, the rest of "Lost a phone?" and the Your profile screen's "Who can read it" section apart from one row state); loading spinners; the key view's not-loaded error, which uses the same notice as screen 8. The settings, "Who can read it" and Activity not-loaded errors, the revoke sheet's new first sentence and its revoking, not-reached and telling states, the only-phone line, the closed-app alert and the guided start's scan page are drawn ([`2026-12-22-al.md`](./agent_access_subtask/2026-12-22-al.md), "The screens"). (this plan's §6)

**Walk through it.** Ten flows, frame by frame in §6.1.
- *Connect and approve (Flow A):* 1. In the demo page's chat, when the assistant first needs her context, the person scans its code (or taps "Open in Keyring" on the same phone) and lets it send a request on "Which VTA?", which marks the site's name "Not checked"; Keyring waits and offers "Review request"; 2. that opens "Approve a request" (screen 1), each category with the VTA's description and its entries a tap away; 3. they tap "Approve" and unlock, and see "Sending your answer to your VTA…" (screen 2); 4. "Approved." (screen 3); on a tool's first approval it also offers "Set what tools may do" (screen 17). If Keyring cannot confirm the answer within 30 seconds, screen 6 says so, because the approval may have arrived; "Check again" asks the VTA where the request stands before anything is sent again. On a second linked phone, a request already answered on the first reads "Answered on your other phone." (screen 26).
- *Expired, declined, or an action (Flow B):* a request for an action shows what the tool will do, who it says it sends to (marked "Not checked"), what it sends and "Once, within 10 minutes", with "Approving lets this tool do this once." (screen 16). Left unanswered, the request expires (screen 5); declined, it shows "Declined." (screen 4). In both, nothing was shared. A request that asks to add notes cannot be approved yet: the screen says "Keyring cannot yet let a tool add notes." and offers only "Decline" (screen 29).
- *Safety settings (Flow C):* they pick one of three examples in "Choose simple limits" (screen 18; the default asks first for sharing, signing and transacting), or set the rows and tap "Save" (screen 7); if the VTA does not save, screen 8 shows the old values.
- *Revoke (Flow D):* from "Who can read it", "Revoke" on a row (screen 28) or in a grant's details; the sheet reads "Revoking…" until the VTA's full listing confirms, then "Revoked. Its next request will be refused." and "Work it already started is not guaranteed to stop." (screen 9); if a sub-agent still has access, "Revoke incomplete" with "Try again" and "Close" (screen 10). If the VTA cannot be reached, the revoke waits and retries. A grant revoked on the other linked phone leaves the list on refresh, and revoking it from a stale screen reads "Already revoked" (screen 27).
- *Activity (Flow E):* screen 11, where a sub-agent's read shows under the tool it came through, or screen 12 when nothing was read, or screen 13 when the log check fails, with the entries still shown.
- *Sign in through a community (Flow F):* the existing community sign-in, unchanged: scan the portal's code, type the number, approve; the page reads the member from the community, never from Keyring.
- *Lost phone (Flow G):* from a second linked device, today's "Lost a phone?" steps, then revoke as in Flow D. Restoring management onto a new phone, with no second device, is not designed yet (it waits on an upstream answer, VTI-Q56); until then the only linked phone says so.
- *Guided start and the closed-app alert (Flows H, J):* screen 14, then simple limits (screen 18), lead into a first approval and a practice revoke; the alert "A request is waiting for your answer." opens screen 1 with the app closed, or, until the VTA's wake is proven, the request waits for the next open.
- *Reconnect a revoked agent (Flow L):* connecting an agent the person revoked earlier is refused by a VTA that keeps revocation records, with "This agent was revoked." (screen 24); it can come back only as a new agent.

**Not in this plan, but drawn and written up** (Appendix): the key view, notes a tool adds with the person's review, and stub tests for the extension contracts. Nothing scheduled depends on them. Until the notes work is scheduled, a request that asks to write can only be declined.

**What it claims, and what it does not.** The VTA refuses a revoked tool's next request, invalidates its tokens at once, writes the event to its audit log within 60 seconds and sends the tool a notice, best effort. **Work already running is not guaranteed to stop**: a tool that is told must stop using every copy of what it read; if it cannot be told, what it read stops being usable at its use-until time; the VTA cannot check either; and an action it already took cannot be undone (`HCP 2.0-draft-3` §6.2.2, §6.2.4). Settings the VTA enforces (who may never get context, which VTA tasks need approval) are enforced; settings a tool is asked to follow are only asked, and the screen says so. The hard stop of running work is not part of this plan; a stop signal is a best-effort extension point (§1.2, §3.5, §3.9).

**How it works underneath.** The rule everything follows: other software connects to the person's VTA, or to a community's VTC (the community service that runs on a VTA), and never to Keyring. The AI tool talks to the person's VTA as an HCP client; Keyring talks to the same VTA as its management client and approver; signing in at the demo page goes through a community's VTC, the way Keyring already signs a member in to a community website. The only thing Keyring ever sends a tool is the VTA's address, once, at the first scan, from a throwaway address, and nothing can reply to it. Other parties plug in at the extension points in §3.9, each of which ends at the VTA or a VTC; with none connected, everything above still works with our own demo client (§1.5, §3.1, §3.8, §3.9).

```mermaid
flowchart LR
    K["Keyring (management client, admin key)"] -->|"Trust Tasks over the mediator"| V["Person's VTA (HCP provider)"]
    C["HCP client: demo page, or any agent host"] -->|"hcp/grants/request, queries under the token"| V
    V -->|"revocation notice, refusal after revoke"| C
    V -->|"audit log, pending requests"| K
    K -->|"sign-in as a member (auth/oob)"| T["Community's VTC (member portal)"]
    C -->|"member session check"| T
    X["Optional enforcement extension: a client or subscriber of the VTA"] -.->|"HCP notice and audit read, best effort"| V
```
What talks to what. Solid arrows exist today or are built here; the dotted one is an optional extension point. Every arrow ends at the VTA or the VTC. (§1.5, §3.1, §3.9)

**Two levels of control.** *Standard control* is this plan's scope and needs nothing outside it: on every request the VTA checks the grant, a revoke makes the tool's tokens stop working at once, the VTA writes the revoke to its audit log, and the tool is sent the HCP revocation notice. *Extended control* is optional: someone else may supply an enforcement extension that acts outside the VTA, for example inside the tool's own host. It connects only as a client or subscriber of the VTA, through HCP or Trust Task contracts we define; our product is complete without it, and we make no claim about what it would block. The screens therefore always say what is not enforced: settings a tool is asked to follow are "asked, not enforced", and work a tool already started is not guaranteed to stop (§1.5, §6.4, §6.5).

**How it is built and reviewed.** Everything here is built in one run, with no intermediate release, so there is no releasable stopping point before the end. Each flow's screens and logic are built together, and a person can try a flow as soon as it works, on an emulator, a simulator or a phone; these tries never hold up the build. Agents work on several steps at once, in the order this plan's implementation graph gives. Quick checks run on each change, and full journeys and screen comparisons each night. A person reads the security-related changes before they merge and reviews everything else by area of the app. Real phones are required only at the one release gate. Open questions are settled before the work starts. Much of this testing is still to be set up ([CAMP plan](../camp-keyring-plan.md), §8.5); until it is, changes are tested before they merge, as now.

**What can be tried, in order** (§7.0):

1. Connect the demo page, approve its request or action, and watch it read.
2. See who can read, and revoke it.
3. See what each tool read.
4. Set rules every tool is held or asked to follow.
5. Sign in through a community, use a second phone, and try to reconnect a revoked tool.
6. The guided first run, then the whole journey.
7. A lost phone, the closed-app alert and a second model provider.

**How we'll know it works**

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| An approval names who, what for, what and how long (for an action: what it will do, to whom, what it sends, when), and fails closed on expiry | jest, `approveFlow` and screen tests (§8.1) | CI | Planned |
| An answer whose confirmation is lost is never called "not shared" and never re-sent before Keyring asks the VTA where the request stands | jest, `approveFlow.test.ts` with a spy on the VTA port (7.3) | CI | Planned |
| "Revoked." appears only after the VTA's full listing confirms, and once | jest, `revoke.test.ts` (7.4) | CI | Planned |
| A second linked phone shows a request answered and a grant revoked on the first, and sends nothing for them | jest with a fake VTA; the emulator and simulator as two phones (7.23) | CI, lab | Planned |
| A revoked tool's next request is refused and its tokens no longer work | lab run, demo client against the VTA (§8.2) | Lab stack | Planned |
| Revoke reports "incomplete" while any sub-agent entry remains | jest with a fake VTA listing; lab sweep (§8.1, §8.2) | CI, lab | Planned |
| Settings the VTA enforces are refused at the VTA | lab run: a standing rule blocks a new grant (§8.2) | Lab stack | Planned |
| The activity log check catches a changed log | jest with a tampered checkpoint fixture (§8.1) | CI | Planned |
| Two tools over the same context are listed apart, bound by one directive, and revoked one at a time | the whole journey with a second demo page instance (§7.13, §8.2) | Lab stack | Planned |
| A sub-agent's read is shown under the tool it came through | jest, activity fixture (7.8) | CI | Planned |
| The CAMP plan's shared-test edge cases (timeout, revoke during an action in flight, sub-agents, lost connection, authorize, revoke, reconstruct) | mapped in §8.5 | CI, lab | Planned |
| A revoked agent cannot be connected again under the same identity | jest with a fake VTA answering `subjectRevoked` (7.22); lab only on a VTA with revocation records | CI | Planned |
| The whole journey runs with no third-party client | journey run on emulator and simulator (§8.3) | Lab stack, by hand | Planned |
| It works on real phones and passes a UAT script with one check per story; every product area and each security-boundary PR is read by a person | the release gate and the reads of §8.6 | Real devices, by hand | Planned |
| An approval alert reaches a closed app (while VTI-Q68 is open, the request shows at the next open) | the release gate (§8.6) | Physical phones, by hand | Not run |
| Running work stops on revoke | Not covered: not claimed (§1.2) | — | Not covered |

**Where it stands:** a draft. The HCP screens, revoke and audit reads exist behind developer switches that are off by default. Eleven upstream questions (§10) each have a fallback that works meanwhile, so no step waits on them; three are asks of the agent memory harness. Four more concern only the proposed extension contracts and block nothing (§2, §3.9, §10). The demo page pins a prerelease of that harness for its HCP client (§2). The assumptions the plan makes, each with its fallback, are collected in §5.1.

**Open decisions**

| Question | Recommendation | Who decides | By when, or what it blocks |
|---|---|---|---|
| None open. The closed-app alert is decided (below) | — | — | — |

**Decisions made**

| Decision | Who | When | Why |
|---|---|---|---|
| Keyring holds the VTA admin key and manages the other keys on the VTA; the VTA controls HCP access | Keyring maintainers | Rev 1 (§12) | One place enforces; the phone manages (§3.1) |
| Revocation refuses the next request and sends a best-effort notice; no promise that running work stops | Keyring maintainers | Rev 1 (§12) | It is what the VTA and HCP can enforce (§3.5) |
| Every rule Keyring shows is enforced by the VTA over HCP, or is labelled as asked of the tool | Keyring maintainers | Rev 1 (§12) | A screen must not promise what nothing enforces (§3.4) |
| HCP grants and personal-space grants share one grant screen with two grant types | Keyring maintainers | Rev 1 (§12) | One mental model for "who can read it" (§3.3) |
| This plan owns the grant layer (record, the one "Who can read it" screen in the My Agent tab, approve sheet, revoke outcomes); the web space plan depends on it, never the reverse | Keyring maintainers | Rev 1 (§12) | One owner per shared screen, and a dependency in one direction only (§3.3) |
| An action is approved on its own screen variant (what, to whom, what it sends, when) of the VTA's consent request for an HCP grant | Keyring maintainers | Rev 1 (§12) | A read notice must not describe an action; every HCP grant is approved through the VTA's consent request (§3.2, §6.2) |
| A revoked agent stays out until the person lets it back in as a new agent | Keyring maintainers | Rev 1 (§12) | Newer VTAs keep a revocation record and refuse to enrol the same agent again (§3.5) |
| Fixes from observed use and from the security review (7.17, 7.18) land in rounds as flows are tried, from security-boundary PRs read by a person and from a security read once the whole journey runs, not in one block at the end | Keyring maintainers | Rev 1 (§12) | Findings are fixed while the next steps are built (this plan's §8.6) |
| The plan drives straight to everything the CAMP plan and the capabilities sheet request, with no intermediate release, and one release gate at the end | Keyring maintainers | Rev 3 (§12) | Speed; accepted that there is no releasable stopping point before the gate (§7.0, §8.6) |
| Each flow's screens and business logic are built in parallel, and a person can try each flow as early as possible; tries do not block and need no real device | Keyring maintainers | Rev 3 (§12) | A person can experience what is built as it grows (§7.0) |
| What is valuable but not requested (the key view, notes a tool adds, contract stub tests) is not in this plan | Keyring maintainers | Rev 3 (§12) | The ideas are kept, drawn and written up, without being scheduled (§1.2, Appendix) |
| Extension contracts X-1 to X-4 are proposals, not promises | Keyring maintainers | Rev 1 (§12) | Outside parties get something concrete to build against, and no step waits on them (§3.9) |
| We run our own demo client; any other agent host is an optional extension | Keyring maintainers | Rev 1 (§12) | The demo client is ours, so the whole plan can be shown on our own stack (§3.8, §3.9) |
| The closed-app alert ships in a store build; while the VTA's wake for a pending request is unproven (VTI-Q68), the request shows at the next open | Keyring maintainers | Rev 1 (§12) | It is requested (the capabilities sheet's notifications row), and the push gateway already exists (§5 item 6, 7.15) |
| The demo page pins the harness prerelease that `hcp-schools` pins for `hcp connect`, with VTI-Q69 asking for it upstream | Keyring maintainers | Rev 1 (§12) | It is our own demo page and swappable; the fallback is a small wrapper over `vta-hcp-client` (§2, 7.5) |
| An answer whose confirmation is lost is checked at the VTA before anything is sent again | Keyring maintainers | Rev 1 (§12) | The approval may already have arrived; saying "Nothing was shared." would be false (§3.2, §5 item 11) |
| A second linked phone (7.23) and revoke from a list row (7.24) are built | Keyring maintainers | Rev 1 (§12) | Both build only on the approve screen, the grant screen and revoke; the one-tap revoke is a CAMP story, and the second phone is a bad day the stories must cover (§1.6) |
| Every integration and extension point connects to a VTA or a VTC; nothing connects to Keyring, and no third party gets a private channel into the app | Keyring maintainers | Rev 1 (§12) | The VTA and the VTC are where access is decided and recorded (§1.5) |
| Standard control is ours and complete; extended control is an optional extension on the VTA's contracts, and we claim nothing about what it blocks | Keyring maintainers | Rev 1 (§12) | No screen may promise what we do not enforce (§1.5) |
| A pending request never opens a screen by itself; it waits in "Requests" until it is answered or expires, and the closed-app alert opens "Requests" (or the one request) | Alberto | Rev 4 (§12) | The person decides when to look; nothing jumps over what they are doing (§3.2, §6.9) |
| The guided start's first request starts with the person scanning the demo page's code; Keyring never asks a client for a request | Alberto | Rev 4 (§12) | Keyring has no channel to a client; a client asks the VTA only after a scan (§3.7, Flow H) |
| Request alerts follow the existing notifications switch; Keyring asks for the permission nowhere new | Alberto | Rev 4 (§12) | One switch for every alert the person already knows (§6.9, Flow J) |
| A sub-agent's access ends only with its tool's revoke; its row carries no "Revoke" of its own | Alberto | Rev 4 (§12) | The sweep already ends it, and a second revoke path would promise what it cannot guarantee (§3.5, §6.3) |
| Only an operator of a tool that has asked this VTA can be named under "Never give my context to" | Alberto | Rev 4 (§12) | The picker offers what the VTA has seen; nothing is typed in (§3.4, §6.4) |
| On the demo page, "share" is sending its summary outside the page; with "Share: Never" that action is refused | Alberto | Rev 4 (§12) | The test needs one action that a "Never" covers (§3.8, 7.9) |
| The approve screen names the operator, not the model providers; its notice says the tool decides which AI company it sends what it reads to | Alberto | Rev 4 (§12) | The operator is the party the person approves; the providers are the tool's choice (§6.2, US-34) |
| The demo page is a small chat that shows its code only when it first needs the person's context, with "Open in Keyring" on the same phone; sign-in there is optional | Brendan and Alberto | Rev 5 (§12) | the approval then has a reason the person can see, and nothing waits on the community sign-in (§3.8, 7.5, 7.6) |
| After "Continue", "Which VTA?" waits for the site's request and offers "Review request"; if none arrives in time, the request waits under "Requests"; nothing opens by itself | Brendan and Alberto | Rev 5 (§12) | the next step is on the phone, not back at the site (§3.2) |
| A name that is the site's or the tool's own word is marked "Not checked"; a category shows the VTA's description and opens its entries; the action approval says Keyring can't stop a tool that acts without asking | Brendan and Alberto | Rev 5 (§12) | the person can tell what is checked and what a category holds before saying yes (§6.2) |
| The second tool of the whole journey is a different app of ours, a research assistant over the same notes | Brendan and Alberto | Rev 5 (§12) | a second copy of the same page does not show context moving between apps (7.13) |

**Not doing:** a hard stop of running work, enforcement of actions outside the VTA, receipts for actions that never touch the VTA, a product web client, and any change to the VTI stack (§1.2).

---

<!-- plan-part: precision -->

> **Precision part: for implementers and agents.** Complete, exact and normative:
> implement from this part. Sections are numbered, and a bare `§n` means this
> plan's section n.

## 1. Scope, non-goals and baseline

### 1.1 Scope

**Context.** Together with `web_space_subtask.md`, this plan is the Keyring part of the CAMP plan (Context, Agents, Models, Protections: an open, interoperable stack in which people control their own context and the agents that act for them), for a 90-day demonstration related to the Pro-Human AI effort. This plan owns the shared grant layer (item 2); `web_space_subtask.md` depends on this plan only and adds what is specific to a web space. The scope below stands on its own. Other extensions, for example other agent hosts, enforcement extensions or other collaborators, can be added later through the extension points and extension contracts of this plan's §3.9; no step waits on any of them.

1. **Approvals.** A context request from any HCP client (`hcp/grants/request`, `HCP 2.0-draft-3` §6.1.5.2, §6.1.7), which the VTA puts to Keyring as its consent request for the grant (VTI-HCP-040), including one framed as an action (a grant with a purpose and a short use-until, shown as one use under an assumption; VTI-Q57, fallback 7.2), is shown on the phone with who asks, what for, what it can read and for how long, or for an action what it will do, to whom, what it sends and when; approve, decline, or expire fail-closed.
2. **The grant layer** (this plan's §3.3, step 7.19): the generic grant record, the one "Who can read it" screen in the My Agent tab, the approve sheet (this plan's §6.2) and the revoke outcomes (this plan's §6.5), shared by every grant type. HCP grants are its first type; `web_space_subtask.md` registers the second (`pws`) through the same record, rows and outcomes.
3. **Safety settings.** One screen that writes the person's choices to their VTA as HCP standing rules (`HCP 2.0-draft-3` §6.3), HCP directives (`HCP 2.0-draft-3` §6.4) and VTA approval rules, labelled by who enforces each.
4. **Activity.** A per-tool, per-grant timeline from the HCP audit log and the VTA audit log, with the log's tamper-evidence checked on the phone.
5. **Revocation.** Refuse the next request, tokens invalid at once, audit event, HCP notice to the client, sub-agent entries swept, incomplete revokes named, and a revoked agent refused when it is connected again (on a VTA that keeps revocation records).
6. **Onboarding and recovery.** A guided first request and practice revoke; restoring management onto a new phone after the only phone is lost; and a person with two linked phones seeing on one what they answered or revoked on the other.
7. **Our own demo.** A demo assistant page that is an HCP client, signs the person in with Keyring through a community's VTC, and declares that it follows directives.
8. **Extension points** (§3.9): where any third party may connect, each ending at the VTA or a VTC (§1.5), each with a default when nothing is connected, and four proposed extension contracts X-1 to X-4.

### 1.2 Non-goals and non-claims

- **Work in progress is not guaranteed to stop.** The hard stop of running work is not part of this plan; a stop signal is a best-effort extension point (§3.9). A client that is told of the revocation must stop using every copy it holds, whatever its use-until time; a client that cannot be told may use a copy until its use-until time; the VTA can check neither (`HCP 2.0-draft-3` §6.2.2, §6.2.4: "What the client does with its copies remains the client's responsibility").
- No enforcement of actions a tool takes outside the VTA. Directives bind only clients that claim to follow them, and the VTA cannot observe compliance (`HCP 2.0-draft-3` §6.4).
- No receipts for actions that never touch the VTA or HCP. The activity view shows what the VTA and HCP logs hold.
- No Keyring-to-client channel: Keyring talks to its own VTA and, as a member signing in, to a community's VTC. The one message it sends a client is the VTA's address at the one-scan start (§3.2), from a one-time address with no reply path.
- No claim about what an optional enforcement extension blocks (§1.5).
- No change to the VTI stack; gaps are upstream asks (§10).
- No inference a tool or agent makes is disclosed to other tools: the VTA withholds `model-inferred` entries from every HCP client (VTI-HCP-063, VTI-HCP-064).
- The demo page is a demo in the starter repository, not a product.
- No claim about which agents may connect: verifying an agent's authority is the VTI stack's, and showing a verification state is the proposed contract X-4 (§3.9).
- The secure collaboration step of the CAMP plan (a group working in a data room) belongs to `openvtc-rooms-plan.md`, not to this plan.

**Not in this plan:** ideas kept in full, unscheduled. Nothing scheduled depends on them.

- Notes a tool adds: write grants, and a screen where the person confirms, rejects or adopts what a tool or agent added (§3.10, §6.10; step 7.20 in the Appendix).
- The demo page writing a note under a write grant (step 7.20a in the Appendix).
- A view of the keys Keyring manages on the VTA (§6.8; step 7.11 in the Appendix).
- Stub tests for the extension contracts X-1 to X-4 (step 7.21 in the Appendix).
- A run of the whole journey in a shared test environment run by the CAMP plan, when one exists.

#### 1.2.1 Where this differs from the CAMP plan

Each difference below is a choice of this plan, not a limit of the stack. Each can be addressed through the extension points and the extension contracts X-1 to X-4 (this plan's §3.9), possibly with external collaborators. `web_space_subtask` §1.2.1 lists the web space's own differences.

- **No hard stop.** CAMP's plan has revoke stop running work at once. Here revoke refuses the next request, invalidates the tokens, logs the event and tells the tool; work already started is not guaranteed to stop (§1.2, §6.5). Could be addressed through X-3 (a permission-change feed an enforcer subscribes to), with the stop signal of 3.9.6.
- **An action is approved on the VTA's consent request for an HCP grant, not through a separate "approve an outside action" Trust Task.** Every HCP grant is approved through the VTA's consent request (VTI-HCP-040), so the action is that request with action rows (§3.2, §5 item 1); it reaches any HCP client with no new message, but it is a reshaping of CAMP's step and needs CAMP's agreement. Could be addressed through X-2 (receipts of the action taken).
- **Steps that rely on a product outside this plan are not part of it; they can be added through the extension points (§3.9).** Settings a tool is asked to follow are labelled "asked, not enforced" (§3.4), and nothing waits on an enforcement extension (§1.5 principle 2). Could be addressed through X-1 to X-4.
- **Revoke is one tap from the list, then a confirmation.** Each active row of "Who can read it" carries "Revoke" (step 7.24, frame D0r), which opens the same revoke sheet; the sheet asks once more, because a revoke cannot be undone (Flow D). It is also reached through the row's details.
- **The guided start practises revoking, not recovering a lost phone.** Restoring management onto a new phone waits on VTI-Q56 (7.14); until then the only linked phone says so (frame G0). Could be addressed once VTI-Q56 is answered.

### 1.3 Baseline

Keyring, measured on Tessero's branch: `origin/release/tessero` at `2ef03218b` (paths below verified there). That commit is in `tessero-pbc/tessero-keyring`, not in this repository. HCP specification: `loyalagents/hcp-spec` main `269a4eec7`, `spec/2.0-draft-3/specification.md` (byte-identical to the older `b790561`); "Draft 3" in this plan means that published text. Draft 4 is at the same commit, `269a4eec7` on main, untagged (the repository's tags stop at `2.0-draft-3`). The VTA and Keyring's `managementPort.ts` call an earlier working text, `324c4ee`, "Draft 3"; that text requires a write `purpose` and became Draft 4, so where this plan cites a write `purpose` it cites Draft 4 (this plan's §3.10). Section numbers agree across them. VTI specification: `trustoverip/dtgwg-vti-spec` main `1719ed49e`, read through the GitHub API, not from a local checkout; it adds the chapter on HCP at a VTA (`spec/10d-vta-hcp.md`, VTI-HCP-001 to VTI-HCP-100, from `09c41a08f`) and revocation records (VTI-ACL-083 to VTI-ACL-089, `spec/03a-access-control.md`, from `afd792629`). **Assumption:** the requirement texts quoted in this plan's §4 are unchanged at the commit VTI ships; fallback: re-quote at registration of the this plan's §10 asks. VTA under test: the lab stack's pin in openvti-starter's `pins.json` (VTA 0.100.0 at `0faeda7d`). The VTA facts of this plan's §3.2, this plan's §3.5 and this plan's §3.10 were read at upstream `OpenVTC/verifiable-trust-infrastructure` main `7dc6564ff` through the GitHub API, because the `external/` clone is older. The lab pin contains every one of them except revocation records (VTA `3f2a8411e`, later than the pin), so the lab VTA and a newer VTA differ on reconnecting a revoked agent (this plan's §3.5 step 5).

### 1.4 Words

- **VTA** (Verifiable Trust Agent): the person's agent service; custodian of the keys, DIDs and access control entries of one identity, and here also of its memory and HCP grants. **Keyring**: the mobile management interface; holds the VTA admin key.
- **VTC** (Verifiable Trust Community): a community service (`vtc-service`) that runs on top of a VTA, which mints its DID and keys: members, join policy, credentials, directory and a member portal. A separate service with its own API (openvti-starter `docs/VTC.md`, "What a VTC is").
- **HCP client**: any software that asks the VTA for context under HCP. **Agent host**: software that runs an agent and holds its HCP grant.
- **Group**: people and agents sharing a room. Never another word for it.
- **Enforcement extension**: optional software supplied by a third party that enforces something outside the VTA (§1.5, principle 2).

### 1.5 Design principles

1. **The VTA and the VTC are the connection points.** Every integration or extension point connects to a VTA or a VTC. Nothing connects to Keyring directly, and no third party gets a private channel into the app. Keyring's own traffic is Trust Tasks to the person's VTA over the mediator, and the member sign-in (`auth/oob`) at a community's VTC. The single exception in direction is outbound and carries no channel: at the one-scan start Keyring sends a client the VTA's DID once, from a one-time address, with no reply path (§3.2). §3.9 names where each point terminates; the companion's "VTA and VTC mediation check" audits them.
2. **Control levels.** *Standard control* is this plan's scope and is complete on its own: a grant check by the VTA on every request (`HCP 2.0-draft-3` §6.2.2), the revoked grant's tokens invalid at once, a revocation event in the VTA's audit log, and the HCP revocation notice to the client (`HCP 2.0-draft-3` §6.2.3), all through the VTA (§3.5). *Extended control* is optional: an enforcement extension, supplied by a third party, that acts outside the VTA. It may connect only as a client or subscriber of the VTA, through the HCP contracts of §3.9 rows 3.9.5 and 3.9.6 or a Trust Task contract we define; no step waits on it, and we make no claim about anything it would block.
3. **The screens say what is not enforced.** Settings a client is asked to follow read "asked, not enforced" (§6.4), and every revoke outcome says that work the client already started is not guaranteed to stop (§6.5). The copy is the same whether or not an enforcement extension is connected, because we claim nothing about one.

### 1.6 User stories

Written before the flows; each flow of §6.1 names the stories it walks through on its **Stories:** line. This plan keeps §1.1 to §1.5 and takes the next free subsection.

**Personas:** Person: someone whose AI tools ask for their saved context through their own VTA, managed with Keyring; they want to share only what they mean to and end it when they choose · Tool operator: whoever runs an AI tool or agent host that asks the person's VTA for context; they want a clear yes or no and to follow the person's settings

| Story id | Persona | Story | Acceptance | Flow | Step / test |
|---|---|---|---|---|---|
| US-1 | Person | As a person, I want to see who is asking, what for, what it can read and for how long before I approve a tool's request, so that I share only what I mean to | The approve screen shows the four rows; after the phone lock, "Approved." appears only once the VTA confirms the grant | A3, A3c, A3w, A4 | 7.3; `approveView.test.ts`, `approveFlow.test.ts`; lab connect journey |
| US-2 | Person | As a person, I want to connect a tool by scanning the code on its page, giving it only my VTA's address, so that the tool never gets a channel to my phone | After "Continue" the page receives only the VTA's address, Keyring waits for its request and offers "Review request", and the request opens only on that tap | A1, A1o, A2, A2s, A2r, A2n | 7.5, 7.3; `VtaAskScreen.test.tsx`, `vtaAskSend.test.ts` (existing) |
| US-3 | Person | As a person, I want a request I leave unanswered to expire with nothing shared, so that silence never means yes | An expired request reads "This request has expired." and "Nothing was shared.", and nothing is sent to the VTA | B2 | 7.2, 7.3; `approveFlow.test.ts` (expired sends nothing) |
| US-4 | Person | As a person, I want to decline a request, so that a tool I do not trust gets nothing | "Decline" shows "Declined." and "Nothing was shared."; an undelivered decline is retried and the request fails closed at expiry | B3, B3e | 7.3; `approveFlow.test.ts` |
| US-5 | Person | As a person, I want an action request to show what the tool will do, who it says it sends to, what it sends and when, so that I approve the action and not a read | The action rows show, the recipient reads "as the tool states it. Not checked." or "Not stated by the tool", and the read notice never shows | B1a, B1n, B1s | 7.2; `approveView.test.ts`; lab connect journey action leg |
| US-6 | Person | As a person, I want to be told when Keyring could not confirm my answer after a lost connection, so that I never believe nothing was shared when my VTA may have my approval, and never answer twice | After 30 seconds with no confirmation the screen reads "We couldn't confirm your answer." with "Check again", which asks the VTA where the request stands and shows that outcome before anything is sent again | A3e, A3k, B3e | 7.3; `approveFlow.test.ts` (lost confirmation re-reads before any resend; lost connection during decline) |
| US-7 | Person | As a person, I want one screen listing every tool and sub-agent that can read my context, so that I can see and end access in one place | "Who can read it" lists each grant with what it reads and until when, a sub-agent indented under its tool | D0, D0l | 7.19; `WhoCanReadIt.test.tsx`, `useGrants.test.ts` |
| US-8 | Person | As a person, I want to see plainly when no tool can read my context, so that the empty state is not mistaken for an error | The empty section reads "No tool can read your context." | D0n | 7.19; `WhoCanReadIt.test.tsx` (empty section) |
| US-9 | Person | As a person, I want to revoke a tool and know its next request is refused, so that I can end access I no longer want | After "Revoke" the sheet reads "Revoking "<client>"…" until a full listing confirms, then "Revoked. Its next request will be refused." once, "Work it already started is not guaranteed to stop." and whether the tool was told | D1, D2w, D3, D3n | 7.4; `revoke.test.ts`; lab refusal after revoke |
| US-10 | Person | As a person, I want to be told when a revoke is incomplete because a sub-agent still has access, so that I never believe access ended when it did not | A remaining sub-agent entry shows "Revoke incomplete" with its name, "Try again" and "Close", and "Revoked." is never shown, neither while the sweep runs nor after | D2w, D4 | 7.4; `revoke.test.ts` (remaining sub-agent entry; no "Revoked." before the full listing) |
| US-11 | Person | As a person, I want a revoke made while my VTA cannot be reached to keep trying, so that a lost connection does not leave a tool connected unnoticed | The sheet offers "Try again" and "Close"; the row reads "Revoking…" and the revoke is retried at app start, on opening the list and on "Try again" | D2e | 7.4; `revoke.test.ts` (offline revoke, restart resumes) |
| US-12 | Person | As a person, I want a revoke made while an approved action is in flight to stop that action's use of the grant, so that revoking during an action still counts | An action approved and then revoked before use is refused at its use | B1s, D3 | 7.4; jest revoke during an action in flight; lab connect journey action leg |
| US-13 | Person | As a person, I want to set safety settings once for every tool, split by who enforces them, so that I know which rules are enforced and which are only asked | "Safety settings" shows "Your VTA enforces these" and "Connected tools are asked to follow these", and saved values are the ones the VTA lists back | C1, C2, C2w, C3 | 7.7; `safetySettings.test.tsx`; lab standing rule refusal |
| US-14 | Person | As a person, I want to start from simple example limits on first run or a tool's first approval, so that I do not have to design rules from nothing | "Choose simple limits" offers three examples with "Ask me first" selected; "Not now" writes nothing | C0, A4f, H1b | 7.7, 7.10; `safetySettings.test.tsx`, `approveView.test.ts`, `guidedStart.test.tsx` |
| US-15 | Person | As a person, I want a guided first run that explains what Keyring protects and lets me practise a revoke, so that I learn the controls before I need them | A fresh install shows "What Keyring protects", a first request the person starts by scanning the demo page's code, and a practice revoke ending "Revoked. Its next request will be refused." | H1, H2w, H2, H3 | 7.10; `guidedStart.test.tsx`; smoke nightly leg |
| US-16 | Person | As a person, I want to be told when my VTA did not save a setting, so that I never believe a rule is in force when it is not | A refused write shows "Your VTA did not save this. Nothing changed." with the old values | C1e, C2e | 7.7; `safetySettings.test.tsx` (refused write) |
| US-17 | Person | As a person, I want to see what each tool and sub-agent read, when and for what, so that I can reconstruct what happened | Activity lists each read with "For: <purpose>" and the time, a sub-agent's under its tool, and "Log checked: unchanged" | E1, E2 | 7.8; `activity.test.ts` |
| US-18 | Person | As a person, I want an empty Activity to say nothing has been read, so that the empty state is clear | An empty log reads "Nothing has been read yet." | E2n | 7.8; `activity.test.ts` (empty log) |
| US-19 | Person | As a person, I want to be warned when the activity log cannot be checked, so that I do not trust a log that may have been changed | A failed check reads "This log could not be checked." and every row is still shown | E2x, E2u, E1e | 7.8; `activity.test.ts` (tampered checkpoint, no `audit/verify`) |
| US-20 | Person | As a person, I want to sign in at a tool's page through my community, so that the page knows who I am while Keyring sends the page nothing | The page shows the member the community reports; a wrong number or an expired code signs nothing in | F1, F2, F3, F4, F5, F3e, F2x | 7.6; `SignInScreen.test.tsx` (existing); lab log check |
| US-21 | Person | As a person, I want a second tool over the same context to be listed apart, bound by the same settings and revoked on its own, so that ending one tool does not end the other | Both tools are listed in "Who can read it", one directive binds both, and after revoking one the other still reads | D0l, D3 | 7.13, 7.9; the whole journey with the demo page and the research assistant page |
| US-22 | Tool operator | As a tool operator, I want my tool to declare that it follows the person's directives and refuse a use a "Never" covers, so that the person's choice holds in my tool | With "Share: Never" set the demo page refuses its "Share this summary" action with "Not shared. Your safety settings say Share: Never, and this page follows your rules." | C2, C3 | 7.9; demo page test with two instances |
| US-23 | Person | As a person, I want an agent I revoked to be refused when someone connects it again, so that a revoke cannot be undone by reconnecting | Connecting the same agent again shows "This agent was revoked. Your VTA will not let it back in." with no retry, on a VTA with revocation records | L1, L2, L1s, L1e | 7.22; `reconnectRevoked.test.tsx`; not on the lab pin |
| US-24 | Person | As a person, I want to see the keys my VTA holds and who uses each, so that I know what Keyring manages | — | — | dropped: not in this plan; in the Appendix |
| US-25 | Person | As a person, I want to keep control from a second linked device after losing a phone, so that the lost phone stops working | "Lost a phone?" removes the phone and changes the keys, then opens "Who can read it" | G1, G1w, G1e, G1o, G2 | 7.14 (fallback); existing rotation tests |
| US-26 | Person | As a person, I want my only linked phone to tell me it cannot be recovered yet, so that I link a second device in time | On the only linked phone the card reads "This is your only linked phone." | G0 | 7.14 (fallback); `lostPhoneOnly.test.tsx` |
| US-27 | Person | As a person, I want to restore management onto a new phone after losing my only phone, so that I can still revoke what it approved | A new phone, never linked before, restores management and revokes a grant the lost phone made | G | not claimed while VTI-Q56 is open: the new-phone frames are written when it is answered (7.14); until then Flow G is 7.14's fallback (US-25, US-26) |
| US-28 | Person | As a person, I want an alert for a pending request when the app is closed, so that a request does not expire unseen | With the app closed the alert "A request is waiting for your answer." opens the request; with notifications off, or while VTI-Q68 is open, the request shows at the next open | J1, J1p | 7.15; device run (§8.4) |
| US-29 | Person | As a person, I want to review the notes a tool added and confirm or reject each, so that my context holds only what I accept | — | — | dropped: not in this plan; in the Appendix |
| US-30 | Person | As a person, I want to be told when a note changed after I opened it, so that I never confirm a version I did not see | — | — | dropped: not in this plan; in the Appendix |
| US-31 | Person | As a person, I want to add an agent's inference to my profile as my own note, so that it is shared only once I have adopted it | — | — | dropped: not in this plan; in the Appendix |
| US-32 | Person | As a person, I want to be told when a tool has added as many notes as my VTA allows, so that I know why it stopped adding | — | — | dropped: not in this plan; in the Appendix |
| US-33 | Person | As a person, I want "What tools added" to say when there is nothing to review, so that the empty state is clear | — | — | dropped: not in this plan; in the Appendix |
| US-34 | Tool operator | As a tool operator, I want my tool to switch between two model providers under one grant, so that the person's choice of model does not need a new approval | Both providers answer under one grant, and after revoke neither can read | A4, D3 | 7.16; demo page test |
| US-35 | Person | As a person with two linked phones, I want a request I already answered on one phone to show as answered on the other, so that I never answer it twice or wonder whether it went through | Opening the request on the other phone shows "Answered on your other phone." and no "Approve" or "Decline" | A3o | 7.23; `approveFlow.test.ts` (new: answered elsewhere) |
| US-36 | Person | As a person with two linked phones, I want a grant I revoked on one phone to be gone from the other's list, so that I never act on access that has already ended | After a refresh the revoked grant is gone from "Who can read it" on the other phone, and revoking it there first shows "Already revoked" and sends nothing | D0s, D2o | 7.23; `WhoCanReadIt.test.tsx`, `revoke.test.ts` (new: revoked elsewhere) |
| US-37 | Person | As a person, I want to revoke a tool straight from the "Who can read it" list, so that ending access takes one tap and a confirmation | Each tool's row has "Revoke", which opens the revoke sheet for that grant; a row that is revoking, or a sub-agent's row, has none | D0r | 7.24; `WhoCanReadIt.test.tsx` (new: row action) |
| US-38 | Person | As a person, I want Activity to show an action I approved and then revoked, with no read, so that I can see the revoke counted | Activity shows "You approved <client>" and "You revoked <client>" with no read | E2 | 7.8, 7.12; `activity.test.ts`; lab connect journey action leg, read back in Activity |
| US-39 | Person | As a person, I want to be told when a tool asks to add notes and Keyring cannot yet allow it, so that I never give write access from a screen that only speaks of reading | The request reads "Keyring cannot yet let a tool add notes.", offers only "Decline", and no approval is sent | B4 | 7.3; `approveView.test.ts`, `approveFlow.test.ts` (new: a write request; a scope Keyring does not know) |

Not every state has its own story: a camera or phone lock refused (A1p, A3p) sends nothing and is covered by US-1 and US-2's tests; a settings screen that cannot load shows the same not-loaded notice as US-16 and US-19. The second-phone stories (US-35, US-36) build only on the approve screen, the grant screen and revoke (7.3, 7.19, 7.4), with no upstream dependency.

## 2. Current state

Paths under `packages/core/src/modules/` at the baseline. Verified by `git cat-file` at `2ef03218b`.

| Area | Exists | Missing |
|---|---|---|
| HCP approvals | `connected-agents/hcp/approveFlow.ts`, `hcp/approveView.ts`, `hcp/approvals.ts`, `hcp/screens/HcpApproveView.tsx`; refuses terms not `temporary`, expiry over 24 h, a wrong match number | action-purpose rows, one-use framing, timeout copy |
| A request that asks to write | the code measured on Tessero's `release/tessero` (this plan's §1.3) does not refuse it: `connected-agents/hcp/approveFlow.ts` checks no actions, and `hcp/screens/approveRows.ts` words only read categories, so a write category shows as the VTA's own summary under a title and a confirmation that speak of reading | the refusal of §3.2 (step 7.3) |
| Generic approval | `trust-tasks/genericApproval.ts`, `trust-tasks/vtcApprover/screens/ApproveRequestView.tsx`, `trust-tasks/screens/ApprovalDetails.tsx`, `src/screens/TrustTaskApprovalModal.tsx`; `task-consent/request/0.1` received in `trust-tasks/module/vtaAgent.ts` | nothing for this plan |
| Flags | `connected-agents/hcp/hcpFlag.ts` (`hcpEnabled = false`), `connected-agents/agentConnectFlag.ts` (off) | release with the flags on |
| Revoke | `hcp/revoke.ts` (once-only `hcp/grants/revoke/0.1`, `active -> revoking -> revoked` after a full re-listing, reads `revocation.notified`), `hcp/reconcile.ts`, `connected-agents/revoke.ts` (by device and key), `connected-agents/linked/revoke.ts`, `hcp/screens/HcpRevokeSheet.tsx`, `connected-agents/screens/RevokeAgentSheet.tsx`, `connected-agents/components/RevokeOutcomeNotice.tsx`, copy in `hcp/copy.ts` | sub-agent sweep by `subtree`, the "incomplete" outcome |
| Directives, rules, audit | `hcp/answersOn/directive.ts` sends `hcp/directives/set`; `hcp/memories/managementPort.ts` has the directives, rules and `audit/verify` ports; `hcp/whatItSaw/*`, `hcp/screens/HcpWhatItSawView.tsx`, `connected-agents/actionLine.ts` | the settings screen, a timeline across grants, the check on the phone |
| Approval rules | `trust-tasks/module/approvalRules.ts`, `approvalsPolicy.ts`, `trust-tasks/screens/VtaAgentSettings.tsx` | shown with the HCP settings |
| Sign-in | `trust-tasks/module/oobSignIn.ts`, `trust-tasks/screens/SignIn.tsx`; stub relying party `e2e/run-signin-member.mjs` | a demo client as relying party |
| Keys and devices | `trust-tasks/module/vtaKeys.ts`, `vtaOwner.ts`, `vtaRotation.ts`, `trust-tasks/screens/VtaCreateAgent.tsx`, `LostPhoneCard.tsx` | key view; restore after the only phone is lost |
| Push | registration with a push gateway (`app/src/push/pushGateway.ts`: `push/register/0.2`, and the wake channel given to the VTA with `device/set-wake`); this repository deploys a gateway (`deploy/keyring-messaging/gateway`); production iOS `aps-environment` absent from `app/ios/AriesBifold/AriesBifold.entitlements` (present only in the PushTest entitlements) | native entitlement in a store build; a VTA wake for a pending HCP consent request, proven at runtime (VTI-Q68) |

Outside this repository: openvti-starter `examples/hcp-schools` (two demo sites driving `vta-agent-memory hcp connect`) and the VTI repository's HCP client crate `vta-hcp-client`. `hcp connect` is not in the upstream agent memory harness: upstream main `c51ae4e69` (v0.8.4) has no such command, and the pull request that would add an optional HCP client behind an `hcp` feature (#72) was closed unmerged. `hcp-schools` pins a prerelease of the harness that has it, tag `v0.8.4-fork.14`. **Decision:** the demo page (7.5) pins that same prerelease. The ask to land `hcp connect` in the upstream harness is VTI-Q69; it blocks nothing while the pin holds. Fallback: a small command-line wrapper we write over `vta-hcp-client` (a Rust library with no binary today), which the demo page spawns in place of the harness. What each needs from the harness and the VTA is camp-keyring-plan §10.1.

## 3. Design

### 3.1 Actors and trust model

Keyring is the HCP Management Client and approver for the person's VTA; it holds the VTA admin key and manages the other keys on the VTA. The VTA is the HCP provider: it checks grant status on every request (`HCP 2.0-draft-3` §6.2.2), holds standing rules, directives and approval rules, and keeps both audit logs. An HCP client (the demo page, or any agent host) talks only to the VTA, and, to check a member's sign-in, to a community's VTC (§3.8). Keyring never opens a channel to a client and no client can reach Keyring; its one outbound message to a client is the VTA's address at the one-scan start (§3.2). A community's VTC is reached by Keyring only as a member signing in (§1.5).

### 3.2 Approvals

- A request arrives as a pending HCP grant request at the VTA (one-scan start: the client shows a code, Keyring tells the client which VTA to ask, the VTA fetches the request) or as a `task-consent/request/0.1` for a task the VTA runs. **Both reach Keyring the same way:** the VTA obtains the person's consent to an HCP grant through its consent request and decision, bound to the digest of the grant request (VTI-HCP-040, VTI-APV-004), and writes the `HCP 2.0-draft-3` §6.1.6 items as effects under its signature: the client and its operator, each category, each purpose, the longest use of a copy, the term and the expiry (VTI-HCP-041). The VTA at `7dc6564ff` does so (`vta-hcp/src/request.rs`, effects written as `task-consent` effects). The client's operator comes from its registration or the VTA's configuration, never from the request; any other party the request names is the client's unverified statement (VTI-HCP-041).
- **The one-scan start's hand-off** is today's "Which VTA?" flow (`trust-tasks/module/vtaAskFlow.ts`, `vtaAskSend.ts`): after the person's Yes, Keyring makes a fresh `did:peer` on the client's own mediator, sends the one message carrying the VTA's DID, and closes the session; nothing about the person but the VTA's address is sent, and nothing can reply. Every later message from the client goes to the VTA. **Assumption:** this outbound, reply-less address hand-off is a bootstrap disclosure, not an integration point, so it meets §1.5 principle 1. Fallback: the client is given the VTA's DID by the person (pasted or typed, as agent pairing's `--vta-did`), and Keyring sends nothing to the client; under this fallback only, "Agent settings" shows the address for the person to give (§6.2, "Your VTA's address").
- **From the scan to the approval** (Brendan and Alberto, 2026-12-22). After "Continue" has sent the address, "Which VTA?" stays open and waits for the site's request: "Sent. Waiting for the site's request…". When the VTA holds the request, the screen reads "A request arrived from the site you scanned." with "Review request", which opens "Approve a request" (§6.2). Keyring offers "Review request" only for a request whose client is the one this scan addressed; any other request that arrives meanwhile waits under "Requests" and is not offered here. If 7.3 finds that the phone cannot tell which client a request comes from, the "Open Requests" fallback below applies. Nothing opens by itself: the person taps the button, and the rule of "Where a pending request waits" (below) stands. If no request arrives within 60 seconds (**Assumption:** the wait is 60 seconds; Brendan and Alberto have not set a number. Fallback, same step: any other wait changes only this number), or the person goes back, the screen reads "No request yet. When “<site>” sends it, it waits under "Requests"." with "Done", and the request, when it comes, waits under "Requests". The existing "One scan for an agent" path (`trust-tasks/module/vtaAsk.ts`) is not this path: it ends at "Connect an agent". **Assumption:** the request's `hcpLink`, read by "Which VTA?" while it waits, opens the HCP approve screen for that request; it is not yet checked. The link only names which request to open; everything "Approve a request" shows is read from the VTA. Fallback, same step: "Sent" offers "Open Requests" in place of "Review request", and the request waits under "Requests" as before.
- **The same phone.** A page opened on the phone that holds Keyring shows "Open in Keyring" beside its code ("On this phone? Open it directly."): the button opens the same "Which VTA?" code in Keyring, as a scan would, and the flow is the same from "Which VTA?" on. A link opens "Which VTA?" and nothing more: it never skips that screen, and nothing is sent before "Continue". "Which VTA?" opened from a link adds the line "Opened from a link on this phone." **Assumption:** Keyring opens a "Which VTA?" code from a link as it does from a scan; it is not yet checked. Fallback, same step: the page shows the code only, and a person on one phone uses a second screen to scan it.
- **Action framing.** An action (for example, submitting a form to an outside site) is shown as a grant whose purpose text names the action, with a short use-until (default 10 minutes, maximum 60). **Assumption:** the grant can be shown as one use ("Once, within 10 minutes"). Neither HCP Draft 3 nor Draft 4 has a one-use term, and the VTA's `hcp/grants/request` 0.1 to 0.3 has only `temporary` and `persistent` (read at `7dc6564ff`); VTI-Q57 asks for one. Fallback (7.2): the request is a `temporary` grant with the shortest term the VTA accepts, and "When" reads "Within <n> minutes". Keyring adds nothing on the wire: it renders `purpose`, `requester` (client and operator), `items` (categories) and `term` from the consent request's effects. A request whose term is not `temporary`, or whose expiry exceeds 24 h, is refused as today, and so is a one-use term over 60 minutes (7.2); both show the refused-term words of §6.2. A request is an action request when its purpose names a recipient as below; every other request is a read request.
- **The action variant of the approve screen** (§6.2, mockup 16) replaces the read rows with "What it will do" (the action named by the purpose), "Sent to" (the recipient, always marked as the tool's own statement, not checked, as VTI-HCP-041 requires of a party the request names), "What it sends" (the item names, from `items`) and "When" ("Once, within 10 minutes"), and its notice reads "Approving lets this tool do this once." The read wording ("lets this tool read what is listed") is not used for an action.
- **How the recipient is carried.** **Assumption:** the recipient travels in the purpose's description, as a trailing "Sent to: <recipient>" line that the client writes and Keyring splits off for the "Sent to" row; HCP's purpose is a code with a description the person reads (`HCP 2.0-draft-3` §6.1.5.2), and neither HCP nor the VTA's `hcp/grants/request` 0.1 to 0.3 has a recipient field (read at upstream `OpenVTC/verifiable-trust-infrastructure` main `7dc6564ff`). VTI-Q57 is extended to ask for a structured recipient field. The row reads "<recipient>, as the tool states it. Not checked." Fallback: with no "Sent to:" line the screen shows "Sent to" / "Not stated by the tool" and the person decides on the purpose text alone.
- **Where a pending request waits.** A pending request never opens a screen by itself; it waits in "Requests" until it is answered or expires (Alberto, 2026-12-22). A tool's request (and a web space request) is listed under the existing "Requests" row on the "Your agent" home ("1 waiting"), as the agent's other requests are; "Requests" lists them oldest first, each row "<client> asks to read <categories>" with "Answer by <time>", and a row opens "Approve a request" (§6.2).
- **Fail-closed.** No answer by the request's expiry means declined; Keyring shows the expired state and sends nothing. The approve screen says when that is: "Answer by <time>", from the consent request's expiry (§6.2).
- **A request that asks to write.** A request that asks to write is not approvable until the notes-and-review work is scheduled: the screen says Keyring cannot yet let a tool add notes, and offers only Decline. This covers context requests: an HCP grant request in which any category asks for `write` (scope `hcp:{category}:write`), in the read or the action form; any category that asks for something other than read, including a scope Keyring does not know, is treated the same way; the whole request is refused, with no approval of its read part. The approval flow refuses it as well as the screen hiding "Approve". It does not cover a web space folder grant whose `act` has `write`, which is another grant type with its own approve screen (`web_space_subtask.md`). Step 7.20 (this plan's §3.10; in the Appendix) lifts the rule.
- **An answer that was not confirmed.** An approval can reach the VTA while its confirmation is lost on the way back, so after 30 seconds with no confirmation Keyring never says that nothing was shared, and never sends the answer again on its own. "Check again" first reads the request's state from the VTA (the consent requests it still holds, and `hcp/grants/list/0.1` for a grant naming the request's thread, as `approveFlow.ts`'s `alreadyApproved` already does): still pending, the approve screen again; a grant issued, the approved state; declined, the declined state; expired, the expired state; still unreachable, the not-confirmed state again. A consent decision is single use (VTI-APV-004), so a second answer to a decided request is refused by the VTA in any case.
- **Two linked phones.** Each phone reads the request from the VTA before it shows "Approve" and "Decline". A request with a grant for its thread that this phone holds no record of approving, or one the VTA no longer holds as pending before its expiry, was answered on the other phone: Keyring shows "Answered on your other phone." and no controls (frame A3o, step 7.23). **Assumption:** a decision on one phone is visible to the other this way; reason: the grant is the VTA's (`hcp/grants/list`), and the consent request is single use. Fallback: the other phone shows the approve screen, the VTA refuses its late answer as already decided, and Keyring shows A3o on that refusal.
- **Approval records** pending for a grant that is revoked meanwhile are removed (`hcp/reconcile.ts`) and never answered.

### 3.3 The grant layer: one grant record, one "Who can read it" screen

This plan owns the grant layer every grant type uses. `web_space_subtask.md` registers its `pws` type on it and depends on this plan only; nothing here depends on that plan, and with its adapter absent only `hcp` rows show. Built by step 7.19; web_space_subtask step 7.1 keeps its id as a stub pointing here.

`packages/core/src/modules/grants/grantRecord.ts` (new):

```ts
export type GrantType = 'hcp' | 'pws'
export type GrantState = 'pending' | 'active' | 'revoking' | 'revoked' | 'incomplete'
export interface GrantRecord {
  grantType: GrantType
  id: string                    // HCP grant id, or the web space capability id
  grantee: { name: string; did?: string; kind: 'client' | 'agent' | 'person' }
  scope: { label: string; path?: string }   // HCP: categories; PWS: the folder or file path
  actions: ('read' | 'write')[]             // HCP: ['read'] (write grants for tools are not in this plan, §3.10)
  purpose?: string              // the purpose the grant was approved for, as the VTA lists it
  until: string                 // ISO 8601 instant
  state: GrantState
  parentId?: string             // the grant this one was narrowed from (a sub-agent's)
  remaining?: string[]          // set when state is 'incomplete': names of what still has access
}
```

- One adapter per grant type maps the type's own record to `GrantRecord` and back, and supplies `revoke(id)`, `list()` and a section title. This plan ships `grants/adapters/hcp.ts`; `useGrants()` merges every registered adapter's list. A record with an unknown `grantType` is skipped and logged without its contents. An adapter's calls are Trust Tasks to the VTA (or to a VTC); an adapter that calls anything else is not accepted (§1.5).
- **HCP records are not migrated.** `HcpConnection` (`connected-agents/hcp/types.ts`) stays the stored shape; the `hcp` adapter maps it on read with `grantType: 'hcp'`. Older app versions never see a `GrantRecord`.
- `MemoryAccessRow` becomes `GrantRow`, rendering any `GrantRecord`: grantee name, what it can read, until when, and the state (`active`, `revoking`, `revoked`, `incomplete`); a row with `parentId` is indented under its parent.
- **The one "Who can read it" screen** is a new screen in the My Agent tab (`MyAgentStack.tsx`), reached from a row "Who can read it" on the My Agent home. It lists every `GrantRecord`, one section per registered adapter; this plan's section is "Your context" (`hcp`, §6.3). A row opens the grant's details (the existing `HcpAgentDetailsScreen` for `hcp`), whose action is "Revoke"; the sheet and outcomes are §6.5 for every type. Flow D enters here. The Your profile screen keeps its existing "Who can read it" section (heading, rows and tests unchanged, now drawn by `GrantRow` from the same records); it is a section of that screen, not a second screen, and its rows open the same details.
- **The approve sheet** (§6.2) and **the revoke outcomes** (§6.5) are this plan's; another grant type supplies its own rows for them, not a screen.

### 3.4 Safety settings

Three kinds, written to the VTA, each labelled by who enforces it:

| Setting | Stored as | Enforced by | Label |
|---|---|---|---|
| "Never give my context to: <operator>" | `hcp/rules/set` (effect `deny`, operators, categories) | VTA, on every grant present and future (`HCP 2.0-draft-3` §6.3) | "Your VTA enforces these" |
| "Ask me before my VTA runs: <task>" | VTA approval rule (`approvalRules.ts`) | VTA, consent before it runs the task (VTI-APV-004, -008) | "Your VTA enforces these" |
| "Share", "Sign", "Transact": "On its own" / "Needs my approval" / "Never" | `hcp/directives/set` (`permit` / `ask-first` / `deny`), no `operators` = every client | the client, if it claims `directives/2.0` (`HCP 2.0-draft-3` §6.4) | "Connected tools are asked to follow these" |

**Whom "Never give my context to" can name.** Only an operator of a tool that has asked this VTA can be named (Alberto, 2026-12-22): the picker offers the operators of tools that have asked this VTA before, from its grants and requests, and a person cannot type in one no tool has shown yet. "Ask me before my VTA runs" opens the existing "Ask me before…" screen, with the tasks Keyring already names; there is no second list.

Error behaviour: a write the VTA refuses leaves the old value shown and an error notice; nothing is shown as saved until the VTA lists it back (`hcp/directives/list`, `hcp/rules/list`).

### 3.5 Revocation (refuse the next request)

Order on "Revoke": (1) `hcp/grants/revoke/0.1` once; (2) for an agent, remove its ACL entry with `acl/revoke/0.3` (`trust-tasks/module/vtaDevices.ts`, asked first, with 0.2 and 0.1 below it; agent-connect §3.9) and sweep the entries it re-delegated by listing in the `subtree` direction (VTI-ACL-081); (3) re-list; the record becomes `revoked` only when a full listing shows no entry in the revoked scope (VTI-ACL-082); any that remain make it `incomplete` with their names; (4) read `revocation.notified` from the audit log as today (`delivered` = told, `abandoned` = not told) and show the use-until time. Until step (3)'s full listing confirms, the sheet reads "Revoking "<client>"…" and never "Revoked."; only then the done outcome (§6.5). The HCP notice is the best-effort stop signal; nothing waits for the client. Offline: the local `revoking` record is the queue, retried at app start, on opening the list and on "Try again". Disabling a device (`device/disable/0.1`) writes no revocation record; only `acl/revoke` does (step 5).

**A sub-agent's access ends only with its tool's revoke** (Alberto, 2026-12-22): its row carries no "Revoke" of its own and opens its tool's details; revoking the tool ends it too, through the sweep of step (2).

**Revoked on the other phone.** "Who can read it" lists from the VTA on every open and refresh, so a grant revoked on a second linked phone is gone from the list (frame D0s, step 7.23). If this phone's sheet is already open, step (1) is preceded by a read of the grant: a grant the VTA lists as revoked shows "Already revoked" and nothing is sent (frame D2o).

**(5) Reconnecting a revoked agent.** A VTA that keeps revocation records writes one for the agent's DID in the same operation as step (2) (VTI-ACL-083); the record does not expire (VTI-ACL-085), and the VTA refuses any later write that would give that DID an entry in the revoked scope, with the code `subjectRevoked` (VTI-ACL-086), until the record is lifted (VTI-ACL-087). So connecting the same agent again is refused: Keyring shows "This agent was revoked." (§6.11, mockup 24, Flow L) and offers no retry. The agent can come back as a new agent with a new DID through agent-connect's pairing. Lifting a record is an administrative act the VTA audits at its highest severity (VTI-ACL-087, -088); at VTA `7dc6564ff` it is the operator command `vta acl lift-revocation` (`vta-service/src/acl_cli.rs`), and no Trust Task for it was found, so Keyring offers no lift (VTI-Q66). Revocation records are in VTA `3f2a8411e` and later, not in the lab pin 0.100.0: against the lab VTA, connecting the same agent again succeeds as before, and 7.22 is proven with a fake VTA. An HCP client (the demo page) holds a grant, not an ACL entry, so after a revoke its new request is a new request (Flow A) and nothing of the old grant is reused.

### 3.6 Activity

Built from `hcp/audit/read` (events `context.read`, `grant.issued`, `grant.revoked`, `revocation.notified`) and the VTA audit log; filtered per client and per grant only when Activity is opened from a grant's details (the all-tools view has no filter), with sub-agent lineage from the ACL entry that authorised each act (VTI-ACL-072). The log check calls `audit/verify/0.1` (`https://trusttasks.org/spec/audit/verify/0.1`, `managementPort.ts` `AUDIT_VERIFY`, which Keyring already sends) on the latest signed checkpoint; the VTA serves it (`vta-sdk/src/trust_tasks.rs`, `TASK_AUDIT_VERIFY_0_1`, at the lab pin `0faeda7d` and at main `61e6a2707`), and it is registered at `trustoverip/dtgwg-trust-tasks-tf` `72b57266c` (`specs/audit/verify/0.1`). The older `openvtc/vtc/audit/verify/1.0` is the VTC's REST task (`GET /v1/audit/verify`), listed as retired in the VTI repository's `trust-tasks/index.json` and superseded by 0.1; Keyring does not call it; a failure shows the error state and never hides entries. No payload is ever shown or logged.

### 3.7 Onboarding, key view, recovery

- **Guided start:** after create or join (existing screens), an explainer, a first low-risk request, and a practice revoke. The first request starts with the person scanning the demo page's code; Keyring never asks a client for a request (Alberto, 2026-12-22). Copy never promises protection outside the VTA.
- **Recovery:** restore the admin key onto a new phone after the only phone is lost, then review and revoke grants. Conditional on VTI-Q56; **Fallback:** today's remove-then-rotate from a second linked device, and copy that says a lost only-phone cannot be recovered yet.

### 3.8 Our own demo client

A demo assistant page in openvti-starter, beside `examples/hcp-schools`, reusing its `hcp-site` code (what it relies on from the agent memory harness is camp-keyring-plan §10.1). It is a small chat: one thread with a thin script (Brendan and Alberto, 2026-12-22). The person writes to the assistant; when its answer first needs her context, it shows the connect code in the thread (with "Open in Keyring" for the same phone, §3.2), asks her VTA for context with a purpose and a time frame through the existing HCP client, and answers in the thread from what it read. Before that the chat works with nothing connected. The chat shows its own waiting, answered, declined, expired and revoked states (§6.12); it learns the answer from the VTA, never from Keyring. The chat stays on the page: Keyring has no chat with the tool. A second page of ours, a research assistant with its own job and look, reads the same notes under its own grant, so the second tool of the whole journey is a different app (step 7.13). It also offers sign-in with Keyring through a community, declares `directives/2.0` and refuses uses a `deny` covers, and offers a choice between two model providers (steps 7.6, 7.9, 7.16). It is the counterpart in every test of this plan. **What "share" means on the demo page:** its "Share this summary" action, which sends what it made from the person's context outside the page; with "Share: Never" that action is refused, with "Not shared. Your safety settings say Share: Never, and this page follows your rules." (Alberto, 2026-12-22). The page names the model provider it answered with; the approve screen names the operator, not the providers (US-34).

**Sign-in is optional** (Brendan and Alberto, 2026-12-22): the chat header offers "Sign in with your community (optional)", and the chat runs the same without it, so nothing waits on VTI-Q67. Signed in, the page shows "Signed in as <name>, a member of <community>".

**Sign-in through a VTC.** The demo page is not itself an `auth/oob` relying party: Keyring would then send its claim to the page, a channel to a client. The lab stack's VTC (openvti-starter's `vtc` compose profile, started for these runs) is the relying party, as in Keyring's existing community sign-in (`trust-tasks/module/oobSignIn.ts`: the endpoints come from the community's verified DID document, the claim goes to the community, and the person's VTA signs `identify` and `grant` as the persona). The person joins the lab community once; the page sends them to the VTC's member portal to sign in and then reads who is signed in from the VTC (openvti-starter `@starter/vtc-client` `memberProof()`, member portal `/v1/member/me`). **Assumption:** the page can rely on the VTC's member session for that person; the VTC's member session serves its own portal today, so this is a dependency on the VTC (VTI-Q67; camp-keyring-plan §10.1). Fallback: the page identifies the person by the VTA that answered its grant request and offers no separate sign-in; 7.6's acceptance is then the grant's requester shown as signed in.

### 3.9 Extension points

Each point is generic: any party may connect. With nothing connected, the default applies and everything in this plan still works. The extension contracts X-1 to X-4 below propose what some of these points would carry; the rows name them. Each point terminates at the VTA or a VTC (§1.5 principle 1); none reaches Keyring.

| # | Point | Contract | Terminates at | Initiates | Default when nothing is connected | On/off for the person | Stub test |
|---|---|---|---|---|---|---|---|
| 3.9.1 | HCP client (any agent host or community AI front end) | HCP 2.0-draft-3: `hcp/grants/request`, queries under the token, the revocation notice; optional `directives/2.0` claim | VTA (HCP provider) | client | our demo client (§3.8) | approve or decline its request; revoke its grant | demo client and the HCP suite fixtures (`hcp-suite-41f32f7f2`); the suite has no revocation tests, so refusal after revoke is proven by the lab run (7.4, §8.2) |
| 3.9.2 | Personal-space host | `web_space_subtask.md` §3.6 | VTA: it issues the capability, and the host's status check on every request goes to it | VTA issues, host checks | VTA fixture host | per-grant approve and revoke | fixture host |
| 3.9.3 | Approval-request source | an HCP grant request framed as an action (§3.2), or `task-consent/request/0.1` from the VTA; who is asking may carry a verification state (X-4, proposed) | VTA: the request is held there and reaches Keyring only as the VTA's pending request | client or VTA | none: no requests arrive | decline; standing rule "Never give my context to" | fake VTA pushing a request |
| 3.9.4 | Safety-settings consumer | reads `hcp/directives/list` and `hcp/rules/list` from the VTA under its own grant, or receives directives with each disclosure (`HCP 2.0-draft-3` §6.4); proposed: X-1 (a permitted enforcer finds and reads them) and X-4 (the consumer's verification state) | VTA | consumer | settings bind the VTA and declaring clients only | the settings screen | fake client that reads and applies a `deny` |
| 3.9.5 | Activity / audit-event subscriber | `hcp/audit/read` under a grant the person approves, or the VTA's audit log read under such a grant; read-only; proposed: X-2 (receipts appended) and X-3 (a pushed change feed) | VTA | subscriber | Keyring's own activity view only | approve or revoke the subscriber's grant | fixture audit log with a checkpoint |
| 3.9.6 | Stop-signal receiver (best effort) | the HCP revocation notice (`HCP 2.0-draft-3` §6.2.3), sent by the VTA to the client's notification endpoint; a refused request is itself a notice (`HCP 2.0-draft-3` §6.2.2); proposed: X-3 (the change feed) | VTA: the notice originates there; the receiver is a subscriber of the VTA | VTA | refusal of the next request only | none beyond revoke | fake endpoint that records the notice; a dropped endpoint shows "not told" |
| 3.9.7 | Sign-in at a third-party client, through a VTC | `auth/oob` at a community's VTC member portal, as Keyring's existing community sign-in; the client reads the member session from the VTC (§3.8) | VTC (relying party); the person's VTA signs `identify` and `grant` | the VTC's portal shows a code | no sign-in; the client asks for context only | the person scans or does not | `e2e/run-signin-member.mjs`, which plays the community's member portal |

**An enforcement extension (optional).** Extended control (§1.5 principle 2) attaches here and nowhere else: as a subscriber of the VTA at 3.9.5 and 3.9.6, as an HCP client at 3.9.1, or through a Trust Task contract we define and serve at the VTA. It has no route to Keyring and no row of its own, no step waits on it, and no screen changes when one is connected.

**Other extensions.** Other extensions, for example other agent hosts or enforcement extensions, can be added later through these extension points. Any agent host or community AI front end becomes an HCP client of the person's VTA at 3.9.1, built on its side, optionally with sign-in at 3.9.7. Keyring needs no specific code for one: its grant is one more row, revoked like any other, and no step names one. A representative (a family member, a caregiver or a legal representative) managing someone else's grants is a noted future extension, not designed here.

#### Extension contracts X-1 to X-4

Four contracts that an outside party could build against, each ending at the VTA (§1.5 principle 1). Each is **a proposal, not a promise**: it records what we would serve or call, the upstream ask that would make it real, and the default that holds with nothing connected. Their ids are stable, as step ids are (§7.0). The extension points above refer to them; stub tests for them are not in this plan (§1.2), and no step waits on them.

| Id | Contract | Extension points | Upstream ask | Default when nothing is connected |
|---|---|---|---|---|
| X-1 | Safety preferences read by a permitted enforcer | 3.9.4 | VTI-Q61 | settings bind the VTA and declaring clients only (§3.4) |
| X-2 | Action receipts appended to the VTA audit log | 3.9.5 | VTI-Q62 | Activity shows the VTA and HCP logs only (§3.6) |
| X-3 | Permission-change feed to permitted subscribers | 3.9.5, 3.9.6 | VTI-Q63 | a client learns of a revoke from the HCP notice or the refusal of its next request (§3.5) |
| X-4 | Agent verification state | 3.9.3, 3.9.4 | VTI-Q65 | "Who is asking" shows the name from the VTA's registration of the client, or the client's own name marked "The tool's own name. Not checked." (§6.2) |

- **X-1: Safety preferences for a permitted enforcer.** *Initiates:* the enforcer, an HCP client of the person's VTA. *Exchanged:* the person's directives and standing rules, read with `hcp/directives/list` and `hcp/rules/list` under a read grant the person approved, plus a way to find the person's VTA from an agent's credential (a pointer naming the VTA that holds its principal's safety preferences). *Default:* as in the index. *On and off:* the person approves the enforcer's grant on the approve sheet and revokes it in "Who can read it". *Ask:* VTI-Q61 (the pointer, and whether a non-client enforcer may read the lists). *Fallback:* the enforcer is an ordinary HCP client that receives the directives with each disclosure (`HCP 2.0-draft-3` §6.4), and the person starts it with the one-scan start (§3.2); no pointer is needed.
- **X-2: Action receipts.** *Initiates:* a permitted party (an agent host or an enforcement extension), after it acts. *Exchanged:* one receipt per action appended to the VTA's audit log: who acted, under which grant, the action named as in its purpose, the time and the outcome; never a payload. *Default:* as in the index. *On and off:* the receipt right is part of a grant the person approves and revokes. *Ask:* VTI-Q62. *Fallback:* no receipts; Activity keeps to the VTA and HCP logs, as today.
- **X-3: Permission-change feed.** *Initiates:* the VTA, pushing to subscribers. *Exchanged:* grant issued, narrowed and revoked events and changes to directives and standing rules, each with its grant id and time and no payload. *Default:* as in the index. *On and off:* the subscriber holds a grant the person approves and revokes. *Ask:* VTI-Q63. *Fallback:* the subscriber polls `hcp/audit/read` under its grant (3.9.5) and receives the HCP revocation notice (3.9.6).
- **X-4: Agent verification state.** *Initiates:* Keyring, reading what the VTA holds about an agent or client. *Exchanged:* a verification state per ACL identity or HCP client ("verified by <issuer>" or none), from a credential the agent presented to the VTA. *Default:* as in the index. *On and off:* nothing to switch: when the VTA holds a state, the approve sheet and "Who can read it" show "Verified by <issuer>" under the name, in place of the "Not checked" line (§6.2); the person's decision always takes precedence over it, and no request is refused for lacking one. Precedence is ours to set and needs no VTI decision. *Ask:* VTI-Q65 (where the VTA would hold the state and how Keyring reads it). *Fallback:* no line is shown.

We do not adopt holding an action pending the person's confirmation at an outside service, nor halting running processes: the first is the action approval of §3.2 at the VTA, the second is the best-effort stop signal (3.9.6, §1.2).

### 3.10 Notes a tool adds: write grants and review

**Not in this plan.** Unscheduled; nothing scheduled depends on it.

Step 7.20 (in the Appendix) would build this on HCP tasks the VTA already serves, under VTI-HCP-060 to VTI-HCP-064 (`spec/10d-vta-hcp.md` at `1719ed49e`). The facts below were read at upstream `OpenVTC/verifiable-trust-infrastructure` main `7dc6564ff`, not at the pinned `external/` clone, which is older; the pinned lab VTA image (openvti-starter `pins.json`, 0.100.0) already includes them.

- **A write grant.** A tool asks for `write` beside `read` on named categories (scope `hcp:{category}:write`, `HCP 2.0-draft-3` §6.1.1, §6.1.5). The approve sheet shows the write variant (mockup 21; in the Appendix), and the grant's `GrantRecord` has `actions: ['read', 'write']` (§3.3). A write may assign on create only categories the grant may write, and never adds a category to an existing entry (`HCP 2.0-draft-3` §4.5).
- **What a tool may write.** Under its token the VTA accepts `person-declared` entries (what the person told the tool) and `issuer-attested` ones, and needs `write` on every category the entry names (`vta-hcp/src/entries.rs`). The VTA records the writer as `submittedByClient` and the grant as `authorizedUnder` in the entry's provenance; the client cannot supply them (`HCP 2.0-draft-3` §3.5). The VTA refuses a `model-inferred` create under any grant ("this provider does not accept model-inferred entries"), because accepting one obliges it to claim the Memory Manager profile (`HCP 2.0-draft-3` §4.7, §15; VTI-HCP-060).
- **How many notes a tool may keep.** The VTA bounds the live entries one client has created in one trust context and refuses a create past the bound with a retry time, storing nothing and auditing the refusal; the person's own writes are not counted (VTI-HCP-062). The VTA at `7dc6564ff` and at the lab pin does so (`vta-hcp/src/store.rs`, `HcpError::EntryLimitReached`, answered as `unavailable` with a `retryAfter` of one hour). Keyring shows the limit on "What tools added" for a tool whose create was refused (§6.10, frame K2c, mockup 25). **Assumption:** a rejected note (status `deleted`) no longer counts towards the bound, so rejecting frees room; reason: VTI-HCP-062 counts entries "neither withdrawn nor erased". Fallback: the body reads "It can add more later." **Assumption:** the audited refusal is readable from the VTA audit log under the client's id; fallback: no notice, and the tool reports its own refusal.
- **Inferences.** An agent with a VTA ACL entry may write through `vta/memory`; the VTA stores that write `model-inferred` with low confidence, withholds it from every HCP client, and marks it for the Management Client with `record.metadata.hiddenFromContextClients: "model-inferred"` (`docs/05-design-notes/hcp-memory-one-store.md`, accepted upstream; `vta-hcp/src/entries.rs`; VTI-HCP-063, VTI-HCP-064). Confirming such an entry records a disposition and does not make it disclosable. The person adopts it instead with "Add to my profile?" (this plan's §6.10), which writes a `person-declared` copy as the Management Client. VTI-Q60 asks for the one remaining gap: a tool writing `model-inferred` under an HCP write grant, and a confirmed `model-inferred` entry becoming disclosable (the Memory Manager profile; `HCP 2.0-draft-3` §16.2 for health context). Until then this adoption path is the design, not a fallback in waiting.
- **Review.** "What tools added" (§6.10, Flow K) lists the entries whose provenance names a writer other than the person and whose current version has no confirmation record, read with the Management Client's `hcp/entries/get` and query. **Confirm** and **Reject** send `hcp/entries/confirm` 0.1 with disposition `confirmed` or `rejected` and the `expectedVersion` shown, through the existing `managementPort.ts` `confirmEntry`. The VTA appends a confirmation record (`HCP 2.0-draft-3` §3.8: `confirmedBy`, `confirmedAt`; it does not carry over to a new version), sets a rejected entry `deleted` and a confirmed one `active`, and logs `context.confirmed` (`HCP 2.0-draft-3` §8.1). There is no separate reject task and no pending entry status: a tool's new entry is `active` and unconfirmed from the start (`HCP 2.0-draft-3` §4.2.4).
- **A note that changed meanwhile.** A version mismatch fails with the VTA's `hcp:versionConflict` (HCP's code is `version-conflict`, `HCP 2.0-draft-3` §5.2.4, §5.5) and changes nothing; Keyring shows the conflict state (mockup 23) and lists the entry again, as the existing memory editor does (`MemoryItemSheets.tsx`, outcome `conflict`).
- **Task versions.** At the baseline Keyring sends `hcp/entries/create` 0.1 (`hcp/newMemory.ts`), and already prefers `hcp/entries/revise` 0.3 and `withdraw` 0.3 with the management purpose (`managementPort.ts`, `HCP_ENTRIES_REVISE_VERSIONS`). Step 7.20 adds `hcp/entries/create` 0.2 to the same newest-first ladder, with the management purpose. The VTA has served create 0.2 and revise 0.3 since upstream `242c47957`, and both require a `purpose` "approved by the covering grant" (their bundles under `vti-specs-hcp/trust-tasks/hcp/entries/`).
- **The purpose of a write.** A VTA accepts a client's write only under a grant that gives `write` on every category written and approves the purpose the write states (VTI-HCP-061); HCP Draft 4 (`loyalagents/hcp-spec` main `269a4eec7`, untagged) makes that write `purpose` part of the specification (`HCP 2.0-draft-4` §6.1.5.2), and Draft 3 does not require it. `purpose` here means what a grant was approved for, shown as "What for" on the approve sheet and as "For: <purpose>" in Activity; `web_space_subtask.md` uses it with this meaning. **Assumption:** the purpose shown on the write sheet ("What for") is the purpose the tool states with each write. Fallback: none is needed for writes, because a VTA that follows VTI-HCP-061 refuses a write whose purpose its grant does not approve; 7.20a's write leg needs a VTA that serves create 0.2 (the lab pin does), and against an older VTA the leg is not run and the review screen still lists whatever notes exist.

## 4. Constraints (cited)

- `HCP 2.0-draft-3` §6.2.2: "the HCP Provider MUST determine the grant's current status on every request"; "The revocation event MUST be appended to the audit log within 60 seconds."; "What the client does with its copies remains the client's responsibility".
- `HCP 2.0-draft-3` §6.2.2 (Revocation Propagation): "A request that fails because its grant has been revoked is itself a notice." The notification itself is `HCP 2.0-draft-3` §6.2.3.
- `HCP 2.0-draft-3` §6.3: a standing rule "governs every grant", and "the HCP Provider enforces it on every grant, present and future."
- `HCP 2.0-draft-3` §6.4: `ask-first`: "the client MUST obtain the Context Subject's confirmation each time before taking it."; "The HCP Provider cannot observe what a client does with a directive."
- VTI 03a, VTI-ACL-080: "Removing or narrowing an entry MUST take effect at the next authorization decision made under it."; VTI-ACL-081: "A sweep intended to revoke authority over a context MUST enumerate entries using the `subtree` direction"; VTI-ACL-082: "A node MUST NOT report a revocation as successful while any entry granting authority within the revoked scope remains effective."; VTI-ACL-073: a re-delegated entry "MUST NOT be wider in any axis than the entry it derives from."
- VTI 10d (`1719ed49e`), VTI-HCP-040: "A VTA MUST obtain its principal's consent to a grant through the consent request and decision of the Approvals chapter, bound to the digest of the grant request"; VTI-HCP-041: "The Client Operator MUST come from the client's registration or the VTA's configuration, never from the request; a party the request names MUST be shown as the client's unverified statement.".
- VTI 03a (`1719ed49e`), VTI-ACL-085: "A revocation record MUST be durable. It MUST NOT expire"; VTI-ACL-086: "A node MUST refuse any write that would leave a subject holding an entry whose reach overlaps that subject's revoked scope"; VTI-ACL-087: "A node MUST remove a revocation record only by lifting it".
- VTI 03b, VTI-APV-004 (bound to the payload digest, single use), VTI-APV-008 ("A consent request MUST expire"), VTI-APV-011 (the description identifies "the operation, the party requesting it, the context it acts in, and the effect of approving it").

## 5. Decisions and rejected alternatives

1. **Action approval as action rows on the VTA's consent request for an HCP grant.** An HCP grant is always approved through the VTA's consent request (VTI-HCP-040), so there is no separate choice between a grant and a consent request: the action is a grant whose purpose names it, shown with the action rows, and reaches any HCP client with no new message. Showing it as one use is an assumption (§3.2, VTI-Q57). Rejected: a new "approve an outside action" Trust Task defined outside HCP, because no client or VTA implements it and the HCP grant already carries the purpose and the term.
2. **Refuse-next revocation, not a hard stop**: HCP has a told client stop using its copies, but the provider cannot observe it (`HCP 2.0-draft-3` §6.2.2, §6.2.4), and VTI-OPR asks only that a delegate's authority be withdrawn. A hard stop needs a cancel hook in every agent host; that is the stop-signal extension point, best effort.
3. **Settings labelled by enforcer**: rejected one undivided list, because it would present directives as enforced.
4. **Sweep, not trust a cascade**: VTI-ACL-081/082 require the caller's sweep to be complete; we do not rely on an automatic cascade until VTI-Q55 is answered.
5. **Our own demo client**: rejected waiting for an outside client, because everything here must be provable on our own stack, without work outside this plan.
6. **Closed-app alert** (decided): it is requested (the capabilities sheet's notifications row, 13), and a native change means the release needs a store build. The push gateway is not the gap: Keyring already registers with one and this repository deploys one (§2); the open part is the VTA's wake for a pending HCP consent request (VTI-Q68), with the next-open fallback (7.15).
7. **Sign-in through a VTC, not at the client** (§3.8): rejected, the demo page as its own `auth/oob` relying party, because Keyring would then send the claim to a client, against §1.5 principle 1.
8. **No lift of a revocation record from Keyring** (§3.5 step 5): rejected, a "Let it back in" action, because a lift is an administrative act the VTA audits at its highest severity and no Trust Task for it was found (VTI-Q66); the agent comes back as a new agent instead.
9. **Extended control only through the VTA** (§1.5 principle 2): rejected, a hook from an outside enforcement service into Keyring (a callback, push channel or SDK in the app), because it would give a third party a private channel into the app; and rejected, naming any one extension in a step, because the product must be complete without one.
10. **Revoke from the list row, with the confirmation kept** (7.24): one tap on a row's "Revoke" opens the same sheet. Rejected: revoking on the row tap alone, because a revoke cannot be undone and an accidental swipe would end a tool's access.
11. **Never re-send an unconfirmed answer blind** (§3.2): rejected, "Try again" re-sending the approval, because the first one may have reached the VTA.

### 5.1 Assumptions

Every assumption the plan makes, in one place. Each is also stated where it is used. "Investigated" says what was read before assuming.

| Assumption | Where | Reason | Fallback | Investigated |
|---|---|---|---|---|
| The VTI requirement texts quoted in §4 are unchanged at the commit VTI ships | §1.3 | the spec is read at main, not a release | re-quote at registration of the §10 asks | read at `dtgwg-vti-spec` main `1719ed49e` |
| The harness prerelease `v0.8.4-fork.14` that `hcp-schools` pins stays usable as the demo page's HCP client until `hcp connect` lands upstream (VTI-Q69) | §2, 7.5 | it is the starter's own pin for its HCP examples | a small command-line wrapper we write over `vta-hcp-client` | the harness at upstream main `c51ae4e69` (v0.8.4) has no `hcp connect`; its PR #72 was closed unmerged; `vta-hcp-client` is a library with no binary |
| A decision on one linked phone is visible to the other as a grant for the request's thread, or as the request no longer pending | §3.2, 7.23 | the grant is the VTA's (`hcp/grants/list`), and a consent decision is single use (VTI-APV-004) | the other phone's late answer is refused as already decided, and Keyring shows A3o on that refusal | `approvals.ts` and `approveFlow.ts` (`alreadyApproved` from `threadApproved`) read; how the VTA withdraws a decided request from a second device was not |
| The one-scan start's address hand-off is a bootstrap disclosure, not an integration point | §3.2 | it is outbound, once, from a one-time address, with no reply path | the person gives the client the VTA's DID; Keyring sends nothing | `vtaAskFlow.ts`, `vtaAskSend.ts` read |
| An action's grant can be shown as one use | §3.2, 7.2 | the person must see that an action happens once | a `temporary` grant with the shortest term; "Within <n> minutes" | no one-use term in HCP Drafts 3 and 4, nor in `hcp/grants/request` 0.1 to 0.3 at `7dc6564ff`; VTI-Q57 |
| The recipient of an action travels as a trailing "Sent to:" line of the purpose | §3.2 | HCP's purpose has a description the person reads; there is no recipient field | "Sent to" / "Not stated by the tool" | no recipient field at `7dc6564ff`; VTI-Q57 |
| The demo page can rely on the VTC's member session for the person | §3.8 | Keyring's community sign-in already works this way | the page identifies the person by the VTA that answered its grant request | `oobSignIn.ts`, the starter's `vtc-client` read |

## 6. UX: screens, states, copy, accessibility

All new screens open in the My Agent tab's stack (`MyAgentStack.tsx`, a tab in `TabStack.tsx`), as the existing HCP screens do, so the tab bar shows with My Agent active (the tab reads "AI agents" when agent connect is on). Copy is English; French and Brazilian Portuguese are added in the same step. Screen readers read each row as "label, value". Strings quoted from existing screens are the English of `packages/core/src/localization/en/en.json` or `connected-agents/hcp/copy.ts` at the baseline, and those screens are unchanged by this plan. Mockups: [`agent_access_subtask/mockups/mockups.ts`](./agent_access_subtask/mockups/mockups.ts), numbered in the order of the walkthroughs below.

### 6.1 Flow walkthroughs

Ten flows. Every frame names the step that builds it and the test that covers it; "existing" marks a test that is in the tree at the baseline and must keep passing, "new" one the step adds. Test paths are under `packages/core/src/modules/`. M below stands for [`mockups/`](./agent_access_subtask/mockups/).

#### Flow A: Connect a client and approve its request

**Who:** the person, on the phone that holds their VTA's admin key.
**Entry:** Keyring's Scan, pointed at the code the demo assistant page shows in its chat when it first needs the person's context (the one-scan start, §3.2), or "Open in Keyring" beside that code on the same phone.
**Preconditions:** onboarded with a VTA; HCP turned on (7.1); the phone online; the demo page (7.5) open in a browser.
**Stories:** US-1, US-2, US-6, US-14, US-34, US-35

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| A1 | Scan (existing scanner, not drawn) | the camera view | points the phone at the page's code | reads the code and recognises a "Which VTA?" request (`trust-tasks/module/vtaAskFlow.ts`) | A2 | 7.5; `trust-tasks/__tests__/VtaAskWiring.test.tsx` (existing) |
| A1p | Scan, camera not allowed (existing, not drawn) | "We need your permission to use your camera" | allows the camera in the OS prompt, or leaves | nothing is scanned until the camera is allowed | A1 or end | 7.5; existing scanner, covered by the whole journey (7.13) |
| A1o | the demo page on the same phone (drawn as [web 01-demo-page-code](./agent_access_subtask/web/01-demo-page-code.svg)) | "Open in Keyring", "On this phone? Open it directly." beside the code | taps "Open in Keyring" | Keyring opens the same "Which VTA?" code, as a scan would (§3.2, "The same phone") | A2 | 7.3, 7.5; `trust-tasks/__tests__/VtaAskWiring.test.tsx` (new: the code from a link) |
| A2 | "Which VTA?" (`trust-tasks/screens/VtaAsk.tsx`, existing; one line added; drawn as [30-which-vta](./agent_access_subtask/mockups/30-which-vta.svg)) | "Let “<site>” send you a request?", "The site's own name. Not checked.", "It only gets your VTA's address. It can't see anything until you approve.", "Continue", "No thanks"; opened from a link (A1o), also "Opened from a link on this phone." (drawn as [extra 04-which-vta-from-link](./agent_access_subtask/extra/mockups/04-which-vta-from-link.svg)) | taps "Continue" | makes a fresh `did:peer` on the client's mediator and sends one message carrying the VTA's DID (§3.2) | A2w | 7.5; `trust-tasks/__tests__/VtaAskScreen.test.tsx` (existing) |
| A2w | "Which VTA?", sending (existing) | "Sending your VTA's address…" | waits | the one outbound message; the session closes and nothing can reply | A2s or A2e | 7.5; `trust-tasks/__tests__/vtaAskSend.test.ts` (existing) |
| A2s | "Which VTA?", sent, waiting (drawn as [32-address-sent](./agent_access_subtask/mockups/32-address-sent.svg)) | "Sent. Waiting for the site's request…"; no button | waits, or goes back | the page sends `hcp/grants/request` to the VTA; Keyring waits up to 60 seconds for it (§3.2, "From the scan to the approval") | A2r or A2n | 7.3; `trust-tasks/__tests__/VtaAskScreen.test.tsx` (new: waits for the request) |
| A2r | "Which VTA?", the request arrived (drawn as [extra 01-review-request](./agent_access_subtask/extra/mockups/01-review-request.svg)) | "A request arrived from the site you scanned.", "Review request" | taps "Review request" | opens "Approve a request" for that request; nothing opened before the tap; a request from any other client waits under "Requests" and is not offered here | A3 | 7.3; `VtaAskScreen.test.tsx` (new: "Review request" opens the request; nothing opens without the tap; a second client's request during the wait does not show "Review request"); lab "connect journey" (§8.2) |
| A2n | "Which VTA?", no request yet (drawn as [extra 02-request-not-yet](./agent_access_subtask/extra/mockups/02-request-not-yet.svg)) | "No request yet. When “<site>” sends it, it waits under "Requests".", "Done" | taps "Done" | the request, when it comes, waits under "Requests" on the "Your agent" home ("1 waiting") and never opens by itself (§3.2) | end, then A3 from "Requests" | 7.3; `VtaAskScreen.test.tsx` (new: the 60-second timeout) |
| A2e | "Which VTA?", failed (existing) | "Your VTA's address could not be sent. Check your connection, then scan the code again.", "Done" | taps "Done" | nothing was sent | A1 | 7.5; `VtaAskScreen.test.tsx` (existing) |
| A2x | "Which VTA?", expired (existing) | "This code has expired. Get a new one from the site.", "Done" | taps "Done" | nothing is sent | end | 7.5; `trust-tasks/__tests__/vtaAsk.test.ts` (existing) |
| A2c | "Which VTA?", declined (existing) | "No thanks" | taps "No thanks" | nothing is sent; the screen closes | end | 7.5; `VtaAskScreen.test.tsx` (existing) |
| A3 | [01 approve](./agent_access_subtask/mockups/01-approve-request.svg) | "Approve a request"; "Who is asking" / "<client>, run by <operator>", with "The tool's own name. Not checked." when the name is the tool's own (§6.2; drawn as [extra 05-approve-no-registration](./agent_access_subtask/extra/mockups/05-approve-no-registration.svg)); "What for" / "<purpose>"; "What it can read" / one row per category with the VTA's description of it; "For how long" / "For <n> hours"; "Answer by <time>"; "Approving lets this tool read what is listed, for this purpose. What it does with what it reads is up to the tool, including which AI company it sends it to."; "Approve"; "Decline" | taps "Approve" | asks for the phone lock | A3w | 7.3; `connected-agents/hcp/__tests__/approveView.test.ts` (extended) |
| A3c | a category's entries (drawn as [extra 03-category-entries](./agent_access_subtask/extra/mockups/03-category-entries.svg)) | the category's name as the title; its entries, read-only; under them "It can also read what you add here until <time>."; no actions | reads, goes back | lists the category's entries from the VTA; nothing changes the request (§6.2) | A3 | 7.3; `connected-agents/hcp/__tests__/categoryEntries.test.tsx` (new) |
| A3p | the OS phone-lock prompt (not drawn) | the OS's own prompt | cancels it, or it fails | nothing is sent; the request stays on screen | A3 | 7.3; `hcp/__tests__/approveFlow.test.ts` (extended: lock refused sends nothing) |
| A3w | [02 sending](./agent_access_subtask/mockups/02-approve-sending.svg) | "Sending your answer to your VTA…", both buttons disabled, with the existing spinner | waits | sends the approval to the VTA and waits up to 30 seconds for the VTA to confirm the grant | A4 or A3e | 7.3; `approveFlow.test.ts` (new case: confirm and 30-second timeout) |
| A3e | [06 not confirmed](./agent_access_subtask/mockups/06-approve-not-sent.svg) | "We couldn't confirm your answer.", "Tap "Check again" to see whether your VTA has it.", the request rows, "Check again" | taps "Check again" | sends nothing; the answer may have reached the VTA with only its confirmation lost (§3.2) | A3k | 7.3, 7.12; `approveFlow.test.ts` (new: lost confirmation shows this state and never "Nothing was shared.") |
| A3k | [06 not confirmed](./agent_access_subtask/mockups/06-approve-not-sent.svg), checking | as A3e, the button reading "Checking…" and disabled | waits | reads the request's state from the VTA before anything is sent again (§3.2): still pending, a grant issued, declined, expired, or not reached | A3, A4, B3, B2 or A3e | 7.3, 7.12; `approveFlow.test.ts` (new: "Check again" reads first; each of the five outcomes; no resend without the read, spy on the VTA port) |
| A3o | [26 answered elsewhere](./agent_access_subtask/mockups/26-answered-elsewhere.svg) | "Answered on your other phone.", "Nothing more to do here.", "Done"; no "Approve" or "Decline" | taps "Done" | the request was answered on the person's other linked phone (§3.2, "Two linked phones"); nothing is sent | end | 7.23; `approveFlow.test.ts` (new: answered elsewhere, from a listed grant and from a refused late answer) |
| A4 | [03 approved](./agent_access_subtask/mockups/03-approve-approved.svg) | "Approved.", "<client> can read what is listed until <time>.", "Done" | taps "Done" | the page reads under the grant; the VTA logs `grant.issued` and each `context.read` | end | 7.3 (screen test, new); lab "connect journey" (§8.2, 7.5) |
| A4f | [17 approved, set limits](./agent_access_subtask/mockups/17-approved-set-limits.svg), the first approval of a client | as A4, with a second action "Set what tools may do" | taps "Set what tools may do", or "Done" | opens "Choose simple limits" (Flow C, frame C0) | C0 or end | 7.7; `approveView.test.ts` (new: the action shows only on a client's first approval) |

**Alternate states:** empty none, because the flow starts from one scanned request and shows no list · error A2e, A3e · waiting A2w, A2s, A3w, A3k · no request yet A2n · answered on the other phone A3o · first approval A4f · expired A2x, then B2 for the request itself · cancel A2c, "Decline" (B3), and back on A3, which leaves the request pending (B1) · permission denied A1p (camera), A3p (phone lock)

#### Flow B: A request expires or is declined

**Who:** the person.
**Entry:** the "Approve a request" screen (A3), or a pending request opened from "Requests" on the "Your agent" home after its expiry.
**Preconditions:** a pending request at the VTA, put to Keyring as the VTA's consent request (§3.2); shown as one use under the §3.2 assumption, or timed.
**Stories:** US-3, US-4, US-5, US-6, US-12, US-39

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| B1 | [01 approve](./agent_access_subtask/mockups/01-approve-request.svg), one use | as A3, with "For how long" / "Once, within 10 minutes" ("For <n> minutes" under 7.2's fallback) | leaves it open, goes back, or taps "Decline" | nothing is sent while the request is open; it stays pending at the VTA until its expiry | B2 or B3 | 7.2; `approveFlow.test.ts` (new: one-use, multi-use, over-limit) |
| B1a | [16 approve an action](./agent_access_subtask/mockups/16-approve-action.svg) | "Approve a request"; "Who is asking" / "<client>, run by <operator>"; "What it will do" / "<action>"; "Sent to" / "<recipient>, as the tool states it. Not checked."; "What it sends" / "<items>"; "When" / "Once, within 10 minutes"; "Answer by <time>"; "Approving lets this tool do this once."; "Keyring can't stop a tool that acts without asking."; "Approve"; "Decline" | taps "Approve" (phone lock, as A3p), "Decline", or leaves it open | as A3w on "Approve"; as B1 otherwise | B1s, B2 or B3 | 7.2, 7.3; `connected-agents/hcp/__tests__/approveView.test.ts` (new: action rows, "Sent to" split from the purpose and always marked "Not checked", no read wording) |
| B1n | [16 approve an action](./agent_access_subtask/mockups/16-approve-action.svg), no recipient | as B1a, with "Sent to" / "Not stated by the tool" | as B1a | the purpose carried no "Sent to:" line (§3.2 fallback) | B1s, B2 or B3 | 7.2; `approveView.test.ts` (new: missing recipient) |
| B1s | [03 approved](./agent_access_subtask/mockups/03-approve-approved.svg), action | "Approved.", "<client> can do this once, until <time>.", "Done" | taps "Done" | the tool acts once under the grant; the VTA logs `grant.issued` and the read it makes | end | 7.2, 7.3; `approveFlow.test.ts` (new: action approved copy); lab "connect journey" action leg (§8.2) |
| B2 | [05 expired](./agent_access_subtask/mockups/05-approve-expired.svg) | "This request has expired.", "Nothing was shared.", "Done" | taps "Done" | sends nothing and drops the local record; the VTA counts the request as declined (§3.2) | end | 7.2, 7.3; `approveFlow.test.ts` (new: expired sends nothing, spy on the VTA port) |
| B3 | [04 declined](./agent_access_subtask/mockups/04-approve-declined.svg) | "Declined.", "Nothing was shared.", "Done" | taps "Done" | sends the decline to the VTA | end | 7.3; `approveFlow.test.ts` (new: decline) |
| B3e | [04 declined](./agent_access_subtask/mockups/04-approve-declined.svg), decline not delivered | as B3 | taps "Done" | keeps the decline and retries it at app start; if it is still undelivered at the request's expiry, the VTA counts the request as declined anyway (fail closed) | end | 7.12; `approveFlow.test.ts` (new: lost connection during decline) |
| B1r | Approve a request, term refused (drawn as [82-refused-term](./agent_access_subtask/mockups/82-refused-term.svg)) | ""<client>" asked for access ending at a time Keyring can't approve, so it was declined.", "Done" | taps "Done" | the request's term is not `temporary`, ends more than 24 hours ahead, or is a one-use term over 60 minutes (§3.2); nothing is approved | end | 7.2; `approveFlow.test.ts` (new: over-limit) |
| B4 | [29 write request refused](./agent_access_subtask/mockups/29-approve-write-refused.svg) | "Approve a request"; the request rows, "What it asks to read and add notes to" / "<categories>"; "Keyring cannot yet let a tool add notes."; "Decline"; no "Approve" | taps "Decline", goes back, or leaves it open | on "Decline" sends the decline; otherwise sends nothing; no path sends an approval | B3, B3e or B2 | 7.3; `approveView.test.ts`, `approveFlow.test.ts` (new: a write request; a scope Keyring does not know) |

**Alternate states:** empty B1n (no recipient stated) · not approvable B4 (the request asks to write) · error B3e, and A3e (then A3k) after "Approve" on B1a · waiting B1 and B1a (pending until expiry), A3w · expired B2 · cancel back on B1 or B1a, which leads to B2 at expiry · permission denied A3p after "Approve" on B1a; declining asks for no phone lock and no OS permission

#### Flow C: Set the safety settings

**Who:** the person.
**Entry:** the My Agent tab, row "Safety settings" (§6.4); or "Set what tools may do" on a client's first approval (A4f), or the guided start's limits page (H1b), both of which open C0.
**Preconditions:** the VTA reachable; 7.7 shipped. While VTI-Q58 is open, the fallback of 7.7 applies and only the rows the VTA serves are shown.
**Stories:** US-13, US-14, US-16, US-22

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| C0 | [18 choose simple limits](./agent_access_subtask/mockups/18-choose-limits.svg) | "Choose simple limits"; "Ask me first" / "Share, sign and transact need my approval" (selected); "Read-only helpers" / "Share needs my approval. Sign and transact: never"; "Trusted helpers" / "Share on their own. Sign and transact need my approval"; "Tools are asked to follow these, not forced. You can change each one in Safety settings."; "Use these"; "Not now" | picks an example and taps "Use these", or "Not now" | nothing is written until "Use these"; after "Use these" succeeds the person goes back to where C0 was opened: Safety settings showing the values as the VTA lists them back (C3), the screen the request was opened from after a first approval (A4f), or the guided start's next page (H1b) | C2w or end | 7.7; `safetySettings.test.tsx` (new: presets write the directives they name; the default is "Ask me first") |
| C1 | Safety settings, loading (not drawn) | the existing spinner | waits | lists `hcp/rules/list`, `hcp/directives/list` and the VTA approval rules | C2 or C1e | 7.7; `connected-agents/hcp/__tests__/safetySettings.test.tsx` (new) |
| C1e | Safety settings, not loaded (drawn as [42-settings-not-loaded](./agent_access_subtask/mockups/42-settings-not-loaded.svg)) | "Your VTA could not be reached. Nothing is shown until it answers.", "Try again" | taps "Try again" | lists again | C1 | 7.7; `safetySettings.test.tsx` (new) |
| C2 | [07 safety settings](./agent_access_subtask/mockups/07-safety-settings.svg) | "Safety settings"; "Your VTA enforces these": "Never give my context to", "Ask me before my VTA runs" (each "None" when empty); "Connected tools are asked to follow these": "Share", "Sign", "Transact", each "On its own", "Needs my approval" or "Never"; "A tool that says it follows your rules is asked, not enforced. Your VTA cannot see what it does."; "Save" | changes a value and taps "Save" | nothing is written until "Save" | C2w | 7.7; `safetySettings.test.tsx` (new) |
| C2w | [07 safety settings](./agent_access_subtask/mockups/07-safety-settings.svg), saving (or C0's "Use these", reading "Saving…") | the action reads "Saving…" | waits | writes `hcp/rules/set`, `hcp/directives/set` and the approval rule, then lists them back | C3 or C2e | 7.7; `safetySettings.test.tsx` (new: round trip) |
| C3 | [07 safety settings](./agent_access_subtask/mockups/07-safety-settings.svg), saved | the values as the VTA lists them back | goes back | from now on the VTA refuses a new grant to an operator under "Never give my context to" | end | 7.7; lab: a standing rule refuses a new grant (§8.2) |
| C2e | [08 not saved](./agent_access_subtask/mockups/08-safety-settings-error.svg) | "Your VTA did not save this. Nothing changed.", the old values, "Save" | taps "Save" again, or goes back | shows the values the VTA lists, not the ones typed | C2 | 7.7; `safetySettings.test.tsx` (new: refused write) |

**Alternate states:** empty "None" on C2's first two rows · error C1e, C2e (also after "Use these" on C0) · waiting C1, C2w · expired none, because a setting has no term · cancel back from C2, which discards unsaved changes without a prompt and writes nothing; "Not now" on C0, which writes nothing · permission denied none, because saving asks no OS permission

#### Flow D: Revoke a grant

**Who:** the person.
**Entry:** the My Agent tab, "Who can read it" (§6.3, the one grant screen), a row, then "Revoke" in the grant's details (existing `HcpAgentDetailsScreen`).
**Preconditions:** an active grant; 7.19 shipped for the screen, 7.4 for the sweep and the incomplete outcome.
**Stories:** US-7, US-8, US-9, US-10, US-11, US-12, US-21, US-34, US-36, US-37

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| D0 | Who can read it, loading (not drawn) | the existing spinner | waits | `useGrants()` merges every registered adapter's list (§3.3) | D0l, D0n or D0e | 7.19; `grants/__tests__/useGrants.test.ts` (new) |
| D0l | [19 who can read it](./agent_access_subtask/mockups/19-who-can-read-it.svg) | "Who can read it"; "Your context": "<client>" / "Reads <categories> until <time>", "<sub-agent>, through <client>" indented under it, a row in the state "Revoke incomplete" | taps a row, then "Revoke" in its details | opens the grant's details (`HcpAgentDetailsScreen`) | D1 | 7.19; `grants/__tests__/WhoCanReadIt.test.tsx` (new) |
| D0r | [28 revoke from the list](./agent_access_subtask/mockups/28-who-can-read-it-revoke.svg) | as D0l, each tool's row with "Revoke"; a row reading "Revoking…" has none, and a sub-agent's row has none and opens its tool's details (§3.5) | taps "Revoke" on a row | opens the revoke sheet for that grant, as from its details | D1 | 7.24; `WhoCanReadIt.test.tsx` (new: an active row's "Revoke" opens D1 for that grant; none on a revoking row; the screen-reader action "Revoke") |
| D0s | [19 who can read it](./agent_access_subtask/mockups/19-who-can-read-it.svg), after a revoke on the other phone | the list without the grant revoked on the person's other linked phone | pulls to refresh, or opens the screen again | lists every adapter's grants from the VTA again (§3.5, "Revoked on the other phone") | D0l or D0n | 7.23; `WhoCanReadIt.test.tsx` (new: a grant revoked elsewhere is gone after refresh) |
| D0n | [20 who can read it, empty](./agent_access_subtask/mockups/20-who-can-read-it-empty.svg) | "No tool can read your context." | goes back | nothing to revoke | end | 7.19; `WhoCanReadIt.test.tsx` (new: empty section) |
| D0e | Who can read it, not loaded (drawn as [51-who-not-loaded](./agent_access_subtask/mockups/51-who-not-loaded.svg)) | "Your VTA could not be reached. Nothing is shown until it answers.", "Try again" | taps "Try again" | lists again | D0 | 7.19; `WhoCanReadIt.test.tsx` (new) |
| D0u | Who can read it, an unknown grant type | the other rows, without the unknown one | nothing | the record is skipped and logged without its contents | D0l | 7.19; `grants/__tests__/grantRecord.test.ts` (new) |
| D1 | Revoke sheet (`hcp/screens/HcpRevokeSheet.tsx`, existing; its first sentence changes, drawn as [54-revoke-sheet](./agent_access_subtask/mockups/54-revoke-sheet.svg)) | "Revoke "<client>"?", "Its next request will be refused. We'll tell it to stop using what it already read, and show you when it has heard.", "Revoke" | taps "Revoke" | sends `hcp/grants/revoke/0.1` once, removes the agent's ACL entry and sweeps by `subtree` (§3.5) | D2w | 7.4; `connected-agents/__tests__/revokeSheet.test.tsx` (existing), `hcp/__tests__/revoke.test.ts` (extended) |
| D1c | Revoke sheet, dismissed | the grant's details again | dismisses the sheet | nothing is sent | end | 7.4; `revokeSheet.test.tsx` (existing) |
| D2w | Revoke sheet, revoking (existing sheet; its in-progress line changes; drawn as [55-revoking](./agent_access_subtask/mockups/55-revoking.svg)) | "Revoking "<client>"…"; the row reads "Revoking…"; "Revoked." is not shown | waits | re-lists until a full listing shows no entry in the revoked scope, and reads `revocation.notified` | D3, D3n or D4 | 7.4; `revoke.test.ts` (extended: no "Revoked." before the full listing confirms) |
| D2o | [27 already revoked](./agent_access_subtask/mockups/27-already-revoked.svg) | "Already revoked", "Access for "<client>" was already revoked, for example from your other phone. Nothing more to do.", "Done" | taps "Done" | the VTA lists the grant as revoked before this phone sends anything; nothing is sent, and the row leaves the list | D0s | 7.23; `revoke.test.ts` (new: revoked elsewhere sends nothing) |
| D2e | Revoke sheet, VTA not reached (existing; drawn as [56-vta-not-reached](./agent_access_subtask/mockups/56-vta-not-reached.svg)) | "We couldn't reach your VTA, so "<client>" is still connected.", "Try again" (primary), "Close" | taps "Try again", or "Close", which leaves the row "Revoking…" | keeps the `revoking` record as the queue and retries at app start, on opening the list and on "Try again" | D2w | 7.4, 7.12; `revoke.test.ts` (new: offline revoke, restart resumes) |
| D2r | Revoke sheet, refused (existing) | "Your VTA refused to revoke "<client>", so nothing changed here." | closes | nothing changes | end | 7.4; `revoke.test.ts` (existing) |
| D3 | [09 revoke done](./agent_access_subtask/mockups/09-revoke-done.svg) | "Revoked. Its next request will be refused.", "Work it already started is not guaranteed to stop.", then "Telling "<client>"…" until `revocation.notified` is read, replaced by ""<client>" was told at <time>.", "Done" (it works throughout) | taps "Done" | shown only once the full listing confirms (§3.5 step 3); the client's next request is refused, including on a connection it opened before the revoke, with the VTA's `hcp:invalidToken` error (HCP's code is `invalid-token`, `HCP 2.0-draft-3` §5.5); the revocation is in the VTA audit log within 60 seconds | end | 7.4; `revoke.test.ts` (new: done copy, "Revoked." once); lab refusal after revoke (§8.2) |
| D3n | [09 revoke done](./agent_access_subtask/mockups/09-revoke-done.svg), not told | the first two lines of D3, then "We couldn't tell "<client>". Anything it read stops being usable at <time>.", "Done" | taps "Done" | `revocation.notified` reads `abandoned` | end | 7.4; lab with a dropped notification endpoint (§8.2) |
| D3a | Revoke sheet, already ended (existing) | "Access for "<client>" had already ended, so there was nothing to tell." | closes | nothing to revoke | end | 7.4; `revoke.test.ts` (existing) |
| D4 | [10 revoke incomplete](./agent_access_subtask/mockups/10-revoke-incomplete.svg) | "Revoke incomplete", "These still have access:", one row per remaining entry, "Work it already started is not guaranteed to stop.", "Try again", "Close"; the row reads "Revoke incomplete" | taps "Try again", or "Close" | "Try again" repeats the sweep and the re-list; "Close" leaves the record `incomplete`, retried at app start and on opening the list; once a retry completes the row leaves "Revoke incomplete" and the list, with no alert | D2w, or D0l | 7.4; `revoke.test.ts` (new: a remaining sub-agent entry yields `incomplete`, never `revoked`) |

**Alternate states:** empty D0n · error D0e, D0u, D2e, D2r · waiting D0, D2w · expired D3a · cancel D1c, and "Close" on D4 · revoked on the other phone D0s, D2o · permission denied none, because revoking asks no OS permission

#### Flow E: See what a tool read

**Who:** the person.
**Entry:** the My Agent tab, row "Activity" (every tool), or "Activity" in a grant's details (that tool and grant) (§6.6).
**Preconditions:** the VTA reachable; 7.8 shipped. While VTI-Q58 is open, the fallback of 7.8 applies (E2u).
**Stories:** US-17, US-18, US-19, US-38

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| E1 | Activity, loading (not drawn) | the existing spinner | waits | reads `hcp/audit/read` and the VTA audit log, and calls `audit/verify` on the latest signed checkpoint | E2, E2n, E2x, E2u or E1e | 7.8; `connected-agents/hcp/__tests__/activity.test.ts` (new) |
| E1e | Activity, not loaded (drawn as [62-activity-not-loaded](./agent_access_subtask/mockups/62-activity-not-loaded.svg)) | "Activity could not be loaded.", "Try again" | taps "Try again" | reads again | E1 | 7.8; `activity.test.ts` (new) |
| E2 | [11 activity](./agent_access_subtask/mockups/11-activity.svg) | "Activity", "Log checked: unchanged", "<client> read <category>" with "For: <purpose>" and the time, "<sub-agent>, through <client>, read <category>", "You approved <client>", "You revoked <client>", "<client> was told access ended"; opened from a grant's details, the tool's name above its rows only | reads, scrolls, goes back | no payload is shown or logged | end | 7.8; `activity.test.ts` (new: fixture audit log, rows per client and grant, no payload in any row or log line) |
| E2n | [12 activity empty](./agent_access_subtask/mockups/12-activity-empty.svg) | "Nothing has been read yet." | goes back | nothing to check | end | 7.8; `activity.test.ts` (new: empty log) |
| E2x | [13 check failed](./agent_access_subtask/mockups/13-activity-check-failed.svg) | "This log could not be checked.", "Entries may be missing or changed.", the rows | reads, goes back | never hides entries | end | 7.8; `activity.test.ts` (new: tampered checkpoint fixture) |
| E2u | [11 activity](./agent_access_subtask/mockups/11-activity.svg) without the check line | "Your VTA does not offer a log check, so these entries are not checked." above the rows, each row with "Not checked" | reads, goes back | `audit/verify` is not served (VTI-Q58 fallback) | end | 7.8; `activity.test.ts` (new: no `audit/verify`) |

**Alternate states:** empty E2n · error E1e, E2x · waiting E1 · expired none, because the view reads past events and an ended grant's events stay listed · cancel back from any frame, which changes nothing · permission denied none, because no permission is asked

#### Flow F: Sign in at the demo page through a community's VTC

**Who:** the person, a member of the lab community on this phone.
**Entry:** the demo page's sign-in sends the browser to the lab VTC's member portal, which shows a code; the person scans it with Keyring (§3.8).
**Preconditions:** joined the lab community; the lab VTC started (openvti-starter's compose profile `vtc`; it is not started by default); 7.6 shipped. Every Keyring frame is the existing community sign-in (`trust-tasks/screens/SignIn.tsx`), unchanged and not drawn.
**Stories:** US-20

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| F1 | Scan (as A1; the camera prompt as A1p) | the camera view | scans the portal's code | reads the `auth/oob` code; the endpoints come from the community's verified DID document | F2 | 7.6; `trust-tasks/__tests__/signInScanNavigation.test.tsx` (existing) |
| F2 | Sign-in, confirm | "Sign in to <community>?", "Continue", "Cancel" | taps "Continue" | claims the code at the community | F3 | 7.6; `trust-tasks/__tests__/SignInScreen.test.tsx` (existing) |
| F3 | Sign-in, number | "Type the number shown on the website", "It's two digits. You have one try." | types the number | sends it to the community; "Checking…" while it checks | F4 or F3e | 7.6; `SignInScreen.test.tsx` (existing) |
| F3e | Sign-in, wrong number | "Not signed in", "That isn't the number on the sign-in page. Refresh the page and scan the new code.", "Done" | taps "Done" | nothing is signed in | end | 7.6; `SignInScreen.test.tsx` (existing); 7.6 acceptance "a wrong code ends the sign-in" |
| F4 | Sign-in, review | "Sign in this browser?", "Approve", "Decline" | taps "Approve" | the person's VTA signs `identify` and `grant` as the persona; "Approving…" while it does; the claim goes to the community, never to the page | F5 | 7.6; `trust-tasks/__tests__/oobSignIn.test.ts` (existing); iOS sign-in nightly leg (`e2e/run-signin-member.mjs`) |
| F5 | Sign-in, done | "Signed in", "Signed in. You can return to the website.", "Done" | taps "Done" and returns to the page | the page reads the signed-in member from the VTC (`memberProof()`, `/v1/member/me`) and shows them | end | 7.6; lab run: the mediator and VTC logs show no Keyring message addressed to the page (new) |
| F2m | Sign-in, not a member | "This sign-in code is from a community you haven't joined on this phone." | closes | nothing is signed in | end | 7.6; `e2e/run-signin-unjoined.mjs` (existing) |
| F2x | Sign-in, expired | "Not signed in", "This code has expired. Get a new one.", "Done" | taps "Done" | nothing is signed in | end | 7.6; `SignInScreen.test.tsx` (existing) |
| F2u | Sign-in, community unreachable | "Not signed in", "This service can't be reached from your wallet.", "Done" | taps "Done" | nothing is signed in | end | 7.6; `oobSignIn.test.ts` (existing) |
| F4d | Sign-in, declined | "Not signed in", "Declined. Nothing was signed in.", "Done" | taps "Done" after "Decline" | nothing is signed in | end | 7.6; `SignInScreen.test.tsx` (existing) |
| F4t | Sign-in, timed out | "Not signed in", "Time ran out, so nothing was signed in. Refresh the sign-in page and scan again.", "Done" | taps "Done" | nothing is signed in | end | 7.6; `SignInScreen.test.tsx` (existing) |

Under 7.6's fallback the page offers no sign-in and shows the grant's requester VTA instead; Keyring then has no frames in this flow.

**Alternate states:** empty F2m (no membership for that community) · error F3e, F2u · waiting F3 ("Checking…"), F4 ("Approving…") · expired F2x, F4t · cancel "Cancel" on F2, and F4d · permission denied the camera prompt of A1p

#### Flow G: Keep control after a lost phone

**Who:** the person, after losing a phone that manages their VTA.
**Entry:** on another linked device, the existing My devices screen, card "Lost a phone?" (`trust-tasks/screens/LostPhoneCard.tsx`).
**Preconditions:** a second linked device. Restoring management onto a new phone after the *only* phone is lost is step 7.14, conditional on VTI-Q56 and not designed yet: its frames are written when VTI-Q56 is answered, and until then this flow is 7.14's fallback, built today, plus the one new line of G0.
**Stories:** US-25, US-26, US-27

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| G1 | "Lost a phone?" (existing, not drawn) | "Lost a phone?", "1. Remove it above. It can't use your agent from then on.", "2. Change the keys of the identities this phone used, so any copy the lost phone kept stops working. Your contacts and communities keep working.", "Change my identities' keys" | removes the lost phone above, then taps "Change my identities' keys" | removes the lost phone's entry, then rotates the identities' keys (`vtaRotation.ts`) | G1w | 7.14 (fallback); `trust-tasks/__tests__/vtaFirstLinkSwapLost.test.ts` (existing) |
| G1w | "Lost a phone?", rotating (existing) | "Changing your identities' keys…" | waits | the VTA rotates the keys | G2, G1e or G1o | 7.14 (fallback); existing rotation tests |
| G1e | "Lost a phone?", VTA not reached (existing) | "This step needs your identity's keys from your agent, and it can't be reached right now. Nothing is lost: carry on once it's back.", "Try again" | taps "Try again" | tries the rotation again | G1w | 7.14 (fallback); existing rotation tests |
| G1o | "Lost a phone?", agent too old (existing) | "Your agent needs an update before Keyring can change its keys. Ask whoever runs your agent." | closes | nothing rotated | end | 7.14 (fallback); existing rotation tests |
| G2 | "Lost a phone?", done (existing; drawn as [77-keys-changed](./agent_access_subtask/mockups/77-keys-changed.svg)) | "Done. Any copy on the lost phone no longer works.", primary "Who can read it" | taps "Who can read it", which opens §6.3's screen | — | Flow D | 7.14 (fallback); existing rotation tests; then Flow D's tests |
| G0 | "Lost a phone?" on the only linked phone (drawn as [78-only-linked-phone](./agent_access_subtask/mockups/78-only-linked-phone.svg)) | "This is your only linked phone. If you lose it, Keyring cannot recover management of your VTA yet. Link a second device to be safe.", tertiary "Link a second device" | reads it, or taps "Link a second device", which opens the existing linking flow | — | end | 7.14 (fallback copy); `trust-tasks/__tests__/lostPhoneOnly.test.tsx` (new) |

**Alternate states:** empty G0 (no other linked device to recover from) · error G1e · waiting G1w · expired none, because removing and rotating have no deadline · cancel back before "Change my identities' keys", which leaves the lost phone removed and the keys unchanged (existing behaviour) · permission denied G1o, the agent refusing a rotation it cannot do; no OS permission is asked

#### Flow H: Guided start

**Who:** a person who has just created or joined a VTA.
**Entry:** the end of the existing create or join screens.
**Preconditions:** 7.10 shipped; the demo client (7.5) reachable for the first request.
**Stories:** US-14, US-15

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| H1 | [14 guided start](./agent_access_subtask/mockups/14-guided-start.svg) | "What Keyring protects", "Keyring approves and ends what your tools can read through your VTA. It cannot control what a tool does elsewhere.", "Continue" | taps "Continue" | — | H1b | 7.10; `connected-agents/__tests__/guidedStart.test.tsx` (new) |
| H1b | [18 choose simple limits](./agent_access_subtask/mockups/18-choose-limits.svg) | as C0 | picks an example and taps "Use these", or "Not now" | as C0 and C2w; then shows the third page (H2w) | H2w, or C2e then H2w | 7.10, 7.7; `guidedStart.test.tsx` (new: "Not now" writes nothing and goes on) |
| H2w | Guided start, first request (drawn as [79-first-request](./agent_access_subtask/mockups/79-first-request.svg)) | "Open the demo assistant page and scan its code. Its request will show here.", "Scan", "Skip" | taps "Scan" and scans the demo page's code, or "Skip" | the person starts the request; Keyring asks no client for one (§3.7) | H2, or end on "Skip" | 7.10; `guidedStart.test.tsx` (new: "Scan" opens the scanner, "Skip" ends the guided start) |
| H2 | Flow A from A1 | as A1 to A4 | approves | as Flow A | H3 | 7.10; Flow A's tests |
| H3 | Flow D from D1 | as D1 to D3, ending "Revoked. Its next request will be refused." (drawn as [09-revoke-done](./agent_access_subtask/mockups/09-revoke-done.svg)) | revokes the practice grant, then taps "Done" | as Flow D; "Done" ends the guided start on the "Your agent" home | end | 7.10; acceptance "the practice revoke ends in Revoked."; smoke nightly leg |

**Alternate states:** empty none, because the first request comes from the person scanning the demo page's code (H2w) · error A3e and D2e, as in those flows, and C2e on H1b · waiting A3w and D2w · expired B2, then the guided start returns to its scan page (H2w) to scan the demo page's code again · skip "Skip" on H2w, which ends the guided start · cancel back on H1, which skips the guided start; it is not shown again; "Not now" on H1b, which writes no limits · permission denied A3p

#### Flow J: Answer a request with the app closed

**Who:** the person.
**Entry:** an OS notification for a pending HCP request or VTA consent request.
**Preconditions:** 7.15 shipped (a store build with the production iOS push entitlement); notifications allowed by the existing notifications switch (onboarding's "Know when your agent needs you" page, and the switch in Settings; Keyring asks for the permission nowhere new); Keyring registered with its push gateway and its wake channel set at the VTA (`device/set-wake`, §2). The VTA's wake for a pending HCP consent request is VTI-Q68; while it is open, J1p is the path.
**Stories:** US-28

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| J1 | OS notification (drawn as [81-closed-app-alert](./agent_access_subtask/mockups/81-closed-app-alert.svg)) | "A request is waiting for your answer. Open Keyring to see it." | taps it | the VTA woke the phone once when it queued the consent request (`push/wake` through the gateway, §2); Keyring opens "Requests", oldest first, or, with only one request waiting, that request's "Approve a request", read from the VTA, never from the alert's own content | A3, B1a, A3o or B2 | 7.15; device run with the app closed (§8.4) |
| J1p | no notification: notifications not allowed, or no wake sent (VTI-Q68 open) | nothing until the app is opened | opens Keyring | the pending request shows when the app is next opened, as it does without the alert | A3, B1a or B2 | 7.15; device run with notifications off (§8.4) |

**Alternate states:** empty none, because a notification is sent only for a pending request · error none, because an undelivered notification leaves J1p's path · waiting J1p · answered on the other phone A3o · expired B2, when the notification is opened after the request's expiry · cancel dismissing the notification, which leaves the request pending (B1) · permission denied J1p

#### Flow L: Reconnect an agent that was revoked

**Who:** the person, on the phone that holds their VTA's admin key.
**Entry:** agent-connect's existing pairing (`agent-connect-plan.md`), started for an agent the person revoked earlier in Flow D, under the same agent DID.
**Preconditions:** the agent's grant was revoked (Flow D, §3.5 step 2); 7.22 shipped. The refusal needs a VTA with revocation records (VTA `3f2a8411e` or later); the lab pin 0.100.0 has none and takes frame L1s.
**Stories:** US-23

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| L1 | Connect an agent (agent-connect's pairing, existing, not drawn) | the existing pairing steps | connects the agent again | Keyring asks the VTA to enrol the agent's DID | L2, L1s or L1e | 7.22; agent-connect's existing pairing tests |
| L2 | [24 reconnect refused](./agent_access_subtask/mockups/24-reconnect-refused.svg) | "This agent was revoked. Your VTA will not let it back in.", "To give it access again, connect it as a new agent.", "Done" | taps "Done" | the VTA refused with `subjectRevoked` and audited the refusal (VTI-ACL-086); nothing was connected or stored; no retry is offered | end | 7.22; `connected-agents/__tests__/reconnectRevoked.test.tsx` (new: `subjectRevoked` shows this state, offers no retry, stores nothing) |
| L1s | Connect an agent, connected (existing, not drawn) | the existing connected state | taps "Done" | a VTA without revocation records enrols the same DID again; a new agent with a new DID is enrolled on any VTA | end | 7.22; `reconnectRevoked.test.tsx` (new: a new DID is enrolled after a refusal) |
| L1e | Connect an agent, VTA not reached (existing, not drawn) | agent-connect's existing not-reached notice and "Try again" | taps "Try again" | nothing is connected | L1 | 7.22; agent-connect's existing pairing tests |

**Alternate states:** empty none, because the flow starts from one agent · error L1e, and L2, the refusal · waiting L1 · expired none, because a revocation record does not expire (VTI-ACL-085) · cancel back during pairing, which connects nothing (existing) · permission denied L2: the VTA refuses the agent, not an OS permission; no OS permission is asked

### 6.2 Approve a request (`HcpApproveView`, extended)

- Entry: "Requests" on the "Your agent" home ("1 waiting"), which lists pending requests oldest first, each row "<client> asks to read <categories>" with "Answer by <time>"; a row opens this screen. It never opens by itself (§3.2).
- Title: "Approve a request". Rows: "Who is asking" / "<client>, run by <operator>"; "What for" / "<purpose>"; "What it can read" / one row per category, each with the VTA's `description` of it from the consent request (`hcpCategory`); "For how long" / "Once, within 10 minutes" or "For <n> hours". Under the rows: "Answer by <time>", from the consent request's expiry (on the read, action and web space approve screens). No row names a model provider: the operator is the party the person approves.
- **Where "Who is asking" comes from** (Brendan and Alberto, 2026-12-22). The operator comes from the VTA's registration or configuration, never from the request (§3.2). The client's name is the VTA's registration of it when the VTA has one; otherwise "<client>" alone, marked "The tool's own name. Not checked.", with no "run by" line ([extra 05](./agent_access_subtask/extra/mockups/05-approve-no-registration.svg)). A registration counts here only when the person or the VTA's operator made it; a name a tool gave the VTA about itself is the tool's own word and is marked. **Assumption:** the lab VTA does not let a tool register its own name; 7.3 records which applies. Fallback, same step: if self-registration is possible, the registered-name frames (mockups 01, 02, 06, 16, 36 and 37) carry the mark too. "Which VTA?" marks the site's name the same way: "The site's own name. Not checked." Once the VTA holds a verification state (X-4, §3.9), "Verified by <issuer>" replaces the mark.
- **A category's entries** (Brendan and Alberto, 2026-12-22). A category row opens a read-only list of the category's entries, titled with the category's name; nothing there changes the request. Under the list: "It can also read what you add here until <time>." **Assumption:** the VTA's entries query can filter by category; it is not yet checked. Fallback, same step: the rows show the description only, and a row opens nothing.
- Notice: "Approving lets this tool read what is listed, for this purpose. What it does with what it reads is up to the tool, including which AI company it sends it to."
- Actions: primary "Approve" (phone lock), secondary "Decline". The person approves or declines the request as asked; a narrower or shorter approval is not offered, because the VTA's decision carries approve or deny only (VTI-Q103).
- Sending (both actions disabled, the existing spinner): "Sending your answer to your VTA…". After 30 seconds with no confirmation from the VTA, the not-confirmed state.
- Approved: heading "Approved." with body "<client> can read what is listed until <time>."; action "Done". Shown only once the VTA confirms the grant. On the first approval of a client the person has not approved before, a secondary action "Set what tools may do" opens "Choose simple limits" (§6.4; mockup 17).
- Declined: heading "Declined." with body "Nothing was shared."; action "Done".
- Expired: error "This request has expired." with body "Nothing was shared."; action "Done".
- Not confirmed: error "We couldn't confirm your answer." with body "Tap "Check again" to see whether your VTA has it.", the rows below it; action "Check again", which reads "Checking…" and is disabled while Keyring reads the request's state from the VTA, then shows the approve screen (still pending), the approved state, the declined state, the expired state, or this state again (not reached) (§3.2). The answer is never sent again without that read. (Replaces the earlier "Your VTA did not get your answer." / "Nothing was shared.", which was false when only the confirmation was lost.)
- Answered on the other phone: heading "Answered on your other phone." with body "Nothing more to do here."; action "Done"; no "Approve" or "Decline" (mockup 26; §3.2, "Two linked phones").
- A dismissed or failed phone lock leaves the screen as it was and sends nothing.
- Term refused (§3.2): '"<client>" asked for access ending at a time Keyring can't approve, so it was declined.' with "Done"; the existing words, for a term that is not temporary or ends more than 24 hours ahead and for a one-use term over 60 minutes.
- Your VTA's address (only under §3.2's fallback): "Agent settings" shows "Your VTA's address" with the DID, "Copy address" and "Share" (the phone's share sheet), and "A tool that asks for it can then ask your VTA. Keyring sends the tool nothing."
- **A request that asks to write** (§3.2; mockup 29). Title "Approve a request". Rows: "Who is asking" / "<client>, run by <operator>"; "What for" / "<purpose>"; "What it asks to read and add notes to" / "<categories>"; "For how long" / "For <n> hours". Notice: "Keyring cannot yet let a tool add notes." Actions: "Decline" only; no "Approve", and so no phone lock. "Decline" then behaves as above; left alone, the request expires as above. An action request that asks to write keeps its action rows, with the same notice and "Decline" only.
- **Action variant** (an action request, §3.2; mockup 16). Title "Approve a request". Rows: "Who is asking" / "<client>, run by <operator>"; "What it will do" / "<action>"; "Sent to" / "<recipient>, as the tool states it. Not checked." (VTI-HCP-041), or "Not stated by the tool" under the §3.2 fallback; "What it sends" / "<items>"; "When" / "Once, within 10 minutes" (or "Within <n> minutes" under 7.2's fallback). Notice: "Approving lets this tool do this once.", then the line "Keyring can't stop a tool that acts without asking." (Brendan and Alberto, 2026-12-22). Actions as above. Approved: heading "Approved." with body "<client> can do this once, until <time>."; action "Done". Sending, declined, expired, not-confirmed and answered-on-the-other-phone states are the read variant's, with these rows under the not-confirmed error.

### 6.3 Who can read it (the one grant screen, §3.3)

- Entry: a row "Who can read it" on the My Agent home.
- Title: "Who can read it". Section "Your context": rows "<client>" / "Reads <categories> until <time>"; a sub-agent's row indented under its parent, "<sub-agent>, through <client>". Another grant type adds its own section (web_space_subtask adds "Your web space").
- Row states: "Revoking…", "Revoke incomplete".
- Same names: when two rows have the same name, each also reads "Approved <time>"; rows with different names stay as they are.
- Row action (7.24; mockup 28): each tool's row carries "Revoke", which opens the revoke sheet (§6.5) for that grant, as "Revoke" in its details does (on a "Revoke incomplete" row it re-runs the sweep); a row that is "Revoking…" has none, and a sub-agent's row has none and opens its tool's details (§3.5). Screen readers offer "Revoke" as the row's action.
- Refresh: pulling the list, or opening the screen again, lists from the VTA again, so a grant revoked on another linked phone leaves the list (7.23).
- Empty section: "No tool can read your context." (new string; it replaces, on this screen only, the schools-demo string `ProfileNoReaders`, which the Your profile section keeps).
- Loading: the existing spinner. Not loaded: "Your VTA could not be reached. Nothing is shown until it answers." with action "Try again". No main action; a row opens its details.
- The Your profile screen's existing "Who can read it" section is unchanged copy, with the new row state "Revoke incomplete".

### 6.4 Safety settings

- Entry: a row "Safety settings" in the My Agent tab.
- Title: "Safety settings". Section "Your VTA enforces these": rows "Never give my context to", "Ask me before my VTA runs", each "None" when empty. Each row opens a picker for its value: "Never give my context to" offers the operators of tools that have asked this VTA before (§3.4); "Ask me before my VTA runs" opens the existing "Ask me before…" screen. Section "Connected tools are asked to follow these": rows "Share", "Sign", "Transact", each "On its own", "Needs my approval" or "Never".
- Footnote: "A tool that says it follows your rules is asked, not enforced. Your VTA cannot see what it does."
- A row "Start from an example" opens **Choose simple limits** (mockup 18), also reached from a client's first approval and from the guided start. Title "Choose simple limits". Options, one selected: "Ask me first" / "Share, sign and transact need my approval" (the default: Share, Sign and Transact "Needs my approval"); "Read-only helpers" / "Share needs my approval. Sign and transact: never"; "Trusted helpers" / "Share on their own. Sign and transact need my approval". Footnote "Tools are asked to follow these, not forced. You can change each one in Safety settings." Actions "Use these" (writes the three directives as "Save" does, reading "Saving…") and "Not now" (writes nothing). Errors as for "Save". After "Use these" succeeds, the person goes back to where this screen was opened: Safety settings with the values as the VTA lists them back, the screen the request was opened from after a first approval, or the guided start's next page.
- When the VTA serves only some rows (7.7's fallback), one line under the shown rows: "Your VTA does not offer the other safety settings."
- Action: "Save", reading "Saving…" while it saves. Error: "Your VTA did not save this. Nothing changed." Loading: the existing spinner. Not loaded: "Your VTA could not be reached. Nothing is shown until it answers." with action "Try again". Leaving with unsaved changes discards them without a prompt.

### 6.5 Revoke outcomes

- The sheet: "Revoke "<client>"?", "Its next request will be refused. We'll tell it to stop using what it already read, and show you when it has heard.", "Revoke" (the first sentence replaces "It can't read anything new from now on.", which the sweep could still contradict).
- In the existing revoke sheet. In progress: "Revoking "<client>"…" (replacing the existing "Revoked. Telling "<client>"…"), shown until a full listing confirms (§3.5 step 3); "Revoked." never appears before then.
- Done: "Revoked. Its next request will be refused." then "Work it already started is not guaranteed to stop.", followed by the told line ""<client>" was told at <time>." or the not-told line "We couldn't tell "<client>". Anything it read stops being usable at <time>." (the existing `hcp/copy.ts` lines without their leading "Revoked.", so "Revoked." shows once); until `revocation.notified` is read, a third line "Telling "<client>"…" shows in their place, then the told or not-told line replaces it; action "Done", which works throughout, and Activity keeps the outcome.
- VTA not reached: "We couldn't reach your VTA, so "<client>" is still connected." with primary "Try again" and secondary "Close"; "Close" leaves the row "Revoking…", retried at app start and on opening the list.
- Incomplete: heading "Revoke incomplete"; body "These still have access:" and one row per remaining entry, then "Work it already started is not guaranteed to stop."; primary "Try again", secondary "Close" (leaves the row "Revoke incomplete", retried at app start and on opening the list; once a retry completes, the row leaves "Revoke incomplete" and the list, with no alert).
- Already revoked (7.23; mockup 27): heading "Already revoked"; body "Access for "<client>" was already revoked, for example from your other phone. Nothing more to do."; action "Done". Nothing is sent.
- Both outcomes keep this copy whether or not an enforcement extension is connected (§1.5 principle 3).

### 6.6 Activity

- Entry: a row "Activity" in the My Agent tab, and "Activity" in a grant's details.
- Title: "Activity". Rows: "<client> read <category>" with "For: <purpose>" and the time; "You approved <client>"; "You revoked <client>" with its time, from `grant.revoked`, whether or not the tool was told; "<client> was told access ended", which follows it only when told. The all-tools view has no filter; Activity opened from a grant's details shows that tool only, with its name above the rows. A sub-agent's read is shown as "<sub-agent>, through <client>, read <category>", from the ACL entry that authorised it (VTI-ACL-072). Web space approvals and revokes are added as rows by `web_space_subtask` step 7.8; individual file opens are not logged.
- Check line: "Log checked: unchanged". Error: "This log could not be checked." with body "Entries may be missing or changed." Not checked (fallback): one line above the rows, "Your VTA does not offer a log check, so these entries are not checked.", each row reads "Not checked" and there is no check line. Empty: "Nothing has been read yet." Not loaded: "Activity could not be loaded." with action "Try again".

### 6.7 Guided start

First page title "What Keyring protects", body "Keyring approves and ends what your tools can read through your VTA. It cannot control what a tool does elsewhere." Action "Continue". The second page is "Choose simple limits" (§6.4). The third page says "Open the demo assistant page and scan its code. Its request will show here." with "Scan" and "Skip"; the request then runs as Flow A from A1, and an expired one returns here to scan again. Later pages reuse the approve and revoke screens; "Done" on the practice revoke ends the guided start on the "Your agent" home.

### 6.8 Key view

**Not in this plan.** Unscheduled; nothing scheduled depends on it.

Entry: a row "Keys on your VTA" in the My Agent tab. Title "Keys on your VTA"; rows per key with "Used by: <name>". Empty: "No other keys yet." Not loaded: "Your VTA could not be reached. Nothing is shown until it answers." with action "Try again". No action (read-only).

### 6.9 Lost phone and the closed-app alert

- On the existing "Lost a phone?" card, when this phone is the only linked device: "This is your only linked phone. If you lose it, Keyring cannot recover management of your VTA yet. Link a second device to be safe." with a tertiary button "Link a second device", which opens the existing linking flow (7.14's fallback; removed or reworded when VTI-Q56 is answered). After the remove-then-rotate, "Done. Any copy on the lost phone no longer works." carries a primary button "Who can read it", which opens §6.3's screen.
- The closed-app alert (7.15): "A request is waiting for your answer. Open Keyring to see it." It is the same for a read request, an action request and a web space request, and names no tool, because the alert is shown on the lock screen. Tapping it opens "Requests", oldest first, or, with only one request waiting, that request's "Approve a request", read from the VTA, never from the alert's own content. Request alerts follow the existing notifications switch (onboarding's "Know when your agent needs you" page, "With notifications on, Keyring tells you when a request is waiting, even when the app is closed.", and the switch in Settings); Keyring asks for the permission nowhere new (Alberto, 2026-12-22).

### 6.10 What tools added (§3.10)

**Not in this plan.** Unscheduled; nothing scheduled depends on it.

- Entry: a row "What tools added" in the My Agent tab, and "What it added" in a write grant's details (that tool only).
- Title: "What tools added". One row per note to review: the note's text, then "Added by <client>" and the time; a note an agent wrote through its memory also reads "Only you can see this." Tapping a row opens a sheet with the note, "Added by <client>", and the actions.
- Sheet actions for a note a tool wrote under its grant: primary "Confirm", secondary "Reject". For a note only the person can see: primary "Add to my profile", secondary "Reject"; "Add to my profile" opens the existing "Add to my profile?" sheet ("Add", "Don't add").
- While sending: both actions disabled, "Saving…". Confirmed: "Confirmed. Tools that can read it see that you confirmed it." Rejected: "Rejected. The note was deleted." Added: "Added to your profile."
- Conflict (mockup 23): error "This note changed after you opened it. Nothing was confirmed or rejected." with body "Look at it again, then choose."; primary "Look again", which lists the notes again; secondary "Close".
- Not confirmed: error "We couldn't confirm your answer." with body "Look at the note again before choosing."; action "Look again", which lists the notes again and sends nothing. Gone meanwhile: "This note is no longer there." with action "Done".
- Limit (mockup 25), above a tool's notes when the VTA has refused a note from it at its entry limit (§3.10): error "<client> has added as many notes as your VTA allows." with body "It can add more after you reject some of its notes." ("It can add more later." under the §3.10 fallback). No action of its own.
- Empty: "Nothing to review. Notes a tool adds show here." Loading: the existing spinner. Not loaded: "Your VTA could not be reached. Nothing is shown until it answers." with action "Try again".

### 6.11 Reconnect refused (§3.5 step 5)

- Shown in agent-connect's pairing when the VTA answers `subjectRevoked` (mockup 24). Title "Connect an agent". Error "This agent was revoked. Your VTA will not let it back in." with body "To give it access again, connect it as a new agent."; action "Done". No "Try again" and no lift.
- Copy in the three locales, added by 7.22.

### 6.12 The demo page's chat (§3.8, step 7.5)

The page's own words, in English only (it is a demo in the starter repository). Drawings: the web pages beside the mockups (§6, Overview).

- Header: "Demo assistant"; "Sign in with your community (optional)"; signed in, "Signed in as <name>, a member of <community>" and, in the thread, "Welcome back, <name>." The composer: "Message the assistant", "Send".
- Connect, in the thread when the answer first needs the person's context: "Connect Keyring"; "Scan this code with Keyring. Keyring gives this page only your VTA's address; your VTA then asks you to approve what this page may read."; the code; "Open in Keyring" with "On this phone? Open it directly." (§3.2, "The same phone"); and what the page will ask: "Asks for: <categories>", "For: <purpose>", "For <n> hours".
- Waiting: "Waiting for your approval on your phone", "We asked your VTA for <categories>, for <purpose>, for <n> hours."
- Answered: "Read from your VTA: <categories>, until <time>", then the assistant's answer in the thread.
- Declined: "You declined. Nothing was shared."
- Expired: "The request expired. Nothing was shared." with "Ask again", which shows a new code.
- Revoked: "Access ended. Revocation notice received at <time>. This site says it deleted what it read."; a later request: "Your VTA refused this request: access was revoked." The page says only what it says it did: Keyring cannot confirm what a site deleted.
- The second tool (step 7.13): "Research assistant", with "Sources" and "Ask a research question", over the same notes under its own grant.

## 7. Steps and acceptance criteria

### 7.0 Lanes and order

Build each user flow's screens and business logic in parallel, in the same phase. Agree the contract between them first. Where the logic or a backend is not ready, use a simple stand-in, where practical and not onerous, and say so on screen; don't spend time on elaborate stand-ins. Order the steps so that a person can try each flow, as far as it is built, as early as possible. Each step states what a person can newly see or do when it merges, or "nothing visible" with the reason.

Everything in §7 is built in one run, with no intermediate release. Screens drawn here (for example `HcpApproveView`, the revoke sheet) already exist behind developer switches, so a flow can be tried on today's screens before its new ones land. The contracts agreed first are the action request shape (7.2), the grant record type (7.19) and the Activity row shape (7.8).

**Phases.** Each is a vertical slice for stacked PRs; a person can try it when it has merged.

| Phase | Steps | What a person can then try |
|---|---|---|
| 1 Connect and approve | 7.5, 7.1, 7.2, 7.3 | Scan the demo page's code, approve or decline a read or an action, and watch the page read. From 7.5 alone this works on today's screens |
| 2 See and end access | 7.19, 7.4, 7.24 | See every tool that can read, and revoke one from its row or its details |
| 3 See what happened | 7.8 | See what each tool read, when and for what |
| 4 One rule for every tool | 7.7, 7.9 | Choose limits, save settings, and see the demo page refuse what is set to "Never" |
| 5 The other ways in | 7.6, 7.23, 7.22 | Sign in through a community, answer and revoke across two linked phones, and try to reconnect a revoked agent |
| 6 First run and the whole journey | 7.10, 7.12, 7.13 | Go through the guided start on a fresh install, and the whole journey on our stack |
| 7 Recovery, alert and choice of model | 7.14, 7.15, 7.16 | The lost-phone steps, the alert for a pending request, and a second model provider at the page |

Fixes (7.17, 7.18) land beside every phase.

**Stand-ins.** Only these, each cheap:

| Stand-in | Where it says so | Replaced by |
|---|---|---|
| Before 7.2, an action request shows on today's approve screen as a read | the demo page, beside its action button (7.5) | 7.2 |
| Before 7.4, "Revoke" in a grant's details is today's revoke sheet, without the sweep or the incomplete outcome | developer builds only: the flags stay off (7.1) | 7.4 |
| Before Activity's log check merges, each row reads "Not checked" | the rows themselves (§6.6) | 7.8's second PR |

The upstream fallbacks of §10 are separate: they work without a backend change.

| Lane | Owner | Steps |
|---|---|---|
| Keyring app | Keyring app team | 7.1, 7.2, 7.3, 7.19, 7.4, 7.24, 7.8, 7.7, 7.23, 7.22, 7.10, 7.14, 7.15, 7.17, 7.18 |
| Demo client | Demo client team (openvti-starter) | 7.5, 7.9, 7.16 |
| Shared (Keyring app and demo client) | Keyring app team | 7.6 |
| Test | Test lane | 7.12, 7.13 |
| VTI upstream | VTI team (asks only, §10) | none |

<!-- plan-graph:diagram access: generated by scripts/plans/graph/plan-graph.ts write; do not edit -->
```mermaid
flowchart LR
    access_7_5["7.5 Demo assistant page as an HCP client"]
    access_7_1["7.1 HCP on behind the release gate"]
    access_7_2["7.2 Action requests on the consent request, shown as one use"]
    access_7_3["7.3 Approve rows, timeout copy, three locales"]
    access_7_19["7.19 Generic grant record and the 'Who can read it' screen, 2 PRs"]
    access_7_4["7.4 Revoke: refuse next, sweep, incomplete"]
    access_7_24["7.24 Revoke from a 'Who can read it' row"]
    access_7_8["7.8 Activity with the log check, 2 PRs"]
    access_7_7["7.7 Safety settings, 2 PRs"]
    access_7_9["7.9 A client that follows directives"]
    access_7_6["7.6 Sign in with Keyring at a client, through a VTC, 2 PRs"]
    access_7_23["7.23 A second linked phone: answered and revoked elsewhere"]
    access_7_22["7.22 Reconnect refused after revoke"]
    access_7_10["7.10 Guided start, 2 PRs"]
    access_7_12["7.12 Behaviour tests"]
    access_7_13["7.13 The whole journey on our own stack, 2 PRs"]
    access_7_14["7.14 Recover after the only phone is lost, 2 PRs"]
    access_7_15["7.15 Approval alert with the app closed"]
    access_7_16["7.16 Second model provider at the demo page"]
    access_7_17["7.17 Fixes from observed use, per round and area"]
    access_7_18["7.18 Fixes from the security review, per round and area"]
    access_7_1 --> access_7_2
    access_7_1 --> access_7_3
    access_7_2 -. contract .-> access_7_3
    access_7_1 --> access_7_19
    access_7_1 --> access_7_4
    access_7_19 -. contract .-> access_7_4
    access_7_5 --> access_7_4
    access_7_19 --> access_7_24
    access_7_4 --> access_7_24
    access_7_1 --> access_7_8
    access_7_1 --> access_7_7
    access_7_3 --> access_7_7
    access_7_5 --> access_7_9
    access_7_1 --> access_7_6
    access_7_5 --> access_7_6
    access_7_4 --> access_7_23
    access_7_4 --> access_7_22
    access_7_3 --> access_7_10
    access_7_7 --> access_7_10
    access_7_4 --> access_7_10
    access_7_5 --> access_7_10
    access_7_4 --> access_7_12
    access_7_8 --> access_7_12
    access_7_6 --> access_7_13
    access_7_7 --> access_7_13
    access_7_8 --> access_7_13
    access_7_9 --> access_7_13
    access_7_10 --> access_7_13
    access_7_12 --> access_7_13
    access_7_19 --> access_7_14
    access_7_4 --> access_7_14
    access_7_3 --> access_7_15
    access_7_23 --> access_7_15
    access_7_5 --> access_7_16
    access_7_4 --> access_7_17
    access_7_5 --> access_7_17
    access_7_13 --> access_7_17
    access_7_1 --> access_7_18
    access_7_4 --> access_7_18
    access_7_13 --> access_7_18
    linkStyle 10,18,27 stroke-width:4px
```

Longest chain of PRs in which each can start only after the one before (7 PRs, thick above; counted in PRs, not effort): 7.1 → 7.7 settings → 7.7 limits → 7.10 pages → 7.10 practice → 7.13 journey → 7.13 second.
<!-- /plan-graph:diagram -->

7.10 builds its limits page from the settings presets (§6.7), so it follows 7.7, and its practice revoke follows 7.4 and the demo page. 7.22, 7.23 and 7.24 are not part of the recorded journey (7.13), so the journey does not wait for them; the release gate shows them (§8.6). 7.17 and 7.18 are one PR per round and review area, and are left out of the chains.

**Can start after** is what must be done to start a step, and it is authoritative: "contract" means only that step's small contract PR (a type, a message or a fixture schema), and "merges after" gives the rest of the merge order. The graph is checked against this column.

| PR n of N | Step | Base | Can start after |
|---|---|---|---|
| 1 of 21 | 7.5 | openvti-starter `feat/delegated-agent-access-demo` | none |
| 2 of 21 | 7.1 | feat/delegated-agent-access | none |
| 3 of 21 | 7.2 | PR 2 | PR 2 |
| 4 of 21 | 7.3 | PR 3 | PR 2, PR 3 contract; merges after PR 3 |
| 5 of 21 | 7.19 | PR 2 | PR 2 |
| 6 of 21 | 7.4 | PR 4 | PR 1, PR 2, PR 5 contract; merges after PR 4, PR 5 |
| 7 of 21 | 7.24 | PR 6 | PR 5, PR 6 |
| 8 of 21 | 7.8 | feat/delegated-agent-access | PR 2 |
| 9 of 21 | 7.7 | feat/delegated-agent-access | PR 2, PR 4 |
| 10 of 21 | 7.9 | PR 1 (openvti-starter) | PR 1 |
| 11 of 21 | 7.6 | feat/delegated-agent-access | PR 1, PR 2 |
| 12 of 21 | 7.23 | feat/delegated-agent-access | PR 6 |
| 13 of 21 | 7.22 | feat/delegated-agent-access | PR 6 |
| 14 of 21 | 7.10 | feat/delegated-agent-access | PR 1, PR 4, PR 6, PR 9 |
| 15 of 21 | 7.12 | PR 6 | PR 6, PR 8 |
| 16 of 21 | 7.13 | PR 15 | PR 8, PR 9, PR 10, PR 11, PR 14, PR 15 |
| 17 of 21 | 7.14 | feat/delegated-agent-access | PR 5, PR 6 |
| 18 of 21 | 7.15 | feat/delegated-agent-access | PR 4, PR 12 |
| 19 of 21 | 7.16 | openvti-starter `feat/delegated-agent-access-demo` | PR 1 |
| 20 of 21 | 7.17 | feat/delegated-agent-access | PR 1, PR 6 |
| 21 of 21 | 7.18 | feat/delegated-agent-access | PR 2 |

**Steps built as more than one PR.** Each keeps its step id and its one stack row; its PRs merge in this order.

| Step | PRs |
|---|---|
| 7.6 | the approval in Keyring; the page's side (openvti-starter), which needs only 7.5 |
| 7.7 | the settings screen, which needs only 7.1; simple limits and the standing rules |
| 7.8 | the Activity view; the log check |
| 7.10 | the two guided pages; the first request and practice revoke |
| 7.13 | the journey; the second client and sub-agent legs |
| 7.14 | remove-then-rotate from a second phone; the only-phone card |
| 7.19 | the grant record, adapter and `useGrants()`; the screen, which can be written from the record type |
| 7.17, 7.18 | one PR per round and review area that has findings; one with none is closed |

**This plan and the CAMP plan's steps.** Phases 1 and 2 give step 2 (a request with a purpose and a time), step 3 (the approval), step 6 as an action approval (shown as one use under an assumption, this plan's §3.2) and step 8's refusal of the next request with the audit event, on our own stack. The later phases add step 1 (sign-in, through the lab community), safety settings for step 3, activity for step 8, and step 7 only as a second instance of our demo page bound by the same settings. The recorded journey (7.13) omits step 4 (a second model provider, 7.16, shown at the release gate), step 5 (the rooms plan's) and step 7's verification of agents (X-4, proposed). A joint run with other implementers is outside this plan, and its timing is set by its owners. The web space plan maps its own steps (`web_space_subtask` §7.0).

Steps 7.5, 7.9 and 7.16 are PRs in openvti-starter, stacked on its `feat/delegated-agent-access-demo` branch; their numbers here keep one order across both repositories. Every other step is a PR in this repository on `feat/delegated-agent-access`. PR 6 and PR 11 wait for PR 1 to merge there.

**Step ids are stable.** Other documents refer to these steps by id, including `web_space_subtask.md`. A step that splits keeps its id with a letter (7.3a, 7.3b); a step that is dropped keeps its id out of use (7.11, 7.20, 7.20a and 7.21 are not in this plan, listed in this plan's §1.2); a step that moves to another plan keeps its id there as a stub; ids are never reused or renumbered. PR numbers are an order, not an id, and change when steps are added.

### 7.1 HCP on behind the release gate

**Owner:** Keyring app team

**Visible:** nothing visible to anyone while the remote setting is off, which is the default; with it on in a test build, today's HCP approve and revoke screens can be reached in a release build.

Release builds may turn on `hcpEnabled` and agent connect through a remote setting, default off. Acceptance: the release-gate test (`connected-agents/__tests__/releaseGate.test.ts`) passes with the setting both ways; with it off no HCP screen is reachable; the HCP suite fixture pin is unchanged.

### 7.2 Action requests on the consent request, shown as one use

**Owner:** Keyring app team

**Visible:** an action request from the demo page reads as an action ("What it will do", "Sent to", "What it sends", "When"), not as a read.

Render the action variant of the VTA's consent request for an HCP grant (§3.2, VTI-HCP-040), with a one-use term and a short use-until under the §3.2 assumption; refuse a use-until over 60 minutes for a one-use term; expiry fails closed. Render the action variant (§6.2, frames B1a, B1n and B1s): split a trailing "Sent to: <recipient>" line from the purpose's description into the "Sent to" row, always marked "as the tool states it. Not checked." (VTI-HCP-041). Acceptance: jest cases for one-use, multi-use, over-limit and expired; an expired request sends nothing (spy on the VTA port); an action request shows the four action rows and "Approving lets this tool do this once." and never the read notice; a purpose with no "Sent to:" line shows "Not stated by the tool"; a stated recipient is never shown without "Not checked"; a read request never shows the action rows; the approved action reads "<client> can do this once, until <time>."; the lab connect journey runs one action request from the demo page (7.5) to approval. Depends on VTI-Q57 (a one-use term, and a structured recipient field).

**Fallback:** if the VTA cannot carry a one-use term, the request is a `temporary` grant with the shortest term the VTA accepts, and the screen shows "For <n> minutes" (read) or "Within <n> minutes" (action) instead of "Once". Until a structured recipient field exists the recipient is read from the purpose text (§3.2 Assumption).

### 7.3 Approve rows, timeout copy, three locales

**Owner:** Keyring app team

**Visible:** approving or declining shows the new rows and wording, with the waiting, approved, declined, expired and not-confirmed states and "Check again".

The §6.2 copy and states, frames A3 to A4 (A3e and A3k included), B2, B3 and B3e of §6.1. Acceptance: screen tests for each row and for the sending (both actions disabled), approved, declined, expired and not-confirmed states; a dismissed phone lock sends nothing; "Approved." appears only after the VTA confirms the grant, and with no confirmation in 30 seconds the not-confirmed state appears, reading "We couldn't confirm your answer." and never "Nothing was shared."; "Check again" reads the request's state from the VTA before anything is sent, and leads to the approve screen (still pending), the approved state (a grant issued), the declined state, the expired state, or the not-confirmed state again (not reached), with a spy on the VTA port showing no second approval without that read; an undelivered decline is retried at app start; the three locale files carry every key; accessibility labels read "label, value". A request that asks to write is not approvable until the notes-and-review work is scheduled: the screen says Keyring cannot yet let a tool add notes, and offers only Decline. Its copy is §6.2's (frame B4, mockup 29, US-39), and it covers the context requests of §3.2, not a web space folder grant. Lab check: on the lab VTA, record whether a tool can register its own name (self-registration); "Who is asking" marks a name as the tool's own unless the person or the VTA's operator registered it (§6.2).

It also builds the scan's hand-off to the approval and the names' marks (frames A1o, A2, A2s, A2r, A2n and A3c; §3.2 "From the scan to the approval" and "The same phone"; §6.2 "Where "Who is asking" comes from" and "A category's entries"). Acceptance for them: after "Continue", "Which VTA?" waits, shows "Review request" when the request arrives, and opens nothing before the tap; after 60 seconds with no request it reads "No request yet…" and the request then waits under "Requests"; "Open in Keyring" on the same phone opens the same flow; "The site's own name. Not checked." shows on "Which VTA?", and "The tool's own name. Not checked." on the approve screens when the name is the tool's own; each category row shows the VTA's description and opens its read-only entries; the action variant shows "Keyring can't stop a tool that acts without asking.". **Assumption:** the request's `hcpLink` opens the HCP approve screen from "Which VTA?"; fallback, same step: "Open Requests" in place of "Review request". **Assumption:** the VTA's entries query filters by category; fallback, same step: the description only.

Behaviour tests, each a jest test that fails on the pre-change code: a request with a `write` category, alone or beside `read`, shows "Keyring cannot yet let a tool add notes." with "Decline" and no "Approve", and calling the approve flow on it sends no approval (spy on the VTA port); an approval that times out; an undelivered decline is retried and the request fails closed at expiry; a confirmation lost after the approval reached the VTA is checked there ("Check again" shows "Approved.") before anything is sent again, and no second approval is sent.

### 7.4 Revoke: refuse next, sweep, incomplete

**Owner:** Keyring app team

**Visible:** revoking shows "Revoking "<client>"…", then "Revoked. Its next request will be refused.", or "Revoke incomplete" with what still has access.

§3.5 in full. Acceptance: with a fake VTA, a remaining sub-agent entry yields `incomplete` with its name and never `revoked`; the in-progress sheet reads "Revoking "<client>"…" and no "Revoked." appears before the full listing confirms; the done outcome shows "Revoked." once (the told and not-told lines lose their leading "Revoked."); "Try again" re-sweeps and "Close" leaves the record `incomplete`; restart reconcile resumes `revoking`; lab run: the demo client's next query after revoke is refused, including on a connection it opened before the revoke, with the VTA's `hcp:invalidToken` error (HCP's code is `invalid-token`, `HCP 2.0-draft-3` §5.5) and the audit event appears within 60 s; the done outcome shows the §6.5 line that work already started is not guaranteed to stop, and so does the incomplete outcome; the not-told line replaces the told line when `revocation.notified` is `abandoned` (frames D1 to D4 of §6.1). Depends on VTI-Q55.

Behaviour tests, each a jest test that fails on the pre-change code: a revoke during a pending request removes it; an action approved and then revoked before use is refused at its use with `hcp:invalidToken` (and in the lab connect journey's action leg, §8.2, which revokes one approved action before use and records the refusal); a read in flight when the revoke lands may complete and the next request is refused; a connection lost during a revoke keeps it queued and a restart resumes it.

**Fallback:** sweep by `subtree` listing as specified (VTI-ACL-081); if the VTA lists no lineage, revoke only the agent's own entry and show "Revoke incomplete" whenever any `ai-agent` entry created after the agent's remains.

### 7.5 Demo assistant page as an HCP client

**Owner:** Demo client team (openvti-starter)

**Visible:** in a browser, the demo page is a small chat: it shows a code when it first needs the person's context, and, once approved on the phone (on today's screens until 7.2 and 7.3), answers in the thread from what it read; after a revoke it shows the refusal.

A third page beside `hcp-schools` (§3.8), its HCP client the agent memory harness's `hcp connect` from the prerelease `v0.8.4-fork.14` that `hcp-schools` pins (§2; the upstream harness has no `hcp connect`), reached from Keyring through the existing one-scan start (frames A1 to A2s of §6.1, unchanged screens): asks for context with a purpose and a time frame, answers with a model over what it read, and logs the revocation notice; it can also send one action request (the shortest term the VTA accepts, a purpose naming the action with a trailing "Sent to: <recipient>" line, §3.2). Acceptance: the page is one chat thread with a thin script; it runs with nothing connected and shows the code ("Connect Keyring", with "Open in Keyring" for the same phone) only when its answer first needs the person's context; against the lab stack it completes request, approval on the phone, a read answered in the thread, and after revoke shows the refusal; it shows its own waiting, answered, declined, expired (with "Ask again") and revoked states with §6.12's words; its action request reaches the phone, as the action variant (frame B1a) once 7.2 has merged, and until 7.2 merges the page says beside the button that Keyring may show it as a read; a second page, a research assistant with its own job and look, reads the same notes under its own grant (the second HCP client of the whole journey); its README states it is a demo and names the pinned harness prerelease. Depends on VTI-Q69 (`hcp connect` landing in the upstream harness), which blocks nothing while the pin holds.

**Fallback:** if the pinned prerelease stops working with the lab VTA, a small command-line wrapper we write over the VTI repository's `vta-hcp-client` crate (a Rust library with no binary today) takes its place, spawned by the page as the harness is.

### 7.6 Sign in with Keyring at a client, through a VTC

**Owner:** Keyring app team

**Visible:** signing in at the demo page through the lab community, which is optional, shows the member's name on the page.

§3.8, "Sign-in through a VTC": the lab VTC's member portal is the `auth/oob` relying party, and the demo page reads the signed-in member from the VTC. Keyring's existing community sign-in is used unchanged (Flow F of §6.1). Acceptance: the chat runs the same without sign-in, and its header offers "Sign in with your community (optional)"; sign-in completes on the iOS sign-in nightly leg and by hand on an Android emulator or phone, and the page then shows the member the VTC reports; a wrong code ends the sign-in; the mediator and VTC logs of the run show no message from Keyring addressed to the demo page.

**Fallback:** if the page cannot rely on the VTC's member session (VTI-Q67), it identifies the person by the VTA that answered its grant request (§3.8), and the acceptance is that identity shown on the page.

### 7.7 Safety settings

**Owner:** Keyring app team

**Visible:** "Safety settings" opens, saves choices and shows them as the VTA lists them back, and a simple example can be picked at a tool's first approval.

§3.4 and §6.4, frames C1 to C3 of §6.1. Acceptance: the "Safety settings" row in the My Agent tab opens the screen; each setting round-trips through the VTA (written, listed back, shown), with "Saving…" while it saves; empty rows read "None"; a refused write shows the error and the old value; a failed load shows the not-loaded notice and "Try again"; leaving with unsaved changes writes nothing; "Choose simple limits" (frame C0) opens from the settings row, from a client's first approval (frame A4f, and only there) and from the guided start, defaults to "Ask me first", writes exactly the three directives its example names on "Use these" and nothing on "Not now"; lab: a standing rule makes the VTA refuse a new grant to that operator, and an "Ask me before my VTA runs" rule makes the VTA ask before it runs that task. Depends on VTI-Q58, and on VTI-Q74 (approval-rule enforcement on by default; today it needs `[policy] enforcement = true` in the VTA's configuration).

**Fallback:** probably not needed: the task bundles and handlers for `hcp/directives/{set,list,remove}`, `hcp/rules/{set,list}` and `audit/verify/0.1` are present at the lab pin `0faeda7d` and at VTA main `7dc6564ff` (`vti-specs-hcp/trust-tasks/hcp/`, `vta-hcp/src/directives.rs`, `rules.rs`; `vta-sdk/src/trust_tasks.rs`, `TASK_AUDIT_VERIFY_0_1`, also at main `61e6a2707`), and Keyring already sends `audit/verify/0.1` (`managementPort.ts`); VTI-Q58 is now only the runtime check. While VTI-Q74 is open, the lab stack sets `[policy] enforcement = true` in its VTA configuration, and the "Ask me before my VTA runs" row says nothing it does not do. If the deployed VTA still does not serve `hcp/rules/*` or `hcp/directives/list`, the screen shows only the VTA approval rules and the directive Keyring already sends, and the other rows are hidden, under one line "Your VTA does not offer the other safety settings." (§6.4).

### 7.8 Activity with the log check

**Owner:** Keyring app team

**Visible:** "Activity" shows what each tool read, when and for what, and whether the log checked unchanged.

§3.6 and §6.6, frames E1 to E2u of §6.1. Acceptance: the "Activity" row in the My Agent tab and in a grant's details opens the view, filtered to that grant from the details; jest with the fixture audit log shows rows per client and grant; an empty log shows "Nothing has been read yet."; a failed read shows "Activity could not be loaded." and "Try again"; a tampered checkpoint fixture shows the error state with every row still shown; a sub-agent's read in the fixture is shown as "<sub-agent>, through <client>, read <category>" under its parent's filter (lineage from the authorising ACL entry); no payload appears in any row or log line (asserted). Depends on VTI-Q58.

**Fallback:** probably not needed, for the reason given in 7.7's fallback. Without `audit/verify` at runtime, the check line is hidden and the rows are shown with "Not checked".

### 7.9 A client that follows directives

**Owner:** Demo client team (openvti-starter)

**Visible:** with "Share: Never" set in "Safety settings", the demo page refuses to share and says why.

The demo client declares `directives/2.0` and refuses a use a `deny` covers. Acceptance: with "Share: Never" set, pressing the page's "Share this summary" action is refused with "Not shared. Your safety settings say Share: Never, and this page follows your rules." (§3.8); with it unset, it shares; with two instances running (7.5), one directive with no `operators` binds both. Depends on VTI-Q72 (the harness client declaring `directives/2.0` and refusing what a `deny` covers).

**Fallback:** the demo page itself reads the directives the VTA delivers with each disclosure (`HCP 2.0-draft-3` §6.4) and refuses what a `deny` covers, so the acceptance is unchanged.

### 7.10 Guided start

**Owner:** Keyring app team

**Visible:** after creating or joining a VTA, a person is walked through what Keyring protects, simple limits, a first request and a practice revoke.

§6.7, Flow H of §6.1. Acceptance: fresh install reaches the explainer after create or join, then "Choose simple limits" (frame H1b), where "Not now" writes nothing and goes on; back on the first page skips the guided start and it is not shown again; the third page offers "Scan" and "Skip", and the first request starts only from the person's scan of the demo page's code; an expired first request returns to that page; the practice revoke ends in "Revoked. Its next request will be refused." and "Done" ends on the "Your agent" home; the smoke nightly leg still passes.

### 7.12 Behaviour tests

**Owner:** Test lane

**Visible:** nothing visible, because it adds tests of what Activity already shows after interrupted actions.

What the interrupted cases leave in Activity (7.8). The cases themselves are tested in the steps that build them (7.3, 7.4). Against VTA and HCP fixtures: an action approved and then revoked before use shows the approval and the revoke with no read; a lost and re-checked approval shows once; a revoke queued offline shows when it lands. Acceptance: each has a jest test that fails on the pre-change code, and the lab connect journey's action leg is read back in Activity.

### 7.13 The whole journey on our own stack

**Owner:** Test lane

**Visible:** nothing visible, because it runs and records the whole journey and changes no screen.

Run the whole journey (the path of §8.3, with no third-party client) three times in a row on emulator and simulator against the lab stack with the demo client. The journey includes a second HCP client, the research assistant page (7.5), a different app with its own job and look, holding a grant over the same categories: both are listed in "Who can read it", one directive with no `operators` binds both (7.9), and revoking one leaves the other reading. It also includes a sub-agent that reads through the first page's grant (US-7, US-17), whose narrower entry the harness writes (VTI-Q73). Acceptance: three passes recorded in a dated companion with build, VTA version and logs.

**Fallback:** while VTI-Q73 is open, a lab script writes the sub-agent's narrower entry with the VTA's own `acl` tasks, and the journey is otherwise unchanged.

### 7.14 Recover after the only phone is lost

**Owner:** Keyring app team

**Visible:** on the only linked phone, "Lost a phone?" says so; from a second phone, removing the lost one and changing the keys opens "Who can read it".

§3.7. Acceptance: a new phone, never linked to the VTA before, restores management after the only linked phone is lost, and revokes a grant the lost phone made (on an emulator or simulator while building; on physical phones at the release gate, §8.6). Depends on VTI-Q56; while it is open, what ships is the fallback below, and the release gate's record names it. Flow G of §6.1 walks through the fallback only; this step's own frames are written when VTI-Q56 is answered, before the step starts.

**Fallback:** remove-then-rotate from a second linked device (frames G1 to G2, existing), and the §6.9 line on the only linked phone (frame G0), with a screen test that it shows only when this phone is the sole linked device.

### 7.15 Approval alert with the app closed

**Owner:** Keyring app team

**Visible:** on an emulator or simulator, a test notification reading "A request is waiting for your answer." opens the pending request.

The production iOS push entitlement in a store build, and an alert for a pending HCP grant request or consent request, with this plan's §6.9 copy. The push gateway is not the gap: Keyring already registers with one (`app/src/push/pushGateway.ts`, `push/register/0.2`) and gives the VTA its wake channel (`device/set-wake`), and this repository deploys one (`deploy/keyring-messaging/gateway`). The VTA's consent document (`docs/02-vta/task-consent.md`, "Waking the device", at the lab pin `0faeda7d` and at main `61e6a2707`) has the VTA wake the device once, when a consent request is first queued: `push/wake` to the device's gateway when `device/set-wake` gave it a wake channel, otherwise `messaging/wake/request/0.1` to the approver's mediator; `push/wake/0.2` and `device/set-wake/0.2` are drafts in the Trust Task registry (`trustoverip/dtgwg-trust-tasks-tf` `72b57266c`). What is open is VTI-Q68: whether an HCP grant's consent request takes that path with Keyring as the approver, proven at runtime. Acceptance: jest covers the alert's handling and where a tap leads: "Requests" with several waiting, or this plan's §6.2 at that request when it is the only one, the expired state if it has expired, or A3o if the other phone answered it; on an iOS simulator and an Android emulator, a test notification shows the copy and a tap opens the request, for a read request and for an action request; with notifications off, the request shows when the app is next opened (Flow J of this plan's §6.1). Proven at the release gate (this plan's §8.6), not before, because only a real device can: a store build on physical iOS and Android phones, with the app closed, receives the alert the VTA's wake sends, for a read request and for an action request.

**Fallback:** while VTI-Q68 is open, or where the VTA sends no wake, the pending request shows when the app is next opened (frame J1p), as it does without the alert; the entitlement and the alert still ship, so the alert works as soon as the VTA wakes the phone.

### 7.16 Second model provider at the demo page

**Owner:** Demo client team (openvti-starter)

**Visible:** the demo page offers a choice of two model providers, and both answer under one approval.

A selector between two providers; re-running under the same grant. Acceptance: both providers answer under one grant; after revoke neither can read.

### 7.17 Fixes from observed use

**Owner:** Keyring app team

**Visible:** the copy, flow and accessibility fixes that tries of the app call for, on the screens where they were found.

Copy, flow and accessibility fixes from what people saw: the tryouts as flows become usable and the release gate's UAT (this plan's §8.6), and observed user sessions. It runs beside the build in rounds, not as one block at the end: a tryout's findings are dispositioned when it ends, and their fixes land as PRs of this step while other steps are built, so a fix never holds back a step. A security finding is not a finding of this step: 7.18's rule applies to it. The work is one PR per round and review area. Round 1 (after 7.4 and 7.5) covers asking and approving, "Who can read it" and the web space; round 2 (after the whole journey, 7.13) covers those, Activity, and getting started and recovery. A finding in an area or round with no node yet gets one, added to the graph when it is found. The findings of the release gate's UAT land as fixes before release, after the freeze (`docs/TESTING.md`, "How a plan ends"). Acceptance: each finding has a disposition in a dated companion that names the round and the check where it was found; each fix has a test or a screenshot; no finding is left without a disposition when the release gate passes.

### 7.18 Fixes from the security review

**Owner:** Keyring app team

**Visible:** nothing visible, because a security fix closes a hole without adding a screen; where one changes what a screen says or allows, its PR says so.

The security review runs in two parts, not as one block at the end: a person's read of each security-boundary PR as it is reviewed (§8.6 names the steps), and a security read of the built flows as a whole once the whole journey (7.13) runs (the grant record and screen, approve and the one-use action, revoke and the sweep, sign-in through the VTC, settings writes, Activity's log check and reconnect refused), finished before the release gate. Fixes from either land as PRs of this step, one per round and review area: round 1 (after 7.1) covers asking and approving, "Who can read it" and the web space; round 2 (after 7.4) adds Activity; round 3 (after 7.13) covers asking and approving, the web space, and getting started and recovery. **A critical or high security finding is always fixed before release. A security-boundary defect of lower severity is fixed before release too, or recorded as a risk that a maintainer explicitly accepts in the release gate's companion. Only a finding that is not a security finding may be left for after release.** A finding in an area or round with no node yet gets one, added to the graph when it is found. In the same way, a finding that makes a stated claim false is fixed in the step that made the claim, before release, and its disposition points there. Acceptance: each finding has a disposition in a dated companion naming the PR or the read it came from; each fix has a regression test; the whole-product security read is recorded in a dated companion before the release gate passes.

### 7.19 Generic grant record and the "Who can read it" screen

**Owner:** Keyring app team

**Visible:** a "Who can read it" row on My Agent opens one list of every tool and sub-agent that can read, and until when; a row's details carry today's revoke until 7.4.

web_space_subtask step 7.1 keeps its id as a stub pointing here. this plan's §3.3 and §6.3, frames D0 to D0u of this plan's §6.1: `GrantRecord`, the `hcp` adapter, `useGrants()`, `GrantRow`, and the one "Who can read it" screen in the My Agent tab with the "Your context" section. Acceptance: jest maps every `HcpConnection` fixture to a `GrantRecord` with `grantType: 'hcp'` and back with no field lost; the Your profile screen's tests pass unchanged; a fake second adapter's records appear in `useGrants()` and in a section of their own; a record with an unknown `grantType` is skipped and the log line carries no record contents; the screen shows its empty line, the not-loaded notice with "Try again", the row states "Revoking…" and "Revoke incomplete", and a sub-agent row under its parent; a row opens the grant's details and its "Revoke" opens Flow D's sheet; the three locale files carry every key.

### 7.22 Reconnect refused after revoke

**Owner:** Keyring app team

**Visible:** connecting a revoked agent again shows "This agent was revoked." on a VTA with revocation records (on the lab pin it connects as before).

§3.5 step 5, §6.11, Flow L of §6.1. Map the VTA's `subjectRevoked` refusal in agent-connect's pairing to the "This agent was revoked." state. Acceptance: with a fake VTA answering `subjectRevoked`, the pairing shows frame L2 with its copy, offers no "Try again" and stores no agent record; a new agent DID is enrolled normally; the three locale files carry every key. Lab: not run on the lab pin 0.100.0, which has no revocation records and enrols the same DID again (frame L1s); run against a VTA at `3f2a8411e` or later when the lab pin moves past it. Depends on VTI-Q66 only for a lift, which this step does not build.

**Fallback:** none needed: on a VTA without revocation records the existing pairing applies unchanged.

### 7.23 A second linked phone: answered and revoked elsewhere

**Owner:** Keyring app team

**Visible:** a request answered on one phone reads "Answered on your other phone." on the other, and a grant revoked on one leaves the other's list.

**Source:** a person with two linked phones (the earlier personal stories; the plans rules ask for a second-device state). It builds only on the approve screen, the grant screen and revoke (7.3, 7.19, 7.4).

§3.2 ("Two linked phones"), §3.5 ("Revoked on the other phone"), §6.2, §6.3, §6.5; frames A3o, D0s and D2o of §6.1 (US-35, US-36). Before showing "Approve" and "Decline", Keyring reads the request from the VTA; "Who can read it" lists from the VTA on open and on refresh; the revoke sheet reads the grant before step (1) of §3.5. Acceptance: with a fake VTA listing a grant for the request's thread that this phone has no record of approving, the request opens as "Answered on your other phone." with no controls, and nothing is sent; with a fake VTA refusing a late answer as already decided, the same state shows; a grant the fake VTA lists as revoked is gone from "Who can read it" after a refresh; opening its sheet on a stale screen and tapping "Revoke" shows "Already revoked" and sends nothing; the three locale files carry every key; lab: the emulator and the simulator linked to one VTA as two phones, a request approved on one shows A3o on the other, and a grant revoked on one is gone from the other after a refresh. No upstream dependency beyond the §3.2 assumption.

**Fallback:** if a decision on one phone is not visible to the other before it answers (§3.2 assumption), the other phone's answer is refused by the VTA as already decided (VTI-APV-004), and A3o is shown on that refusal; the acceptance is unchanged.

### 7.24 Revoke from a "Who can read it" row

**Owner:** Keyring app team

**Visible:** each row of "Who can read it" has "Revoke".

**Source:** a CAMP story asks for a one-tap revoke. It builds on the grant screen (7.19) and revoke (7.4), and the path through the details stays.

§6.3 row action, frame D0r of §6.1 (US-37), mockup 28. Each active row carries "Revoke", which opens the revoke sheet (frame D1) for that grant, the same sheet as from the details; the sheet's confirmation stays (§5 item 10). Acceptance: tapping an active row's "Revoke" opens D1 for that grant, and confirming runs Flow D from D2w; a row reading "Revoking…" shows no "Revoke"; a row reading "Revoke incomplete" shows "Revoke", which re-runs the sweep (D2w); screen readers offer "Revoke" as the row's accessibility action; the Your profile section's rows are unchanged; the three locale files carry every key. No upstream dependency.

**Fallback:** none needed: it uses only the revoke of 7.4.

## 8. Testing

### 8.1 Unit (jest, `packages/core`)

`cd packages/core && yarn jest src/modules/connected-agents`, `src/modules/grants` (7.19) and `src/modules/trust-tasks`. Negative cases: expired, over-limit term, a request that asks to write, refused write, tampered checkpoint, remaining sub-agent entry, offline revoke, revoke racing approve, revoke during an action in flight, an unknown `grantType`, `subjectRevoked`. CI: Code Quality.

### 8.2 Lab (we own the VTA, mediator and demo client)

The lab stack from openvti-starter at its pins (VTA, mediator and the VTC, started with its `vtc` compose profile), with the demo client: an action request approved once (7.2), a second demo page instance kept reading after the first is revoked, two phones (the emulator and the simulator) linked to one VTA, each seeing what the other answered and revoked (7.23), refusal after revoke, audit within 60 s, standing rule refusal, `revocation.notified` both outcomes (a dropped notification endpoint for "not told"). By hand; results in a dated companion.

### 8.3 Journey

Two journeys on emulator and simulator against the lab stack, with no third-party client:

- **Connect journey:** demo page to approve (a read and an action) to read to revoke, with the refusal shown.
- **Whole journey** (7.13): the connect journey with sign-in through the lab VTC, safety settings with simple limits, Activity with the log check, the guided start, a declaring client honouring a `deny`, a second client over the same context bound by the same directive and revoked on its own, and a sub-agent's read. Run three times in a row.

Simulators prove screens, copy and protocol; they prove nothing about real push delivery or hardware keys.

### 8.4 Physical phones

Needed only at the release gate (§8.6): recovery (7.14), the closed-app alert (7.15), the exit demonstration and the UAT checks marked for real devices. No step needs a real phone to merge.

### 8.5 Requested testing requirements

The CAMP plan's shared tests name edge cases, and its success measures ask for authorize, revoke and reconstruct. Each maps to a test here, or is not claimed:

| CAMP edge case | Where it is tested |
|---|---|
| An approval that times out | 7.3; frame B2; `approveFlow.test.ts` (expired sends nothing) |
| A revoke during an action | 7.4: an action approved and then revoked before use is refused at its use (jest, and the lab action leg); a read in flight when the revoke lands may complete, and the next request is refused; a revoke during a pending request removes the record (`hcp/reconcile.ts`). An action already taken is not undone and running work is not guaranteed to stop (§1.2, frame D3); its Activity record, 7.12 |
| A revoked agent connecting again | 7.22, Flow L: refused with `subjectRevoked` on a VTA with revocation records (jest); not on the lab pin |
| Stopping sub-agents | the sweep of 7.4 (frame D4): a sub-agent's entries are removed and its next request is refused; stopping the sub-agent's running work is not claimed |
| A lost connection | 7.3, 7.4; frames A3e, A3k, B3e and D2e; `approveFlow.test.ts` (a lost confirmation is checked at the VTA before anything is sent again), `revoke.test.ts` (offline, restart resumes) |
| Authorize, revoke and reconstruct | the whole journey (7.13); reconstruct is Activity built from the VTA and HCP audit logs with the log check (7.8, Flow E) |

### 8.6 Human checkpoints and UAT

Where people review and test this plan, under the regime in [`docs/TESTING.md`](../../TESTING.md), "The regime, and where people review and test". Agents review every PR; these are the points a person adds.

**Plan sign-off.** Before 7.1 is built, the stories of §1.6, the flows of §6.1 and the mockups are read by the maintainers and, where possible, one reader from outside the team, recorded in a dated companion.

**Security-boundary PRs, read by a person.** 7.1 (the remote setting that turns HCP on), 7.2 (a one-use term, its purpose and the action rows), 7.3 (approve and decline: what reaches the VTA, and the phone lock), 7.19 (the grant record every grant type shares), 7.4 (revoke and the sweep), 7.6 (sign-in through the VTC), 7.7 (settings and rules the VTA enforces), 7.8 (Activity and its log check), 7.22 (reconnect refused), 7.23 (whether a second phone shows approve controls for a request already answered) and 7.14 (recovery and key rotation). Findings go to 7.18.

**Tryouts, non-blocking.** Each time a flow becomes usable, a person tries it on an emulator, a simulator or a real device; no step waits for it, and findings go to 7.17 (use) or 7.18 (security). The points are the phases of §7.0: connect and approve; see and end access; Activity; safety settings; sign-in, two phones and reconnect; the guided start and the whole journey; lost phone, alert and model choice.

**The release gate.** One, at the end. It passes only when all of these hold:

1. **Exit demonstration on real devices.** A maintainer runs it on one iOS and one Android phone against the lab stack, in addition to the emulator and simulator runs of §8.3, and records it in a dated companion:
   - scan the demo page's code and send it only the VTA's address (Flow A, frames A1 to A2s; US-2); approve its purpose-and-time request after the phone lock (A3 to A4; US-1); approve one action and see "Approving lets this tool do this once." (B1a; US-5); find the page in "Who can read it" (D0; US-7); revoke it and see the page's next request refused (D1 to D3; US-9); leave one request unanswered until it expires (B2; US-3);
   - sign in at the page through the lab VTC (Flow F; US-20); choose simple limits at the first approval (A4f, C0; US-14); set "Share: Never" and see the page refuse (Flow C; US-13, US-22); read Activity and its "Log checked: unchanged" line (Flow E; US-17); run the guided start on a fresh install (Flow H; US-15); connect a second demo page instance, revoke the first and see the second still read (D0l, D3; US-21); revoke from a row's "Revoke" (D0r; US-37); with a second phone linked, approve a request on one and see "Answered on your other phone." on the other, then revoke a grant on one and see it gone from the other after a refresh (A3o, D0s; US-35, US-36). Reconnect refused (Flow L; US-23) is shown only on a VTA with revocation records, not on the lab pin (7.22);
   - "Lost a phone?" from the second phone (Flow G, frames G1 to G2; US-25) and the only-phone card (G0; US-26); restoring management onto a new phone (US-27) only once VTI-Q56 is answered, otherwise the fallback just named; the closed-app alert opening a pending request (Flow J; US-28), or, while VTI-Q68 is open, the request at the next open (J1p); and the page switching model provider under one grant (US-34).
2. **UAT.** Testers run the rows below, one per live story of §1.6, from its Acceptance cell. "Real devices" where push, the closed-app alert or a lost phone is involved; otherwise any device, including an emulator or simulator.
3. **Person review of every product area.** Each review area's packet (§8.7) is approved by a person at the release-candidate commit.
4. **The quality bar.** Everything that must be fixed before release is fixed ([`docs/TESTING.md`](../../TESTING.md), "How a plan ends"; 7.18's rule for security findings).

| Story id | Check | Device(s) |
|---|---|---|
| US-1 | The approve screen shows who is asking, what for, what it can read and for how long; "Approved." appears only after the phone lock and the VTA's confirmation | Any device |
| US-2 | Scanning the page's code and tapping "Continue" sends the page only the VTA's address; Keyring waits and offers "Review request", which opens the request | Any device |
| US-3 | A request left unanswered reads "This request has expired." and "Nothing was shared." | Any device |
| US-4 | "Decline" shows "Declined." and "Nothing was shared." | Any device |
| US-5 | An action request shows what, to whom ("as the tool states it. Not checked." or "Not stated by the tool"), what it sends and when, and no read notice | Any device |
| US-6 | With the connection lost after "Approve", the screen reads "We couldn't confirm your answer." with "Check again", and "Check again" shows where the request stands (approved, still pending, declined or expired) before anything is sent again | Any device |
| US-7 | "Who can read it" lists each tool with what it reads and until when, a sub-agent indented under its tool | Any device |
| US-8 | With nothing granted, the section reads "No tool can read your context." | Any device |
| US-9 | After "Revoke": "Revoking "<client>"…", then "Revoked. Its next request will be refused." (once), "Work it already started is not guaranteed to stop." and whether the tool was told; the page's next request is refused | Any device |
| US-10 | With a sub-agent entry left, the sheet shows "Revoke incomplete" with its name, "Try again" and "Close", and "Revoked." never appears, not even while it is revoking | Any device |
| US-11 | A revoke made offline reads "Revoking…" and completes after the app restarts online | Any device |
| US-12 | An action approved and then revoked before use is refused at its use | Any device |
| US-13 | "Safety settings" shows "Your VTA enforces these" and "Connected tools are asked to follow these"; a saved value is the one listed back | Any device |
| US-14 | "Choose simple limits" offers three examples with "Ask me first" selected; "Not now" writes nothing | Any device |
| US-15 | A fresh install shows "What Keyring protects", a first request and a practice revoke ending "Revoked. Its next request will be refused." | Any device |
| US-16 | A refused settings write shows "Your VTA did not save this. Nothing changed." with the old values | Any device |
| US-17 | Activity lists each read with "For: <purpose>" and the time, a sub-agent's under its tool, and "Log checked: unchanged" | Any device |
| US-18 | An empty Activity reads "Nothing has been read yet." | Any device |
| US-19 | A log that fails its check reads "This log could not be checked." and every row is still shown | Any device |
| US-20 | Signing in at the page through the community shows the member the community reports; a wrong number or an expired code signs nothing in | Any device |
| US-21 | Two tools are listed apart, one directive binds both, and after revoking one the other still reads | Any device |
| US-22 | With "Share: Never" set the demo page refuses its "Share this summary" action with "Not shared. Your safety settings say Share: Never, and this page follows your rules." | Any device |
| US-23 | Connecting a revoked agent again shows "This agent was revoked. Your VTA will not let it back in." with no retry (on a VTA with revocation records only) | Any device |
| US-25 | "Lost a phone?" on the second phone removes the lost one, changes the keys and opens "Who can read it" | Real devices: two phones |
| US-26 | On the only linked phone the card reads "This is your only linked phone." | Real devices |
| US-27 | Not run while VTI-Q56 is open (7.14): its fallback is checked by US-25 and US-26; once answered, a new phone restores management and revokes a grant the lost phone made | Real devices: a new phone |
| US-28 | With the app closed, the alert "A request is waiting for your answer." opens the pending request; with notifications off, or while VTI-Q68 is open, the request shows at the next open | Real devices: iOS and Android |
| US-34 | The page answers from both model providers under one grant, and after revoke neither can read | Any device |
| US-35 | With two phones linked, a request approved on one opens on the other as "Answered on your other phone." with no "Approve" or "Decline" | Two devices (emulator and simulator, or two phones) |
| US-36 | With two phones linked, a grant revoked on one is gone from the other's "Who can read it" after a refresh; revoking it from a stale screen shows "Already revoked" | Two devices (emulator and simulator, or two phones) |
| US-37 | Each row of "Who can read it" has "Revoke", which opens the revoke sheet for that grant; a revoking row has none | Any device |
| US-38 | After an action is approved and then revoked before use, Activity shows the approval and the revoke with no read | Any device |
| US-39 | A request that asks to add notes (sent to the lab VTA by a lab script, since the demo page asks only to read) reads "Keyring cannot yet let a tool add notes.", offers only "Decline", and nothing is granted | Any device |

Hardware attestation is not involved in this plan's stories; the phone lock before "Approve" works on any device that has one set.

**Joint runs.** The CAMP walk with other implementers is outside this plan, and its timing is set by its owners (§7.0); this plan's part is the whole journey, run against their stack and recorded in a dated companion of `camp-keyring-plan.md`, naming their commit. An optional coding-tool client run is recorded the same way.

**Upstream check.** Weekly while this plan is built, a maintainer reads upstream `main` of the VTA and the HCP specs (`vti-specs-hcp`, `vta-hcp`) for changes touching the asks of §10, and records any in a dated companion with the commit and the date read.

### 8.7 Work types, review areas and test marks

Each step's work type and review area are in [`agent_access_subtask.graph.json`](./agent_access_subtask.graph.json), which also gives the start order ([`../CLAUDE.md`](../CLAUDE.md), "Building in parallel"; the layers are [`../../TESTING.md`](../../TESTING.md), "Layered testing for parallel agent builds"). Review areas: asking and approving, "Who can read it", Activity, getting started and recovery, the demo page, and, for some 7.17 and 7.18 fixes, the web space. The demo page steps are `BACKEND` work (the sign-in page `FLOW`) in openvti-starter. Marked `device`: US-28 (the closed-app alert, proven on real phones at the release gate). US-25 and US-26 are proved on an emulator and a simulator as two phones while building, and again on real phones at the gate. Marked `judgement`: US-15 (whether the guided start makes sense to a first-time reader). Every other story is proved on an emulator by a scenario written from its Acceptance sentence. A step is done when those pass **and** its own acceptance in this plan's §7 does, including its lab runs (what needs a physical phone is proven at the release gate, this plan's §8.6): the scenarios add to that acceptance and replace none of it. The security-boundary reads and the release gate above are unchanged.

## 9. Security, privacy, migration and rollout

- **Exposure:** the activity view reads audit metadata only; no payload is shown or logged. Approval records are bound to grant id and request id and single use (VTI-APV-004).
- **Threats:** a replayed approval after revoke (refused: records removed on revoke); a client ignoring the notice (refused at its next request); a tampered log (the check fails visibly); a tool claiming `directives/2.0` falsely (labelled "asked, not enforced").
- **Migration:** existing HCP grant records gain `grantType: 'hcp'` on read (§3.3); older app versions ignore the new state.
- **Rollout:** over the air behind the remote setting, which stays off until the release gate passes; the closed-app alert needs a store build.

## 10. Upstream asks and blocked on whom

Each id is registered in [`../../VTI_UPSTREAM_FINDINGS.md`](../../VTI_UPSTREAM_FINDINGS.md) under this plan's feature. None has been asked upstream; when asked, the VTA and VTC asks go to Glenn, who maintains the VTA and the VTC, and the harness asks (VTI-Q69, VTI-Q72, VTI-Q73) to the agent memory harness's maintainers.

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Does revoking an agent's entry remove the entries it re-delegated, or must the caller sweep by `subtree`; is the default direction still `acting-in`? | VTI-Q55 | 7.4 | caller's `subtree` sweep and the "incomplete" outcome |
| Is there a VTA recovery design for an only-phone-lost owner? | VTI-Q56 | 7.14 | remove-then-rotate from a second device |
| Does `hcp/grants/request` accept a one-use term with a purpose and a short `useUntil`, and could it carry a structured recipient for an action? | VTI-Q57 | 7.2 | shortest `temporary` term; the recipient read from the purpose text (§3.2) |
| The handlers for `hcp/directives/*`, `hcp/rules/*` and `audit/verify/0.1` are present at the lab pin `0faeda7d` and at main `7dc6564ff` (`audit/verify/0.1` also at `61e6a2707`; the VTC's REST `openvtc/vtc/audit/verify/1.0` is retired and not called); does the deployed VTA serve them at runtime? | VTI-Q58 | 7.7, 7.8 (a runtime check only) | approval rules only; unchecked activity |
| Can a third-party page rely on the VTC's member sign-in (the member session the VTC's own portal uses) to know who is signed in? | VTI-Q67 | 7.6 | the page identifies the person by the VTA that answered its grant request (§3.8) |
| Does the VTA wake the phone for a pending HCP grant consent request with Keyring as approver (`push/wake` through the device's gateway after `device/set-wake`, or `messaging/wake/request/0.1`), proven at runtime? | VTI-Q68 | 7.15's alert | the request shows at the next open (J1p) |
| Could `hcp connect` land in the upstream agent memory harness (today only in the prerelease `v0.8.4-fork.14` that `hcp-schools` pins)? | VTI-Q69 | nothing while the pin holds; 7.5 | a small command-line wrapper we write over `vta-hcp-client` |
| Could the harness's HCP client declare `directives/2.0` and refuse what a `deny` covers? | VTI-Q72 | 7.9 | the demo page reads the delivered directives and refuses itself |
| Could the harness write a sub-agent's narrower entry? | VTI-Q73 | 7.13's sub-agent leg | a lab script writes the entry with the VTA's own `acl` tasks |
| Could approval-rule enforcement be on by default (today `[policy] enforcement = true` in the VTA's configuration)? | VTI-Q74 | 7.7's "Ask me before my VTA runs" row | the lab stack sets `[policy] enforcement = true` |
| Could the person approve less than was asked (fewer categories or a shorter time), as the HCP suite allows, when `task-consent/decision` carries approve or deny only? | VTI-Q103 | nothing; informs 7.3 (the screens stay approve or decline) | the person declines and the tool asks again for less |
| How does the person's Management Client lift a revocation record (VTI-ACL-087), or is a lift only the operator's command (`vta acl lift-revocation`)? (shared with web_space_subtask) | VTI-Q66 | nothing built; informs 7.22 | the agent connects as a new agent; Keyring offers no lift |

The asks behind the extension contracts (VTI-Q61, VTI-Q62, VTI-Q63 and VTI-Q65) block no step; each is recorded in §3.9 with its fallback.

Not blocked on anyone else. The demo client lane is ours. Every backend function this plan relies on, asked or already served, with its owner, when it is needed and its fallback, is in camp-keyring-plan §10.1; the backend teams own those changes.

## 11. Open questions

1. Which channel does `ask-first` use to obtain the person's confirmation (`HCP 2.0-draft-3` §6.4 defines none)? Recommendation: a grant request framed as in §3.2. Owner: HCP editors, recorded with VTI-Q57.

**Planning gate:** not yet passed (camp-keyring-plan §8.5, S8). The open question above builds on its recommendation as an **Assumption:** (a grant request framed as in §3.2), with the same fallback as VTI-Q57.

## 12. Reviews

| Rev | Companion |
|---|---|
| 6 | [`2026-12-24-al.md`](./2026-12-24-al.md), the parent plan's: brought over from tessero-keyring; the product name is "Keyring", the mockups are redrawn in this repository's theme |
| 5 | [`2026-12-23-al.md`](./agent_access_subtask/2026-12-23-al.md): the nine changes Brendan and Alberto agreed on 2026-12-22: the demo page as a small chat with connecting inside it, the scan's hand-off to the approval, a category's description and entries, which names are checked, the action line, sign-in optional, the research assistant as the second tool, and a narrower approval asked of the VTI team |
| 4 | [`2026-12-22-al.md`](./agent_access_subtask/2026-12-22-al.md): Alberto's answers of 2026-12-22 to the screens' remaining questions (board D33): where a pending request waits, the guided start's scan, revoke and Activity wording, safety-settings pickers, the read notice's AI-company sentence, and the frames that had words but no drawing |
| 3 | [`2026-12-22-bam.md`](./agent_access_subtask/2026-12-22-bam.md): one run to completion with one release gate, screens and logic built together, the start order changed, and what moved to "Not in this plan" |
| 2 | [`2026-12-16-bam.md`](./agent_access_subtask/2026-12-16-bam.md): the implementation graph, work types, review areas, test marks and the planning gate |
| 1 | [`2026-12-15-bam.md`](./agent_access_subtask/2026-12-15-bam.md): the precision check (with the VTA and VTC mediation check and the upstream reads) and the flow walkthroughs; the grant layer owned here; actions approved on their own screen; extension contracts X-1 to X-4 as proposals; revoked agents stay out; fix and security passes gathered as the build goes; the human checkpoints and UAT; an unconfirmed answer checked at the VTA before any resend; a second linked phone (7.23) and revoke from the list row (7.24); the closed-app alert decided; `audit/verify/0.1`; the demo page's harness pin and the upstream asks |

The **Decisions made** register credits the Keyring maintainers and dates each decision by the review that adopted it (§12); the person and the day are in that review's companion and its commit.

## Appendix — Not in this plan

Everything here is kept in full and is unscheduled: it has no step in §7, no place in the graph or the stack table, no row in the release gate or its UAT table, and nothing scheduled depends on it. It is listed in this order of preference: notes a tool adds (steps 7.20 and 7.20a), the key view (step 7.11), the extension contract stubs (step 7.21). Any of it can be scheduled on stakeholder feedback; scheduling an item moves its step into §7 with a stack row and graph node, its stories into §1.6, its flow into §6.1 and its rows into §8, under the same ids. A finding in work built from here is fixed in the step that built it.

The design is in §3.10 (notes a tool adds), §3.9 (the contracts), §6.8 (key view) and §6.10 (what tools added).

### Stories

| Story id | Persona | Story | Acceptance | Flow, step, test |
|---|---|---|---|---|
| US-24 | Person | As a person, I want to see the keys my VTA holds and who uses each, so that I know what Keyring manages | "Keys on your VTA" lists each key with "Used by: <name>", or "No other keys yet." | I1, I2, I2n, I1e; 7.11; `keyView.test.tsx` |
| US-29 | Person | As a person, I want to review the notes a tool added and confirm or reject each, so that my context holds only what I accept | "What tools added" lists each note with "Added by <client>"; "Confirm" or "Reject" reaches the VTA | K0, K0s, K1, K2, K3w, K3c, K3r, K3e, K1e; 7.20; `whatToolsAdded.test.tsx`; lab write leg |
| US-30 | Person | As a person, I want to be told when a note changed after I opened it, so that I never confirm a version I did not see | A version conflict reads "This note changed after you opened it." and nothing is saved | K3x, K3g; 7.20; `whatToolsAdded.test.tsx` (version conflict, entry gone) |
| US-31 | Person | As a person, I want to add an agent's inference to my profile as my own note, so that it is shared only once I have adopted it | "Add to my profile" writes my copy, and only then withdraws the original; a failed copy withdraws nothing | K4, K4s, K4e; 7.20; `whatToolsAdded.test.tsx` (adopt) |
| US-32 | Person | As a person, I want to be told when a tool has added as many notes as my VTA allows, so that I know why it stopped adding | A notice above that tool's notes reads "<client> has added as many notes as your VTA allows." | K2c; 7.20; `whatToolsAdded.test.tsx` (limit notice) |
| US-33 | Person | As a person, I want "What tools added" to say when there is nothing to review, so that the empty state is clear | The empty list reads "Nothing to review. Notes a tool adds show here." | K2n; 7.20; `whatToolsAdded.test.tsx` (empty) |

### Flows

- *Keys (Flow I):* screen 15 lists the keys Keyring manages on the VTA and who uses each.
- *What a tool added (Flow K):* a tool asks to read and add notes (screen 21); later "What tools added" lists each note with who added it, and the person confirms or rejects it (screen 22), or adds a note only they can see to their profile; if the tool changed the note meanwhile, nothing is saved and they look again (screen 23); if a tool has added as many notes as the VTA allows, the list says so (screen 25).

Test paths are under `packages/core/src/modules/`. M stands for [`mockups/`](./agent_access_subtask/mockups/).

#### Flow I: See the keys on the VTA

**Who:** the person.
**Entry:** the My Agent tab, row "Keys on your VTA" (§6.8).
**Preconditions:** step 7.11 built; the VTA reachable.
**Stories:** US-24

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| I1 | Keys on your VTA, loading (not drawn) | the existing spinner | waits | lists the managed keys and their users (`vtaKeys.ts`, `vtaOwner.ts`) | I2, I2n or I1e | 7.11; `trust-tasks/__tests__/keyView.test.tsx` (new) |
| I2 | [15 key view](./agent_access_subtask/mockups/15-key-view.svg) | "Keys on your VTA", rows "<key>" / "Used by: <name>" | reads, goes back | read-only | end | 7.11; `keyView.test.tsx` (new: fixture) |
| I2n | [15 key view](./agent_access_subtask/mockups/15-key-view.svg), empty | "No other keys yet." | goes back | — | end | 7.11; `keyView.test.tsx` (new: empty) |
| I1e | Keys on your VTA, not loaded (not drawn) | "Your VTA could not be reached. Nothing is shown until it answers.", "Try again" | taps "Try again" | lists again | I1 | 7.11; `keyView.test.tsx` (new) |

**Alternate states:** empty I2n · error I1e · waiting I1 · expired none, because keys are listed as they are now · cancel back, which changes nothing · permission denied none, because the view is read-only

#### Flow K: Review what a tool added

**Who:** the person.
**Entry:** a write request on the phone (K0), then later the My Agent tab, row "What tools added" (§6.10), or "What it added" in a write grant's details.
**Preconditions:** step 7.20 built; the demo page (step 7.20a) holds a write grant, or an agent with a VTA ACL entry wrote through its memory (§3.10); the VTA reachable.
**Stories:** US-29, US-30, US-31, US-32, US-33

| Frame | Screen | Sees | Does | System does | Next | Step, test |
|---|---|---|---|---|---|---|
| K0 | [21 approve a write](./agent_access_subtask/mockups/21-approve-write.svg) | "Approve a request"; "Who is asking" / "<client>, run by <operator>"; "What for" / "<purpose>"; "What it can read and add notes to" / "<categories>"; "For how long" / "For <n> hours"; "Approving lets this tool read what is listed and add notes to it, for this purpose. You can review what it adds."; "Approve"; "Decline" | taps "Approve" (phone lock, as A3p) or "Decline" | as A3w; on approval the VTA issues a grant with `write` on the categories | K0s, A3e, B2 or B3 | 7.20; `approveView.test.ts` (new: write rows and notice) |
| K0s | [03 approved](./agent_access_subtask/mockups/03-approve-approved.svg), write | "Approved.", "<client> can read and add notes to what is listed until <time>.", "Done" | taps "Done" | the tool writes `person-declared` notes under the grant with `hcp/entries/create`; the VTA records it as `submittedByClient` | K1 (later) | 7.20, 7.20a; lab write leg (§8.2) |
| K1 | What tools added, loading (not drawn) | the existing spinner | waits | reads the entries as the Management Client and keeps those written by someone other than the person with no confirmation on their current version (§3.10) | K2, K2c, K2n or K1e | 7.20; `connected-agents/hcp/__tests__/whatToolsAdded.test.tsx` (new) |
| K1e | What tools added, not loaded (not drawn; same notice as 08) | "Your VTA could not be reached. Nothing is shown until it answers.", "Try again" | taps "Try again" | reads again | K1 | 7.20; `whatToolsAdded.test.tsx` (new) |
| K2n | What tools added, empty (not drawn) | "Nothing to review. Notes a tool adds show here." | goes back | nothing to review | end | 7.20; `whatToolsAdded.test.tsx` (new: empty) |
| K2 | [22 what tools added](./agent_access_subtask/mockups/22-what-tools-added.svg) | "What tools added"; rows "<note>" / "Added by <client>" and the time; a row also reading "Only you can see this."; the sheet of the tapped row with "Confirm" and "Reject" | taps "Confirm" or "Reject", or for a note only they can see "Add to my profile" or "Reject" | nothing is sent until a choice | K3w or K4 | 7.20; `whatToolsAdded.test.tsx` (new: rows per writer, the withheld marker) |
| K2c | [25 note limit](./agent_access_subtask/mockups/25-what-tools-added-limit.svg) | "<client> has added as many notes as your VTA allows.", "It can add more after you reject some of its notes.", then the rows of K2 | rejects some of its notes, or reads | the VTA refused a note from that tool at its entry limit and audited the refusal (VTI-HCP-062, §3.10); Keyring read the refusal from the VTA audit log | K2 | 7.20; `whatToolsAdded.test.tsx` (new: the notice shows for a fixture with an audited refused create, and not without one) |
| K3w | the sheet, sending | "Saving…", both actions disabled | waits | `confirmEntry(entryId, disposition, expectedVersion)` sends `hcp/entries/confirm` 0.1 (`managementPort.ts`) | K3c, K3r, K3x, K3g or K3e | 7.20; `managementPort.v2.test.ts` (existing), `whatToolsAdded.test.tsx` (new) |
| K3c | the list, confirmed | "Confirmed. Tools that can read it see that you confirmed it."; the row leaves the list | reads | the VTA appends the confirmation record and logs `context.confirmed` | K2 or K2n | 7.20; `whatToolsAdded.test.tsx` (new); Activity row "You confirmed a note from <client>" (7.8) |
| K3r | the list, rejected | "Rejected. The note was deleted."; the row leaves the list | reads | the VTA sets the entry `deleted` and logs `context.confirmed` with `rejected` | K2 or K2n | 7.20; `whatToolsAdded.test.tsx` (new) |
| K3x | [23 changed meanwhile](./agent_access_subtask/mockups/23-what-tools-added-conflict.svg) | "This note changed after you opened it. Nothing was confirmed or rejected.", "Look at it again, then choose.", "Look again" | taps "Look again" | the VTA answered `hcp:versionConflict` and changed nothing; Keyring lists the notes again | K1 | 7.20; `whatToolsAdded.test.tsx` (new: version conflict); "Close" on the sheet returns to K2 |
| K3g | the sheet, gone (not drawn) | "This note is no longer there.", "Done" | taps "Done" | the tool withdrew it meanwhile; the list is read again | K1 | 7.20; `whatToolsAdded.test.tsx` (new: entry gone) |
| K3e | the sheet, not confirmed (not drawn; same notice as 06) | "We couldn't confirm your answer.", "Look at the note again before choosing.", "Look again" | taps "Look again" | sends nothing again; lists the notes from the VTA, where a confirmed or rejected note has left the list | K1 | 7.20; `whatToolsAdded.test.tsx` (new: lost confirmation lists again and never re-sends) |
| K4 | "Add to my profile?" (`connected-agents/screens/AddToProfileSheet.tsx`, existing, not drawn) | "Add to my profile?", the note, "Add", "Don't add" | taps "Add", or "Don't add" | writes a `person-declared` copy as the Management Client (`hcp/newMemory.ts`, create 0.2 or 0.1); once the copy is listed back, withdraws the original | K4s, K4e or K2 | 7.20; `whatToolsAdded.test.tsx` (new: adopt writes the copy before the withdraw) |
| K4s | the list, added | "Added to your profile."; the row leaves the list | reads | the copy is disclosable under the person's grants like any note they wrote | K2 or K2n | 7.20; `whatToolsAdded.test.tsx` (new) |
| K4e | "Add to my profile?", not saved (existing) | the existing not-saved line of the sheet | closes | the copy was not written; the original is kept and not withdrawn | K2 | 7.20; existing `AddToProfileSheet` tests, `whatToolsAdded.test.tsx` (new: no withdraw on a failed copy) |

**Alternate states:** empty K2n · error K1e, K3e, K3g, K4e · waiting K1, K3w · expired none for a note; the write grant's own term ends as in Flow D, and notes already written stay for review · cancel back from K2 or dismissing the sheet, which sends nothing; "Don't add" on K4; "Decline" on K0 (B3) · permission denied the phone lock on K0 (A3p); reviewing asks no OS permission · conflict K3x · limit K2c

### Step 7.20 — Notes a tool adds: write grants and review

**Owner:** Keyring app team

**Builds on:** the grant record and "Who can read it" (step 7.19), the whole journey (step 7.13) and the demo page write (step 7.20a); it uses the approve screen (step 7.3) and Activity (step 7.8).

**Work type and review area:** SEC, "Who can read it"; it touches the VTA client, the locale files and navigation.

**Source:** ours. CAMP step 7 carries "the draft and its attachments" to the next tool as files of the web space (web_space_subtask step 7.5); a tool writing notes the person confirms or rejects is not asked for by the CAMP plan or the sheet.

§3.10, §6.2 (write variant), §6.10, Flow K of §6.1 (frames K0 to K4e). This step lifts the rule of §3.2 and step 7.3 that a request asking to write is not approvable: the write variant replaces frame B4 and mockup 29, and US-39 and its tests are retired with it. Built on tasks the VTA serves today: the approve sheet's write variant, the "Reads and adds notes to" row of "Who can read it", the "What tools added" screen calling the existing `managementPort.ts` `confirmEntry` (`hcp/entries/confirm` 0.1), adoption through the existing "Add to my profile?" sheet, the Activity rows for `context.created` and `context.confirmed`, and `hcp/entries/create` 0.2 added newest-first to Keyring's create ladder with the management purpose (revise 0.3 and withdraw 0.3 are already sent at the baseline). Acceptance: the write variant shows its rows and notice and never the read notice; a `GrantRecord` for a write grant has `actions: ['read', 'write']` and its row reads "Reads and adds notes to <categories> until <time>"; with a fake VTA, the list shows only entries written by someone other than the person with no confirmation on their current version, each with "Added by <client>" from `submittedByClient`, and an entry marked `hiddenFromContextClients: "model-inferred"` reads "Only you can see this." and offers "Add to my profile" instead of "Confirm"; "Confirm" and "Reject" send `confirmEntry` once with the version shown; `hcp:versionConflict` shows the conflict state and lists again; an entry gone meanwhile shows "This note is no longer there."; a fixture audit log with a refused create from a tool at its entry limit shows the limit notice (frame K2c) above that tool's notes, and none without one; adoption writes the copy, lists it back, and only then withdraws the original, and a failed copy withdraws nothing; when the VTA lists `hcp/entries/create` 0.2 Keyring sends it with the management purpose, otherwise 0.1; the empty, loading, not-loaded and not-sent states; the three locale files carry every key; lab: the demo page (7.20a) writes a note under its write grant, the person confirms one and rejects another, and Activity shows both. Depends on VTI-Q60 only for a tool's `model-inferred` writes under a grant, which the fallback covers.

**Fallback:** until VTI-Q60 is answered, a tool's inferences reach the person only through `vta/memory` (withheld from every tool), and the person adopts or rejects them on this screen (§3.10). A tool's own writes need a VTA that serves `hcp/entries/create` 0.2 (VTI-HCP-061); the lab pin does.

### Step 7.20a — The demo page writes a note under a write grant

**Owner:** Demo client team (openvti-starter)

**Builds on:** the demo page (step 7.5) and the whole journey (step 7.13); a change in openvti-starter.

**Work type and review area:** BACKEND, the demo page.

**Source:** ours, with 7.20.

The demo page (7.5) can ask for `read` and `write` on one category with a purpose, and after approval writes one `person-declared` note the person typed on the page, with `hcp/entries/create` 0.2 and the grant's purpose (0.1 when 0.2 is not listed). Acceptance: against the lab stack the write request reaches the phone as frame K0, the note is written under the grant, its provenance names the page as `submittedByClient`, and after revoke a further write is refused.

### Step 7.11 — Key view

**Owner:** Keyring app team

**Builds on:** HCP behind the release gate (step 7.1).

**Work type and review area:** SEC, "Who can read it"; it touches the locale files and navigation.

**Source:** ours: neither the CAMP plan nor the capabilities sheet asks for a key screen (the CAMP plan states that Keyring holds the device's keys, which the decision register records).

§6.8, Flow I of §6.1. Acceptance: lists the VTA's managed keys with their users from a fixture; read-only; empty state "No other keys yet."; a failed load shows the not-loaded notice and "Try again".

### Step 7.21 — Extension contract stubs X-1 to X-4

**Owner:** Test lane

**Builds on:** the whole journey (step 7.13).

**Work type and review area:** LOGIC, journeys.

**Source:** ours: the CAMP plan's action checks and receipts belong to a third-party product (camp-keyring-plan §1.2), and no stakeholder asks Keyring for the stubs.

One stub test per extension contract of §3.9 (X-1 to X-4), each against a fake VTA or fixture, as each contract's "Stub test" states: a fake enforcer applying a `deny` it read (X-1), a receipt row in Activity marked as reported (X-2), a fake subscriber recording the approve and revoke events (X-3), and the verification line shown only when a state exists (X-4). Acceptance: the four tests pass in CI; none changes a screen when nothing is connected; each contract's text names its upstream ask (VTI-Q61, VTI-Q62, VTI-Q63, VTI-Q65) and its fallback; the plan still calls each contract a proposal.

**Fallback:** the stubs test the contracts as proposed and need no upstream answer; until VTI-Q61, VTI-Q62, VTI-Q63 and VTI-Q65 are answered, each contract's own fallback (§3.9) is what ships, and every screen is as with nothing connected.

Each contract's stub test (§3.9):

- **X-1:** a fake enforcer resolves the pointer from a fixture credential, reads a `deny` from a fake VTA and refuses the use it covers.
- **X-2:** a fixture audit log holding one receipt is shown in Activity as "<client> reported: <action>", marked as reported by the tool and not observed by the VTA.
- **X-3:** a fake subscriber endpoint records the events a fake VTA sends for an approve and a revoke; a dropped endpoint misses them and the VTA's own records are unchanged.
- **X-4:** a fixture with a state shows the line; one without shows none.

### Tests, checks and UAT

| Claim | Proved by | Runs where | Status |
|---|---|---|---|
| A note a tool adds is shown with who added it, and confirming or rejecting it reaches the VTA | jest with a fake VTA; lab write leg (§8.1, §8.2, step 7.20) | CI, lab | Not in this plan |
| Each extension contract has a stub test, and nothing changes with none connected | jest stubs (step 7.21) | CI | Not in this plan |

- **Unit, negative cases:** `hcp:versionConflict`, and a refused create at the entry limit.
- **Lab:** a note written under a write grant and then confirmed or rejected (steps 7.20 and 7.20a).
- **Security-boundary reads by a person:** step 7.11 (the key view) and step 7.20 (write grants and their review).
- **Demonstration on real devices, once built:** the key view (Flow I; US-24) and a note the page added, confirmed and rejected (Flow K; US-29), with the journey's write leg and the four stub tests in CI.

UAT rows, run only if the step is built:

| Story id | Check | Device(s) |
|---|---|---|
| US-24 | "Keys on your VTA" lists each key with "Used by: <name>", or "No other keys yet." | Any device |
| US-29 | "What tools added" lists each note with "Added by <client>"; "Confirm" and "Reject" each reach the VTA | Any device |
| US-30 | A note changed after it was opened reads "This note changed after you opened it." and nothing is saved | Any device |
| US-31 | "Add to my profile" writes the person's copy and only then withdraws the original | Any device |
| US-32 | A tool at its limit shows "<client> has added as many notes as your VTA allows." above its notes | Any device |
| US-33 | With nothing to review: "Nothing to review. Notes a tool adds show here." | Any device |

### Assumptions

| Assumption | Where | Reason | Fallback | Investigated |
|---|---|---|---|---|
| The purpose on the write sheet is the purpose the tool states with each write | §3.10 | VTI-HCP-061 accepts a write only under a grant that approves its purpose | none needed; a VTA following VTI-HCP-061 refuses another purpose | create 0.2 and revise 0.3 at `242c47957` require it |
| A rejected note no longer counts towards a tool's entry limit | §3.10, §6.10 | VTI-HCP-062 counts entries "neither withdrawn nor erased" | the limit notice reads "It can add more later." | `HcpError::EntryLimitReached` at `7dc6564ff` read; how `deleted` counts was not |
| The VTA's audited refusal at the entry limit is readable from its audit log under the client's id | §3.10, frame K2c | VTI-HCP-062 requires the refusal be audited | no notice; the tool reports its own refusal | the event's name was not read |

### Decisions

| Decision | Who | When | Why |
|---|---|---|---|
| Notes a tool adds are built on the HCP tasks the VTA already serves; inferences stay withheld until the person adopts them | Keyring maintainers | Rev 1 (§12) | No new VTA work, and no inference disclosed unreviewed (§3.10) |

### Upstream asks

| Ask | Id | Blocks (step) | Fallback meanwhile |
|---|---|---|---|
| Could the VTA accept a tool's `model-inferred` write under an HCP write grant, and let a confirmed `model-inferred` entry be disclosed (the Memory Manager profile)? | VTI-Q60 | step 7.20 (a tool's inferences only) | inferences through `vta/memory`, adopted with "Add to my profile?" (§3.10) |
| Could an agent's credential point to the VTA holding its principal's safety preferences, and may a permitted enforcer read them? | VTI-Q61 | the X-1 stub only (step 7.21) | the enforcer as an HCP client receiving directives with each disclosure |
| Could a permitted party append an action receipt to the VTA audit log? | VTI-Q62 | the X-2 stub only (step 7.21) | no receipts; Activity from the VTA and HCP logs |
| Could the VTA push permission changes to permitted subscribers? | VTI-Q63 | the X-3 stub only (step 7.21) | polling `hcp/audit/read`; the HCP revocation notice |
| Where would the VTA hold an agent's verification state, and how would Keyring read it? | VTI-Q65 | the X-4 stub only (step 7.21) | no verification line |

### What it would change in scheduled scope, screens and code

**Scope** (the header's "may read and ask for" becomes "may read, add and ask for", and §1.1 gains or widens these items):

6. **Onboarding, key view and recovery.** A guided first request and practice revoke; a view of the keys Keyring manages on the VTA; restoring management onto a new phone after the only phone is lost; and a person with two linked phones seeing on one what they answered or revoked on the other.
8. **Extension points** (§3.9): where any third party may connect, each ending at the VTA or a VTC (§1.5), each with a default when nothing is connected, and four proposed extension contracts X-1 to X-4 with stub tests (step 7.21).
9. **Notes a tool adds** (§3.10, step 7.20): a write grant, and a screen where the person confirms, rejects or adopts what a tool or agent added.

**Non-goal** (replaces the inference line of §1.2):

- No inference a tool or agent makes is disclosed to other tools, confirmed or not, until VTI-Q60 is answered; the person adopts one as their own note instead (§3.10).

**Grant record** (§3.3): `actions` carries `['read', 'write']` for a write grant.

**Design** (§3.7 gains):

- **Key view:** the keys on the VTA that Keyring manages (persona keys, grant capabilities) and who can use each, from `vtaKeys.ts` and `vtaOwner.ts`. Read-only.

**Constraints** (§4 gains), VTI 10d (`1719ed49e`): VTI-HCP-061: a client write only "under a grant that gives `write` on every category written and approves the purpose the write states"; VTI-HCP-062: "A VTA MUST bound the number of live entries … that one Context Client has created in one trust context".

**Approve sheet** (§6.2 gains):

- **Write variant** (a request with `write`, §3.10; mockup 21). Rows: "Who is asking"; "What for" / "<purpose>"; "What it can read and add notes to" / "<categories>"; "For how long" / "For <n> hours". Notice: "Approving lets this tool read what is listed and add notes to it, for this purpose. You can review what it adds." Approved: heading "Approved." with body "<client> can read and add notes to what is listed until <time>."

**Who can read it** (§6.3): a write grant's row reads "Reads and adds notes to <categories> until <time>".

**Activity** (§6.6 gains the rows): "<client> added a note to <category>" with "For: <purpose>" (`context.created`), and "You confirmed a note from <client>" or "You rejected a note from <client>" (`context.confirmed`).

**Not-loaded notice:** the key view shows the same not-loaded notice as US-16 and US-19.

**Security and privacy** (§9 gains):

- **Write grants:** a tool may add notes only in the categories its grant may write; the VTA records it as the writer, the person sees every note it added and can reject it (deleted); an inference stays withheld from every tool (§3.10).
