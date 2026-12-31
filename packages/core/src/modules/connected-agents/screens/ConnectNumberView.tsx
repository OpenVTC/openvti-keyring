import { HeaderHeightContext } from '@react-navigation/elements'
import React, { useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AccessibilityInfo,
  type NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputSelectionChangeEventData,
  View,
} from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'

import Button, { ButtonType } from '../../../components/buttons/Button'
import { ThemedText } from '../../../components/texts/ThemedText'
import { testIdWithKey } from '../../../utils/testable'
import { useMeasuredKeyboardOffset } from '../../trust-tasks/screens/keyboardOffset'
import { AGENT_COLORS } from '../components/agentStyle'
import { MATCH_NUMBER_DIGITS } from '../pairing'

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingTop: 28, gap: 18 },
  title: { fontFamily: 'SourceSans3-Bold', fontSize: 24, lineHeight: 30, color: AGENT_COLORS.text },
  line: { fontFamily: 'SourceSans3-Regular', fontSize: 17, lineHeight: 23, color: AGENT_COLORS.text },
  cells: { flexDirection: 'row', gap: 12, paddingHorizontal: 14 },
  // Six cells: closer together and to the edges, so each keeps its full 56 on a 411 point wide phone and 41 on 320.
  cellsTight: { gap: 8, paddingHorizontal: 0 },
  // 56 wide where the row has room; narrower, all alike, where it has not: six cells at 56 with the four-cell gaps and
  // padding needed 456 points, more than a 360 or 411 point wide phone has (D63's six, on a 1080 px emulator, 2026-12-29).
  cell: {
    flexBasis: 56,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: 56,
    height: 66,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#8E8E93',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellCurrent: { borderColor: AGENT_COLORS.primary, borderWidth: 2.5 },
  cellWrong: { borderColor: AGENT_COLORS.danger, backgroundColor: '#FBEDEF' },
  digit: { fontFamily: 'SourceSans3-Bold', fontSize: 30, color: AGENT_COLORS.text },
  digitWrong: { color: '#5A0D17' },
  // The field lies over the cells, the size of their row, and draws nothing of its own: the cells show the digits.
  // Opacity stays 1 (iOS skips a view at 0 for touch and VoiceOver); the text, background, underline, cursor and
  // selection are transparent instead, and the text tiny and left-aligned, so a tap lands after it.
  cellsArea: { position: 'relative' },
  field: {
    ...StyleSheet.absoluteFillObject,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 1,
    textAlign: 'left',
    padding: 0,
  },
  bar: { padding: 16, gap: 10, borderTopWidth: 1, borderTopColor: '#E7E7E9' },
})

/** The digit cells, as typed: also drawn, red, under the wrong-number notice (§6). Not focusable themselves. */
export const DigitCells: React.FC<{ value: string; cells: number; wrong?: boolean; current?: number }> = ({
  value,
  cells,
  wrong,
  current,
}) => (
  <View
    style={[styles.cells, cells > 4 && styles.cellsTight]}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    testID={testIdWithKey('ConnectNumberCells')}
  >
    {Array.from({ length: cells }, (_, i) => (
      <View
        key={i}
        style={[styles.cell, wrong && styles.cellWrong, !wrong && current === i && styles.cellCurrent]}
        testID={testIdWithKey('ConnectNumberCell')}
      >
        <ThemedText style={[styles.digit, wrong && styles.digitWrong]}>{value[i] ?? ''}</ThemedText>
      </View>
    ))}
  </View>
)

export interface ConnectNumberViewProps {
  /** Sends the digits once (`enterNumber`); the view then holds, since there is one try (§6). */
  onSubmit: (digits: string) => void
  onCancel: () => void
  /** The cell count: MATCH_NUMBER_DIGITS (the plan's Q8: two today), or D63's six (frame D4). */
  cells?: number
  /**
   * The step's title. Left out, the base pairing's "Enter the number from your terminal" (`ConnectedAgents.NumberTitle`);
   * the memory-access connect passes its own neutral words, since its code may come from a site as well as a terminal.
   */
  title?: string
  /** The line under the title. Left out, the base pairing's "Type the … digits your terminal shows. You get one try." */
  body?: string
  /** The field's screen-reader label. Left out, the base pairing's "Number from your terminal". */
  fieldLabel?: string
  /** D63 (bam-5 R10): a line under the body naming the agent by its own name, which nothing vouches for. */
  note?: string
}

/**
 * What a change of the field's text leaves in it: digits only, at most `cells`. A paste whose own part holds a whole
 * code (at least `cells` digits) replaces what was there, so 1, 2 and then a pasted 123456 is 123456, not 121234.
 */
export function nextDigits(previous: string, text: string, cells: number): string {
  let start = 0
  while (start < previous.length && start < text.length && previous[start] === text[start]) start++
  let end = 0
  while (
    end < previous.length - start &&
    end < text.length - start &&
    previous[previous.length - 1 - end] === text[text.length - 1 - end]
  )
    end++
  const inserted = text.slice(start, text.length - end).replace(/\D/g, '')
  if (inserted.length >= cells) return inserted.slice(0, cells)
  return text.replace(/\D/g, '').slice(0, cells)
}

/**
 * "Enter the number from your terminal" (§6 "Number step"; canvas frame 3): a cell per digit over one numeric field
 * labelled "Number from your terminal", each digit announced as it is typed, "Continue" once every cell is filled,
 * and "Cancel". The number is never shown by Keyring: the person types what their terminal shows. Those are the base
 * pairing's words; the memory-access connect passes its own title, body and label, true for a site and a terminal alike.
 */
const ConnectNumberView: React.FC<ConnectNumberViewProps> = ({
  onSubmit,
  onCancel,
  cells = MATCH_NUMBER_DIGITS,
  title,
  body,
  fieldLabel,
  note,
}) => {
  const { t } = useTranslation()
  const input = useRef<TextInput>(null)
  const [value, setValue] = useState('')
  // The digits as of the last change, for the caret check: a selection event can come before the render that holds them.
  const latest = useRef('')
  const [sent, setSent] = useState(false)
  // The field is focused at once, so the keyboard is up from the start and covered Continue and Cancel: the same lift as
  // the HCP name step's (#1447). The words and the cells scroll, so on a small phone the lifted buttons push nothing off.
  const keyboard = useMeasuredKeyboardOffset(useContext(HeaderHeightContext) ?? 0)

  // "0 of 6 digits", or the digits and then the count: "0, 0, 4. 3 of 6 digits". There is one try, so the digits are
  // read as well as how many (UI-UX, 12-29). `filled`, not `count`: i18next reads `count` as a plural.
  const countLine = (digits: string) => t('ConnectedAgents.NumberDigitsFilled', { filled: digits.length, total: cells })
  const spoken = (digits: string) =>
    digits ? `${digits.split('').join(', ')}. ${countLine(digits)}` : countLine(digits)

  const change = (text: string) => {
    const next = nextDigits(value, text, cells)
    if (next.length === value.length + 1 && next.startsWith(value)) {
      // One digit typed: which it is, and where.
      const position = next.length
      AccessibilityInfo.announceForAccessibility(
        t('ConnectedAgents.NumberDigitFilled', { position, total: cells, digit: next[position - 1] })
      )
    } else if (text !== value) {
      // A deletion, a paste, or a paste with no digits in it: how many are in now (the screen reader says what it
      // deleted itself).
      AccessibilityInfo.announceForAccessibility(countLine(next))
    }
    latest.current = next
    setValue(next)
  }

  // The caret stays after the last digit, so the next one typed goes at the end. A tap on the overlay, or a screen
  // reader's double tap, can put an invisible caret between digits; a real selection (start before end) is left alone.
  const keepCaretAtEnd = (event: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => {
    const { start, end } = event.nativeEvent.selection
    const length = latest.current.length
    if (start === end && start !== length) input.current?.setSelection(length, length)
  }

  const submit = () => {
    if (sent || value.length !== cells) return
    setSent(true)
    onSubmit(value)
  }

  const bodyKey =
    cells === 6
      ? 'ConnectedAgents.NumberBodySixDigits'
      : cells === 4
        ? 'ConnectedAgents.NumberBodyFourDigits'
        : 'ConnectedAgents.NumberBodyTwoDigits'
  return (
    <KeyboardAvoidingView
      ref={keyboard.ref}
      onLayout={keyboard.onLayout}
      style={styles.screen}
      behavior="padding"
      keyboardVerticalOffset={keyboard.offset}
      testID={testIdWithKey('ConnectNumber')}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ThemedText style={styles.title} accessibilityRole="header">
          {title ?? t('ConnectedAgents.NumberTitle')}
        </ThemedText>
        <ThemedText style={styles.line}>{body ?? t(bodyKey)}</ThemedText>
        {note ? <ThemedText style={styles.line}>{note}</ThemedText> : null}
        <View style={styles.cellsArea}>
          <DigitCells value={value} cells={cells} current={value.length} />
          <TextInput
            ref={input}
            style={styles.field}
            value={value}
            onChangeText={change}
            onSelectionChange={keepCaretAtEnd}
            keyboardType="number-pad"
            inputMode="numeric"
            // No maxLength: it would cut a paste before its spaces are taken out ("004 217" to "004 21"). `change`
            // keeps `cells` digits.
            autoFocus
            editable={!sent}
            textContentType="oneTimeCode"
            // iOS hides the caret this way. On Android caretHidden also turns off the long press on an empty field, which
            // is where Paste is, so the cursor is made transparent instead (Android 10 and later).
            caretHidden={Platform.OS === 'ios'}
            cursorColor="transparent"
            selectionColor="transparent"
            selectionHandleColor="transparent"
            underlineColorAndroid="transparent"
            accessibilityLabel={fieldLabel ?? t('ConnectedAgents.NumberFieldLabel')}
            // autoFocus lands here, past the words above: the hint says them again, so "one try" is heard.
            accessibilityHint={[body ?? t(bodyKey), note].filter(Boolean).join(' ')}
            accessibilityValue={{ text: spoken(value) }}
            onSubmitEditing={submit}
            testID={testIdWithKey('ConnectNumberField')}
          />
        </View>
      </ScrollView>
      <View style={styles.bar}>
        <Button
          title={t('Global.Continue')}
          buttonType={ButtonType.Primary}
          onPress={submit}
          disabled={sent || value.length !== cells}
          testID={testIdWithKey('ConnectNumberContinue')}
          accessibilityLabel={t('Global.Continue')}
        />
        <Button
          title={t('Global.Cancel')}
          buttonType={ButtonType.Secondary}
          onPress={onCancel}
          testID={testIdWithKey('ConnectNumberCancel')}
          accessibilityLabel={t('Global.Cancel')}
        />
      </View>
    </KeyboardAvoidingView>
  )
}

export default ConnectNumberView
