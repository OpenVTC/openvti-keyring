import { HeaderHeightContext } from '@react-navigation/elements'
import React, { useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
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
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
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
  const [sent, setSent] = useState(false)
  // The field is focused at once, so the keyboard is up from the start and covered Continue and Cancel: the same lift as
  // the HCP name step's (#1447). The words and the cells scroll, so on a small phone the lifted buttons push nothing off.
  const keyboard = useMeasuredKeyboardOffset(useContext(HeaderHeightContext) ?? 0)

  const change = (text: string) => {
    const next = text.replace(/\D/g, '').slice(0, cells)
    if (next.length > value.length) {
      const position = next.length
      AccessibilityInfo.announceForAccessibility(
        t('ConnectedAgents.NumberDigitFilled', { position, total: cells, digit: next[position - 1] })
      )
    }
    setValue(next)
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
        <Pressable onPress={() => input.current?.focus()} accessible={false}>
          <DigitCells value={value} cells={cells} current={value.length} />
        </Pressable>
        <TextInput
          ref={input}
          style={styles.hidden}
          value={value}
          onChangeText={change}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={cells}
          autoFocus
          editable={!sent}
          textContentType="oneTimeCode"
          accessibilityLabel={fieldLabel ?? t('ConnectedAgents.NumberFieldLabel')}
          onSubmitEditing={submit}
          testID={testIdWithKey('ConnectNumberField')}
        />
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
