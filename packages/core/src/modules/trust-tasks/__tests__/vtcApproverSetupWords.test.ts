/**
 * The setup words (vtcApprover/screens/copy) and the plain line read from a community's refusal code
 * (vtcApprover/screens/refusalLine). Only the codes a person can act on get a line; any other code gets none, so the
 * community's own words stand alone.
 */
import { approvalText, WEBSITE_APPROVER_DEVICES_PAGE, type SetupCopyKey } from '../vtcApprover/screens/copy'
import { refusalLineOf, SETUP_REFUSAL_CODE } from '../vtcApprover/screens/refusalLine'

const en = (key: Parameters<typeof approvalText>[0], params?: Record<string, string>) => approvalText(key, 'en', params)
const lineText = (refusal: { code?: string; attemptsRemaining?: number }) => {
  const line = refusalLineOf(refusal)
  return line && en(line.key, { community: 'Riverside Makers', ...line.params })
}

describe('the plain line for a refusal code', () => {
  test.each([
    [SETUP_REFUSAL_CODE.inviteExpired, 'This invite has expired. Ask an admin of Riverside Makers for a new one.'],
    [
      SETUP_REFUSAL_CODE.inviteVoided,
      "The claim code was wrong five times, so this invite can't be used any more. Ask an admin of Riverside Makers for a new one.",
    ],
    [
      SETUP_REFUSAL_CODE.tooManyApprovers,
      'Five devices already approve for you at Riverside Makers, the most it allows. Remove one on its website, under My passkeys › Approver devices, then try again.',
    ],
    [SETUP_REFUSAL_CODE.enrollmentExpired, 'Setup took too long, so it stopped.'],
  ])('%s', (code, words) => {
    expect(lineText({ code })).toBe(words)
  })

  test.each([
    [3, 'That claim code is wrong. 3 tries left.'],
    [4, 'That claim code is wrong. 4 tries left.'],
    [1, 'That claim code is wrong. 1 try left.'],
    [0, 'That claim code is wrong.'],
    [undefined, 'That claim code is wrong.'],
  ])('a wrong claim code with %s tries left', (attemptsRemaining, words) => {
    expect(lineText({ code: SETUP_REFUSAL_CODE.codeMismatch, attemptsRemaining })).toBe(words)
  })

  test.each([
    ['another code of these tasks', 'auth/step-up/approver/redeem/finish:statementInvalid'],
    ['a code of another task with the same name', 'auth/passkey/enroll/redeem/start:inviteExpired'],
    ['a bare name', 'inviteExpired'],
    ['a name that is an Object member', 'constructor'],
    ['no code', undefined],
  ])('CONTROL: %s gets no line', (_name, code) => {
    expect(refusalLineOf({ code, attemptsRemaining: 2 })).toBeUndefined()
  })
})

describe('the setup words', () => {
  // The drawings Alberto approved (12-04) and his 12-26 sentence, word for word.
  const approved: [SetupCopyKey, string][] = [
    ['setupTitle', 'Set up approvals'],
    ['setupStaysTitle', 'Approvals stay on this phone'],
    ['setupLostPhone', "If you lose this phone, it can't approve any more."],
    ['setupWarningsTitle', 'Before you set up approvals'],
    ['setupWarningPasskeys', 'Your passkeys will no longer approve admin actions here.'],
    ['setupWarningFaceId', 'If you change your Face ID, this approval stops working.'],
    ['setupDoneTitle', 'This phone now approves'],
    ['onPhoneTitle', 'Approvals on this phone'],
    ['onPhoneDoesNotApprove', "This phone doesn't approve admin actions here."],
    ['setupWhoSends', 'An admin of {community} sends you both, separately.'],
  ]
  test.each(approved)('%s keeps the approved words', (key, words) => {
    expect(en(key)).toBe(words)
  })

  test('the advice to add another device comes after setup, never before it', () => {
    expect(en('setupAddAnotherShort')).toBe('After setup, add another device too.')
    expect(en('setupAddAnotherLong')).toMatch(/^After setup, add another device too/)
  })

  test("the website's page is filled in, from one place, in every language", () => {
    for (const lang of ['en', 'fr', 'ptBr'] as const) {
      expect(approvalText('pluginStepAdd', lang)).toContain(WEBSITE_APPROVER_DEVICES_PAGE)
      expect(approvalText('setupTooMany', lang, { community: 'R' })).toContain(WEBSITE_APPROVER_DEVICES_PAGE)
    }
  })

  test('CONTROL: a page named in the params replaces the default', () => {
    expect(en('pluginStepAdd', { page: 'Other page' })).toBe('Go to Other page, and add this browser.')
  })

  test('every language fills the same parts, and none is left empty', () => {
    const keys: SetupCopyKey[] = [
      'setupAfterSetup',
      'setupFaceIdReason',
      'setupSettingUpHow',
      'setupDoneBody',
      'setupCodeWrongTries',
      'setupInviteExpired',
      'setupTooMany',
      'setupMayHaveFinished',
      'onPhoneFor',
      'onPhoneAdminNudge',
      'devicesCount',
      'devicesUpToFive',
      'pluginStepSignIn',
      'phoneStepSetUp',
    ]
    const parts = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
    for (const key of keys) {
      const raw = { en: approvalText(key, 'en', { page: '{page}' }) }
      for (const lang of ['fr', 'ptBr'] as const) {
        const words = approvalText(key, lang, { page: '{page}' })
        expect(words.trim()).not.toBe('')
        expect(parts(words)).toEqual(parts(raw.en))
      }
    }
  })
})
