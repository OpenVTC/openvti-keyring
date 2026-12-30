/**
 * The number step's field for screen readers and paste (UI-UX, 12-29): it lies over the cells, the size of their row;
 * its value reads the digits and how many are in; a deletion or a paste announces the count; a paste with spaces
 * fills the cells, and one holding a whole code replaces what was there; the caret stays after the last digit. The
 * three live screens draw it with two (the base agent pairing), four (HCP memory-access connect) and six (D63) cells.
 */
import { act, fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet, TextInput } from 'react-native'

import { BasicAppContext } from '../../../../__tests__/helpers/app'
import { testIdWithKey } from '../../../utils/testable'
import ConnectNumberView, { nextDigits } from '../screens/ConnectNumberView'

// English words, interpolated, so the value and announcements are checked as a person hears them.
jest.mock('react-i18next', () => {
  const actual = jest.requireActual('react-i18next')
  const en = jest.requireActual('../../../localization/en/en.json') as Record<string, Record<string, string>>
  const t = (key: string, options: Record<string, unknown> = {}) => {
    const [ns, name] = key.split('.')
    let text = en[ns]?.[name] ?? key
    for (const [k, v] of Object.entries(options)) text = text.split(`{{${k}}}`).join(String(v))
    return text
  }
  return { ...actual, useTranslation: () => ({ t, i18n: { language: 'en' } }) }
})

const id = (key: string) => testIdWithKey(key)
const show = (cells: number, over: Partial<React.ComponentProps<typeof ConnectNumberView>> = {}) => {
  const onSubmit = jest.fn()
  const tree = render(
    <BasicAppContext>
      <ConnectNumberView onSubmit={onSubmit} onCancel={jest.fn()} cells={cells} {...over} />
    </BasicAppContext>
  )
  return { tree, onSubmit, field: () => tree.getByTestId(id('ConnectNumberField')) }
}

describe('nextDigits', () => {
  it.each([
    ['one digit typed', '12', '123', 6, '123'],
    ['a deletion', '123', '12', 6, '12'],
    ['a paste with a space, into an empty field', '', '004 217', 6, '004217'],
    ['a whole code pasted after two digits replaces them', '12', '12123456', 6, '123456'],
    ['a whole code pasted between digits replaces them', '12', '1004 2172', 6, '004217'],
    ['a part pasted after two digits is added', '12', '1234', 6, '1234'],
    ['a paste with no digits changes nothing', '12', '12ab', 6, '12'],
    ['a digit past the last cell is not kept', '123456', '1234567', 6, '123456'],
    ['CONTROL: four cells keep four', '', '2644 99', 4, '2644'],
  ])('%s', (_name, previous, text, cells, expected) => {
    expect(nextDigits(previous, text, cells)).toBe(expected)
  })
})

describe.each([
  ['the base agent pairing', 2, 'Type the two digits your terminal shows. You get one try.'],
  ['HCP memory-access connect (its own words are passed in)', 4, undefined],
  ['D63', 6, 'Type the six digits your computer shows. You get one try.'],
])('%s: %i cells', (_screen, cells, shownBody) => {
  let announce: jest.SpyInstance
  beforeEach(() => {
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  })
  afterEach(() => announce.mockRestore())

  it('the field covers the cells and draws nothing: opacity 1, transparent, no maxLength', () => {
    const { tree, field } = show(cells)
    const style = StyleSheet.flatten(field().props.style)
    expect(style).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    expect(style.opacity).toBeUndefined()
    expect(style).toMatchObject({ color: 'transparent', backgroundColor: 'transparent' })
    expect(field().props.maxLength).toBeUndefined()
    expect(field().props).toMatchObject({
      selectionColor: 'transparent',
      cursorColor: 'transparent',
      selectionHandleColor: 'transparent',
      underlineColorAndroid: 'transparent',
      keyboardType: 'number-pad',
      autoFocus: true,
    })
    // The cells stay hidden from screen readers: the field is the one element there.
    expect(tree.getAllByTestId(id('ConnectNumberCell'), { includeHiddenElements: true })).toHaveLength(cells)
    expect(tree.queryAllByTestId(id('ConnectNumberCell'))).toHaveLength(0)
  })

  it('its value reads the digits and the count; its hint says the words above it again', () => {
    const { field } = show(cells, shownBody ? {} : { body: 'Enter the number shown where you started this.' })
    expect(field().props.accessibilityValue).toEqual({ text: `0 of ${cells} digits` })
    expect(field().props.accessibilityHint).toBe(shownBody ?? 'Enter the number shown where you started this.')
    fireEvent.changeText(field(), '04')
    expect(field().props.accessibilityValue).toEqual({ text: `0, 4. 2 of ${cells} digits` })
  })

  it('one digit announces itself; a deletion and a paste announce the count; a paste never submits', () => {
    const { field, onSubmit } = show(cells)
    fireEvent.changeText(field(), '0')
    expect(announce).toHaveBeenLastCalledWith(`Digit 1 of ${cells}, 0`)
    fireEvent.changeText(field(), '')
    expect(announce).toHaveBeenLastCalledWith(`0 of ${cells} digits`)
    fireEvent.changeText(field(), '004 217')
    expect(announce).toHaveBeenLastCalledWith(`${cells} of ${cells} digits`)
    expect(field().props.value).toBe('004217'.slice(0, cells))
    // A paste with no digits is not silent.
    fireEvent.changeText(field(), `${field().props.value}xy`)
    expect(announce).toHaveBeenLastCalledWith(`${cells} of ${cells} digits`)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('a caret put between digits goes back to the end; a real selection is left alone', () => {
    // React Native's jest mock of TextInput has no setSelection (the real one does, TextInput.js:473), so it is given one.
    // Removed in `finally`, so a failed assertion does not leave the stub for the tests after it.
    const proto = TextInput.prototype as unknown as { setSelection?: jest.Mock }
    const setSelection = jest.fn()
    proto.setSelection = setSelection
    try {
      const { field } = show(cells)
      fireEvent.changeText(field(), '12')
      act(() => field().props.onSelectionChange({ nativeEvent: { selection: { start: 0, end: 0 } } }))
      expect(setSelection).toHaveBeenLastCalledWith(2, 2)
      setSelection.mockClear()
      act(() => field().props.onSelectionChange({ nativeEvent: { selection: { start: 0, end: 2 } } }))
      act(() => field().props.onSelectionChange({ nativeEvent: { selection: { start: 2, end: 2 } } }))
      expect(setSelection).not.toHaveBeenCalled()
    } finally {
      delete proto.setSelection
    }
  })
})

describe('the caret', () => {
  const original = Platform.OS
  afterEach(() => {
    Platform.OS = original
  })
  it.each([
    ['ios', true],
    ['android', false],
  ])('%s: caretHidden is %s (on Android it would turn off the long press that pastes)', (os, hidden) => {
    Platform.OS = os as typeof Platform.OS
    const { field } = show(6)
    expect(field().props.caretHidden).toBe(hidden)
  })
})
