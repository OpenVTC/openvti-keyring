/**
 * What an action will do (vtcApprover/screens/actionWords): a sentence only for actions Keyring knows, from the same
 * fields the community's own summary names, and every field of any action, in the order sent.
 */
import { actionFields, describeAction } from '../vtcApprover/screens/actionWords'
import { approvalText } from '../vtcApprover/screens/copy'

const SPEC = 'https://trusttasks.org/spec'
const SAM = 'did:webvh:Qm7fK2pR:riverside.example:sam'
const BROWSER = 'did:key:z6MkpTHR8VNsBxYAAWHut2Geadd9jSwuBV8xRoAnwWsdvktH'
const ENROLL = `${SPEC}/auth/step-up/approver/enroll`

describe('describeAction', () => {
  test.each([
    [
      'a grant',
      `${SPEC}/acl/grant/0.2`,
      { entry: { subject: SAM, role: 'admin', capabilities: { scope: 'all' } } },
      'actionMakeRole',
      { subject: SAM, role: 'admin' },
    ],
    [
      'a role change',
      `${SPEC}/acl/change-role/0.2`,
      { subject: SAM, fromRole: 'member', toRole: 'admin' },
      'actionMoveRole',
      { subject: SAM, fromRole: 'member', toRole: 'admin' },
    ],
    [
      "a member's role move",
      `${SPEC}/vtc/members/role/set/0.1`,
      { subject: SAM, fromRole: 'member', toRole: 'admin', reason: 'runs the workshop' },
      'actionMoveRole',
      { subject: SAM, fromRole: 'member', toRole: 'admin' },
    ],
    ['a revoke', `${SPEC}/acl/revoke/0.2`, { subject: SAM, revocation: 'all' }, 'actionRevoke', { subject: SAM }],
    [
      "an administrator's removal",
      `${SPEC}/vtc/members/admin-remove/0.1`,
      { did: SAM, disposition: 'remove' },
      'actionRemoveAdmin',
      { subject: SAM },
    ],
    [
      'adding an approver device (enrolment terms, 0.1)',
      `${ENROLL}/0.1`,
      { approverDid: BROWSER },
      'actionAddApprover',
      { approverDid: BROWSER },
    ],
    [
      'adding an approver device with its label (0.2)',
      `${ENROLL}/0.2`,
      { approverDid: BROWSER, label: 'Work laptop' },
      'actionAddApprover',
      { approverDid: BROWSER },
    ],
  ])('%s has its sentence', (_name, type, payload, key, words) => {
    expect(describeAction({ type, payload })).toEqual({ key, words })
  })

  test('a sentence reads in every language, with every word filled', () => {
    const sentence = describeAction({
      type: `${SPEC}/acl/change-role/0.2`,
      payload: { subject: SAM, fromRole: 'member', toRole: 'admin' },
    })!
    for (const lang of ['en', 'fr', 'ptBr'] as const) {
      const text = approvalText(sentence.key, lang, sentence.words)
      expect(text).toContain(SAM)
      expect(text).toContain('member')
      expect(text).toContain('admin')
      expect(text).not.toMatch(/\{\w+\}/)
    }
  })

  test('adding a device names the identity it approves for, which the screen fills in, in every language', () => {
    const sentence = describeAction({ type: `${ENROLL}/0.2`, payload: { approverDid: BROWSER } })!
    for (const lang of ['en', 'fr', 'ptBr'] as const) {
      const text = approvalText(sentence.key, lang, { ...sentence.words, identity: 'Ada (Riverside)' })
      expect(text).toContain('Ada (Riverside)')
      expect(text).not.toMatch(/\{\w+\}/)
    }
    expect(approvalText(sentence.key, 'en', { identity: 'Ada (Riverside)' })).toBe(
      'Add a device that approves for Ada (Riverside).'
    )
  })

  test.each([
    ['an action OpenVTI Keyring has no words for', `${SPEC}/policy/upsert/0.3`, { name: 'p' }],
    // "Add a device" would hide the removal `replaces` makes in the same step: present at all, it has no sentence.
    ['adding a device that also replaces one', `${ENROLL}/0.2`, { approverDid: BROWSER, replaces: SAM }],
    ['adding a device with an empty replaces', `${ENROLL}/0.2`, { approverDid: BROWSER, replaces: null }],
    ['adding a device with no device named', `${ENROLL}/0.2`, { label: 'Work laptop' }],
    ['an enrolment version not known', `${ENROLL}/0.3`, { approverDid: BROWSER }],
    ['another version of a known action', `${SPEC}/acl/grant/0.1`, { entry: { subject: SAM, role: 'admin' } }],
    ['a known action missing a word', `${SPEC}/acl/change-role/0.2`, { subject: SAM, toRole: 'admin' }],
    ['a word that is not text', `${SPEC}/acl/revoke/0.2`, { subject: { id: SAM } }],
    ['a word that is empty', `${SPEC}/acl/revoke/0.2`, { subject: '' }],
    ['a word at another place', `${SPEC}/acl/grant/0.2`, { subject: SAM, role: 'admin' }],
    ['a payload that is not an object', `${SPEC}/acl/revoke/0.2`, 'revoke sam'],
    ['a word only inherited, not its own', `${SPEC}/acl/revoke/0.2`, Object.create({ subject: SAM })],
    ['a type named like a built-in member', 'constructor', {}],
  ])('nothing for %s', (_name, type, payload) => {
    expect(describeAction({ type, payload })).toBeUndefined()
  })
})

describe('actionFields', () => {
  test('every field, depth first, in the order sent', () => {
    expect(
      actionFields({ action: 'members.setRole', member: SAM, role: 'admin', limits: { days: 7, until: null } })
    ).toEqual([
      { path: 'action', value: 'members.setRole' },
      { path: 'member', value: SAM },
      { path: 'role', value: 'admin' },
      { path: 'limits.days', value: '7' },
      { path: 'limits.until', value: 'null' },
    ])
  })

  test('lists, and empty objects and lists, are shown too', () => {
    expect(actionFields({ caps: ['read', 'write'], none: [], empty: {} })).toEqual([
      { path: 'caps[0]', value: 'read' },
      { path: 'caps[1]', value: 'write' },
      { path: 'none', value: '[]' },
      { path: 'empty', value: '{}' },
    ])
  })

  test('a text is shown as it is, hidden characters included', () => {
    expect(actionFields({ note: 'ok\u200Bgo' })).toEqual([{ path: 'note', value: 'ok\u200Bgo' }])
  })

  test('a payload that is a single value is one field', () => {
    expect(actionFields('revoke sam')).toEqual([{ path: '', value: 'revoke sam' }])
    expect(actionFields(true)).toEqual([{ path: '', value: 'true' }])
  })
})
