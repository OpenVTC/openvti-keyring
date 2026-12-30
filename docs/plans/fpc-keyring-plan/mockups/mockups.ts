// The mockups for fpc-keyring-plan.md, drawn with scripts/plans/mockup-kit: the frames of section 6.1 (Flows A, B
// and C), story by story. Words in quotes are the plan's section 6 copy, the app's existing words where a note says
// so, or the web space plan's where a note names it; text in angle brackets is a field marker, and names and note
// text are invented examples. Regenerate after any change here, to section 6's copy, or to the theme tokens:
//   node --experimental-strip-types docs/plans/fpc-keyring-plan/mockups/mockups.ts
//   node --experimental-strip-types scripts/plans/mockup-kit/kit.ts sheet docs/plans/fpc-keyring-plan/mockups
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { CONTENT_W, CONTENT_X, esc, HEADER_BOTTOM, type Mockup, type Screen, textWidth, writeMockups } from '../../../../scripts/plans/mockup-kit/kit.ts'
import { tok } from '../../../../scripts/plans/mockup-kit/tokens.ts'

const PLAN = 'fpc-keyring-plan'
const TOP = HEADER_BOTTOM + 24
const BOTTOM = 800 - 34 - 64
const RIGHT = CONTENT_X + CONTENT_W
const INK = tok('button.primary.fill') as string
const MUTED = tok('color.mediumGrey') as string
const SOFT = tok('color.lightGrey') as string
const ERROR = tok('color.error') as string
const ABOVE = 'pushed above the tabs, like the plan\'s other screens of this flow.'
const PUSHED = { tabBar: 'pushed from My Agent, as the web space plan\'s screen is.' }
const SHEET = { tabBar: 'a sheet over Your web space.' }
const FILES = ['photos-2026.zip', 'team-roster.pdf', 'notes.md']
const NOTE = 'Met at the Riverside FC fundraiser. Coaches Under-10s.'

const rule = (s: Screen, y: number): void => { s.parts.push(`<line x1="${CONTENT_X}" y1="${y}" x2="${RIGHT}" y2="${y}" stroke="${SOFT}" stroke-width="1"/>`) }
/** A destructive action: the app's critical button, drawn in the error colour. */
const destructive = (s: Screen, label: string, y: number): number => {
  s.parts.push(
    `<rect x="${CONTENT_X}" y="${y}" width="${CONTENT_W}" height="48" rx="${tok('button.primary.radius')}" fill="${ERROR}"/>`,
    `<text x="${CONTENT_X + CONTENT_W / 2}" y="${y + 30}" font-size="18" font-weight="700" fill="#FFFFFF" text-anchor="middle">${esc(label)}</text>`,
  )
  return y + 48
}
/** A search field with its magnifier; `value` is the typed text, otherwise the placeholder shows. */
const field = (s: Screen, placeholder: string, y: number, value?: string): number => {
  s.parts.push(`<rect x="${CONTENT_X}" y="${y}" width="${CONTENT_W}" height="44" rx="10" fill="${tok('color.modalBackground')}" stroke="${MUTED}" stroke-width="1.2"/>`,
    `<circle cx="${CONTENT_X + 20}" cy="${y + 20}" r="7" fill="none" stroke="${MUTED}" stroke-width="2"/><path d="M${CONTENT_X + 25} ${y + 25} l6 6" stroke="${MUTED}" stroke-width="2" stroke-linecap="round"/>`)
  s.text(value ?? placeholder, y + 11, { size: 16, x: CONTENT_X + 40, width: CONTENT_W - 60, color: value ? undefined : MUTED })
  return y + 56
}
/** The note editor's text box. */
const editor = (s: Screen, y: number, h: number, text: string): void => {
  s.parts.push(`<rect x="${CONTENT_X}" y="${y}" width="${CONTENT_W}" height="${h}" rx="10" fill="${tok('color.modalBackground')}" stroke="${MUTED}" stroke-width="1.2"/>`)
  s.text(text, y + 14, { x: CONTENT_X + 14, width: CONTENT_W - 28, lineHeight: 24 })
}
const webSpaceTop = (s: Screen, search = true): number => {
  s.header('Your web space')
  return search ? field(s, 'Search files', TOP - 8) : TOP
}
const fileRows = (s: Screen, names: string[], y: number): number => {
  for (const f of names) {
    s.text(f, y, { width: CONTENT_W - 150 })
    s.text('Replace · Delete', y + 2, { size: 14, bold: true, color: INK, x: RIGHT - 130, width: 130 })
    y += 34
    rule(s, y - 8)
  }
  return y
}
const spinner = (s: Screen, cx: number, cy: number): void => {
  s.parts.push(`<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${SOFT}" stroke-width="3"/><path d="M${cx} ${cy - 11} a11 11 0 0 1 11 11" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`)
}
const working = (s: Screen, line: string): void => {
  let y = webSpaceTop(s)
  spinner(s, CONTENT_X + 12, y + 12)
  y = s.text(line, y, { x: CONTENT_X + 34, width: CONTENT_W - 34, bold: true }) + 16
  y = s.text('Files', y, { bold: true }) + 10
  fileRows(s, FILES, y)
  s.secondaryButton('Export', BOTTOM)
}
const detailsTop = (s: Screen): number => {
  s.header('Ana Lima')
  const y = s.placeholder(TOP, [200, 140]) + 18
  return s.text('NOTES', s.placeholder(y, [220]) + 24, { size: 14, bold: true, color: MUTED }) + 8
}
const tabs = (s: Screen): void => s.tabBar('contacts')
const tick = (s: Screen, cy: number): void => {
  const cx = CONTENT_X + CONTENT_W / 2
  s.parts.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="none" stroke="${INK}" stroke-width="3"/><path d="M${cx - 10} ${cy} l7 7 l13 -14" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`)
}

/** One screen: `frame` is the §6.1 frame it draws. */
interface Frame { n: number; slug: string; frame: string; what: string; draw: (s: Screen) => void; notes: string[]; omits?: Mockup['omits'] }
const FRAMES: Frame[] = [
  // ---- Flow A: search contacts (US-1 to US-3)
  { n: 1, slug: 'search-contacts', frame: 'A1', what: 'Contacts with search', draw: (s) => {
    s.header('Contacts')
    let y = field(s, 'Search contacts', TOP - 8)
    for (const n of ['Ana Lima', 'Ben Okafor', 'Chloé Martin', 'Dev Rao', 'Eli Brown']) y = s.cardRow(n, y) + 10
    tabs(s)
  }, omits: { primary: 'a list; no main action.' }, notes: ['The field sits above the existing list. Each keystroke filters by name, ignoring case and accents. With no contacts the field is hidden (screen 09). The names are invented examples.'] },
  { n: 2, slug: 'search-no-match', frame: 'A1n', what: 'Contacts: no match', draw: (s) => {
    s.header('Contacts')
    const y = s.body('No contacts match', field(s, 'Search contacts', TOP - 8, 'zoë') + 30)
    s.tertiaryButton('Clear', y + 8)
    tabs(s)
  }, omits: { primary: '"Clear" is the only action.' }, notes: ['"Clear" empties the field and shows the full list again.'] },
  { n: 3, slug: 'contact-notes', frame: 'B1, B3', what: 'Contact details: the Notes section', draw: (s) => {
    let y = detailsTop(s)
    y = s.body(NOTE, y) + 6
    y = s.label('Only you can see this note.', y) + 10
    s.tertiaryButton('Edit', y)
    tabs(s)
  }, omits: { primary: 'a section of an existing screen.' }, notes: ['The grey bars stand for the existing sections of ContactDetails. With no note, the section shows "Add a note" instead (screen 10). The note text is an invented example.'] },
  { n: 4, slug: 'note-editor', frame: 'B2', what: 'Note editor', draw: (s) => {
    s.header('Note about Ana Lima')
    editor(s, TOP, 220, NOTE)
    s.tertiaryButton('Delete note', TOP + 232)
    const y = s.primaryButton('Save', BOTTOM - 60)
    s.secondaryButton('Cancel', y + 12)
  }, omits: { tabBar: ABOVE }, notes: ['Stored on the phone only. "Save" is off while the field is empty. "Delete note" deletes the note after one confirmation (screen 23). On an error, screen 11.'] },
  // ---- Flow C: your web space (US-6 to US-8)
  { n: 5, slug: 'web-space-files', frame: 'C1', what: 'Your web space with file actions', draw: (s) => {
    let y = webSpaceTop(s)
    y = s.text('Files', y, { bold: true })
    const bw = textWidth('Add a file', 16, true) + 22
    s.parts.push(`<rect x="${RIGHT - bw}" y="${y - 30}" width="${bw}" height="36" rx="8" fill="${INK}"/><text x="${RIGHT - bw / 2}" y="${y - 7}" font-size="16" font-weight="700" fill="${tok('button.primary.text')}" text-anchor="middle">Add a file</text>`)
    fileRows(s, FILES, y + 10)
    s.secondaryButton('Export', BOTTOM)
  }, omits: { ...PUSHED, primary: 'built on the web space plan\'s screen 06.' }, notes: ['Adds three things to the web space plan\'s screen 06: "Search files" above Files, "Add a file" beside Files, and "Replace" and "Delete" on each row.'] },
  { n: 6, slug: 'delete-file', frame: 'C3', what: 'Delete a file', draw: (s) => {
    s.header('Your web space')
    s.bottomSheet((sh, y) => {
      let yy = sh.heading('Delete team-roster.pdf?', y)
      yy = sh.body('Anyone you let open it can no longer open it.', yy + 6) + 20
      yy = destructive(sh, 'Delete', yy) + 10
      return sh.secondaryButton('Cancel', yy)
    })
  }, omits: { ...SHEET, primary: 'the main action is destructive, drawn in the error colour.' }, notes: ['Sends pws/files/delete, and the VTA revokes the file\'s grants. On a refusal, screen 14; with no answer, screen 17.'] },
  { n: 7, slug: 'delete-web-space', frame: 'C5', what: 'Delete your web space', draw: (s) => {
    s.header('Your web space')
    s.bottomSheet((sh, y) => {
      let yy = sh.heading('Delete your web space?', y)
      yy = sh.body('Every file and every grant to it ends. Export it first if you want a copy.', yy + 6) + 20
      yy = sh.primaryButton('Export first', yy) + 10
      yy = destructive(sh, 'Delete', yy) + 10
      return sh.secondaryButton('Cancel', yy)
    })
  }, omits: SHEET, notes: ['"Export first" is the main button and opens the web space plan\'s export; back from it returns to this sheet, so the person can go on or cancel. "Delete" sends pws/space/delete, then screen 21.'] },
  { n: 8, slug: 'search-filtered', frame: 'A2', what: 'Contacts: filtered', draw: (s) => {
    s.header('Contacts')
    let y = field(s, 'Search contacts', TOP - 8, 'li')
    for (const n of ['Ana Lima', 'Eli Brown']) y = s.cardRow(n, y) + 10
    tabs(s)
  }, omits: { primary: 'a list; no main action.' }, notes: ['Only names containing the text, ignoring case and accents, in the existing order; tapping one opens its details. The names are invented examples.'] },
  { n: 9, slug: 'contacts-empty', frame: 'A1 (empty)', what: 'Contacts with no contacts: no search field', draw: (s) => {
    s.header('Contacts')
    const cx = CONTENT_X + CONTENT_W / 2
    s.parts.push(`<circle cx="${cx}" cy="${TOP + 70}" r="44" fill="none" stroke="${INK}" stroke-width="3"/><circle cx="${cx}" cy="${TOP + 58}" r="12" fill="none" stroke="${INK}" stroke-width="3"/><path d="M${cx - 22} ${TOP + 96} a22 18 0 0 1 44 0" fill="none" stroke="${INK}" stroke-width="3"/>`)
    let y = s.text('No contacts yet', TOP + 140, { bold: true, size: 22, anchor: 'middle' })
    y = s.text('Relationship credentials with people and organizations appear here.', y + 8, { size: 16, color: MUTED, anchor: 'middle', lineHeight: 22 })
    y = s.text('What are Contacts?', y + 14, { size: 16, bold: true, color: INK, anchor: 'middle' })
    s.primaryButton('Invite Contact', y + 24)
    tabs(s)
  }, notes: ['US-3: unchanged. The words are the app\'s own, the VRC module\'s (EmptyContactsList, which ListContacts shows): "No contacts yet" and "Invite Contact" are what the test checks. The only change is that "Search contacts" is not shown.'] },
  { n: 10, slug: 'notes-empty', frame: 'B1', what: 'Contact details: Notes with no note', draw: (s) => {
    s.tertiaryButton('Add a note', detailsTop(s))
    tabs(s)
  }, omits: { primary: 'a section of an existing screen.' }, notes: ['The grey bars stand for the existing sections of ContactDetails. "Add a note" opens the editor (screen 04).'] },
  { n: 11, slug: 'note-not-saved', frame: 'B2e', what: 'Note editor: not saved', draw: (s) => {
    s.header('Note about Ana Lima')
    editor(s, s.errorNotice('The note was not saved. Try again.', TOP - 8) + 12, 200, NOTE)
    const y = s.primaryButton('Save', BOTTOM - 60)
    s.secondaryButton('Cancel', y + 12)
  }, omits: { tabBar: ABOVE }, notes: ['The editor stays open with the text kept, the notice above the field; "Save" retries the store.'] },
  { n: 12, slug: 'web-space-empty', frame: 'C1 (empty)', what: 'Your web space: empty', draw: (s) => {
    const y = s.body('Your web space is empty.', webSpaceTop(s, false) + 8) + 20
    const b = s.tertiaryButton('Add a file', y)
    s.tertiaryButton('Import', b + 4)
  }, omits: { ...PUSHED, primary: 'rarely used actions, drawn as tertiary buttons, as on the web space plan\'s screens.' }, notes: ['An empty space shows no "Search files" and no "Export": there is nothing to search or export. "Add a file" sits above "Import", as on the web space plan\'s empty screen (its screen 39).'] },
  { n: 13, slug: 'adding-a-file', frame: 'C2', what: 'Your web space: adding', draw: (s) => {
    working(s, 'Adding team-photo.jpg…')
  }, omits: { ...PUSHED, primary: 'waiting: nothing to press.' }, notes: ['Sends pws/files/put to the VTA, then reads pws/files/list again. The line shows above the list, with the list still there. The file name is an invented example. With no answer after 30 seconds, screen 17.'] },
  { n: 14, slug: 'host-did-not-accept', frame: 'C2e', what: 'Your web space: the host refused', draw: (s) => {
    let y = webSpaceTop(s)
    y = s.errorNotice('Your host did not accept the change. Nothing was changed.', y) + 12
    y = s.secondaryButton('Try again', y) + 20
    fileRows(s, FILES, s.text('Files', y, { bold: true }) + 10)
  }, omits: { ...PUSHED, primary: '"Try again" is the only action.' }, notes: ['After a refused add, replace or delete, whatever the host\'s reason (a file too large, a type it refuses). "Try again" resends. The list stays as it was.'] },
  { n: 15, slug: 'searching-files', frame: 'C4', what: 'Your web space: searching', draw: (s) => {
    s.header('Your web space')
    const y = s.text('Files', field(s, 'Search files', TOP - 8, 'rost'), { bold: true }) + 10
    fileRows(s, ['team-roster.pdf'], y)
    s.secondaryButton('Export', BOTTOM)
  }, omits: { ...PUSHED, primary: 'built on the web space plan\'s screen 06.' }, notes: ['Filters the names pws/files/list returned, on the phone; nothing is sent.'] },
  { n: 16, slug: 'no-files-match', frame: 'C4', what: 'Your web space: no match', draw: (s) => {
    s.header('Your web space')
    const y = s.body('No files match', field(s, 'Search files', TOP - 8, 'invoice') + 8)
    s.tertiaryButton('Clear', y + 8)
    s.secondaryButton('Export', BOTTOM)
  }, omits: { ...PUSHED, primary: '"Clear" is the main action here.' }, notes: ['"Clear" empties the field and shows every file, as Contacts\' "Clear" (screen 02).'] },
  { n: 17, slug: 'host-not-answering', frame: 'C2e', what: 'Your web space: the host not answering', draw: (s) => {
    let y = webSpaceTop(s)
    y = s.errorNotice('Your web space host is not answering.', y, 'No one can open your files until it is back. Your VTA still decides who may.') + 12
    y = s.secondaryButton('Try again', y) + 20
    fileRows(s, FILES, s.text('Files', y, { bold: true }) + 10)
  }, omits: { ...PUSHED, primary: '"Try again" is the only action.' }, notes: ['US-8. An add, replace or delete with no answer after 30 seconds shows the web space plan\'s §6.5 words; screen 14\'s words are only for a refusal. "Try again" reads the list again before it resends, since an unanswered change may have landed.'] },
  { n: 18, slug: 'replace-confirm', frame: 'C1 (Replace)', what: 'Replace a file', draw: (s) => {
    s.header('Your web space')
    s.bottomSheet((sh, y) => {
      let yy = sh.heading('Replace team-roster.pdf?', y)
      yy = sh.body('Anyone you let open it will open the new file instead.', yy + 6) + 20
      yy = sh.primaryButton('Choose a file', yy) + 10
      return sh.secondaryButton('Cancel', yy)
    })
  }, omits: SHEET, notes: ['"Replace" on a row opens this sheet before the phone\'s file picker, since everyone the file is shared with will read the new file (§3.5). "Cancel" sends nothing.'] },
  { n: 19, slug: 'replacing', frame: 'C2', what: 'Your web space: replacing', draw: (s) => {
    working(s, 'Replacing team-roster.pdf…')
  }, omits: { ...PUSHED, primary: 'waiting: nothing to press.' }, notes: ['A replace shows "Replacing <file name>…", as an add shows "Adding <file name>…" (screen 13). Errors as screens 14 and 17.'] },
  { n: 20, slug: 'name-already-there', frame: 'C2', what: 'Adding a file whose name is already there', draw: (s) => {
    s.header('Your web space')
    s.bottomSheet((sh, y) => {
      let yy = sh.heading('team-roster.pdf is already here', y)
      yy = sh.body('Replace it? Anyone you let open it will open the new file instead.', yy + 6) + 20
      yy = sh.primaryButton('Replace it', yy) + 10
      return sh.secondaryButton('Cancel', yy)
    })
  }, omits: SHEET, notes: ['"Add a file" and "Replace" both send pws/files/put, so a file whose name is already in the folder replaces it only after the person confirms here. There is no renaming.'] },
  { n: 21, slug: 'web-space-deleted', frame: 'C5 (done)', what: 'Your web space: deleted', draw: (s) => {
    s.header('Your web space')
    tick(s, TOP + 40)
    s.text('Your web space was deleted. Every grant to it has ended.', TOP + 84, { bold: true, anchor: 'middle', lineHeight: 26 })
    s.primaryButton('Done', BOTTOM)
  }, omits: PUSHED, notes: ['After "Delete" on screen 07. "Done" goes back to My Agent; the "Your web space" row then leads to "You have no web space yet.". Where the host cannot delete a space (§3.5\'s fallback), the empty space (screen 12) shows instead.'] },
  { n: 22, slug: 'note-length', frame: 'B2', what: 'Note editor: at the 2,000-character limit', draw: (s) => {
    s.header('Note about Ana Lima')
    editor(s, TOP, 220, `${NOTE} Lives near the north pitch; ask about the kit order…`)
    s.text('2,000 of 2,000', TOP + 228, { size: 14, color: MUTED, x: RIGHT - textWidth('2,000 of 2,000', 14) - 2, width: 140 })
    const y = s.primaryButton('Save', BOTTOM - 60)
    s.secondaryButton('Cancel', y + 12)
  }, omits: { tabBar: ABOVE }, notes: ['§3.4 sets 2,000 characters. From 1,800 a count "<n> of 2,000" shows under the field; at 2,000 the field takes no more, and a longer paste is cut there, so nothing is lost on "Save".'] },
  { n: 23, slug: 'delete-a-note', frame: 'B2', what: 'Delete a note', draw: (s) => {
    s.header('Note about Ana Lima')
    s.bottomSheet((sh, y) => {
      let yy = sh.heading('Delete this note?', y)
      yy = sh.body('It is only on this phone, so it cannot be brought back.', yy + 6) + 20
      yy = destructive(sh, 'Delete note', yy) + 10
      return sh.secondaryButton('Cancel', yy)
    })
  }, omits: { tabBar: 'a sheet over the note editor.', primary: 'the main action is destructive, drawn in the error colour.' }, notes: ['"Delete note" in the editor (screen 04) opens this sheet: a note is deleted only after this one confirmation.'] },
]

export const MOCKUPS: Mockup[] = FRAMES.map((f) => ({
  file: `${String(f.n).padStart(2, '0')}-${f.slug}.svg`,
  title: `${f.what} (${PLAN} §6.1, frame ${f.frame})`,
  draw: f.draw,
  notes: f.notes,
  omits: f.omits ?? {},
}))

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const f of writeMockups(path.dirname(fileURLToPath(import.meta.url)), MOCKUPS)) console.log(f)
}
