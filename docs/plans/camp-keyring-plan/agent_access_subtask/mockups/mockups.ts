// The mockups for agent_access_subtask.md, drawn with scripts/plans/mockup-kit. Every visible string is copied
// from the plan's section 6 copy (6.2 to 6.11); text in angle brackets is the plan's own field marker, shown as the
// plan writes it. The files are numbered in the order of the flow walkthroughs (section 6.1); screens 15, 21 to 23 and 25 are not in this plan.
// Screens 30 to 98 draw the other frames of section 6.1 the stories need, flow by flow; 83 to 98 are not in this plan.
// ../web/NN-<slug>.svg are the web pages of the flows (the demo assistant page and the community's member portal):
// plain web frames, 1440x900, in the SVG 1.1 presentation subset, written by this file too. Regenerate after any
// change here, to section 6's copy, or to the theme tokens:
//   node --experimental-strip-types docs/plans/camp-keyring-plan/agent_access_subtask/mockups/mockups.ts
//   node --experimental-strip-types scripts/plans/mockup-kit/kit.ts sheet docs/plans/camp-keyring-plan/agent_access_subtask/mockups
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { CONTENT_W, CONTENT_X, esc, HEADER_BOTTOM, TAB_TOP, type Mockup, writeMockups } from '../../../../../scripts/plans/mockup-kit/kit.ts'
import { tok } from '../../../../../scripts/plans/mockup-kit/tokens.ts'

const PLAN = 'agent_access_subtask'
const TOP = HEADER_BOTTOM + 24
const BOTTOM = TAB_TOP - 64
const TAB_NOTE = 'In the My Agent tab (MyAgentStack.tsx), as the existing HCP screens are; the tab reads "AI agents" when agent connect is on (§6).'
const NO_ACTION = 'a read-only timeline with no action (§6.6).'
const UNSCHEDULED_NOTE = "Not in this plan: unscheduled; drawn so the design is ready (the plan's Appendix)."
const SELECTED = tok('color.primary') as string
const APPROVE_NOTICE = 'Approving lets this tool read what is listed, for this purpose. What it does with what it reads is up to the tool, including which AI company it sends it to.'
const NAME_NOT_CHECKED = "The tool's own name. Not checked."
const SITE_NOT_CHECKED = "The site's own name. Not checked."
const CANT_STOP = "Keyring can't stop a tool that acts without asking."
const CHANGES_NOTE = 'Agreed 22 Dec (2026-12-23-al.md).'
const CHECK_AGAIN = 'Tap "Check again" to see whether your VTA has it.'

type S = Parameters<Mockup['draw']>[0]

/**
 * "Who is asking" (§6.2): with the VTA's registration of the tool, "<client>, run by <operator>"; with none
 * (`own`), "<client>" alone, marked as the tool's own name (proposal 5; extra screen 05).
 */
const whoIsAsking = (s: S, y: number, own = false): number => {
  if (!own) return s.layerRow('Who is asking', y, { muted: '<client>, run by <operator>' })
  y = s.layerRow('Who is asking', y, { muted: '<client>' })
  return s.text(NAME_NOT_CHECKED, y - 8, { size: 14, color: tok('color.mediumGrey') as string, lineHeight: 18 }) + 2
}
/** One category of "What it can read": its name and the VTA's description, opening its entries (proposal 4). */
const categoryRow = (s: S, y: number): number => {
  const muted = tok('color.mediumGrey') as string
  let yy = s.text('<category>', y + 2, { lineHeight: 24, width: CONTENT_W - 24 })
  yy = s.text("<the VTA's description of it>", yy - 4, { size: 14, color: muted, lineHeight: 18, width: CONTENT_W - 24 }) + 2
  s.parts.push(`<path d="M${CONTENT_X + CONTENT_W - 8} ${(y + yy) / 2 - 4} l6 6 l-6 6" fill="none" stroke="${muted}" stroke-width="2" stroke-linecap="round"/>`)
  s.parts.push(`<line x1="${CONTENT_X}" y1="${yy}" x2="${CONTENT_X + CONTENT_W}" y2="${yy}" stroke="${tok('color.lightGrey')}" stroke-width="1"/>`)
  return yy
}
const approveRows = (s: S, y: number, long = 'Once, within 10 minutes', own = false): number => {
  y = whoIsAsking(s, y, own)
  y = s.layerRow('What for', y, { muted: '<purpose>' })
  y = s.label('What it can read', y + 4)
  y = categoryRow(s, y - 2)
  return s.layerRow('For how long', y + 2, { muted: long })
}

const activityRows = (s: S, y: number): number => {
  y = s.layerRow('<client> read <category>', y, { muted: 'For: <purpose>' })
  y = s.layerRow('<sub-agent>, through <client>, read <category>', y, { muted: 'For: <purpose>' })
  y = s.layerRow('You approved <client>', y)
  y = s.layerRow('You revoked <client>', y)
  return s.layerRow('<client> was told access ended', y)
}

const settingsRows = (s: S, top = TOP): number => {
  let y = s.label('Your VTA enforces these', top)
  y = s.layerRow('Never give my context to', y, { muted: 'None' })
  y = s.layerRow('Ask me before my VTA runs', y, { muted: 'None' })
  y = s.label('Connected tools are asked to follow these', y + 10)
  y = s.layerRow('Share', y, { muted: 'On its own' })
  y = s.layerRow('Sign', y, { muted: 'Needs my approval' })
  return s.layerRow('Transact', y, { muted: 'Never' })
}

export const MOCKUPS: Mockup[] = [
  {
    file: '01-approve-request.svg',
    title: `Approve a request (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = approveRows(s, TOP, 'For <n> hours')
      y = s.body('Answer by <time>', y + 8)
      s.body(APPROVE_NOTICE, y + 8)
      const b = s.primaryButton('Approve', BOTTOM - 56)
      s.secondaryButton('Decline', b + 12)
    },
    omits: {},
    notes: ['"For how long" reads "For <n> hours" or "Once, within 10 minutes" (§6.2). Silence after "Answer by" counts as no.', 'With the VTA\'s registration of the tool, as here; with none, "<client>" alone, marked "The tool\'s own name. Not checked." (extra 05). One row per category with the VTA\'s description; a row opens its entries (extra 03).', 'Approve asks for the phone lock first.', CHANGES_NOTE],
  },
  {
    file: '02-approve-sending.svg',
    title: `Approve a request: sending the answer (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      const y = approveRows(s, TOP)
      s.body('Sending your answer to your VTA…', y + 8)
    },
    omits: { primary: 'while the answer is on its way, "Approve" and "Decline" are shown disabled (greyed, not tappable) with the existing spinner beside the line; the kit has no disabled button, so they are left out here (§6.2).' },
    notes: [TAB_NOTE, 'After 30 seconds with no confirmation from the VTA, the not-confirmed state replaces this (screen 6).'],
  },
  {
    file: '03-approve-approved.svg',
    title: `Approve a request: approved (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      const y = s.heading('Approved.', TOP)
      s.body('<client> can read what is listed until <time>.', y + 8)
      s.primaryButton('Done', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Shown only once the VTA confirms the grant is issued (§3.2). "Done" returns to the screen the person came from.'],
  },
  {
    file: '04-approve-declined.svg',
    title: `Approve a request: declined (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      const y = s.heading('Declined.', TOP)
      s.body('Nothing was shared.', y + 8)
      s.primaryButton('Done', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Shown after "Decline" (§6.2). Back without answering leaves the request pending until it expires.'],
  },
  {
    file: '05-approve-expired.svg',
    title: `Approve a request: expired (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      s.errorNotice('This request has expired.', TOP, 'Nothing was shared.')
      s.primaryButton('Done', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'No answer by the request expiry counts as declined; Keyring sends nothing (§3.2).'],
  },
  {
    file: '06-approve-not-sent.svg',
    title: `Approve a request: the answer could not be confirmed (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      const y = s.errorNotice("We couldn't confirm your answer.", TOP, CHECK_AGAIN)
      approveRows(s, y + 12)
      s.primaryButton('Check again', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'The answer may have reached the VTA with only its confirmation lost, so nothing is re-sent from here. "Check again" first reads the request from the VTA: still waiting opens screen 1 again; approved shows screen 3; declined screen 4; expired screen 5 (§6.2). While it reads, the button reads "Checking…" (screen 36). The body points at the one button on the screen; the web space not-confirmed state uses the same words.'],
  },
  {
    file: '07-safety-settings.svg',
    title: `Safety settings (${PLAN} §6.4)`,
    draw: (s) => {
      s.header('Safety settings')
      s.tabBar('myAgent')
      const y = settingsRows(s)
      s.body('A tool that says it follows your rules is asked, not enforced. Your VTA cannot see what it does.', y + 8)
      s.primaryButton('Save', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Share, Sign and Transact each read "On its own", "Needs my approval" or "Never"; the values shown are examples. "None" is the empty state of the first two rows.', 'Section labels in the muted label style are a mockup choice. Each row opens a picker for its value (screens 45, 46); "Ask me before my VTA runs" opens the existing "Ask me before…" screen. While saving, the action reads "Saving…".'],
  },
  {
    file: '08-safety-settings-error.svg',
    title: `Safety settings: not saved (${PLAN} §6.4)`,
    draw: (s) => {
      s.header('Safety settings')
      s.tabBar('myAgent')
      const y = s.errorNotice('Your VTA did not save this. Nothing changed.', TOP)
      s.placeholder(y + 12, [CONTENT_W * 0.7, CONTENT_W * 0.6, CONTENT_W * 0.7, CONTENT_W * 0.5])
      s.primaryButton('Save', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'The grey bars stand for the rows of screen 7, showing the old values the VTA lists back (§3.4).'],
  },
  {
    file: '09-revoke-done.svg',
    title: `Revoke: done (${PLAN} §6.5)`,
    draw: (s) => {
      s.header(undefined, { placeholder: '<client>' })
      s.tabBar('myAgent')
      s.bottomSheet((q, y) => {
        y = q.body('Revoked. Its next request will be refused.', y)
        y = q.body('Work it already started is not guaranteed to stop.', y + 8)
        y = q.body('"<client>" was told at <time>.', y + 8)
        return q.primaryButton('Done', y + 16)
      })
    },
    omits: {},
    notes: [TAB_NOTE, 'In the existing revoke sheet over the grant details, which are titled with the client name. The third line is the told line (hcp/copy.ts, without its old leading "Revoked."); the not-told line replaces it when the notice was not delivered (§6.5, screen 58). Until the audit log says whether the tool was told, the third line reads \'Telling "<client>"…\' (screen 59). Shown only after a full listing confirms; until then the sheet reads "Revoking "<client>"…" (screen 55).'],
  },
  {
    file: '10-revoke-incomplete.svg',
    title: `Revoke incomplete (${PLAN} §6.5)`,
    draw: (s) => {
      s.header(undefined, { placeholder: '<client>' })
      s.tabBar('myAgent')
      s.bottomSheet((q, y) => {
        y = q.heading('Revoke incomplete', y)
        y = q.body('These still have access:', y + 8)
        y = q.layerRow('<sub-agent>, through <client>', y + 8, { muted: 'Reads <categories> until <time>' })
        y = q.body('Work it already started is not guaranteed to stop.', y + 8)
        const b = q.primaryButton('Try again', y + 16)
        return q.secondaryButton('Close', b + 12)
      })
    },
    omits: {},
    notes: [TAB_NOTE, 'One row per remaining entry, named as its row in Who can read it reads (§3.5); here a sub-agent. The grant row reads "Revoke incomplete" in Who can read it until a sweep completes; "Close" leaves it so (§6.5).'],
  },
  {
    file: '11-activity.svg',
    title: `Activity (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Activity')
      s.tabBar('myAgent')
      const y = s.label('Log checked: unchanged', TOP)
      activityRows(s, y + 8)
    },
    omits: { primary: NO_ACTION },
    notes: [TAB_NOTE, 'Each row also shows its time. Opened from a grant\'s details it shows that tool and grant (screen 65); the all-tools view has no filter. No content that was read is ever shown (§3.6).', '"You revoked <client>" comes from grant.revoked, whether or not the tool was told; "<client> was told access ended" follows it only when told.'],
  },
  {
    file: '12-activity-empty.svg',
    title: `Activity: empty (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Activity')
      s.tabBar('myAgent')
      s.body('Nothing has been read yet.', TOP)
    },
    omits: { primary: NO_ACTION },
    notes: [TAB_NOTE, 'No check line is shown when there is nothing to check.'],
  },
  {
    file: '13-activity-check-failed.svg',
    title: `Activity: the log check failed (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Activity')
      s.tabBar('myAgent')
      const y = s.errorNotice('This log could not be checked.', TOP, 'Entries may be missing or changed.')
      activityRows(s, y + 12)
    },
    omits: { primary: NO_ACTION },
    notes: [TAB_NOTE, 'A failed check never hides entries: the rows stay below the error (§3.6).'],
  },
  {
    file: '14-guided-start.svg',
    title: `Guided start: first page (${PLAN} §6.7)`,
    draw: (s) => {
      s.header('What Keyring protects')
      s.tabBar('myAgent')
      s.body('Keyring approves and ends what your tools can read through your VTA. It cannot control what a tool does elsewhere.', TOP)
      s.primaryButton('Continue', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Later pages: Choose simple limits (screen 18); a page where the person scans the demo page\'s code (screen 79), whose request then runs as Flow A on screens 1 to 5; the practice revoke (screens 80 and 9) (§6.7). Keyring never asks a client for a request.'],
  },
  {
    file: '15-key-view.svg',
    title: `Keys on your VTA (${PLAN} §6.8)`,
    draw: (s) => {
      s.header('Keys on your VTA')
      s.tabBar('myAgent')
      const y = s.layerRow('<key>', TOP, { muted: 'Used by: <name>' })
      s.layerRow('<key>', y, { muted: 'Used by: <name>' })
    },
    omits: { primary: 'read-only, with no action (§6.8).' },
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Empty: "No other keys yet." in place of the rows (§6.8).'],
  },
  {
    file: '16-approve-action.svg',
    title: `Approve a request: an action (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = actionRows(s, TOP, '<recipient>, as the tool states it. Not checked.')
      y = s.body('Answer by <time>', y + 4)
      y = s.body('Approving lets this tool do this once.', y + 2)
      s.text(CANT_STOP, y - 4, { size: 14, color: MUTED, lineHeight: 17, width: CONTENT_W + 8 })
      const b = s.primaryButton('Approve', BOTTOM - 56)
      s.secondaryButton('Decline', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, 'The action variant (§3.2, §6.2). "Sent to" is the tool\'s own statement, split from a trailing "Sent to:" line of the purpose; with none it reads "Not stated by the tool" (screen 37).', 'Phone lock first; other states are screens 2 to 6 with these rows.', 'Last line: approving cannot block a tool that acts without asking (proposal 6); ' + CHANGES_NOTE],
  },
  {
    file: '17-approved-set-limits.svg',
    title: `Approve a request: approved, a client's first approval (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      const y = s.heading('Approved.', TOP)
      s.body('<client> can read what is listed until <time>.', y + 8)
      const b = s.primaryButton('Done', BOTTOM - 56)
      s.secondaryButton('Set what tools may do', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, 'Screen 3 with a second action, shown only on the first approval of a client the person has not approved before (§6.2). It opens screen 18.'],
  },
  {
    file: '18-choose-limits.svg',
    title: `Choose simple limits (${PLAN} §6.4)`,
    draw: (s) => {
      s.header('Choose simple limits')
      s.tabBar('myAgent')
      let y = s.layerRow('Ask me first', TOP, { muted: 'Share, sign and transact need my approval', outline: SELECTED })
      y = s.layerRow('Read-only helpers', y + 8, { muted: 'Share needs my approval. Sign and transact: never' })
      y = s.layerRow('Trusted helpers', y + 8, { muted: 'Share on their own. Sign and transact need my approval' })
      s.body('Tools are asked to follow these, not forced. You can change each one in Safety settings.', y + 12)
      const b = s.primaryButton('Use these', BOTTOM - 56)
      s.secondaryButton('Not now', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, 'The outlined example is selected; "Ask me first" is the default (§6.4). Reached from Safety settings, from screen 17 and from the guided start.', '"Use these" writes the three directives and reads "Saving…" (screen 48); errors as screen 8 (screen 49). Once saved it returns to where it was opened: Safety settings with the values as the VTA lists them back; after a first approval, the screen the request was opened from; in the guided start, its next page.'],
  },
  {
    file: '19-who-can-read-it.svg',
    title: `Who can read it (${PLAN} §6.3)`,
    draw: (s) => {
      s.header('Who can read it')
      s.tabBar('myAgent')
      let y = s.label('Your context', TOP)
      y = s.layerRow('<client>', y, { muted: 'Reads <categories> until <time>' })
      y = s.layerRow('<sub-agent>, through <client>', y, { muted: 'Reads <categories> until <time>' })
      s.layerRow('<client>', y, { muted: 'Revoke incomplete' })
    },
    omits: { primary: 'no main action; a row opens its details (§6.3).' },
    notes: [TAB_NOTE, 'The one grant screen of the grant layer (§3.3). A sub-agent row is indented under its parent; another grant type adds its own section below. Row states "Revoking…" and "Revoke incomplete" (§6.3).'],
  },
  {
    file: '20-who-can-read-it-empty.svg',
    title: `Who can read it: empty (${PLAN} §6.3)`,
    draw: (s) => {
      s.header('Who can read it')
      s.tabBar('myAgent')
      const y = s.label('Your context', TOP)
      s.body('No tool can read your context.', y + 8)
    },
    omits: { primary: 'no main action (§6.3).' },
    notes: [TAB_NOTE, 'Each section is empty on its own (§6.3).'],
  },
  {
    file: '21-approve-write.svg',
    title: `Approve a request: read and add notes (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = s.layerRow('Who is asking', TOP, { muted: '<client>, run by <operator>' })
      y = s.layerRow('What for', y, { muted: '<purpose>' })
      y = s.layerRow('What it can read and add notes to', y, { muted: '<categories>' })
      y = s.layerRow('For how long', y, { muted: 'For <n> hours' })
      s.body('Approving lets this tool read what is listed and add notes to it, for this purpose. You can review what it adds.', y + 8)
      const b = s.primaryButton('Approve', BOTTOM - 56)
      s.secondaryButton('Decline', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The write variant (§3.10, §6.2). Approved reads "<client> can read and add notes to what is listed until <time>." on screen 3.', 'Approve asks for the phone lock first.'],
  },
  {
    file: '22-what-tools-added.svg',
    title: `What tools added (${PLAN} §6.10)`,
    draw: (s) => {
      s.header('What tools added')
      s.tabBar('myAgent')
      const y = s.layerRow('<note>', TOP, { muted: 'Added by <client>' })
      s.layerRow('<note>', y, { muted: 'Added by <client>. Only you can see this.' })
      s.bottomSheet((q, y2) => {
        y2 = q.body('<note>', y2)
        y2 = q.body('Added by <client>', y2 + 8)
        const b = q.primaryButton('Confirm', y2 + 16)
        return q.secondaryButton('Reject', b + 12)
      })
    },
    omits: {},
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The sheet of the tapped row. For a note only the person can see, the primary action reads "Add to my profile" (§6.10). Each row also shows its time.', 'Empty: "Nothing to review. Notes a tool adds show here." While sending, both actions are disabled and read "Saving…".'],
  },
  {
    file: '23-what-tools-added-conflict.svg',
    title: `What tools added: the note changed meanwhile (${PLAN} §6.10)`,
    draw: (s) => {
      s.header('What tools added')
      s.tabBar('myAgent')
      s.bottomSheet((q, y) => {
        y = q.errorNotice('This note changed after you opened it. Nothing was confirmed or rejected.', y, 'Look at it again, then choose.')
        const b = q.primaryButton('Look again', y + 16)
        return q.secondaryButton('Close', b + 12)
      })
    },
    omits: {},
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The VTA answered with a version conflict and changed nothing (§3.10). "Look again" lists the notes again; "Close" returns to the list.'],
  },
  {
    file: '24-reconnect-refused.svg',
    title: `Connect an agent: refused, revoked before (${PLAN} §6.11)`,
    draw: (s) => {
      s.header('Connect an agent')
      s.tabBar('myAgent')
      const y = s.errorNotice('This agent was revoked. Your VTA will not let it back in.', TOP, 'To give it access again, connect it as a new agent.')
      s.primaryButton('Done', y + 16)
    },
    omits: {},
    notes: [TAB_NOTE, 'The VTA refused to enrol an agent it holds a revocation record for (subjectRevoked, §3.5 step 5). Nothing was connected. A VTA without revocation records connects it as before.'],
  },
  {
    file: '25-what-tools-added-limit.svg',
    title: `What tools added: a tool reached its limit (${PLAN} §6.10)`,
    draw: (s) => {
      s.header('What tools added')
      s.tabBar('myAgent')
      let y = s.errorNotice('<client> has added as many notes as your VTA allows.', TOP, 'It can add more after you reject some of its notes.')
      y = s.layerRow('<note>', y + 8, { muted: 'Added by <client>' })
      s.layerRow('<note>', y, { muted: 'Added by <client>' })
    },
    omits: { primary: 'no main action; a row opens its sheet (§6.10).' },
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Shown when the VTA has refused a note from that tool because it holds the most notes one tool may keep (§3.10). The rows are screen 22\'s.'],
  },
  {
    file: '26-answered-elsewhere.svg',
    title: `Approve a request: answered on the other phone (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      const y = s.heading('Answered on your other phone.', TOP)
      s.body('Nothing more to do here.', y + 8)
      s.primaryButton('Done', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'A second linked phone opening a request the first already answered: no "Approve" or "Decline" is shown (§6.2, frame A3o). Keyring reads the request from the VTA before it shows the approve controls.'],
  },
  {
    file: '27-already-revoked.svg',
    title: `Revoke: already revoked (${PLAN} §6.5)`,
    draw: (s) => {
      s.header(undefined, { placeholder: '<client>' })
      s.tabBar('myAgent')
      s.bottomSheet((q, y) => {
        y = q.heading('Already revoked', y)
        y = q.body('Access for "<client>" was already revoked, for example from your other phone. Nothing more to do.', y + 8)
        return q.primaryButton('Done', y + 16)
      })
    },
    omits: {},
    notes: [TAB_NOTE, 'In the revoke sheet over the grant details, when the VTA lists the grant as revoked before this phone revokes it (§6.5, frame D2o). Nothing is sent; the row leaves Who can read it.'],
  },
  {
    file: '28-who-can-read-it-revoke.svg',
    title: `Who can read it: revoke from the list (${PLAN} §6.3)`,
    draw: (s) => {
      s.header('Who can read it')
      s.tabBar('myAgent')
      let y = s.label('Your context', TOP)
      y = s.layerRow('<client>', y, { muted: 'Reads <categories> until <time>' })
      y = s.tertiaryButton('Revoke', y)
      y = s.layerRow('<client>', y + 8, { muted: 'Revoke incomplete' })
      y = s.tertiaryButton('Revoke', y)
      y = s.layerRow('<client>', y + 8, { muted: 'Revoking…' })
    },
    omits: { primary: 'no main action; each active tool\'s row carries its own "Revoke" (§6.3).' },
    notes: [TAB_NOTE, 'One tap on a row\'s "Revoke" opens the same revoke sheet as the details (frame D1, screen 54), which asks once more because a revoke cannot be undone (§6.3, frame D0r). On a "Revoke incomplete" row, "Revoke" runs the sweep again (§6.3, step 7.24). A row that is revoking shows no "Revoke"; a sub-agent\'s row has none either (screen 52). Screen readers also offer "Revoke" as the row\'s action.'],
  },
  {
    file: '29-approve-write-refused.svg',
    title: `Approve a request: asks to add notes, not approvable (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = s.layerRow('Who is asking', TOP, { muted: '<client>, run by <operator>' })
      y = s.layerRow('What for', y, { muted: '<purpose>' })
      y = s.layerRow('What it asks to read and add notes to', y, { muted: '<categories>' })
      y = s.layerRow('For how long', y, { muted: 'For <n> hours' })
      s.body('Keyring cannot yet let a tool add notes.', y + 8)
      s.secondaryButton('Decline', BOTTOM - 56)
    },
    omits: { primary: 'the request cannot be approved, so there is no "Approve" (§3.2, §6.2).' },
    notes: [TAB_NOTE, 'A context request that asks to write (§3.2, §6.2, frame B4). "Decline" is the only action and asks for no phone lock.'],
  },
]

// ---------------------------------------------------------------- screens 30 to 98: the other frames of §6.1, flow by flow
const OUT = path.dirname(fileURLToPath(import.meta.url))
const WEB_OUT = path.join(OUT, '..', 'web')
const PX = 20, PY = 20, PW = 360, PH = 780
const NOTAB_BOTTOM = PY + PH - 34 - 64
const RIGHT = CONTENT_X + CONTENT_W
const MUTED = tok('color.mediumGrey') as string
const SOFT = tok('color.lightGrey') as string
const INK = tok('button.primary.fill') as string
const BTN_H = 2 * (tok('button.primary.paddingVertical') as number) + (tok('button.text.lineHeight') as number)
const NOT_REACHED = 'Your VTA could not be reached. Nothing is shown until it answers.'
const SPIN = 'The spinner stands for the existing spinner (§6); the plan does not draw loading states.'

const actionRows = (s: S, y: number, sentTo: string): number => {
  y = whoIsAsking(s, y)
  y = s.layerRow('What it will do', y, { muted: '<action>' })
  y = s.layerRow('Sent to', y, { muted: sentTo })
  y = s.layerRow('What it sends', y, { muted: '<items>' })
  return s.layerRow('When', y, { muted: 'Once, within 10 minutes' })
}
const limitRows = (s: S, y = TOP): number => {
  y = s.layerRow('Ask me first', y, { muted: 'Share, sign and transact need my approval', outline: SELECTED })
  y = s.layerRow('Read-only helpers', y + 8, { muted: 'Share needs my approval. Sign and transact: never' })
  return s.layerRow('Trusted helpers', y + 8, { muted: 'Share on their own. Sign and transact need my approval' })
}
/** Runs `f` a little below y and leaves the same room after it: the spacing of an element set apart. */
const placed = (y: number, f: (y: number) => number): number => f(y + 4) + 6
const spinner = (s: S, cx: number, cy: number, r = 22): void => {
  s.parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${SOFT}" stroke-width="${r / 4.4}"/><path d="M${cx} ${cy - r} a${r} ${r} 0 0 1 ${r} ${r}" fill="none" stroke="${INK}" stroke-width="${r / 4.4}" stroke-linecap="round"/>`)
}
const loading = (s: S): void => spinner(s, CONTENT_X + CONTENT_W / 2, TOP + 120)
/** A greyed, untappable button (the kit has no disabled button). */
const disabled = (s: S, label: string, y: number, kind: 'primary' | 'secondary' = 'primary'): number => {
  const r = tok('button.primary.radius')
  s.parts.push(kind === 'primary'
    ? `<rect x="${CONTENT_X}" y="${y}" width="${CONTENT_W}" height="${BTN_H}" rx="${r}" fill="${SOFT}"/>`
    : `<rect x="${CONTENT_X + 1}" y="${y + 1}" width="${CONTENT_W - 2}" height="${BTN_H}" rx="${r}" fill="none" stroke="${SOFT}" stroke-width="2"/>`)
  s.parts.push(`<text x="${CONTENT_X + CONTENT_W / 2}" y="${y + BTN_H / 2 + 6}" font-size="18" font-weight="700" fill="${kind === 'primary' ? '#FFFFFF' : SOFT}" text-anchor="middle">${esc(label)}</text>`)
  return y + BTN_H + (kind === 'secondary' ? 2 : 0)
}
const chevron = (s: S, cy: number): void => { s.parts.push(`<path d="M${RIGHT - 8} ${cy - 6} l6 6 l-6 6" fill="none" stroke="${MUTED}" stroke-width="2" stroke-linecap="round"/>`) }
const rule = (s: S, y: number): void => { s.parts.push(`<line x1="${CONTENT_X}" y1="${y}" x2="${RIGHT}" y2="${y}" stroke="${SOFT}" stroke-width="1"/>`) }
/** A row that opens something: a layerRow with a chevron and a rule under it. */
const navRow = (s: S, title: string, y: number, muted?: string): number => {
  const end = s.layerRow(title, y, muted ? { muted } : {})
  chevron(s, (y + end) / 2)
  rule(s, end)
  return end
}
/** A row with a bold title and several muted lines; `indent` draws it under its parent with a lead line (§3.3). */
const row = (s: S, title: string, lines: string[], y: number, o: { indent?: boolean; chevron?: boolean } = {}): number => {
  const ind = o.indent ? 22 : 0
  if (o.indent) s.parts.push(`<path d="M${CONTENT_X + 6} ${y + 4} v18 h10" fill="none" stroke="${SOFT}" stroke-width="2"/>`)
  const w = CONTENT_W - ind - (o.chevron ? 20 : 0)
  let yy = s.text(title, y + 8, { bold: true, x: CONTENT_X + ind, width: w, lineHeight: 24 })
  for (const l of lines) yy = s.text(l, yy + 2, { color: MUTED, x: CONTENT_X + ind, width: w, lineHeight: 24 })
  if (o.chevron) chevron(s, (y + yy) / 2 + 4)
  return Math.max(y + 44, yy + 8)
}
const notLoaded = (s: S, title = NOT_REACHED): void => {
  s.errorNotice(title, TOP)
  s.primaryButton('Try again', BOTTOM)
}
const detailsBehind = (s: S): void => {
  s.header(undefined, { placeholder: '<client>' })
  s.tabBar('myAgent')
}
const addedRows = (s: S, y: number): number => {
  y = s.layerRow('<note>', y, { muted: 'Added by <client>' })
  return s.layerRow('<note>', y, { muted: 'Added by <client>. Only you can see this.' })
}
const yourAgent = (s: S): number => {
  s.header('Your agent')
  s.tabBar('myAgent')
  const y = s.placeholder(TOP - 6, [CONTENT_W * 0.7, CONTENT_W * 0.5, CONTENT_W * 0.6]) + 14
  rule(s, y)
  return navRow(s, 'Requests', y + 4, '2 waiting') + 4
}
const myDevices = (s: S): number => {
  s.header('My devices')
  s.tabBar('myAgent', { assumed: 'the plan does not say which tab holds My devices; drawn in My Agent.' })
  let y = s.label('<devices>', TOP)
  y = s.placeholder(y + 6, [CONTENT_W * 0.6, CONTENT_W * 0.45, CONTENT_W * 0.6, CONTENT_W * 0.45])
  rule(s, y + 10)
  return y + 24
}
const signIn = (s: S): void => {
  s.header(undefined, { placeholder: '<title>', assumed: 'the existing sign-in screen (SignIn.tsx) has a title the plan does not quote.' })
}
const SIGNIN_TABS = 'Opened from Scan over the tabs, as the existing community sign-in is (Flow F; existing SignIn.tsx).'
const SIGNIN_NOTE = 'Existing screen, unchanged by this plan; words from §6.1 Flow F.'
const vtaAsk = (s: S): void => { s.header('Which VTA?') }
const VTA_TABS = 'Opened from Scan over the tabs (existing VtaAsk.tsx, Flow A).'
const VTA_NOTE = 'Existing "Which VTA?" screen (VtaAsk.tsx), unchanged by this plan; words from §6.1 Flow A.'
const guidedHeader = (s: S): void => {
  s.header('<title>', { placeholder: '<title>', assumed: 'the plan gives this page no title.' })
  s.tabBar('myAgent')
}

/** One of screens 30 to 98: `frame` is the §6.1 frame it draws; `appendix` marks work the plan does not schedule. */
interface Frame { n: number; slug: string; frame: string; what: string; draw: (s: S) => void; notes: string[]; omits?: Mockup['omits']; appendix?: true }
const FRAMES: Frame[] = [
  // ---- Flow A: the one-scan start (US-2), and the request waiting (US-1, US-28)
  { n: 30, slug: 'which-vta', frame: 'A2', what: '"Which VTA?"', draw: (s) => {
    vtaAsk(s)
    let y = s.heading('Let “<site>” send you a request?', TOP)
    y = s.text(SITE_NOT_CHECKED, y + 2, { size: 14, color: MUTED, lineHeight: 18 })
    y = s.body("It only gets your VTA's address. It can't see anything until you approve.", y + 10)
    const b = s.primaryButton('Continue', NOTAB_BOTTOM - 56)
    s.secondaryButton('No thanks', b + 12)
  }, omits: { tabBar: VTA_TABS }, notes: [VTA_NOTE, '"Continue" makes a fresh did:peer on the client\'s mediator and sends one message carrying the VTA\'s DID; nothing can reply (§3.2). "No thanks" sends nothing and closes the screen.', 'The site names itself; the not-checked line says so, as "Sent to" does on screen 16 (proposal 5). ' + CHANGES_NOTE] },
  { n: 31, slug: 'sending-address', frame: 'A2w', what: '"Which VTA?": sending', draw: (s) => {
    vtaAsk(s)
    s.body("Sending your VTA's address…", TOP)
    spinner(s, CONTENT_X + CONTENT_W / 2, TOP + 90)
  }, omits: { tabBar: VTA_TABS, primary: 'nothing to tap while the one message is sent (A2w).' }, notes: [VTA_NOTE, SPIN] },
  { n: 32, slug: 'address-sent', frame: 'A2s', what: '"Which VTA?": sent, waiting for the request', draw: (s) => {
    vtaAsk(s)
    const y = s.body("Sent. Waiting for the site's request…", TOP)
    spinner(s, CONTENT_X + CONTENT_W / 2, y + 60)
  }, omits: { tabBar: VTA_TABS, primary: 'nothing to tap while Keyring waits for the request; back leaves it to arrive under "Requests".' }, notes: [VTA_NOTE, 'Keyring stays here while the page sends hcp/grants/request to the VTA (proposal 3). When the request arrives it offers "Review request" (extra screen 01); nothing opens by itself. On a timeout, or after back, the request waits under "Requests" (extra screen 02; screens 39 and 40).', CHANGES_NOTE] },
  { n: 33, slug: 'address-not-sent', frame: 'A2e', what: '"Which VTA?": not sent', draw: (s) => {
    vtaAsk(s)
    s.errorNotice("Your VTA's address could not be sent. Check your connection, then scan the code again.", TOP)
    s.primaryButton('Done', NOTAB_BOTTOM)
  }, omits: { tabBar: VTA_TABS }, notes: [VTA_NOTE, 'Nothing was sent; "Done" returns to Scan (A1). Drawn as an error notice; the plan gives the words.'] },
  { n: 34, slug: 'code-expired', frame: 'A2x', what: '"Which VTA?": the code has expired', draw: (s) => {
    vtaAsk(s)
    s.errorNotice('This code has expired. Get a new one from the site.', TOP)
    s.primaryButton('Done', NOTAB_BOTTOM)
  }, omits: { tabBar: VTA_TABS }, notes: [VTA_NOTE, 'Nothing is sent.'] },
  { n: 35, slug: 'vta-address', frame: 'A2 (fallback)', what: 'Agent settings: your VTA\'s address', draw: (s) => {
    s.header('Agent settings'); s.tabBar('myAgent')
    let y = s.placeholder(TOP - 6, [CONTENT_W * 0.6, CONTENT_W * 0.45]) + 14
    rule(s, y)
    y = s.layerRow("Your VTA's address", y + 4, { muted: '<VTA DID>' })
    y = s.text('A tool that asks for it can then ask your VTA. Keyring sends the tool nothing.', y + 6, { size: 16, color: MUTED, lineHeight: 22 }) + 16
    y = s.secondaryButton('Copy address', y) + 8
    s.tertiaryButton('Share', y)
  }, omits: { primary: 'a setting to read and copy; no main action.' }, notes: [TAB_NOTE, 'Shown only under §3.2\'s fallback, when the person gives the client their VTA\'s DID instead of the one-scan hand-off. "Share" opens the phone\'s share sheet, since the demo page is often open on a computer.', 'Grey bars: the screen\'s existing rows.'] },
  { n: 36, slug: 'checking', frame: 'A3k', what: 'Approve a request: checking', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    const y = s.errorNotice("We couldn't confirm your answer.", TOP, CHECK_AGAIN)
    approveRows(s, y + 12)
    disabled(s, 'Checking…', BOTTOM)
    spinner(s, CONTENT_X + 26, BOTTOM + BTN_H / 2, 10)
  }, omits: { primary: '"Check again" reads "Checking…" and is disabled while Keyring reads the request\'s state from the VTA (A3k); drawn greyed.' }, notes: [TAB_NOTE, 'Screen 06 while it reads. Nothing is sent again before this read; the outcome opens screen 01, 03, 04 or 05, or 06 again (§3.2).'] },
  { n: 37, slug: 'no-recipient', frame: 'B1n', what: 'Approve a request: an action with no recipient stated', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    let y = actionRows(s, TOP, 'Not stated by the tool')
    y = s.body('Answer by <time>', y + 8)
    y = s.body('Approving lets this tool do this once.', y + 8)
    s.text(CANT_STOP, y - 4, { size: 14, color: MUTED, lineHeight: 17, width: CONTENT_W + 8 })
    const b = s.primaryButton('Approve', BOTTOM - 56)
    s.secondaryButton('Decline', b + 12)
  }, notes: [TAB_NOTE, 'Screen 16 when the purpose carries no trailing "Sent to:" line (§3.2 fallback): the person decides on the purpose text alone.'] },
  { n: 38, slug: 'action-approved', frame: 'B1s', what: 'Approve a request: an action approved', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    const y = s.heading('Approved.', TOP)
    s.body('<client> can do this once, until <time>.', y + 8)
    s.primaryButton('Done', BOTTOM)
  }, notes: [TAB_NOTE, 'Screen 03 with the action variant\'s body (§6.2). Shown only once the VTA confirms the grant.'] },
  { n: 39, slug: 'your-agent', frame: 'M0', what: 'Your agent: a waiting request under Requests, then the new rows', draw: (s) => {
    let y = yourAgent(s)
    y = navRow(s, 'Who can read it', y) + 4
    y = navRow(s, 'Activity', y) + 4
    y = navRow(s, 'Safety settings', y) + 4
    navRow(s, 'Your web space', y)
  }, omits: { primary: 'a home of rows; each opens its screen.' }, notes: [TAB_NOTE, 'A tool\'s request and a web space request wait under the existing "Requests" row ("2 waiting"), as the agent\'s other requests do; a waiting request never opens a screen by itself. The new rows follow it in this order: "Who can read it", "Activity", "Safety settings", "Your web space".', 'Grey bars: the home\'s existing content. "Requests" and its count are the app\'s own words. Web space frame "Entry" is this screen.'] },
  { n: 40, slug: 'requests', frame: 'A2s', what: 'Requests: a tool\'s request and a web space request, oldest first', draw: (s) => {
    s.header('Requests'); s.tabBar('myAgent')
    let y = row(s, '<client> asks to read <categories>', ['Answer by <time>'], TOP - 8, { chevron: true })
    rule(s, y)
    y = row(s, '<grantee> asks to open <folder>', ['Answer by <time>'], y + 4, { chevron: true })
    rule(s, y)
  }, omits: { primary: 'a list; a row opens "Approve a request".' }, notes: [TAB_NOTE, 'Each waiting request is a row, oldest first; tapping one opens "Approve a request" for it (screen 01, 16, or the web space plan\'s 01). A request waits here until it is answered or expires.', 'The closed-app alert (screen 81) opens this screen; with only one request waiting it opens that request.'] },
  // ---- Flow C: safety settings
  { n: 41, slug: 'settings-loading', frame: 'C1', what: 'Safety settings: loading', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent'); loading(s)
  }, omits: { primary: 'nothing to save until the VTA lists the settings (C1).' }, notes: [TAB_NOTE, SPIN, 'Lists hcp/rules/list, hcp/directives/list and the VTA approval rules.'] },
  { n: 42, slug: 'settings-not-loaded', frame: 'C1e', what: 'Safety settings: not loaded', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent'); notLoaded(s)
  }, notes: [TAB_NOTE, 'The plan\'s not-loaded notice (§6.4), the same notice as screen 08 (C1e). "Try again" lists again.'] },
  { n: 43, slug: 'settings-saving', frame: 'C2w', what: 'Safety settings: saving', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent')
    const y = settingsRows(s)
    s.body('A tool that says it follows your rules is asked, not enforced. Your VTA cannot see what it does.', y + 8)
    disabled(s, 'Saving…', BOTTOM)
  }, omits: { primary: '"Save" reads "Saving…" while it saves (§6.4); drawn greyed, as it cannot be tapped again.' }, notes: [TAB_NOTE, 'Nothing is shown as saved until the VTA lists it back; then screen 07 (C3) or 08 (C2e).'] },
  { n: 44, slug: 'start-from-example', frame: 'C2', what: 'Safety settings with "Start from an example"', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent')
    let y = placed(TOP - 6, (yy) => navRow(s, 'Start from an example', yy - 4))
    y = settingsRows(s, y + 4)
    s.text('A tool that says it follows your rules is asked, not enforced. Your VTA cannot see what it does.', y + 4, { size: 15, lineHeight: 20 })
    s.primaryButton('Save', BOTTOM)
  }, notes: [TAB_NOTE, '§6.4\'s row "Start from an example" sits at the top of Safety settings and opens screen 18.', 'The footnote is set smaller here to fit.'] },
  { n: 45, slug: 'share-picker', frame: 'C2p', what: 'Safety settings: the picker for "Share"', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent')
    s.bottomSheet((q, y) => {
      y = q.heading('Share', y)
      y = q.layerRow('On its own', y + 8)
      y = q.layerRow('Needs my approval', y + 4, { outline: SELECTED })
      return q.layerRow('Never', y + 4)
    })
  }, omits: { primary: 'a picker: tapping a value chooses it; nothing is written until "Save" (§6.4).' }, notes: [TAB_NOTE, 'Each row opens a sheet of its three values, the current one outlined (§6.4). The same for Sign and Transact.'] },
  { n: 46, slug: 'never-give-picker', frame: 'C2o', what: 'Safety settings: the picker for "Never give my context to"', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent')
    s.bottomSheet((q, y) => {
      y = q.heading('Never give my context to', y)
      y = q.layerRow('None', y + 8, { outline: SELECTED })
      y = q.layerRow('<operator>', y + 4)
      y = q.layerRow('<operator>', y + 4)
      return q.label('Operators of tools that have asked before', y + 10)
    })
  }, omits: { primary: 'a picker: tapping chooses; nothing is written until "Save" (§6.4).' }, notes: [TAB_NOTE, 'The picker offers the operators of tools that have asked this VTA before, from its grants and requests. An operator no tool has shown cannot be typed in: Keyring has no identity for it to check.'] },
  { n: 47, slug: 'settings-not-offered', frame: 'C2', what: 'Safety settings: the VTA serves only some', draw: (s) => {
    s.header('Safety settings'); s.tabBar('myAgent')
    let y = s.label('Your VTA enforces these', TOP - 8)
    y = s.layerRow('Ask me before my VTA runs', y, { muted: 'None' })
    y = s.label('Connected tools are asked to follow these', y + 10)
    y = s.layerRow('Share', y, { muted: 'Needs my approval' })
    y = s.text('Your VTA does not offer the other safety settings.', y + 14, { size: 16, color: MUTED, lineHeight: 22 })
    s.text('A tool that says it follows your rules is asked, not enforced. Your VTA cannot see what it does.', y + 14, { size: 15, color: MUTED, lineHeight: 20 })
    s.primaryButton('Save', BOTTOM)
  }, notes: [TAB_NOTE, 'Under step 7.7\'s fallback the rows the VTA does not serve are hidden, and one line under the shown rows says so. Which rows remain depends on the VTA; two are drawn.'] },
  { n: 48, slug: 'limits-saving', frame: 'C0w', what: 'Choose simple limits: saving', draw: (s) => {
    s.header('Choose simple limits'); s.tabBar('myAgent')
    const y = limitRows(s)
    s.body('Tools are asked to follow these, not forced. You can change each one in Safety settings.', y + 12)
    const b = disabled(s, 'Saving…', BOTTOM - 56)
    disabled(s, 'Not now', b + 12, 'secondary')
  }, omits: { primary: '"Use these" reads "Saving…" while it writes the three directives (§6.4); drawn greyed.' }, notes: [TAB_NOTE, 'Screen 18 after "Use these" (C2w). "Not now" is disabled too while it writes.'] },
  { n: 49, slug: 'limits-not-saved', frame: 'C0e', what: 'Choose simple limits: not saved', draw: (s) => {
    s.header('Choose simple limits'); s.tabBar('myAgent')
    let y = s.errorNotice('Your VTA did not save this. Nothing changed.', TOP - 8)
    y = limitRows(s, y + 6)
    const b = s.primaryButton('Use these', BOTTOM - 56)
    s.secondaryButton('Not now', b + 12)
  }, notes: [TAB_NOTE, 'Errors as for Save (§6.4): the error on screen 18 itself. The footnote of 18 is left out here to fit; it stays on the screen.', 'In the guided start the plan goes on to H2 after this error (H1b).'] },
  // ---- Flow D: who can read it and revoke
  { n: 50, slug: 'who-loading', frame: 'D0', what: 'Who can read it: loading', draw: (s) => {
    s.header('Who can read it'); s.tabBar('myAgent'); loading(s)
  }, omits: { primary: 'no main action (§6.3).' }, notes: [TAB_NOTE, SPIN, 'useGrants() merges every registered adapter\'s list (§3.3). With a web space, the pws adapter\'s list and pws/host/status are read too, on opening the screen, on returning to it and on pull to refresh: web space frame B0 is this screen.'] },
  { n: 51, slug: 'who-not-loaded', frame: 'D0e', what: 'Who can read it: not loaded', draw: (s) => {
    s.header('Who can read it'); s.tabBar('myAgent'); notLoaded(s)
  }, notes: [TAB_NOTE, 'The not-loaded notice of §6.3: no row is shown from a stale copy. "Try again" lists again. Web space frame B0e is this screen.'] },
  { n: 52, slug: 'same-name-and-sub-agent', frame: 'D0l, D0r', what: 'Who can read it: two tools with one name, and a sub-agent', draw: (s) => {
    s.header('Who can read it'); s.tabBar('myAgent')
    let y = s.label('Your context', TOP - 8)
    y = row(s, '<client>', ['Reads <categories> until <time>', 'Approved <time>'], y)
    y = s.tertiaryButton('Revoke', y - 6)
    y = row(s, '<sub-agent>, through <client>', ['Reads <categories> until <time>'], y + 2, { indent: true })
    rule(s, y + 2)
    y = row(s, '<client>', ['Reads <categories> until <time>', 'Approved <time>'], y + 4)
    s.tertiaryButton('Revoke', y - 6)
  }, omits: { primary: 'no main action; each tool\'s row carries its own "Revoke" (§6.3).' }, notes: [TAB_NOTE, 'A sub-agent\'s row sits indented under its tool and has no "Revoke": it opens its tool\'s details, and revoking the tool ends the sub-agent too (the sweep).', 'Two instances of one page can give the same name: when two rows have the same name, each also reads "Approved <time>"; rows with different names stay as screen 19 draws them.'] },
  { n: 53, slug: 'grant-details', frame: 'D0d', what: 'A grant\'s details with "Activity" and "Revoke"', draw: (s) => {
    detailsBehind(s)
    let y = s.placeholder(TOP, [CONTENT_W * 0.7, CONTENT_W * 0.5, CONTENT_W * 0.6])
    rule(s, y + 10)
    y = placed(y + 18, (yy) => navRow(s, 'Activity', yy))
    s.primaryButton('Revoke', BOTTOM)
  }, notes: [TAB_NOTE, 'The existing HcpAgentDetailsScreen; grey bars stand for its existing rows. §6.6\'s "Activity" row sits under them and opens Activity for this tool and grant (screen 65).'] },
  { n: 54, slug: 'revoke-sheet', frame: 'D1', what: 'The revoke sheet', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => {
      y = q.heading('Revoke "<client>"?', y)
      y = q.body("Its next request will be refused. We'll tell it to stop using what it already read, and show you when it has heard.", y + 8)
      return q.primaryButton('Revoke', y + 16)
    })
  }, notes: [TAB_NOTE, 'The existing HcpRevokeSheet.tsx, its first sentence the done outcome\'s words: a sub-agent can read until the sweep completes, so the sheet promises what the VTA refuses at once. Dismissing it sends nothing (D1c).', 'A web space grant sends no notice, so its sheet has its own words (web space screen 31).'] },
  { n: 55, slug: 'revoking', frame: 'D2w', what: 'The revoke sheet: revoking', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => {
      y = q.body('Revoking "<client>"…', y)
      spinner(q, CONTENT_X + CONTENT_W / 2, y + 40)
      return y + 80
    })
  }, omits: { primary: 'nothing to tap while the VTA re-lists; "Revoked." is never shown before the full listing confirms (§6.5).' }, notes: [TAB_NOTE, 'The in-progress line (§6.5), replacing "Revoked. Telling "<client>"…". The row reads "Revoking…" (screen 28).'] },
  { n: 56, slug: 'vta-not-reached', frame: 'D2e', what: 'The revoke sheet: the VTA not reached', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => {
      y = q.body('We couldn\'t reach your VTA, so "<client>" is still connected.', y)
      return placed(y + 12, (yy) => { const b = q.primaryButton('Try again', yy); return q.secondaryButton('Close', b + 12) })
    })
  }, notes: [TAB_NOTE, 'Existing copy (D2e), with "Try again" and "Close", as on screen 10. "Close" leaves the row "Revoking…"; the record is kept and retried at app start and on opening the list.'] },
  { n: 57, slug: 'refused', frame: 'D2r', what: 'The revoke sheet: refused', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => q.body('Your VTA refused to revoke "<client>", so nothing changed here.', y) + 30)
  }, omits: { primary: 'the existing sheet closes; the plan quotes no button (D2r).' }, notes: [TAB_NOTE, 'Existing copy (D2r); nothing changes.'] },
  { n: 58, slug: 'not-told', frame: 'D3n', what: 'Revoked: the tool was not told', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => {
      y = q.body('Revoked. Its next request will be refused.', y)
      y = q.body('Work it already started is not guaranteed to stop.', y + 8)
      y = q.body('We couldn\'t tell "<client>". Anything it read stops being usable at <time>.', y + 8)
      return q.primaryButton('Done', y + 16)
    })
  }, notes: [TAB_NOTE, 'Screen 09 when revocation.notified reads abandoned (§6.5): the not-told line in place of the told line.'] },
  { n: 59, slug: 'telling', frame: 'D3t', what: 'Revoked: telling the tool', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => {
      y = q.body('Revoked. Its next request will be refused.', y)
      y = q.body('Work it already started is not guaranteed to stop.', y + 8)
      y = placed(y + 8, (yy) => q.body('Telling "<client>"…', yy))
      return q.primaryButton('Done', y + 12)
    })
  }, notes: [TAB_NOTE, 'The full listing can confirm before the audit log says whether the tool was told. Until revocation.notified is read, the third line reads \'Telling "<client>"…\'; then the told line (screen 09) or the not-told line (screen 58) replaces it. "Done" works throughout; Activity keeps the outcome.'] },
  { n: 60, slug: 'already-ended', frame: 'D3a', what: 'The revoke sheet: already ended', draw: (s) => {
    detailsBehind(s)
    s.bottomSheet((q, y) => q.body('Access for "<client>" had already ended, so there was nothing to tell.', y) + 30)
  }, omits: { primary: 'the existing sheet closes; the plan quotes no button (D3a).' }, notes: [TAB_NOTE, 'Existing copy (D3a): nothing to revoke.'] },
  // ---- Flow E: activity
  { n: 61, slug: 'activity-loading', frame: 'E1', what: 'Activity: loading', draw: (s) => {
    s.header('Activity'); s.tabBar('myAgent'); loading(s)
  }, omits: { primary: NO_ACTION }, notes: [TAB_NOTE, SPIN, 'Reads hcp/audit/read and the VTA audit log, and calls audit/verify on the latest signed checkpoint. With a web space, the pws adapter reads the VTA audit log beside the context events: web space frame H1 is this screen.'] },
  { n: 62, slug: 'activity-not-loaded', frame: 'E1e', what: 'Activity: not loaded', draw: (s) => {
    s.header('Activity'); s.tabBar('myAgent'); notLoaded(s, 'Activity could not be loaded.')
  }, notes: [TAB_NOTE, 'Its own not-loaded words (§6.6), not the VTA notice. "Try again" reads again. Web space frame H1e is this screen.'] },
  { n: 63, slug: 'not-checked', frame: 'E2u', what: 'Activity: the VTA offers no log check', draw: (s) => {
    s.header('Activity'); s.tabBar('myAgent')
    let y = s.text('Your VTA does not offer a log check, so these entries are not checked.', TOP - 8, { size: 16, color: MUTED, lineHeight: 22 }) + 8
    rule(s, y)
    y = s.layerRow('<client> read <category>', y + 2, { muted: 'For: <purpose> · <time> · Not checked' })
    rule(s, y)
    y = s.layerRow('You approved <client>', y + 2, { muted: '<time> · Not checked' })
    rule(s, y)
  }, omits: { primary: NO_ACTION }, notes: [TAB_NOTE, 'Screen 11 when the VTA does not offer the log check: one line above the rows says why, and each row reads "Not checked" with its time.'] },
  { n: 64, slug: 'approved-then-revoked', frame: 'E2r', what: 'Activity: an action approved, then revoked, with no read', draw: (s) => {
    s.header('Activity'); s.tabBar('myAgent')
    let y = s.label('Log checked: unchanged', TOP)
    y = row(s, 'You approved <client>', ['<time>'], y + 8)
    y = row(s, 'You revoked <client>', ['<time>'], y)
    row(s, '<client> was told access ended', ['<time>'], y)
  }, omits: { primary: NO_ACTION }, notes: [TAB_NOTE, 'US-38: the approval and the revoke, with no read. "You revoked <client>" comes from grant.revoked, whether or not the tool was told; "<client> was told access ended" follows it only when told.'] },
  { n: 65, slug: 'one-tool', frame: 'E2f', what: 'Activity: opened from a grant\'s details', draw: (s) => {
    s.header('Activity'); s.tabBar('myAgent')
    let y = placed(TOP, (yy) => s.label('<client>', yy))
    y = s.label('Log checked: unchanged', y + 4)
    y = s.layerRow('<client> read <category>', y + 8, { muted: 'For: <purpose>' })
    y = s.layerRow('<sub-agent>, through <client>, read <category>', y, { muted: 'For: <purpose>' })
    s.layerRow('You approved <client>', y)
  }, omits: { primary: NO_ACTION }, notes: [TAB_NOTE, 'Opened from a grant\'s details (screen 53), Activity shows that tool and grant, with the tool\'s name above the rows. The all-tools view (screen 11) has no filter.'] },
  // ---- Flow F: community sign-in (existing screens)
  { n: 66, slug: 'sign-in-confirm', frame: 'F2', what: 'Sign-in: confirm', draw: (s) => {
    signIn(s)
    s.heading('Sign in to <community>?', TOP)
    const b = s.primaryButton('Continue', NOTAB_BOTTOM - 56)
    s.secondaryButton('Cancel', b + 12)
  }, omits: { tabBar: SIGNIN_TABS }, notes: [SIGNIN_NOTE, 'Claims the code at the community; the endpoints come from its verified DID document.'] },
  { n: 67, slug: 'sign-in-number', frame: 'F3', what: 'Sign-in: the number', draw: (s) => {
    signIn(s)
    let y = s.heading('Type the number shown on the website', TOP)
    y = s.body("It's two digits. You have one try.", y + 8)
    for (const i of [0, 1]) s.parts.push(`<rect x="${CONTENT_X + CONTENT_W / 2 - 66 + i * 72}" y="${y + 24}" width="60" height="72" rx="10" fill="#FFFFFF" stroke="${MUTED}" stroke-width="1.5"/>`)
  }, omits: { tabBar: SIGNIN_TABS, primary: 'the number is sent when typed; "Checking…" while it checks (F3).' }, notes: [SIGNIN_NOTE, 'The two boxes stand for the existing number field.'] },
  { n: 68, slug: 'sign-in-review', frame: 'F4', what: 'Sign-in: review', draw: (s) => {
    signIn(s)
    s.heading('Sign in this browser?', TOP)
    const b = s.primaryButton('Approve', NOTAB_BOTTOM - 56)
    s.secondaryButton('Decline', b + 12)
  }, omits: { tabBar: SIGNIN_TABS }, notes: [SIGNIN_NOTE, 'The VTA signs identify and grant as the persona; "Approving…" while it does. The claim goes to the community, never to the page.'] },
  { n: 69, slug: 'signed-in', frame: 'F5', what: 'Sign-in: done', draw: (s) => {
    signIn(s)
    const y = s.heading('Signed in', TOP)
    s.body('Signed in. You can return to the website.', y + 8)
    s.primaryButton('Done', NOTAB_BOTTOM)
  }, omits: { tabBar: SIGNIN_TABS }, notes: [SIGNIN_NOTE, 'The page then reads the member from the VTC (web page 07).'] },
  { n: 70, slug: 'not-a-member', frame: 'F2m', what: 'Sign-in: not a member', draw: (s) => {
    signIn(s)
    s.errorNotice("This sign-in code is from a community you haven't joined on this phone.", TOP)
  }, omits: { tabBar: SIGNIN_TABS, primary: 'the plan quotes no button; the screen closes (F2m).' }, notes: [SIGNIN_NOTE, 'Nothing is signed in. Drawn as an error notice; the plan gives the words.'] },
  { n: 71, slug: 'not-signed-in-scan-again', frame: 'F3e, F2x, F4t', what: 'Sign-in: not signed in, scan a new code', draw: (s) => {
    signIn(s)
    let y = s.heading('Not signed in', TOP)
    y = s.body("That isn't the number on the sign-in page. Refresh the page and scan the new code.", y + 8)
    y = s.alternatives(y + 12)
    y = s.body('This code has expired. Get a new one.', y + 12)
    y = s.alternatives(y + 12)
    s.body('Time ran out, so nothing was signed in. Refresh the sign-in page and scan again.', y + 12)
    s.primaryButton('Done', NOTAB_BOTTOM)
  }, omits: { tabBar: SIGNIN_TABS }, notes: [SIGNIN_NOTE, 'One screen, three bodies split by the dashed rules: a wrong number (F3e), an expired code (F2x), time run out (F4t). Nothing is signed in.'] },
  { n: 72, slug: 'not-signed-in', frame: 'F2u, F4d', what: 'Sign-in: not signed in, unreachable or declined', draw: (s) => {
    signIn(s)
    let y = s.heading('Not signed in', TOP)
    y = s.body("This service can't be reached from your wallet.", y + 8)
    y = s.alternatives(y + 12)
    s.body('Declined. Nothing was signed in.', y + 12)
    s.primaryButton('Done', NOTAB_BOTTOM)
  }, omits: { tabBar: SIGNIN_TABS }, notes: [SIGNIN_NOTE, 'One screen, two bodies split by the dashed rule: the community cannot be reached (F2u; also when the lab VTC profile is not started), or the person tapped "Decline" on screen 68 (F4d). Nothing is signed in.'] },
  // ---- Flow G: lost phone (existing card, one new line)
  { n: 73, slug: 'lost-a-phone', frame: 'G1', what: '"Lost a phone?"', draw: (s) => {
    let y = myDevices(s)
    y = s.heading('Lost a phone?', y)
    y = s.text("1. Remove it above. It can't use your agent from then on.", y + 8, { size: 16, lineHeight: 21 })
    s.text("2. Change the keys of the identities this phone used, so any copy the lost phone kept stops working. Your contacts and communities keep working.", y + 8, { size: 16, lineHeight: 21 })
    s.primaryButton("Change my identities' keys", BOTTOM)
  }, notes: ['Existing card on My devices (LostPhoneCard.tsx), unchanged (G1). Grey bars: the device list above it.', 'The steps are set at 16 here to fit.'] },
  { n: 74, slug: 'changing-keys', frame: 'G1w', what: '"Lost a phone?": changing the keys', draw: (s) => {
    let y = myDevices(s)
    y = s.heading('Lost a phone?', y)
    y = s.body("Changing your identities' keys…", y + 8)
    spinner(s, CONTENT_X + CONTENT_W / 2, y + 60)
  }, omits: { primary: 'nothing to tap while the VTA rotates the keys (G1w).' }, notes: ['Existing state (G1w). ' + SPIN] },
  { n: 75, slug: 'agent-not-reached', frame: 'G1e', what: '"Lost a phone?": the agent not reached', draw: (s) => {
    let y = myDevices(s)
    y = s.heading('Lost a phone?', y)
    s.errorNotice("This step needs your identity's keys from your agent, and it can't be reached right now. Nothing is lost: carry on once it's back.", y + 8)
    s.primaryButton('Try again', BOTTOM)
  }, notes: ['Existing state (G1e). "Try again" tries the rotation again.'] },
  { n: 76, slug: 'agent-too-old', frame: 'G1o', what: '"Lost a phone?": the agent is too old', draw: (s) => {
    let y = myDevices(s)
    y = s.heading('Lost a phone?', y)
    s.errorNotice('Your agent needs an update before Keyring can change its keys. Ask whoever runs your agent.', y + 8)
  }, omits: { primary: 'the plan quotes no button; the person closes it (G1o). Nothing rotated.' }, notes: ['Existing state (G1o).'] },
  { n: 77, slug: 'keys-changed', frame: 'G2', what: '"Lost a phone?": done', draw: (s) => {
    let y = myDevices(s)
    y = s.heading('Lost a phone?', y)
    s.body('Done. Any copy on the lost phone no longer works.', y + 8)
    s.primaryButton('Who can read it', BOTTOM)
  }, notes: ['Existing done line (G2), with a primary button "Who can read it" that opens §6.3\'s screen: the next thing to do after a lost phone is to revoke what it approved.'] },
  { n: 78, slug: 'only-linked-phone', frame: 'G0', what: '"Lost a phone?" on the only linked phone', draw: (s) => {
    let y = myDevices(s)
    y = s.heading('Lost a phone?', y)
    y = s.body('This is your only linked phone. If you lose it, Keyring cannot recover management of your VTA yet. Link a second device to be safe.', y + 8)
    placed(y + 12, (yy) => s.tertiaryButton('Link a second device', yy))
  }, omits: { primary: 'an information line on the existing card (§6.9); "Link a second device" is a tertiary action.' }, notes: ['The new line (G0, §6.9), with "Link a second device", which opens the existing linking flow.'] },
  // ---- Flow H: guided start
  { n: 79, slug: 'first-request', frame: 'H2w', what: 'Guided start: scan the demo page\'s code', draw: (s) => {
    guidedHeader(s)
    const y = placed(TOP, (yy) => s.body('Open the demo assistant page and scan its code. Its request will show here.', yy))
    spinner(s, CONTENT_X + CONTENT_W / 2, y + 60)
    const b = s.primaryButton('Scan', BOTTOM - 56)
    s.tertiaryButton('Skip', b + 2)
  }, notes: [TAB_NOTE, 'The guided start\'s third page, after H1b. The person scans the demo page\'s code, and its request then runs as Flow A from A1; Keyring never asks a client for a request (§1.5).', 'An expired first request returns to this page, to scan the demo page\'s code again.'] },
  { n: 80, slug: 'practice-revoke', frame: 'H3p', what: 'Guided start: the practice revoke', draw: (s) => {
    guidedHeader(s)
    s.body('Now end the access you just gave. Revoke "<client>".', TOP + 4)
    s.primaryButton('Revoke', BOTTOM)
  }, notes: [TAB_NOTE, 'Between "Approved." (H2) and the revoke sheet (H3). "Revoke" opens the sheet of D1 (screen 54); "Done" on the outcome (screen 09) ends the guided start on the "Your agent" home (screen 39).'] },
  // ---- Flow J: the closed-app alert
  { n: 81, slug: 'closed-app-alert', frame: 'J1', what: 'The closed-app alert on the lock screen', draw: (s) => {
    s.components.add('the OS lock screen and its notification, drawn plainly (not a Keyring component)')
    s.parts.push(`<rect x="${PX}" y="${PY}" width="${PW}" height="${PH}" fill="#2B2733"/>`)
    s.parts.push(`<text x="${PX + PW / 2}" y="${PY + 150}" font-family="system-ui, sans-serif" font-size="64" font-weight="300" fill="#FFFFFF" text-anchor="middle">9:41</text>`)
    const y = PY + 230
    s.parts.push(`<rect x="${PX + 14}" y="${y}" width="${PW - 28}" height="96" rx="18" fill="#FFFFFF" fill-opacity="0.85"/>`)
    s.parts.push(`<rect x="${PX + 28}" y="${y + 14}" width="22" height="22" rx="5" fill="${INK}"/>`)
    s.text('KEYRING', y + 14, { size: 12, x: PX + 58, width: 200, color: '#3A3A3A' })
    s.text('A request is waiting for your answer. Open Keyring to see it.', y + 42, { size: 15, x: PX + 28, width: PW - 56, lineHeight: 19, color: '#111111' })
  }, omits: { title: 'the OS lock screen, not a Keyring screen (J1).', tabBar: 'the OS lock screen (J1).', primary: 'the OS lock screen; tapping the alert opens Keyring (J1).' }, notes: ['Step 7.15. The alert\'s words are §6.9\'s; it names no tool because it shows on the lock screen. One alert for read, action and web space requests. The app name line and the lock screen are the OS\'s, drawn plainly.', 'Tapping opens "Requests" (screen 40), oldest first; with only one request waiting, that request\'s "Approve a request". Alerts follow the existing notifications switch (onboarding\'s "Know when your agent needs you" page and Settings); Keyring asks for the permission nowhere new.'] },
  // ---- US-5: a request Keyring refuses
  { n: 82, slug: 'refused-term', frame: 'B1r', what: 'Approve a request: a term Keyring refuses', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    s.errorNotice('"<client>" asked for access ending at a time Keyring can\'t approve, so it was declined.', TOP)
    s.primaryButton('Done', BOTTOM)
  }, notes: [TAB_NOTE, 'A one-use term over 60 minutes (step 7.2), or a non-temporary term or one over 24 hours (§3.2), is declined with the app\'s existing words (ApproveBadTerm, hcp/copy.ts) and "Done".'] },
  // ---- not in this plan (the plan's Appendix): the key view (Flow I) and the notes a tool adds (Flow K)
  { n: 83, appendix: true, slug: 'your-agent-not-in-plan', frame: 'M0', what: 'Your agent with "Keys on your VTA" and "What tools added"', draw: (s) => {
    let y = yourAgent(s)
    y = navRow(s, 'Who can read it', y) + 4
    y = navRow(s, 'Activity', y) + 4
    y = navRow(s, 'Safety settings', y) + 4
    y = navRow(s, 'Keys on your VTA', y) + 4
    y = navRow(s, 'What tools added', y) + 4
    navRow(s, 'Your web space', y)
  }, omits: { primary: 'a home of rows; each opens its screen.' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Screen 39 with "Keys on your VTA" (§6.8) and "What tools added" (§6.10), drawn after "Safety settings" so the person\'s own files stay last; their place is set when this work is scheduled.'] },
  { n: 84, appendix: true, slug: 'grant-details-not-in-plan', frame: 'D0d', what: 'A write grant\'s details with "What it added"', draw: (s) => {
    detailsBehind(s)
    let y = s.placeholder(TOP, [CONTENT_W * 0.7, CONTENT_W * 0.5, CONTENT_W * 0.6])
    rule(s, y + 10)
    y = navRow(s, 'Activity', y + 18)
    placed(y, (yy) => navRow(s, 'What it added', yy))
    s.primaryButton('Revoke', BOTTOM)
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Screen 53 with "What it added" (§6.10) under "Activity", shown for a write grant.'] },
  { n: 85, appendix: true, slug: 'keys-loading', frame: 'I1', what: 'Keys on your VTA: loading', draw: (s) => {
    s.header('Keys on your VTA'); s.tabBar('myAgent'); loading(s)
  }, omits: { primary: 'read-only (§6.8).' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, SPIN] },
  { n: 86, appendix: true, slug: 'no-other-keys', frame: 'I2n', what: 'Keys on your VTA: empty', draw: (s) => {
    s.header('Keys on your VTA'); s.tabBar('myAgent'); s.body('No other keys yet.', TOP)
  }, omits: { primary: 'read-only (§6.8).' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The empty state (§6.8), which screen 15 names in a note.'] },
  { n: 87, appendix: true, slug: 'keys-not-loaded', frame: 'I1e', what: 'Keys on your VTA: not loaded', draw: (s) => {
    s.header('Keys on your VTA'); s.tabBar('myAgent'); notLoaded(s)
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, '"Try again" lists again.'] },
  { n: 88, appendix: true, slug: 'write-approved', frame: 'K0s', what: 'Approve a request: a write grant approved', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    const y = s.heading('Approved.', TOP)
    s.body('<client> can read and add notes to what is listed until <time>.', y + 8)
    s.primaryButton('Done', BOTTOM)
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Screen 03 with the write variant\'s body (§6.2).'] },
  { n: 89, appendix: true, slug: 'added-loading', frame: 'K1', what: 'What tools added: loading', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent'); loading(s)
  }, omits: { primary: 'a list; a row opens its sheet (§6.10).' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, SPIN] },
  { n: 90, appendix: true, slug: 'added-not-loaded', frame: 'K1e', what: 'What tools added: not loaded', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent'); notLoaded(s)
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, '"Try again" reads again.'] },
  { n: 91, appendix: true, slug: 'nothing-to-review', frame: 'K2n', what: 'What tools added: empty', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent'); s.body('Nothing to review. Notes a tool adds show here.', TOP)
  }, omits: { primary: 'nothing to review (§6.10).' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The empty state (§6.10), which screen 22 names in a note.'] },
  { n: 92, appendix: true, slug: 'only-you-sheet', frame: 'K2h', what: 'What tools added: the sheet of a note only you can see', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    addedRows(s, TOP)
    s.bottomSheet((q, y) => {
      y = q.body('<note>', y)
      y = q.body('Added by <client>', y + 8)
      y = q.body('Only you can see this.', y + 4, MUTED)
      const b = q.primaryButton('Add to my profile', y + 16)
      return q.secondaryButton('Reject', b + 12)
    })
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'US-31: an agent\'s inference, withheld from every tool (§3.10). Screen 22 names this variant in a note; "Only you can see this." shows in the sheet too.'] },
  { n: 93, appendix: true, slug: 'saving', frame: 'K3w', what: 'What tools added: sending', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    addedRows(s, TOP)
    s.bottomSheet((q, y) => {
      y = q.body('<note>', y)
      y = q.body('Added by <client>', y + 8)
      y = q.body('Saving…', y + 12, MUTED)
      const b = disabled(q, 'Confirm', y + 14)
      return disabled(q, 'Reject', b + 12, 'secondary')
    })
  }, omits: { primary: 'both actions disabled while sending, "Saving…" (§6.10); drawn greyed.' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'confirmEntry sends hcp/entries/confirm 0.1 with the version shown.'] },
  { n: 94, appendix: true, slug: 'answered', frame: 'K3c, K3r, K4s', what: 'What tools added: after an answer', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    let y = s.body('Confirmed. Tools that can read it see that you confirmed it.', TOP)
    y = s.alternatives(y + 12)
    y = s.body('Rejected. The note was deleted.', y + 12)
    y = s.alternatives(y + 12)
    y = s.body('Added to your profile.', y + 12)
    s.layerRow('<note>', y + 16, { muted: 'Added by <client>' })
  }, omits: { primary: 'a list; a row opens its sheet (§6.10).' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'One line shows above the list after an answer, split here by the dashed rules: confirmed (K3c), rejected, which the VTA sets deleted (K3r), or added to the profile, after the copy is written and listed back and only then the original withdrawn (K4s). The answered row has left the list.', 'Which done line K4s shows beside the existing sheet\'s own ("Added. It\'s under Notes about you.") is settled when this work is scheduled.'] },
  { n: 95, appendix: true, slug: 'note-gone', frame: 'K3g', what: 'What tools added: the note is gone', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    s.bottomSheet((q, y) => {
      y = q.body('This note is no longer there.', y)
      return q.primaryButton('Done', y + 16)
    })
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The tool withdrew it meanwhile; "Done" lists again (K1).'] },
  { n: 96, appendix: true, slug: 'not-confirmed', frame: 'K3e', what: 'What tools added: the answer not confirmed', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    s.bottomSheet((q, y) => {
      y = q.errorNotice("We couldn't confirm your answer.", y, 'Look at the note again before choosing.')
      return q.primaryButton('Look again', y + 16)
    })
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The same notice as screen 06 (K3e). "Look again" lists the notes from the VTA and sends nothing again.'] },
  { n: 97, appendix: true, slug: 'add-to-profile', frame: 'K4', what: '"Add to my profile?"', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    s.bottomSheet((q, y) => {
      y = q.heading('Add to my profile?', y)
      q.parts.push(`<rect x="${CONTENT_X}" y="${y + 10}" width="${CONTENT_W}" height="70" rx="8" fill="#FFFFFF" stroke="${MUTED}" stroke-width="1"/>`)
      q.text('<note>', y + 20, { x: CONTENT_X + 12, width: CONTENT_W - 24 })
      y = q.text('Apps and schools you approve will be able to read it.', y + 92, { size: 16, lineHeight: 21 })
      y = q.text('You can change the words before you add it.', y + 6, { size: 14, color: MUTED })
      const b = q.primaryButton('Add', y + 14)
      return q.secondaryButton("Don't add", b + 12)
    })
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The existing AddToProfileSheet. Title and buttons are the plan\'s; the two lines are the sheet\'s existing en.json strings. Whether "Apps and schools", the schools demo\'s words, becomes the plan\'s "tools" is settled when this work is scheduled.'] },
  { n: 98, appendix: true, slug: 'not-added', frame: 'K4e', what: '"Add to my profile?": not saved', draw: (s) => {
    s.header('What tools added'); s.tabBar('myAgent')
    s.bottomSheet((q, y) => {
      y = q.heading('Add to my profile?', y)
      y = q.body("Couldn't add it. Nothing was sent. Try again.", y + 10)
      const b = q.primaryButton('Add', y + 16)
      return q.secondaryButton("Don't add", b + 12)
    })
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The existing not-saved line of the sheet (K4e): en.json AddToProfileFailed. The original is kept. The sheet\'s other line, "Your VTA didn\'t answer, so we don\'t know if it was added.", is not drawn.'] },
]

MOCKUPS.push(...FRAMES.map((f): Mockup => ({
  file: `${String(f.n).padStart(2, '0')}-${f.slug}.svg`,
  title: `${f.what} (${PLAN} ${f.appendix ? 'Appendix' : '§6.1'}, frame ${f.frame})`,
  draw: f.draw,
  notes: f.notes,
  omits: f.omits ?? {},
})))

// ---------------------------------------------------------------- ../extra/mockups: frames added by the changes agreed on 22 December
// (the numbers 01 to 98 are all taken here). Written by this file too, into their own mockups/ folder with its own sheet.
const EXTRA_OUT = path.join(OUT, '..', 'extra', 'mockups')
export const EXTRA: Mockup[] = [
  {
    file: '01-review-request.svg',
    title: `"Which VTA?": the request has arrived (${PLAN} §6.1, frame A2s)`,
    draw: (s) => {
      vtaAsk(s)
      s.body('A request arrived from the site you scanned.', TOP)
      s.primaryButton('Review request', NOTAB_BOTTOM)
    },
    omits: { tabBar: VTA_TABS },
    notes: [VTA_NOTE.replace('unchanged by this plan', 'with the wait of screen 32'), 'The request reached the VTA while Keyring waited (proposal 3). Nothing opens by itself: "Review request" opens "Approve a request" (screen 01).', CHANGES_NOTE],
  },
  {
    file: '02-request-not-yet.svg',
    title: `"Which VTA?": no request yet (${PLAN} §6.1, frame A2s timeout)`,
    draw: (s) => {
      vtaAsk(s)
      s.body('No request yet. When “<site>” sends it, it waits under "Requests".', TOP)
      s.primaryButton('Done', NOTAB_BOTTOM)
    },
    omits: { tabBar: VTA_TABS },
    notes: [VTA_NOTE.replace('unchanged by this plan', 'with the wait of screen 32'), 'The timeout of the wait (proposal 3): the request, if it comes, waits under "Requests" (screens 39 and 40), as before.', CHANGES_NOTE],
  },
  {
    file: '03-category-entries.svg',
    title: `What a category holds (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('<category>', { placeholder: '<category>' })
      s.tabBar('myAgent')
      let y = s.label("<the VTA's description of it>", TOP)
      for (let i = 0; i < 3; i++) { y = row(s, '<entry>', ['Added <date>'], y + 2); rule(s, y) }
      s.body('It can also read what you add here until <time>.', y + 12)
    },
    omits: { primary: 'a read-only list: nothing here changes the request.' },
    notes: [TAB_NOTE, 'Opened from a category on "Approve a request" (screen 01; proposal 4, second step). Read-only. The last line names the grant\'s end: entries added before it are readable too. Assumed: that the VTA\'s entries query can filter by category; if not, the approve screen shows the description only.', CHANGES_NOTE],
  },
  {
    file: '04-which-vta-from-link.svg',
    title: `"Which VTA?" opened from a link on this phone (${PLAN} §6.1, frames A1o to A2)`,
    draw: (s) => {
      vtaAsk(s)
      let y = s.heading('Let “<site>” send you a request?', TOP)
      y = s.text(SITE_NOT_CHECKED, y + 2, { size: 14, color: MUTED, lineHeight: 18 })
      y = s.text('Opened from a link on this phone.', y + 2, { size: 14, color: MUTED, lineHeight: 18 })
      s.body("It only gets your VTA's address. It can't see anything until you approve.", y + 10)
      const b = s.primaryButton('Continue', NOTAB_BOTTOM - 56)
      s.secondaryButton('No thanks', b + 12)
    },
    omits: { tabBar: 'Opened from a link over the tabs (existing VtaAsk.tsx, Flow A).' },
    notes: [VTA_NOTE.replace('unchanged by this plan', 'with one line added'), 'Screen 30 when the code came from "Open in Keyring" on the same phone (A1o), not a scan: the added line says so. Nothing is sent before "Continue".', CHANGES_NOTE],
  },
  {
    file: '05-approve-no-registration.svg',
    title: `Approve a request: a tool the VTA has no registration of (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = approveRows(s, TOP, 'For <n> hours', true)
      y = s.body('Answer by <time>', y + 8)
      s.body(APPROVE_NOTICE, y + 8)
      const b = s.primaryButton('Approve', BOTTOM - 56)
      s.secondaryButton('Decline', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, 'Screen 01 when the VTA has no registration of the tool: "Who is asking" shows "<client>" alone, the tool\'s own word, marked "The tool\'s own name. Not checked.", with no "run by" line (§6.2, X-4). The same row shows on every approve screen for such a tool.', CHANGES_NOTE],
  },
]

// ---------------------------------------------------------------- the web pages (the demo assistant page, the community's member portal)
const WW = 1440, WH = 900, WACC = '#3E63DD', WINK = '#1F2328', WMUTE = '#6B7280', WLINE = '#E5E7EB'
const wwrap = (s: string, max: number, size: number): string[] => {
  const out: string[] = []; let line = ''
  for (const w of s.split(' ')) { const n = line ? `${line} ${w}` : w; if (line && n.length * size * 0.53 > max) { out.push(line); line = w } else line = n }
  if (line) out.push(line); return out
}
class Web {
  parts: string[] = []
  text(s: string, x: number, y: number, o: { size?: number; bold?: boolean; color?: string; width?: number } = {}): number {
    const size = o.size ?? 16, lh = Math.round(size * 1.45), lines = wwrap(s, o.width ?? 1000, size)
    this.parts.push(`<text x="${x}" y="${y + size}" font-size="${size}"${o.bold ? ' font-weight="700"' : ''} fill="${o.color ?? WINK}">${lines.map((l, i) => `<tspan x="${x}" ${i ? `dy="${lh}"` : ''}>${esc(l)}</tspan>`).join('')}</text>`)
    return y + size + (lines.length - 1) * lh + 10
  }
  button(label: string, x: number, y: number, kind: 'fill' | 'line' = 'fill'): number {
    const w = label.length * 8.6 + 32
    this.parts.push(`<rect x="${x}" y="${y}" width="${w}" height="36" rx="6" fill="${kind === 'fill' ? WACC : '#FFFFFF'}" stroke="${WACC}"/>`,
      `<text x="${x + w / 2}" y="${y + 23}" font-size="15" font-weight="600" fill="${kind === 'fill' ? '#FFFFFF' : WACC}" text-anchor="middle">${esc(label)}</text>`)
    return x + w + 14
  }
  box(x: number, y: number, w: number, h: number, stroke = WLINE, fill = '#FFFFFF'): void { this.parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}"/>`) }
  qr(x: number, y: number): void {
    this.box(x, y, 170, 170, WINK)
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 5 + j * 3 + i * j) % 4 < 2) this.parts.push(`<rect x="${x + 12 + i * 21}" y="${y + 12 + j * 21}" width="17" height="17" fill="${WINK}"/>`)
  }
  /** The frame's annotation, set apart from the page in a grey box at the foot: not part of the page. */
  note(s: string, y: number): void {
    this.parts.push(`<rect x="40" y="${y}" width="${WW - 80}" height="64" rx="8" fill="#F3F4F6" stroke="${WLINE}"/>`)
    this.text(s, 56, y + 12, { size: 14, color: WMUTE, width: WW - 140 })
  }
}
const page = (title: string, url: string, site: string, body: (w: Web) => void): string => {
  const w = new Web()
  w.parts.push(`<rect width="${WW}" height="${WH}" fill="#F7F7F8"/>`, `<rect width="${WW}" height="52" fill="#E9E9EC"/>`,
    ...[0, 1, 2].map((i) => `<circle cx="${24 + i * 20}" cy="26" r="6" fill="#C9C9CF"/>`),
    `<rect x="110" y="12" width="${WW - 220}" height="28" rx="14" fill="#FFFFFF"/>`)
  w.text(url, 130, 15, { size: 14, color: WMUTE })
  w.parts.push(`<rect y="52" width="${WW}" height="64" fill="#FFFFFF"/><line x1="0" y1="116" x2="${WW}" y2="116" stroke="${WLINE}"/>`)
  w.text(site, 120, 72, { size: 20, bold: true })
  body(w)
  return [`<svg xmlns="http://www.w3.org/2000/svg" width="${WW}" height="${WH}" viewBox="0 0 ${WW} ${WH}" font-family="system-ui, sans-serif">`,
    `  <title>${esc(title)}</title>`, `  <desc>Plain web frame for ${PLAN}.md, in the SVG 1.1 presentation subset; the grey box at the foot is the frame's note, not part of the page.</desc>`,
    ...w.parts.map((p) => `  ${p}`), '</svg>', ''].join('\n')
}
const DEMO = 'Demo assistant', DURL = 'localhost:<port>/assistant'
// The demo page as a small chat (proposals 1, 2 and 7): one thread, the composer at the foot, the connect card and
// the request's states inside the thread. Lines in angle brackets are the assistant's and the person's own words.
type Line = ['me' | 'bot', string] | ['card', (w: Web, y: number) => number]
const bubble = (w: Web, who: 'me' | 'bot', s: string, y: number): number => {
  const lines = wwrap(s, 600, 16), h = lines.length * 23 + 20
  const width = Math.min(640, Math.max(...lines.map((l) => l.length)) * 8.6 + 40)
  const x = who === 'me' ? 1320 - width : 120
  w.box(x, y, width, h, who === 'me' ? WACC : WLINE, who === 'me' ? WACC : '#F1F2F4')
  w.text(s, x + 18, y + 9, { size: 16, color: who === 'me' ? '#FFFFFF' : WINK, width: 600 })
  return y + h + 14
}
const chat = (w: Web, lines: Line[], o: { signedIn?: boolean } = {}): void => {
  w.text(o.signedIn ? 'Signed in as <member>, a member of <community>' : 'Sign in with your community (optional)', o.signedIn ? 900 : 1010, 82, { size: 15, color: o.signedIn ? WMUTE : WACC })
  let y = 140
  for (const l of lines) y = l[0] === 'card' ? l[1](w, y) + 14 : bubble(w, l[0], l[1], y)
  w.box(120, 680, 1080, 48, WLINE)
  w.text('Message the assistant', 140, 692, { size: 16, color: WMUTE })
  w.button('Send', 1214, 686)
}
const HELLO: Line = ['bot', '<the assistant greets her and asks what she is working on>']
const ASK: Line = ['me', '<her message>']
const NEEDS: Line = ['bot', '<the assistant says it needs her context for this, and asks her to connect>']
const connectCard = (w: Web, y: number): number => {
  w.box(120, y, 900, 214)
  w.qr(140, y + 22)
  w.parts.push(`<rect x="140" y="${y + 22}" width="170" height="170" rx="8" fill="none" stroke="${WINK}"/>`)
  let yy = w.text('Connect Keyring', 340, y + 22, { size: 18, bold: true })
  yy = w.text('Scan this code with Keyring. Keyring gives this page only your VTA\'s address; your VTA then asks you to approve what this page may read.', 340, yy, { size: 15, width: 640 })
  w.button('Open in Keyring', 340, yy + 2)
  w.text('On this phone? Open it directly.', 520, yy + 10, { size: 14, color: WMUTE })
  w.text('Asks for: <categories> · For: <purpose> · For <n> hours', 340, yy + 52, { size: 14, color: WMUTE, width: 640 })
  return y + 214
}
const waitingCard = (w: Web, y: number): number => {
  w.box(120, y, 760, 78)
  w.parts.push(`<circle cx="156" cy="${y + 39}" r="16" fill="none" stroke="${WLINE}" stroke-width="5"/><path d="M156 ${y + 23} a16 16 0 0 1 16 16" fill="none" stroke="${WACC}" stroke-width="5"/>`)
  w.text('Waiting for your approval on your phone', 190, y + 14, { size: 17, bold: true })
  w.text('We asked your VTA for <categories>, for <purpose>, for <n> hours.', 190, y + 42, { size: 14, color: WMUTE })
  return y + 78
}
const notice = (s: string, stroke: string, fill: string, color: string) => (w: Web, y: number): number => {
  w.box(120, y, 1080, 44, stroke, fill)
  w.text(s, 140, y + 11, { size: 15, color, width: 1040 })
  return y + 44
}
const WEB: { file: string; svg: string }[] = [
  { file: '01-demo-page-code.svg', svg: page(`web 01: the demo chat asks her to connect when it first needs her context (${PLAN} §6.1, frame A1)`, DURL, DEMO, (w) => {
    chat(w, [HELLO, ASK, NEEDS, ['card', connectCard]])
    w.note('Proposals 1 and 2: the code shows in the chat only when her context is first needed. "Open in Keyring" opens the same code on this phone. The request line repeats screen 01\'s rows. Draft words.', 760)
  }) },
  { file: '02-demo-page-waiting.svg', svg: page(`web 02: the demo chat waits for her answer (${PLAN} §6.1, frames A2s to A3)`, DURL, DEMO, (w) => {
    chat(w, [HELLO, ASK, NEEDS, ['card', waitingCard]])
    w.note('While Keyring waits for the request ("Sent", screen 32) and she answers it. The page learns the answer from the VTA, never from Keyring (§1.5). Declined, expired: web 11 and 12. Draft words.', 760)
  }) },
  { file: '03-refused-after-revoke.svg', svg: page(`web 03: two instances of the demo page after one is revoked (${PLAN} §6.1, frame D3)`, DURL, DEMO, (w) => {
    w.box(80, 150, 620, 560); w.box(740, 150, 620, 560)
    let y = w.text('<client>', 110, 176, { size: 20, bold: true })
    y = w.text('Your VTA refused this request: access was revoked.', 110, y + 6, { size: 17, color: '#B42318', width: 540 })
    y = w.text('VTA answer: invalid-token', 110, y, { size: 14, color: WMUTE })
    w.text('Revocation notice received at <time>. Copies of what was read have been discarded.', 110, y + 8, { size: 15, width: 540 })
    y = w.text('<client>', 770, 176, { size: 20, bold: true })
    y = w.text('Read <category> under its own grant.', 770, y + 6, { size: 17, width: 540 })
    w.text('Answer: <the model\'s answer>', 770, y + 4, { size: 16, color: WMUTE, width: 540 })
    w.note('Step 7.5: after the revoke the page shows the refusal and logs the notice; step 7.13: a second instance with the same name keeps reading under its own grant (US-9, US-21). "invalid-token" is HCP\'s code (§6.1 D3).', 750)
  }) },
  { file: '04-share-never-refused.svg', svg: page(`web 04: the demo page refuses to share under "Share: Never" (${PLAN} §6.1, frame C3)`, DURL, DEMO, (w) => {
    let y = w.text('Share this summary', 120, 160, { size: 28, bold: true })
    w.box(120, y + 8, 900, 120, '#F04438', '#FEF3F2')
    w.text('Not shared. Your safety settings say Share: Never, and this page follows your rules.', 144, y + 26, { size: 18, bold: true, color: '#B42318', width: 840 })
    w.text('Change it in Keyring, Safety settings, if you want this page to share.', 144, y + 82, { size: 16, color: WMUTE, width: 840 })
    w.note('Step 7.9, US-22. On the demo page, "share" is its "Share this summary" action, which sends what it made from your context outside the page; with "Share: Never" that action is refused, and the test presses it.', 760)
  }) },
  { file: '05-two-providers.svg', svg: page(`web 05: the demo page answering with either of two model providers under one grant (${PLAN} §6.1, frame A4)`, DURL, DEMO, (w) => {
    let y = w.text('Ask about your context', 120, 160, { size: 28, bold: true })
    w.text('Model', 120, y + 10, { size: 15, color: WMUTE })
    w.box(190, y + 2, 220, 38, WACC); w.text('<provider> ▾', 206, y + 12, { size: 16 })
    y = w.text('Answered with <provider>, from what your VTA let this page read (one grant, until <time>).', 120, y + 64, { size: 17, width: 900 })
    w.box(120, y + 4, 900, 140); w.text('<the model\'s answer>', 140, y + 24, { size: 16, color: WMUTE })
    w.note('Step 7.16, US-34. The page names the provider it answered with. Keyring\'s approve screen has no providers row; its notice says "What it does with what it reads is up to the tool, including which AI company it sends it to." (screen 01).', 760)
  }) },
  { file: '06-portal-code.svg', svg: page(`web 06: the community's member portal shows the sign-in code (${PLAN} §6.1, frame F1)`, 'localhost:<port>/portal/sign-in', '<community> member portal', (w) => {
    let y = w.text('Sign in with Keyring', 120, 160, { size: 28, bold: true })
    y = w.text('Scan this code with Keyring, then type the number below on your phone.', 120, y + 6, { size: 17, width: 760 })
    w.qr(120, y + 10)
    w.text('42', 340, y + 60, { size: 56, bold: true })
    w.text('Back to Demo assistant after you approve.', 120, y + 200, { size: 15, color: WMUTE })
    w.note('US-20. The VTC\'s member portal, not Keyring and not the page, is the relying party (§3.8); its words are the portal\'s own. "42" stands for the two-digit number F3 asks for (screen 67).', 760)
  }) },
  { file: '07-signed-in-member.svg', svg: page(`web 07: the demo chat with the member the community reports (${PLAN} §6.1, frame F5)`, DURL, DEMO, (w) => {
    chat(w, [['bot', 'Welcome back, <member>. <the assistant asks what she is working on>']], { signedIn: true })
    w.note('Proposal 7: sign-in is optional; the chat runs the same without it (web 09) while VTI-Q67 is open. Step 7.6, US-20: the page shows the member the VTC reports. Keyring sent this page nothing.', 760)
  }) },
  { file: '08-action-refused-at-use.svg', svg: page(`web 08: an approved action revoked before use, refused at its use (${PLAN} §6.1, frames B1s to D3)`, DURL, DEMO, (w) => {
    let y = w.text('Submit the form to <recipient>', 120, 160, { size: 28, bold: true })
    w.box(120, y + 8, 900, 110, '#F04438', '#FEF3F2')
    w.text('Not sent. Your VTA refused: the approval was revoked before this page used it.', 144, y + 26, { size: 18, bold: true, color: '#B42318', width: 840 })
    w.text('VTA answer: invalid-token. Nothing was read and nothing was sent.', 144, y + 74, { size: 15, color: WMUTE, width: 840 })
    w.note('Step 7.4, US-12: the lab connect journey\'s action leg revokes one approved action before use and records the refusal. Activity shows the approval and the revoke with no read (screen 64).', 760)
  }) },
  { file: '09-chat-start.svg', svg: page(`web 09: the demo chat before any connect, sign-in optional (${PLAN} §6.1, before frame A1)`, DURL, DEMO, (w) => {
    chat(w, [HELLO, ASK])
    w.note('Proposals 1, 2 and 7: a small chat that works before she connects or signs in. Nothing is asked of her VTA until the assistant needs her context (web 01). Draft words.', 760)
  }) },
  { file: '10-chat-answered.svg', svg: page(`web 10: the demo chat answers from what it read (${PLAN} §6.1, frame A4)`, DURL, DEMO, (w) => {
    chat(w, [HELLO, ASK, NEEDS, ['bot', '<the assistant\'s answer, from what it read>'], ['card', (ww, y) => ww.text('Read from your VTA: <categories>, until <time>', 120, y, { size: 14, color: WMUTE }) - 10]])
    w.note('After she approves (screen 03): the page reads under the grant and answers in the thread. Draft words.', 760)
  }) },
  { file: '11-chat-declined.svg', svg: page(`web 11: the demo chat after she declines (${PLAN} §6.1, after screen 04)`, DURL, DEMO, (w) => {
    chat(w, [HELLO, ASK, NEEDS, ['card', notice('You declined. Nothing was shared.', WLINE, '#F7F7F8', WINK)], ['bot', '<the assistant carries on without her context>']])
    w.note('Proposal 2: the chat\'s own declined state, after "Decline" (screen 04). Draft words.', 760)
  }) },
  { file: '12-chat-expired.svg', svg: page(`web 12: the demo chat after the request expires (${PLAN} §6.1, after screen 05)`, DURL, DEMO, (w) => {
    chat(w, [HELLO, ASK, NEEDS, ['card', notice('The request expired. Nothing was shared.', WLINE, '#F7F7F8', WINK)], ['card', (ww, y) => { ww.button('Ask again', 120, y); return y + 36 }]])
    w.note('Proposal 2: the chat\'s own expired state (screen 05). "Ask again" shows a new code. Draft words.', 760)
  }) },
  { file: '13-chat-revoked.svg', svg: page(`web 13: the demo chat after she revokes (${PLAN} §6.1, frame D3)`, DURL, DEMO, (w) => {
    chat(w, [ASK, ['bot', '<the assistant\'s answer, from what it read>'], ['card', notice('Access ended. Revocation notice received at <time>. This site says it deleted what it read.', '#C7D4FB', '#F0F4FF', '#1E3A8A')], ['me', '<her next message>'], ['card', notice('Your VTA refused this request: access was revoked.', '#F04438', '#FEF3F2', '#B42318')]])
    w.note('Proposal 2: the chat\'s revoked state (step 7.5). The page logs the notice; Keyring cannot confirm what the site deleted, so the page says only what it says it did. Draft words.', 760)
  }) },
  { file: '14-research-assistant.svg', svg: page(`web 14: the second tool as a different app (parent plan §5, step 7.13)`, 'localhost:<port>/research', 'Research assistant', (w) => {
    w.parts.push(`<rect x="0" y="117" width="340" height="${WH - 117}" fill="#ECF6F2"/>`)
    let y = w.text('Sources', 40, 140, { size: 15, bold: true, color: '#0E7C66' })
    for (const s of ['<source>', '<source>', '<source>']) y = w.text(`• ${s}`, 40, y + 4, { size: 15 })
    y = w.text('Ask a research question', 400, 140, { size: 26, bold: true })
    y = w.text('<her question>', 400, y + 8, { size: 17, color: WMUTE })
    w.box(400, y + 10, 900, 150, '#0E7C66', '#FFFFFF')
    w.text('<the findings, with what it read from her VTA>', 420, y + 30, { size: 16, color: WMUTE })
    w.note('Proposal 8 (low priority): the second tool is our own page with a different job and look, reading the same notes under its own grant. Revoking the writing assistant leaves this one reading (US-9, US-21). Draft words.', 760)
  }) },
]

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const f of writeMockups(OUT, MOCKUPS)) console.log(f)
  fs.mkdirSync(EXTRA_OUT, { recursive: true })
  for (const f of writeMockups(EXTRA_OUT, EXTRA)) console.log(f)
  fs.mkdirSync(WEB_OUT, { recursive: true })
  for (const w of WEB) {
    if (/<style|<script|foreignObject|href/.test(w.svg)) throw new Error(`${w.file}: outside the SVG 1.1 presentation subset`)
    fs.writeFileSync(path.join(WEB_OUT, w.file), w.svg)
    console.log(path.join(WEB_OUT, w.file))
  }
}
