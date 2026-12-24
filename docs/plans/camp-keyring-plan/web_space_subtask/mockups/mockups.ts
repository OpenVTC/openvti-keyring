// The mockups for web_space_subtask.md, drawn with scripts/plans/mockup-kit. Every visible string is copied
// from the plan's section 6 copy (6.2 to 6.8); text in angle brackets is the plan's own field marker, shown as the
// plan writes it. The files are numbered in the order of the flow walkthroughs (section 6.1). Screens 22 to 49 draw
// the other frames of section 6.1 the stories need, flow by flow; 48 and 49 are not in this plan. Frames this plan
// shares with agent_access_subtask (the "Your agent" home, Requests, Who can read it and Activity loading or not
// loaded) are drawn once, there. ../web/NN-<slug>.svg is the browser page of frame F3x: a plain web frame, 1440x900,
// in the SVG 1.1 presentation subset, written by this file too. Regenerate after any change here, to section 6's
// copy, or to the theme tokens:
//   node --experimental-strip-types docs/plans/camp-keyring-plan/web_space_subtask/mockups/mockups.ts
//   node --experimental-strip-types scripts/plans/mockup-kit/kit.ts sheet docs/plans/camp-keyring-plan/web_space_subtask/mockups
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { CONTENT_W, CONTENT_X, esc, HEADER_BOTTOM, TAB_TOP, type Mockup, writeMockups } from '../../../../../scripts/plans/mockup-kit/kit.ts'
import { tok } from '../../../../../scripts/plans/mockup-kit/tokens.ts'

const PLAN = 'web_space_subtask'
const TOP = HEADER_BOTTOM + 24
const BOTTOM = TAB_TOP - 64
const TAB_NOTE = 'In the My Agent tab (MyAgentStack.tsx); the tab reads "AI agents" when agent connect is on (§6).'
const NO_PRIMARY = 'a list with no main action; a row opens its details, whose action is "Revoke" (§6.3).'
const EXPORT_NOTE = 'Built in step 7.7; not built yet (§7.7).'
const UNSCHEDULED_NOTE = 'Not in this plan: unscheduled (step 7.6, in the plan\'s Appendix).'

type S = Parameters<Mockup['draw']>[0]

const contextSection = (s: S, y: number): number => {
  y = s.label('Your context', y)
  return s.layerRow('<client>', y, { muted: 'Reads <categories> until <time>' })
}

const copyPicker = (s: S): number => {
  s.header('Choose a group room')
  s.tabBar('myAgent')
  const y = s.layerRow('<room>', TOP)
  return s.layerRow('<room>', y)
}

export const MOCKUPS: Mockup[] = [
  {
    file: '01-approve-folder-grant.svg',
    title: `Approve a request: web space (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = s.layerRow('Who is asking', TOP, { muted: '<grantee>' })
      y = s.layerRow('What for', y, { muted: '<purpose>' })
      y = s.layerRow('What it can open', y, { muted: '<folder>' })
      y = s.layerRow('What it can do', y, { muted: 'Read' })
      y = s.layerRow('For how long', y, { muted: 'For <n> hours' })
      y = s.body('Answer by <time>', y + 8)
      s.body('Your VTA gives this access and can end it. Your web space host checks with your VTA every time.', y + 8)
      const b = s.primaryButton('Approve', BOTTOM - 56)
      s.secondaryButton('Decline', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, 'The approve screen of agent_access_subtask, with web space rows. "What it can do" is "Read" or "Read and change"; "For how long" is "For <n> hours" or "For <n> days".', 'Approve asks for the phone lock first.', '"What for" is the purpose text of the request; the VTA records it with the approval (§3.4). "Answer by <time>" is the request\'s own expiry. The request waits under "Requests" (agent_access_subtask screen 40) and opens nothing by itself.'],
  },
  {
    file: '02-who-can-read-it.svg',
    title: `Who can read it: both grant types (${PLAN} §6.3)`,
    draw: (s) => {
      s.header('Who can read it')
      s.tabBar('myAgent')
      let y = contextSection(s, TOP)
      y = s.label('Your web space', y + 12)
      y = s.layerRow('<grantee>', y, { muted: 'Opens <folder> until <time>' })
      y = s.layerRow('<sub-agent>, through <grantee>', y, { muted: 'Opens <folder> until <time>' })
      s.layerRow('<grantee>', y, { muted: 'Revoke incomplete' })
    },
    omits: { primary: NO_PRIMARY },
    notes: [TAB_NOTE, 'The sub-agent row is indented under its parent in the app; the kit draws it flush (§6.3).', 'The last row shows a row state in place of its line; the other state is "Revoking…". A grant whose act has write reads "Opens and changes <folder> until <time>" (screen 29).', 'Section labels in the muted label style are a mockup choice.'],
  },
  {
    file: '03-who-can-read-it-empty.svg',
    title: `Who can read it: empty (${PLAN} §6.3)`,
    draw: (s) => {
      s.header('Who can read it')
      s.tabBar('myAgent')
      let y = s.label('Your context', TOP)
      y = s.body('No tool can read your context.', y + 4)
      y = s.label('Your web space', y + 12)
      s.body('No one can open your web space.', y + 4)
    },
    omits: { primary: NO_PRIMARY },
    notes: [TAB_NOTE, 'The context line is the delegated-access plan\'s string (its §6.3). Each section is empty on its own; both are shown empty here.'],
  },
  {
    file: '04-grant-details.svg',
    title: `A web space grant's details (${PLAN} §6.4)`,
    draw: (s) => {
      s.header(undefined, { placeholder: '<grantee>' })
      s.tabBar('myAgent')
      let y = s.layerRow('What it can open', TOP, { muted: '<folder>' })
      y = s.layerRow('What it can do', y, { muted: 'Read and change' })
      y = s.layerRow('Until', y, { muted: '<time>' })
      s.layerRow('Passed on to', y, { muted: '<sub-agent>' })
      s.primaryButton('Revoke', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Titled with the grantee name. "Passed on to" lists each sub-agent, or is absent when there is none (§6.4).', '"Revoke" is the app\'s critical (destructive) button, ButtonType.Critical (§6.4); the kit has no critical style, so it is drawn in the primary tier here. It opens the web space revoke sheet (screen 31), which reads "Revoking…" until the sweep is confirmed (screen 32), or "Already revoked" when the other linked phone revoked it first (step 7.9).'],
  },
  {
    file: '05-host-unreachable.svg',
    title: `Who can read it: host not answering (${PLAN} §6.5)`,
    draw: (s) => {
      s.header('Who can read it')
      s.tabBar('myAgent')
      let y = contextSection(s, TOP)
      y = s.label('Your web space', y + 12)
      y = s.errorNotice('Your web space host is not answering.', y + 4, 'No one can open your files until it is back. Your VTA still decides who may.')
      s.layerRow('<grantee>', y + 8, { muted: 'Opens <folder> until <time>' })
      s.primaryButton('Try again', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'The rows stay below the error. "Try again" re-reads the host status from the VTA (§3.4).', '"Try again" in the primary tier is a mockup choice.'],
  },
  {
    file: '06-your-web-space.svg',
    title: `Your web space (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Your web space')
      s.tabBar('myAgent')
      let y = s.layerRow('Host', TOP, { muted: '<host URL>' })
      y = s.label('Files', y + 12)
      y = s.layerRow('<folder>/', y)
      y = s.layerRow('<file>', y)
      y = s.tertiaryButton('Export', y + 16)
      s.tertiaryButton('Import', y + 8)
    },
    omits: { primary: 'a screen with two equal, rarely used actions, drawn as tertiary buttons (§6.6). A file row\'s "Copy to a group room" is not in this plan (§6.7).' },
    notes: [TAB_NOTE, EXPORT_NOTE, 'Names only, as the VTA reads them from the host; a folder opens to its names (§6.6, screen 40). Empty: "Your web space is empty.", with no "Export" (screen 39).'],
  },
  {
    file: '07-export.svg',
    title: `Export your web space (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Export your web space')
      s.tabBar('myAgent')
      s.body('Your VTA asks your host for a copy of every file. You get a link that works once, for one hour.', TOP)
      s.primaryButton('Export', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, EXPORT_NOTE, 'While the VTA works, the action is replaced by "Your VTA is making your export…" and the existing spinner.'],
  },
  {
    file: '08-export-ready.svg',
    title: `Export your web space: ready (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Export your web space')
      s.tabBar('myAgent')
      s.heading('Your export is ready.', TOP)
      const b = s.primaryButton('Open link', BOTTOM - 56)
      s.secondaryButton('Copy link', b + 12)
    },
    omits: {},
    notes: [TAB_NOTE, EXPORT_NOTE, 'The link is on the VTA, never on the host (§3.7). Opened after an hour or a second time, the VTA answers "This link was already used or has expired. Export again." (web page 01).', '"Copy link" puts the link on the clipboard without using it, then reads "Link copied. It works once, for one hour." under the heading (frame F3c, screen 42). No "Share": a share target may fetch the link for a preview and use it up (§3.7).'],
  },
  {
    file: '09-export-error.svg',
    title: `Export your web space: error (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Export your web space')
      s.tabBar('myAgent')
      s.errorNotice('Your host could not make the export. Nothing was shared.', TOP)
      s.primaryButton('Export', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, EXPORT_NOTE, '"Export" starts again.'],
  },
  {
    file: '10-import.svg',
    title: `Import a web space (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Import a web space')
      s.tabBar('myAgent')
      const y = s.body('Your VTA copies an export into an empty space at the host you name. Grants are not copied.', TOP)
      const h = s.layerRow('Export address', y + 8, { muted: '<export URL>' })
      s.layerRow('Host address', h, { muted: '<host URL>' })
      s.primaryButton('Import', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, EXPORT_NOTE, 'Done: "Your files are in the new space. Your old space and its grants are unchanged." (screen 44). Errors: "That space is not empty. Choose an empty one.", "The new host refused the import. Nothing was changed." and "The export could not be checked. Nothing was changed." (§6.6). It has an "Export address" field.'],
  },
  {
    file: '11-room-picker.svg',
    title: `Choose a group room (${PLAN} §6.7)`,
    draw: (s) => {
      copyPicker(s)
    },
    omits: { primary: 'a picker: tapping a room opens the confirm sheet (§6.7).' },
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Lists only rooms the person can write to whose host is a community VTC (§3.8).'],
  },
  {
    file: '12-room-picker-empty.svg',
    title: `Choose a group room: empty (${PLAN} §6.7)`,
    draw: (s) => {
      s.header('Choose a group room')
      s.tabBar('myAgent')
      s.body('You are not a member of a group room you can write to.', TOP)
    },
    omits: { primary: 'a picker with nothing to pick; back returns to the file (§6.7).' },
    notes: [TAB_NOTE, UNSCHEDULED_NOTE],
  },
  {
    file: '13-copy-confirm.svg',
    title: `Copy to a group room: confirm (${PLAN} §6.7)`,
    draw: (s) => {
      copyPicker(s)
      s.bottomSheet((q, y) => {
        y = q.body('A copy goes to <room>. Members of the group can read it. The file stays in your web space.', y)
        y = q.primaryButton('Copy to room', y + 16)
        return q.secondaryButton('Cancel', y + 12)
      })
    },
    omits: {},
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'This copy assumes the recommended answer to the open decision (copy, not reference; §5). While copying, the action reads "Copying…".'],
  },
  {
    file: '14-copy-done.svg',
    title: `Copy to a group room: done (${PLAN} §6.7)`,
    draw: (s) => {
      copyPicker(s)
      s.bottomSheet((q, y) => {
        y = q.body('Copied to <room>.', y)
        return q.primaryButton('Done', y + 16)
      })
    },
    omits: {},
    notes: [TAB_NOTE, UNSCHEDULED_NOTE],
  },
  {
    file: '15-copy-error.svg',
    title: `Copy to a group room: error (${PLAN} §6.7)`,
    draw: (s) => {
      copyPicker(s)
      s.bottomSheet((q, y) => {
        y = q.errorNotice('The room did not take the copy. Nothing was posted.', y)
        y = q.primaryButton('Try again', y + 16)
        return q.secondaryButton('Cancel', y + 12)
      })
    },
    omits: {},
    notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'Shown too when membership or write access ended since the picker was opened.'],
  },
  {
    file: '16-activity-web-space.svg',
    title: `Activity with web space events (${PLAN} §6.8)`,
    draw: (s) => {
      s.header('Activity')
      s.tabBar('myAgent')
      let y = s.label('Log checked: unchanged', TOP)
      y = s.layerRow('You let <grantee> open <folder>', y + 8, { muted: 'For: <purpose>' })
      y = s.layerRow('<sub-agent>, through <grantee>, can open <folder>', y)
      y = s.layerRow('You revoked <grantee>', y)
      y = s.layerRow('<client> read <category>', y, { muted: 'For: <purpose>' })
      s.body('File opens are not listed.', y + 8)
    },
    omits: { primary: 'a list with no main action (the delegated-access plan, §6.6).' },
    notes: [TAB_NOTE, 'The Activity view of agent_access_subtask, with this plan\'s rows beside its context rows (§6.8). Each row also shows its time.', 'The sub-agent row sits under its parent in the app; the kit draws it flush. No path below the granted folder and no file content is shown.'],
  },
  {
    file: '17-approve-revoked-earlier.svg',
    title: `Approve a request: a grantee revoked earlier (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = s.layerRow('Who is asking', TOP, { muted: '<grantee>' })
      y = s.layerRow('What for', y, { muted: '<purpose>' })
      y = s.layerRow('What it can open', y, { muted: '<folder>' })
      s.errorNotice('You revoked <grantee> earlier, so your VTA will not give it access again.', y + 8, 'Nothing was shared.')
      s.primaryButton('Done', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Shown when the VTA marks the request subjectRevoked, or answers an approve with it (§3.3, "Revocation records"). No "Approve" and no phone lock; "Done" clears the request.', 'Keyring does not lift the block (§5 item 9).'],
  },
  {
    file: '18-import-unsigned.svg',
    title: `Import a web space: unsigned export (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Import a web space')
      s.tabBar('myAgent')
      s.body('Your VTA copies an export into an empty space at the host you name. Grants are not copied.', TOP)
      s.bottomSheet((q, y) => {
        y = q.errorNotice('This export was not made by your VTA, so it cannot be checked.', y, 'Import it only if you know where it came from.')
        y = q.primaryButton("Don't import", y + 16)
        return q.secondaryButton('Import anyway', y + 12)
      })
    },
    omits: {},
    notes: [TAB_NOTE, EXPORT_NOTE, 'The safe answer, "Don\'t import", is the primary action and "Import anyway" the secondary. Nothing is written until "Import anyway" (§3.7). A signature that is present but wrong is the error "The export could not be checked. Nothing was changed.", never this sheet.'],
  },
  {
    file: '19-approve-not-confirmed.svg',
    title: `Approve a request: answer not confirmed (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = s.layerRow('Who is asking', TOP, { muted: '<grantee>' })
      y = s.layerRow('What for', y, { muted: '<purpose>' })
      y = s.layerRow('What it can open', y, { muted: '<folder>' })
      y = s.layerRow('What it can do', y, { muted: 'Read' })
      y = s.layerRow('For how long', y, { muted: 'For <n> hours' })
      s.errorNotice("We couldn't confirm your answer.", y + 8, 'Tap "Check again" to see whether your VTA has it.')
      s.primaryButton('Check again', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Frame A1e. Shown after 30 seconds with no confirmation from the VTA: the approval may have landed with only the confirmation lost, so nothing is sent again (§3.4).', '"Check again" reads the request\'s state from the VTA first (frame A1k, screen 23) and then shows the approve screen, "Approved.", "Declined.", "This request has expired." or "Answered on your other phone." to match. The same copy as the delegated-access plan\'s not-confirmed state.'],
  },
  {
    file: '20-import-link-used.svg',
    title: `Import a web space: link used or expired (${PLAN} §6.6)`,
    draw: (s) => {
      s.header('Import a web space')
      s.tabBar('myAgent')
      s.errorNotice('This link was already used or has expired. Export again.', TOP)
      s.primaryButton('Export again', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, EXPORT_NOTE, 'Frame F5x. The export address was one of the VTA\'s own export links, already fetched once or older than an hour (§3.7). Nothing was written. "Export again" opens "Export your web space".'],
  },
  {
    file: '21-answered-on-other-phone.svg',
    title: `Approve a request: answered on the other phone (${PLAN} §6.2)`,
    draw: (s) => {
      s.header('Approve a request')
      s.tabBar('myAgent')
      let y = s.layerRow('Who is asking', TOP, { muted: '<grantee>' })
      y = s.layerRow('What it can open', y, { muted: '<folder>' })
      y = s.heading('Answered on your other phone.', y + 16)
      s.body('Nothing more to do here.', y + 4)
      s.primaryButton('Done', BOTTOM)
    },
    omits: {},
    notes: [TAB_NOTE, 'Frame A1o, step 7.9. The request was answered on the person\'s other linked phone: the VTA lists it as no longer pending, answered by another device\'s DID (§3.4). "Done" sends nothing; the other phone\'s answer stands.', 'No "Approve" or "Decline". The same copy as the delegated-access plan\'s frame A3o.'],
  },
]

// ---------------------------------------------------------------- screens 22 to 49: the other frames of §6.1, flow by flow
const OUT = path.dirname(fileURLToPath(import.meta.url))
const WEB_OUT = path.join(OUT, '..', 'web')
const MUTED = tok('color.mediumGrey') as string
const INK = tok('button.primary.fill') as string

/** The existing spinner, drawn as a ring with a coloured arc centred on (cx, cy). */
const spinner = (s: S, cx: number, cy: number, r = 10, color = tok('color.primary') as string, track = tok('color.lightGrey') as string, trackOpacity = 1): void => {
  s.parts.push(
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${track}" stroke-opacity="${trackOpacity}" stroke-width="3"/>`,
    `<path d="M${cx} ${cy - r} a${r} ${r} 0 0 1 ${r} ${r}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`,
  )
}
const approveRows = (s: S, y: number): number => {
  y = s.layerRow('Who is asking', y, { muted: '<grantee>' })
  y = s.layerRow('What for', y, { muted: '<purpose>' })
  y = s.layerRow('What it can open', y, { muted: '<folder>' })
  y = s.layerRow('What it can do', y, { muted: 'Read' })
  return s.layerRow('For how long', y, { muted: 'For <n> hours' })
}
const whoHeader = (s: S): void => {
  s.header('Who can read it')
  s.tabBar('myAgent')
}
const details = (s: S, o: { sub?: boolean; activity?: boolean; act?: string } = {}): number => {
  s.header(undefined, { placeholder: '<grantee>' })
  s.tabBar('myAgent')
  let y = s.layerRow('What it can open', TOP, { muted: '<folder>' })
  y = s.layerRow('What it can do', y, { muted: o.act ?? 'Read and change' })
  y = s.layerRow('Until', y, { muted: '<time>' })
  if (o.sub !== false) y = s.layerRow('Passed on to', y, { muted: '<sub-agent>' })
  if (o.activity) y = s.layerRow('Activity', y)
  return y
}
const importForm = (s: S, y: number): number => {
  y = s.body('Your VTA copies an export into an empty space at the host you name. Grants are not copied.', y)
  y = s.layerRow('Export address', y + 8, { muted: '<export URL>' })
  return s.layerRow('Host address', y, { muted: '<host URL>' })
}
const tick = (s: S, cy: number): void => {
  const cx = CONTENT_X + CONTENT_W / 2
  s.parts.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="none" stroke="${INK}" stroke-width="3"/>`,
    `<path d="M${cx - 10} ${cy} l7 7 l13 -14" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`)
}
const STAND_IN = '"<second grantee>" is a stand-in marker that tells the rows apart.'

/** One of screens 22 to 49: `frame` is the §6.1 frame it draws; `appendix` marks work the plan does not schedule. */
interface Frame { n: number; slug: string; frame: string; what: string; draw: (s: S) => void; notes: string[]; omits?: Mockup['omits']; appendix?: true }
const FRAMES: Frame[] = [
  // ---- Flow A: approve
  { n: 22, slug: 'approve-sending', frame: 'A1w', what: 'Approve a request: sending', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    const y = approveRows(s, TOP)
    const z = s.body('Sending your answer to your VTA…', y + 8)
    spinner(s, CONTENT_X + CONTENT_W - 12, z - 14)
  }, omits: { primary: '"Approve" and "Decline" are disabled while the answer is on its way; the kit has no disabled button, so they are left out.' }, notes: [TAB_NOTE, 'The sending state of agent_access_subtask (its screen 02) with screen 01\'s web space rows. Waits up to 30 seconds, then A2 (screen 24), A1e (screen 19), A1r (screen 17) or A1o (screen 21).'] },
  { n: 23, slug: 'approve-checking', frame: 'A1k', what: 'Approve a request: checking', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    const y = approveRows(s, TOP)
    s.errorNotice("We couldn't confirm your answer.", y + 8, 'Tap "Check again" to see whether your VTA has it.')
    s.primaryButton('Checking…', BOTTOM)
    spinner(s, CONTENT_X + 40, BOTTOM + 26, 9, '#FFFFFF', '#FFFFFF', 0.35)
  }, notes: [TAB_NOTE, '"Check again" reads "Checking…" and is disabled while Keyring reads pws/requests/get (drawn enabled: the kit has no disabled style). Nothing is sent before the answer; then screen 01, 24, 17 or 21, agent_access_subtask screens 04 and 05, or screen 19 again.'] },
  { n: 24, slug: 'approve-approved', frame: 'A2', what: 'Approve a request: approved, read or read and change', draw: (s) => {
    s.header('Approve a request'); s.tabBar('myAgent')
    let y = s.heading('Approved.', TOP)
    y = s.body('<grantee> can open <folder> until <time>.', y + 8)
    y = s.alternatives(y + 16)
    y = s.heading('Approved.', y + 16)
    s.body('<grantee> can open <folder> and change it until <time>.', y + 8)
    s.primaryButton('Done', BOTTOM)
  }, notes: [TAB_NOTE, 'Two alternatives on one screen, split by the dashed rule: a read grant above, a grant whose act has write below (§6.2).', 'Shown only once the VTA confirms. "Done" goes to Who can read it (B1).'] },
  // ---- Flow B: who can read it
  { n: 25, slug: 'no-web-space', frame: 'B1z', what: 'Who can read it: no web space yet', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    s.body('You have no web space yet.', y + 4)
  }, omits: { primary: NO_PRIMARY }, notes: [TAB_NOTE, 'pws/host/status answers none. The line replaces the web space section\'s rows and empty line; no host error is shown (§6.3).'] },
  { n: 26, slug: 'two-grantees', frame: 'B1', what: 'Who can read it: two grantees on one folder', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    y = s.layerRow('<grantee>', y, { muted: 'Opens <folder> until <time>' })
    s.layerRow('<second grantee>', y, { muted: 'Opens <folder> until <time>' })
  }, omits: { primary: NO_PRIMARY }, notes: [TAB_NOTE, 'US-13: two grantees on the same folder are two rows, one each (§6.3).', STAND_IN] },
  { n: 27, slug: 'after-revoking-one', frame: 'B1', what: 'Who can read it: one of two grantees revoked', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    s.layerRow('<second grantee>', y, { muted: 'Opens <folder> until <time>' })
  }, omits: { primary: NO_PRIMARY }, notes: [TAB_NOTE, 'After revoking <grantee> (D3), the other\'s row stays (US-13). The same list shows on the other linked phone after a refresh when the grant was revoked there (US-28, D0s).', STAND_IN] },
  { n: 28, slug: 'grant-not-shown', frame: 'B1u', what: 'Who can read it: a grant of an unknown type', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    y = s.layerRow('<grantee>', y, { muted: 'Opens <folder> until <time>' })
    s.body('One grant is not shown. Update Keyring to see it.', y + 12, MUTED)
  }, omits: { primary: NO_PRIMARY }, notes: [TAB_NOTE, 'A grant of a type this Keyring does not know is skipped and logged without its contents, and one line at the end of the list says so; for more than one it begins "<n> grants are not shown."'] },
  { n: 29, slug: 'write-row', frame: 'B1', what: 'Who can read it: a read-and-change grant', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    y = s.layerRow('<grantee>', y, { muted: 'Opens <folder> until <time>' })
    s.layerRow('<grantee>', y, { muted: 'Opens and changes <folder> until <time>' })
  }, omits: { primary: NO_PRIMARY }, notes: [TAB_NOTE, 'A grant whose act has write reads "Opens and changes <folder> until <time>", matching its approved line; a read grant keeps "Opens <folder> until <time>".'] },
  // ---- Flows C and D: details and revoke
  { n: 30, slug: 'details-no-sub-agent', frame: 'C3', what: 'A web space grant\'s details: read, no sub-agent, with Activity', draw: (s) => {
    details(s, { sub: false, activity: true, act: 'Read' })
    s.primaryButton('Revoke', BOTTOM)
  }, notes: [TAB_NOTE, '"Passed on to" is absent when there is no sub-agent (C3). The "Activity" row opens Activity filtered to this grant (§6.4).', '"Revoke" is the critical button style in the app; the kit draws it as primary. It opens screen 31.'] },
  { n: 31, slug: 'revoke-sheet', frame: 'D1', what: 'The revoke sheet for a web space grant', draw: (s) => {
    details(s)
    s.bottomSheet((q, y) => {
      y = q.heading('Revoke "<grantee>"?', y)
      y = q.body('Its next request will be refused. Work it already started is not guaranteed to stop.', y + 8)
      return q.primaryButton('Revoke', y + 16)
    })
  }, notes: [TAB_NOTE, 'A web space grant sends no revocation notice (§1.5), so its sheet carries the done outcome\'s two lines and none of the context sheet\'s notice line (agent_access_subtask screen 54). The walk\'s step 8 uses this sheet.'] },
  { n: 32, slug: 'revoking', frame: 'D2w', what: 'The revoke sheet: revoking', draw: (s) => {
    details(s)
    s.bottomSheet((q, y) => {
      const z = q.body('Revoking…', y)
      spinner(q, CONTENT_X + CONTENT_W - 12, z - 14)
      return z + 40
    })
  }, omits: { primary: '"Revoke" is disabled while revoking; the kit has no disabled button, so it is left out.' }, notes: [TAB_NOTE, 'Sends pws/capabilities/revoke once and stays "Revoking…" until the re-list shows no capability in the revoked lineage (§3.4 step 4). The row in Who can read it reads "Revoking…" too (screen 33).'] },
  { n: 33, slug: 'row-revoking', frame: 'D2e', what: 'Who can read it: a row revoking', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    y = s.layerRow('<grantee>', y, { muted: 'Revoking…' })
    s.layerRow('<second grantee>', y, { muted: 'Opens <folder> until <time>' })
  }, omits: { primary: NO_PRIMARY }, notes: [TAB_NOTE, 'Frames D2w and D2e: the row state "Revoking…" stays while offline; the revoke is retried at app start, on opening the list and on "Try again" (§3.4 step 4, US-10).', STAND_IN] },
  { n: 34, slug: 'vta-not-reached', frame: 'D2e', what: 'The revoke sheet: the VTA not reached', draw: (s) => {
    details(s)
    s.bottomSheet((q, y) => {
      y = q.body('We couldn\'t reach your VTA, so "<grantee>" can still open <folder>.', y)
      y = q.primaryButton('Try again', y + 18) + 12
      return q.secondaryButton('Close', y)
    })
  }, notes: [TAB_NOTE, 'The access plan\'s D2e (its screen 56) with words true for a folder grant, and the same two buttons. "Close" leaves the row "Revoking…" (screen 33), retried at app start and on opening the list.'] },
  { n: 35, slug: 'revoked', frame: 'D3', what: 'Revoke: done, without the told line', draw: (s) => {
    details(s)
    s.bottomSheet((q, y) => {
      y = q.body('Revoked. Its next request will be refused.', y)
      y = q.body('Work it already started is not guaranteed to stop.', y + 8)
      return q.primaryButton('Done', y + 16)
    })
  }, notes: [TAB_NOTE, 'The delegated-access outcome (its screen 09) without the told or not-told line, because a web space capability has no revocation notice (§6.1, Flow D).', 'Shown only once the re-list confirms the sweep.'] },
  { n: 36, slug: 'revoked-within-a-minute', frame: 'D3m', what: 'Revoke: done, host without the per-request check', draw: (s) => {
    details(s)
    s.bottomSheet((q, y) => {
      y = q.body('Revoked. Its next request will be refused within a minute.', y)
      y = q.body('Work it already started is not guaranteed to stop.', y + 8)
      return q.primaryButton('Done', y + 16)
    })
  }, notes: [TAB_NOTE, 'US-19: §3.6\'s fallback, a host with no per-request check; the host-reported check mode picks this first line.'] },
  { n: 37, slug: 'revoke-incomplete', frame: 'D4', what: 'Revoke incomplete: a sub-agent remains', draw: (s) => {
    details(s)
    s.bottomSheet((q, y) => {
      y = q.heading('Revoke incomplete', y)
      y = q.body('These still have access:', y + 8)
      y = q.layerRow('<sub-agent>, through <grantee>', y + 4)
      y = q.body('Work it already started is not guaranteed to stop.', y + 8)
      y = q.primaryButton('Try again', y + 16)
      return q.secondaryButton('Close', y + 12)
    })
  }, notes: [TAB_NOTE, 'US-15: one row per remaining grantee, named as its row reads; here a sub-agent. "Try again" and "Close" as agent_access_subtask screen 10; "Close" leaves the row "Revoke incomplete".'] },
  // ---- Flow E: host not answering
  { n: 38, slug: 'host-retrying', frame: 'E1w', what: 'Who can read it: host not answering, reading again', draw: (s) => {
    whoHeader(s)
    let y = contextSection(s, TOP)
    y = s.label('Your web space', y + 12)
    y = s.errorNotice('Your web space host is not answering.', y + 4, 'No one can open your files until it is back. Your VTA still decides who may.')
    s.layerRow('<grantee>', y + 8, { muted: 'Opens <folder> until <time>' })
    s.primaryButton('Try again', BOTTOM)
    spinner(s, CONTENT_X + 40, BOTTOM + 26, 9, '#FFFFFF', '#FFFFFF', 0.35)
  }, notes: [TAB_NOTE, 'The existing spinner on "Try again" while pws/host/status is read again; then B1, or E1 (screen 05) if still down.'] },
  // ---- Flow F: your web space, export and import
  { n: 39, slug: 'empty-space', frame: 'F1n', what: 'Your web space: empty', draw: (s) => {
    s.header('Your web space'); s.tabBar('myAgent')
    let y = s.layerRow('Host', TOP, { muted: '<host URL>' })
    y = s.label('Files', y + 12)
    y = s.body('Your web space is empty.', y + 4)
    s.tertiaryButton('Import', y + 16)
  }, omits: { primary: 'as screen 6: rarely used actions, drawn as tertiary buttons.' }, notes: [TAB_NOTE, EXPORT_NOTE, 'US-23. An empty space shows no "Export" (there is nothing to export) and keeps "Import". With the First Person capabilities plan\'s step 7.3, "Add a file" sits above "Import".'] },
  { n: 40, slug: 'folder-opened', frame: 'F1', what: 'Your web space: a folder opened', draw: (s) => {
    s.header(undefined, { placeholder: '<folder>' })
    s.tabBar('myAgent')
    const y = s.layerRow('<file>', TOP)
    s.layerRow('<file>', y)
  }, omits: { primary: 'a list of names with no main action.' }, notes: [TAB_NOTE, EXPORT_NOTE, 'The folder\'s name is the title and its names are listed as "Files" lists them on screen 06; back returns to the level above.'] },
  { n: 41, slug: 'exporting', frame: 'F2w', what: 'Export your web space: working', draw: (s) => {
    s.header('Export your web space'); s.tabBar('myAgent')
    const y = s.body('Your VTA asks your host for a copy of every file. You get a link that works once, for one hour.', TOP)
    const z = s.body('Your VTA is making your export…', y + 24)
    spinner(s, CONTENT_X + CONTENT_W - 12, z - 14)
  }, omits: { primary: 'while the VTA works, the action is replaced by the line and the existing spinner (screen 07\'s note).' }, notes: [TAB_NOTE, EXPORT_NOTE, 'Then F3 (screen 08), or F2e (screen 09).'] },
  { n: 42, slug: 'link-copied', frame: 'F3c', what: 'Export your web space: link copied', draw: (s) => {
    s.header('Export your web space'); s.tabBar('myAgent')
    const y = s.heading('Your export is ready.', TOP)
    s.body('Link copied. It works once, for one hour.', y + 12)
    const b = s.primaryButton('Open link', BOTTOM - 56)
    s.secondaryButton('Copy link', b + 12)
  }, notes: [TAB_NOTE, EXPORT_NOTE, 'US-29: the link is on the clipboard, marked sensitive where the OS allows; nothing is fetched, so the link stays unused.', 'The line sits under "Your export is ready." and stays, not a passing notice, so it can be read while the person goes to paste the link.'] },
  { n: 43, slug: 'importing', frame: 'F5', what: 'Import a web space: importing', draw: (s) => {
    s.header('Import a web space'); s.tabBar('myAgent')
    importForm(s, TOP)
    s.primaryButton('Importing…', BOTTOM)
    spinner(s, CONTENT_X + 40, BOTTOM + 26, 9, '#FFFFFF', '#FFFFFF', 0.35)
  }, notes: [TAB_NOTE, EXPORT_NOTE, '"Import" reads "Importing…" (drawn enabled: the kit has no disabled style). Then F6 (screen 44), F5u (screen 18), F5x (screen 20) or F5e (screens 45 to 47).'] },
  { n: 44, slug: 'imported', frame: 'F6', what: 'Import a web space: done', draw: (s) => {
    s.header('Import a web space'); s.tabBar('myAgent')
    tick(s, TOP + 40)
    s.text('Your files are in the new space. Your old space and its grants are unchanged.', TOP + 84, { bold: true, anchor: 'middle', lineHeight: 26 })
    s.primaryButton('Done', BOTTOM)
  }, notes: [TAB_NOTE, EXPORT_NOTE, 'US-21: no grant moved, the old space is not changed or retired, and the #pws pointer still names the old host (§3.7). "Done" goes back to "Your web space", as on every other done state.'] },
  { n: 45, slug: 'not-empty', frame: 'F5e', what: 'Import a web space: the space is not empty', draw: (s) => {
    s.header('Import a web space'); s.tabBar('myAgent')
    const y = s.errorNotice('That space is not empty. Choose an empty one.', TOP)
    importForm(s, y + 16)
    s.primaryButton('Import', BOTTOM)
  }, notes: [TAB_NOTE, EXPORT_NOTE, 'Nothing written; the person changes the host address, or goes back. The error sits above the form.'] },
  { n: 46, slug: 'host-refused', frame: 'F5e', what: 'Import a web space: the new host refused', draw: (s) => {
    s.header('Import a web space'); s.tabBar('myAgent')
    const y = s.errorNotice('The new host refused the import. Nothing was changed.', TOP)
    importForm(s, y + 16)
    s.primaryButton('Import', BOTTOM)
  }, notes: [TAB_NOTE, EXPORT_NOTE, 'Nothing written. The error sits above the form.'] },
  { n: 47, slug: 'not-checked', frame: 'F5e', what: 'Import a web space: the export could not be checked', draw: (s) => {
    s.header('Import a web space'); s.tabBar('myAgent')
    const y = s.errorNotice('The export could not be checked. Nothing was changed.', TOP)
    importForm(s, y + 16)
    s.primaryButton('Import', BOTTOM)
  }, notes: [TAB_NOTE, EXPORT_NOTE, 'US-21: the signature or the digest does not match; never offered as unsigned (F5u, screen 18). The error sits above the form.'] },
  // ---- not in this plan (step 7.6, the plan's Appendix): copy to a group room
  { n: 48, appendix: true, slug: 'file-row-copy', frame: 'F1', what: 'Your web space: a file row with "Copy to a group room"', draw: (s) => {
    s.header('Your web space'); s.tabBar('myAgent')
    let y = s.layerRow('Host', TOP, { muted: '<host URL>' })
    y = s.label('Files', y + 12)
    y = s.layerRow('<folder>/', y)
    y = s.layerRow('<file>', y)
    y = s.tertiaryButton('Copy to a group room', y - 4)
    y = s.tertiaryButton('Export', y + 16)
    s.tertiaryButton('Import', y + 8)
  }, omits: { primary: 'as screen 6: rarely used actions, drawn as tertiary buttons.' }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, 'The entry of Flow G (US-24): a file row offers "Copy to a group room" (§6.6, §6.7); hidden while the rooms write phase has not shipped. Drawn as a row action under the file, as agent_access_subtask screen 28 draws "Revoke".'] },
  { n: 49, appendix: true, slug: 'copying', frame: 'G2', what: 'Copy to a group room: copying', draw: (s) => {
    copyPicker(s)
    s.bottomSheet((q, y) => {
      y = q.body('A copy goes to <room>. Members of the group can read it. The file stays in your web space.', y)
      y = q.primaryButton('Copying…', y + 16)
      spinner(q, CONTENT_X + 40, y - 26, 9, '#FFFFFF', '#FFFFFF', 0.35)
      return q.secondaryButton('Cancel', y + 12)
    })
  }, notes: [TAB_NOTE, UNSCHEDULED_NOTE, '"Copy to room" reads "Copying…" while the VTA reads the file and writes it to the room\'s VTC (drawn enabled: the kit has no disabled style).'] },
]

MOCKUPS.push(...FRAMES.map((f): Mockup => ({
  file: `${String(f.n).padStart(2, '0')}-${f.slug}.svg`,
  title: `${f.what} (${PLAN} ${f.appendix ? 'Appendix' : '§6.1'}, frame ${f.frame})`,
  draw: f.draw,
  notes: f.notes,
  omits: f.omits ?? {},
})))

// ---------------------------------------------------------------- the web page of frame F3x: plain, neutral greys
const WW = 1440, WH = 900, WINK = '#1F2328', WMUTE = '#6B7280', WLINE = '#E5E7EB'
const wtext = (s: string, x: number, y: number, size: number, o: { bold?: boolean; color?: string } = {}): string =>
  `<text x="${x}" y="${y}" font-size="${size}"${o.bold ? ' font-weight="700"' : ''} fill="${o.color ?? WINK}">${esc(s)}</text>`
const WEB: { file: string; svg: string }[] = [{
  file: '01-export-link-used-or-expired.svg',
  svg: [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WW}" height="${WH}" viewBox="0 0 ${WW} ${WH}" font-family="system-ui, sans-serif">`,
    `  <title>web 01: the browser at a used or hour-old export link (${PLAN} §6.6, frame F3x)</title>`,
    `  <desc>Plain web frame for ${PLAN}.md, in the SVG 1.1 presentation subset; the grey box at the foot is the frame's note, not part of the page.</desc>`,
    `  <rect width="${WW}" height="${WH}" fill="#F7F7F8"/>`,
    `  <rect width="${WW}" height="52" fill="#E9E9EC"/>`,
    ...[0, 1, 2].map((i) => `  <circle cx="${24 + i * 20}" cy="26" r="6" fill="#C9C9CF"/>`),
    `  <rect x="110" y="12" width="${WW - 220}" height="28" rx="14" fill="#FFFFFF"/>`,
    `  ${wtext('<export link>', 130, 31, 14, { color: WMUTE })}`,
    `  <rect x="420" y="260" width="600" height="180" rx="10" fill="#FFFFFF" stroke="${WLINE}"/>`,
    `  ${wtext('This link was already used or has expired.', 460, 330, 24, { bold: true })}`,
    `  ${wtext('Export again.', 460, 372, 20)}`,
    `  <rect x="40" y="760" width="${WW - 80}" height="64" rx="8" fill="#F3F4F6" stroke="${WLINE}"/>`,
    `  ${wtext('US-20. Served by the VTA, never the host (§3.7). The page uses the import\'s words (F5x, screen 20), which cover a used link as well as an hour-old one.', 56, 798, 14, { color: WMUTE })}`,
    '</svg>', '',
  ].join('\n'),
}]

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const f of writeMockups(OUT, MOCKUPS)) console.log(f)
  fs.mkdirSync(WEB_OUT, { recursive: true })
  for (const w of WEB) {
    if (/<style|<script|foreignObject|href/.test(w.svg)) throw new Error(`${w.file}: outside the SVG 1.1 presentation subset`)
    fs.writeFileSync(path.join(WEB_OUT, w.file), w.svg)
    console.log(path.join(WEB_OUT, w.file))
  }
}
