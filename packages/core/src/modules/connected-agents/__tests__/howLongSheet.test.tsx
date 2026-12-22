/**
 * "How long?" as a view (Alberto, 2026-12-21): one sheet in place of Extend and Keep it connected. The containers pass
 * the choices the agent is offered ("Until you revoke it" only where Keep it connected is), when each set length would
 * end, and the phone's own check as `confirm`. Sheet → a choice → "Confirm" → one check → the act; "Not now" sends
 * nothing.
 */
import { act, fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import type * as reactI18next from 'react-i18next'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import en from '../../../localization/en/en.json'
import { testIdWithKey } from '../../../utils/testable'
import { HOW_LONG_CHOICES, type HowLongChoice, type HowLongTimed } from '../howLong'
import { PROPOSED_COPY } from '../proposedCopy'
import HowLongSheet, { type HowLongSheetProps } from '../screens/HowLongSheet'

jest.mock('@bifold/credo-tsp-adapter', () => ({}))

const id = (key: string) => testIdWithKey(key)
const show = (node: React.ReactElement) => render(<BasicAppContext>{node}</BasicAppContext>)

const OPTION: Record<HowLongChoice, string> = {
  fourHours: 'HowLongOptionFourHours',
  oneDay: 'HowLongOptionOneDay',
  sevenDays: 'HowLongOptionSevenDays',
  untilRevoked: 'HowLongOptionUntilRevoked',
}
const END: Record<HowLongTimed, string> = { fourHours: '14:30', oneDay: 'Tue 10:30', sevenDays: 'Mon 10:30' }

/** A translation that prints a key's parameters after it, so the time a line is given can be seen. */
const withKeyParams = () => {
  const t = (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const i18nModule = require('react-i18next') as typeof reactI18next
  return jest
    .spyOn(i18nModule, 'useTranslation')
    .mockReturnValue({ t, i18n: { language: 'en' } } as unknown as ReturnType<typeof reactI18next.useTranslation>)
}

const sheet = (over: Partial<HowLongSheetProps> = {}) => {
  const props: HowLongSheetProps = {
    name: 'Notes helper',
    choices: HOW_LONG_CHOICES,
    endOf: jest.fn((choice: HowLongTimed) => END[choice]),
    confirm: jest.fn(async () => true),
    onConfirmed: jest.fn(),
    onNotNow: jest.fn(),
    ...over,
  }
  return { props, tree: show(<HowLongSheet {...props} />) }
}
const checked = (tree: ReturnType<typeof show>, choice: HowLongChoice) =>
  tree.getByTestId(id(OPTION[choice])).props.accessibilityState?.checked
const pick = (tree: ReturnType<typeof show>, choice: HowLongChoice) =>
  fireEvent.press(tree.getByTestId(id(OPTION[choice])))
const confirm = async (tree: ReturnType<typeof show>) => {
  await act(async () => {
    fireEvent.press(tree.getByTestId(id('HowLongSheetConfirm')))
  })
}

describe('HowLongSheet', () => {
  it('draws the title with the name, a radio row per choice in order, Confirm and Not now, none of them proposed', () => {
    const { tree } = sheet()
    expect(tree.getByText('ConnectedAgents.HowLongTitle')).toBeTruthy()
    const rows = HOW_LONG_CHOICES.map((choice) => tree.getByTestId(id(OPTION[choice])))
    for (const row of rows) expect(row.props.accessibilityRole).toBe('radio')
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'ConnectedAgents.HowLongFourHours',
      'ConnectedAgents.HowLongOneDay',
      'ConnectedAgents.HowLongSevenDays',
      'ConnectedAgents.HowLongUntilRevoked',
    ])
    expect(tree.getByTestId(id('HowLongSheetConfirm'))).toHaveTextContent('Global.Confirm')
    expect(tree.getByTestId(id('HowLongSheetNotNow'))).toHaveTextContent('Global.NotNow')
    // Its words are in the English strings, and none is listed as proposed.
    for (const key of [
      'HowLong',
      'HowLongTitle',
      'HowLongFourHours',
      'HowLongOneDay',
      'HowLongSevenDays',
      'HowLongUntilRevoked',
      'HowLongUntilBody',
      'HowLongUntilRevokedBody',
    ]) {
      expect([key, key in PROPOSED_COPY]).toEqual([key, false])
      expect([key, typeof (en.ConnectedAgents as Record<string, string>)[key]]).toEqual([key, 'string'])
    }
  })

  it('picks "4 more hours" when it opens, and never "Until you revoke it"', () => {
    const { tree } = sheet()
    expect(HOW_LONG_CHOICES.map((choice) => [choice, checked(tree, choice)])).toEqual([
      ['fourHours', true],
      ['oneDay', false],
      ['sevenDays', false],
      ['untilRevoked', false],
    ])
    // Even when "Until you revoke it" is listed first, it is not the one picked.
    const first = sheet({ choices: ['untilRevoked', 'fourHours', 'oneDay', 'sevenDays'] }).tree
    expect(checked(first, 'untilRevoked')).toBe(false)
    expect(checked(first, 'fourHours')).toBe(true)
  })

  it('offers "Until you revoke it" only when it is passed in its choices', () => {
    const { tree } = sheet({ choices: ['fourHours', 'oneDay', 'sevenDays'] })
    expect(tree.queryByTestId(id(OPTION.untilRevoked))).toBeNull()
    expect(tree.queryByText('ConnectedAgents.HowLongUntilRevoked')).toBeNull()
    // CONTROL: the set lengths are all there, and the same sheet with it passed draws it.
    for (const choice of ['fourHours', 'oneDay', 'sevenDays'] as const)
      expect(tree.getByTestId(id(OPTION[choice]))).toBeTruthy()
    expect(sheet().tree.getByTestId(id(OPTION.untilRevoked))).toBeTruthy()
  })

  it('says what the picked choice does: a set length its own end time, Until you revoke it that nothing ends it', () => {
    const spy = withKeyParams()
    try {
      const { tree } = sheet()
      const body = () => tree.getByTestId(id('HowLongSheetBody'))
      expect(body()).toHaveTextContent(`ConnectedAgents.HowLongUntilBody ${JSON.stringify({ time: END.fourHours })}`)
      pick(tree, 'oneDay')
      expect(checked(tree, 'oneDay')).toBe(true)
      expect(checked(tree, 'fourHours')).toBe(false)
      expect(body()).toHaveTextContent(`ConnectedAgents.HowLongUntilBody ${JSON.stringify({ time: END.oneDay })}`)
      pick(tree, 'sevenDays')
      expect(body()).toHaveTextContent(`ConnectedAgents.HowLongUntilBody ${JSON.stringify({ time: END.sevenDays })}`)
      pick(tree, 'untilRevoked')
      expect(body()).toHaveTextContent('ConnectedAgents.HowLongUntilRevokedBody')
      expect(tree.queryByText(/ConnectedAgents\.HowLongUntilBody/)).toBeNull()
    } finally {
      spy.mockRestore()
    }
  })

  it('Confirm asks the check once for the picked choice, then hands that choice on once', async () => {
    const { props, tree } = sheet()
    pick(tree, 'sevenDays')
    await confirm(tree)
    expect(props.confirm).toHaveBeenCalledTimes(1)
    expect(props.confirm).toHaveBeenCalledWith('sevenDays')
    expect(props.onConfirmed).toHaveBeenCalledTimes(1)
    expect(props.onConfirmed).toHaveBeenCalledWith('sevenDays')
    expect(props.onNotNow).not.toHaveBeenCalled()
    // Once confirmed, a second press asks nothing more and hands on nothing more, and the choice is fixed.
    await confirm(tree)
    expect(props.confirm).toHaveBeenCalledTimes(1)
    expect(props.onConfirmed).toHaveBeenCalledTimes(1)
    expect(tree.getByTestId(id(OPTION.oneDay)).props.accessibilityState).toEqual({ checked: false, disabled: true })
  })

  it('CONTROL: with nothing picked by the owner, Confirm hands on "4 more hours"', async () => {
    const { props, tree } = sheet()
    await confirm(tree)
    expect(props.confirm).toHaveBeenCalledWith('fourHours')
    expect(props.onConfirmed).toHaveBeenCalledWith('fourHours')
  })

  // A press while the check is still open (the prompt up, not answered) must not ask a second time: the first answer
  // is the only one, and it hands on once.
  it('a second press while the check is still asking asks nothing more: one check, one hand-on', async () => {
    let answer: (passed: boolean) => void = () => undefined
    const ask = jest.fn(
      () =>
        new Promise<boolean>((resolve) => {
          answer = resolve
        })
    )
    const { props, tree } = sheet({ confirm: ask })
    fireEvent.press(tree.getByTestId(id('HowLongSheetConfirm')))
    fireEvent.press(tree.getByTestId(id('HowLongSheetConfirm')))
    expect(ask).toHaveBeenCalledTimes(1)
    expect(props.onConfirmed).not.toHaveBeenCalled()
    // While it asks, the choice cannot change under it.
    expect(tree.getByTestId(id(OPTION.oneDay)).props.accessibilityState.disabled).toBe(true)
    await act(async () => {
      answer(true)
    })
    expect(ask).toHaveBeenCalledTimes(1)
    expect(props.onConfirmed).toHaveBeenCalledTimes(1)
  })

  it('a cancel hands on nothing, says nothing and leaves the question open', async () => {
    const { props, tree } = sheet({ confirm: jest.fn(async () => false) })
    await confirm(tree)
    expect(props.onConfirmed).not.toHaveBeenCalled()
    expect(tree.queryByTestId(id('HowLongSheetCheckLine'))).toBeNull()
    expect(tree.getByTestId(id('HowLongSheetConfirm'))).toBeTruthy()
  })

  it.each([
    ['a failed check', 'notConfirmed', /CreateAgent\.NotConfirmed$/],
    ['no screen lock', 'noScreenLock', /ConnectedAgents\.NeedsScreenLock(Ios|Android)/],
  ] as const)('%s hands on nothing and says so under Confirm', async (_what, failure, words) => {
    const { props, tree } = sheet({ confirm: jest.fn(async () => failure) })
    await confirm(tree)
    expect(props.onConfirmed).not.toHaveBeenCalled()
    expect(tree.getByTestId(id('HowLongSheetCheckLine'))).toHaveTextContent(words)
    expect(tree.getByTestId(id('HowLongSheetConfirm'))).toBeTruthy()
  })

  it('a check that throws hands on nothing, and is drawn as not confirmed, never as nothing', async () => {
    const { props, tree } = sheet({
      confirm: jest.fn(async () => {
        throw new Error('biometric unavailable')
      }),
    })
    await confirm(tree)
    expect(props.onConfirmed).not.toHaveBeenCalled()
    // The line's text follows its alert icon's glyph.
    expect(tree.getByTestId(id('HowLongSheetCheckLine'))).toHaveTextContent(/CreateAgent\.NotConfirmed$/)
  })

  it('after a failed check a second try that confirms hands on once and clears the line', async () => {
    const ask = jest.fn<Promise<boolean | 'notConfirmed'>, [HowLongChoice]>()
    ask.mockResolvedValueOnce('notConfirmed').mockResolvedValueOnce(true)
    const { props, tree } = sheet({ confirm: ask })
    await confirm(tree)
    expect(tree.getByTestId(id('HowLongSheetCheckLine'))).toBeTruthy()
    // The choice can still change after a failure: nothing was confirmed.
    pick(tree, 'oneDay')
    await confirm(tree)
    expect(ask.mock.calls).toEqual([['fourHours'], ['oneDay']])
    expect(props.onConfirmed).toHaveBeenCalledTimes(1)
    expect(props.onConfirmed).toHaveBeenCalledWith('oneDay')
    expect(tree.queryByTestId(id('HowLongSheetCheckLine'))).toBeNull()
  })

  it('// control: Not now sends nothing: no check, no hand-on, only onNotNow', () => {
    const { props, tree } = sheet()
    fireEvent.press(tree.getByTestId(id('HowLongSheetNotNow')))
    expect(props.onNotNow).toHaveBeenCalledTimes(1)
    expect(props.confirm).not.toHaveBeenCalled()
    expect(props.onConfirmed).not.toHaveBeenCalled()
  })

  it("the act's line spends Confirm: drawn in its place, the choices are fixed, and Not now still closes", () => {
    const { props, tree } = sheet({ line: { key: 'KeepNotSaved', name: 'Notes helper' } })
    expect(tree.getByTestId(id('HowLongSheetLine'))).toBeTruthy()
    expect(tree.queryByTestId(id('HowLongSheetConfirm'))).toBeNull()
    expect(tree.getByTestId(id(OPTION.oneDay)).props.accessibilityState.disabled).toBe(true)
    fireEvent.press(tree.getByTestId(id('HowLongSheetNotNow')))
    expect(props.onNotNow).toHaveBeenCalledTimes(1)
    expect(props.confirm).not.toHaveBeenCalled()
  })
})
