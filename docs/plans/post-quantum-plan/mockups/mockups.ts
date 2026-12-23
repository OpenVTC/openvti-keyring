// The mockups for post-quantum-plan.md, drawn with scripts/plans/mockup-kit. Every visible string is copied from the
// plan's section 6 copy (or is the app's own string); "Ada" and the message text are sample data. The notes are
// annotations. Regenerate after any change here, to section 6's copy, or to the theme tokens:
//   node --experimental-strip-types docs/plans/post-quantum-plan/mockups/mockups.ts
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { HEADER_BOTTOM, type Mockup, writeMockups } from '../../../../scripts/plans/mockup-kit/kit.ts'
import { tok } from '../../../../scripts/plans/mockup-kit/tokens.ts'

const PLAN = 'post-quantum-plan'
const TOP = HEADER_BOTTOM + 24
const NO_ACTION = 'the state adds no button of its own (§6).'
const ABOVE_TABS = 'the chat screen sits above the tabs.'

export const MOCKUPS: Mockup[] = [
  {
    file: '01-contact-protected.svg',
    title: `Contact details: protected (${PLAN} §3.10, §6)`,
    draw: (s) => {
      s.header(tok('title.contactDetails') as string)
      let y = s.heading('Ada', TOP) + 16
      y = s.layerRow('Post-quantum protected', y)
      s.placeholder(y + 12, [200, 150])
      s.tabBar('contacts')
    },
    omits: { primary: NO_ACTION },
    notes: ['Only the status row is new. The grey bars stand for the screen as it is today.'],
  },
  {
    file: '02-contact-reconnect.svg',
    title: `Contact details: not protected, switch on (${PLAN} §6)`,
    draw: (s) => {
      s.header(tok('title.contactDetails') as string)
      let y = s.heading('Ada', TOP) + 16
      y = s.layerRow('Not post-quantum protected', y)
      y = s.body('To protect this contact, connect with them again.', y + 8)
      s.placeholder(y + 12, [200, 150])
      s.tabBar('contacts')
    },
    omits: { primary: NO_ACTION },
    notes: ['Shown only with the developer switch on. Connecting again is the usual flow.'],
  },
  {
    file: '03-chat-refused.svg',
    title: `Chat: send refused (${PLAN} §3.10, §6)`,
    draw: (s) => {
      s.header('Ada')
      s.errorNotice(
        'Message not sent',
        TOP,
        'Ada has used post-quantum protection with you, and this message would not be protected. Their app cannot receive protected messages.'
      )
    },
    omits: { primary: NO_ACTION, tabBar: ABOVE_TABS },
    notes: ['One of the reasons of §6. The message stays in the compose box, which is not drawn.'],
  },
  {
    file: '04-chat-unprotected.svg',
    title: `Chat: sent with the fallback switch on (${PLAN} §3.10, §6)`,
    draw: (s) => {
      s.header('Ada')
      const y = s.body('See you at noon', TOP)
      s.label('Sent without post-quantum protection', y + 4)
    },
    omits: { primary: NO_ACTION, tabBar: ABOVE_TABS },
    notes: ['A sample message; the bubble is not drawn.'],
  },
]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeMockups(path.dirname(fileURLToPath(import.meta.url)), MOCKUPS)
}
