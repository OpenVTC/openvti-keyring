/** What a change of keys is said to have done: what was changed, what was not and why, and what was never asked. */
import en from '../../../localization/en/en.json'
import fr from '../../../localization/fr/fr.json'
import ptBr from '../../../localization/pt-br/pt-br.json'
import type { KeyChangeReport } from '../module/vtaAgent'
import type { KeyChangeRefusal } from '../module/vtaRotation'
import { keyChangeSaid } from '../screens/keyChangeWords'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const t = (key: string, options?: Record<string, unknown>) =>
  options?.count === undefined ? key.replace('AgentKeys.', '') : `${key.replace('AgentKeys.', '')}:${options.count}`

const said = (run: Partial<KeyChangeReport['run']>, extra: Partial<KeyChangeReport> = { elsewhere: 0 }) =>
  keyChangeSaid(
    {
      vtaDid: 'did:webvh:agent',
      run: { rotated: [], unpublished: [], needPublishing: [], refused: [], failed: [], ...run },
      failed: [],
      ...extra,
    },
    t
  )
const failed = [{ did: 'f', reason: 'noAnswer' as const }]

describe('what a change of keys is said to have done', () => {
  it('done, only when nothing was left out', () => {
    expect(said({ rotated: ['a'] })).toEqual({ lines: ['Rotated'], again: false, bringBack: false })
  })

  it('done here, when the agent has identities this phone does not', () => {
    expect(said({ rotated: ['a'] }, { elsewhere: 2 })).toEqual({
      lines: ['RotatedHere', 'RotateElsewhere:2'],
      again: false,
      bringBack: true,
    })
  })

  it('done here, when the agent did not say what else it has', () => {
    expect(said({ rotated: ['a'] }, {})).toEqual({
      lines: ['RotatedHere', 'RotateElsewhereUnknown'],
      again: false,
      bringBack: false,
    })
  })

  it('changed but not seen by everyone yet, calmly', () => {
    expect(said({ rotated: ['a'], unpublished: ['b'] })).toMatchObject({ lines: ['RotateUnpublished'], again: false })
  })

  it('failures and changes not yet seen are both said', () => {
    expect(said({ rotated: ['a'], unpublished: ['b'] }, { failed, elsewhere: 0 })).toMatchObject({
      lines: ['RotatedSome:2', 'RotateUnpublished', 'RotatePartial:1'],
      again: true,
    })
  })

  it('a change that may have been made is said as not finished, apart from one that was not made', () => {
    const run = {
      failed: [
        { did: 'f', error: new Error(), unfinished: true as const },
        { did: 'g', error: new Error() },
      ],
    }
    const both = [...failed, { did: 'g', reason: 'noAnswer' as const }]
    expect(said(run, { failed: both, elsewhere: 0 })).toMatchObject({
      lines: ['RotateUnfinished:1', 'RotatePartial:1'],
      again: true,
    })
  })

  it('refusals are said by reason, with nothing to try again', () => {
    const refused = (['agentsMediator', 'keyRoles', 'otherOwner', 'notPublished', 'refused', 'refused'] as const).map(
      (reason: KeyChangeRefusal, i) => ({ did: `r${i}`, reason })
    )
    expect(said({ needPublishing: ['n'], refused })).toMatchObject({
      lines: [
        'RotateNeedPublishing:1',
        'RotateAgentsMediator:1',
        'RotateKeyRoles:1',
        'RotateOtherOwner:1',
        'RotateNotPublished:1',
        'RotateRefused:2',
      ],
      again: false,
    })
  })

  it('a phone with no identity yet changed nothing, and is shown the way to bring them back', () => {
    expect(said({}, { elsewhere: 3 })).toEqual({ lines: ['RotateNone'], again: true, bringBack: true })
  })

  it('every line has its words in each language', () => {
    const counted = [
      'RotatedSome',
      'RotatePartial',
      'RotateUnfinished',
      'RotateNeedPublishing',
      'RotateAgentsMediator',
      'RotateKeyRoles',
      'RotateOtherOwner',
      'RotateNotPublished',
      'RotateRefused',
      'RotateElsewhere',
    ].flatMap((k) => [`${k}_one`, `${k}_other`])
    const keys = [...counted, 'Rotated', 'RotatedHere', 'RotateUnpublished', 'RotateNone', 'RotateElsewhereUnknown']
    for (const words of [en, fr, ptBr] as { AgentKeys: Record<string, string> }[])
      expect(keys.filter((k) => !words.AgentKeys[k])).toEqual([])
  })
})
