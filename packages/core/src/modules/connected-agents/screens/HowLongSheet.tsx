import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Icon from 'react-native-vector-icons/MaterialCommunityIcons'

import Button, { ButtonType } from '../../../components/buttons/Button'
import { ThemedText } from '../../../components/texts/ThemedText'
import { testIdWithKey } from '../../../utils/testable'
import AgentActionNotice, { type AgentActionLine } from '../components/AgentActionNotice'
import { AGENT_COLORS } from '../components/agentStyle'
import OwnerCheckLine, {
  type OwnerAnswer,
  type OwnerCheckFailure,
  ownerCheckFailureOf,
} from '../components/OwnerCheckLine'
import { HOW_LONG_DEFAULT, HOW_LONG_LABEL_KEY, type HowLongChoice, type HowLongTimed } from '../howLong'

export interface HowLongSheetProps {
  /** The agent's name, as the title quotes it. */
  name: string
  /**
   * The choices this agent is offered, in the order drawn ({@link HOW_LONG_CHOICES}'s). "Until you revoke it" is left
   * out where Keep it connected is not offered.
   */
  choices: ReadonlyArray<HowLongChoice>
  /** When a set length would end the agent's access, formatted for this phone. */
  endOf: (choice: HowLongTimed) => string
  /**
   * The phone's own check (face, fingerprint or passcode) for the choice, passed in so the view cannot change an agent
   * on its own. True only when it confirmed; false is a cancel; a failure is drawn under the button.
   */
  confirm: (choice: HowLongChoice) => Promise<OwnerAnswer>
  /** Called once, and only after `confirm` answered true: the container runs the act. */
  onConfirmed: (choice: HowLongChoice) => void | Promise<void>
  /** "Not now": closes and sends nothing. */
  onNotNow: () => void
  /** The act's line when it did not fully happen: drawn in place of "Confirm", which it spends. */
  line?: AgentActionLine
}

/** One test id per choice, each a whole key (the test id manifest lists keys, not built names). */
const OPTION_TEST_ID: Readonly<Record<HowLongChoice, string>> = {
  fourHours: testIdWithKey('HowLongOptionFourHours'),
  oneDay: testIdWithKey('HowLongOptionOneDay'),
  sevenDays: testIdWithKey('HowLongOptionSevenDays'),
  untilRevoked: testIdWithKey('HowLongOptionUntilRevoked'),
}

/** Names are shown as typed: i18next's escaping would print an apostrophe as &#39; (as the agent list does). */
const RAW = { interpolation: { escapeValue: false } }

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#E7E7E9',
  },
  title: { fontFamily: 'SourceSans3-Bold', fontSize: 21, lineHeight: 27, color: AGENT_COLORS.text },
  body: { fontFamily: 'SourceSans3-Regular', fontSize: 17, lineHeight: 23, color: AGENT_COLORS.text },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionText: { fontFamily: 'SourceSans3-Regular', fontSize: 18, color: AGENT_COLORS.text },
})

/**
 * "How long?" as a sheet (Alberto, 2026-12-21): one control in place of Extend and Keep it connected. "How long should
 * "<name>" stay connected?", one radio row per choice ("4 more hours", picked when it opens; "1 day"; "7 days"; "Until
 * you revoke it", never picked for the owner), a line that says what the picked choice does, then "Confirm" and "Not
 * now". A set length says when access ends; "Until you revoke it" says nothing ends it on its own and it does not go
 * back to a set time.
 *
 * "Confirm" asks the phone's own check first and acts only on a yes; a second press asks nothing while the first is on
 * its way, and once confirmed it is never asked again on this sheet. The choice cannot change after that either.
 */
const HowLongSheet: React.FC<HowLongSheetProps> = ({ name, choices, endOf, confirm, onConfirmed, onNotNow, line }) => {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<HowLongChoice>(
    choices.includes(HOW_LONG_DEFAULT) ? HOW_LONG_DEFAULT : choices[0]
  )
  const [working, setWorking] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  // The phone's check did not confirm: its line, under the button, until the next press. A cancel leaves none.
  const [check, setCheck] = useState<OwnerCheckFailure>()
  const locked = working || confirmed || line !== undefined

  const go = async () => {
    if (locked) return
    setWorking(true)
    setCheck(undefined)
    let passed = false
    try {
      const answer = await confirm(picked)
      passed = answer === true
      setCheck(ownerCheckFailureOf(answer))
    } catch {
      // A confirmation that throws is not a cancel: it is shown.
      passed = false
      setCheck('checkError')
    }
    if (!passed) {
      setWorking(false)
      return
    }
    setConfirmed(true)
    try {
      await onConfirmed(picked)
    } finally {
      setWorking(false)
    }
  }

  const said =
    picked === 'untilRevoked'
      ? t('ConnectedAgents.HowLongUntilRevokedBody')
      : t('ConnectedAgents.HowLongUntilBody', { time: endOf(picked) })

  return (
    <View style={styles.sheet} testID={testIdWithKey('HowLongSheet')} accessibilityViewIsModal>
      <ThemedText style={styles.title} accessibilityRole="header">
        {t('ConnectedAgents.HowLongTitle', { name, ...RAW })}
      </ThemedText>
      <View accessibilityRole="radiogroup">
        {choices.map((choice) => {
          const checked = choice === picked
          const label = t(HOW_LONG_LABEL_KEY[choice])
          return (
            <TouchableOpacity
              key={choice}
              style={styles.option}
              onPress={() => setPicked(choice)}
              disabled={locked}
              testID={OPTION_TEST_ID[choice]}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: locked }}
              accessibilityLabel={label}
            >
              <Icon name={checked ? 'radiobox-marked' : 'radiobox-blank'} size={28} color={AGENT_COLORS.primary} />
              <ThemedText style={styles.optionText}>{label}</ThemedText>
            </TouchableOpacity>
          )
        })}
      </View>
      <ThemedText style={styles.body} testID={testIdWithKey('HowLongSheetBody')}>
        {said}
      </ThemedText>
      {line ? (
        <AgentActionNotice line={line} testID={testIdWithKey('HowLongSheetLine')} />
      ) : (
        <Button
          title={t('Global.Confirm')}
          buttonType={ButtonType.Primary}
          onPress={go}
          disabled={working || confirmed}
          testID={testIdWithKey('HowLongSheetConfirm')}
          accessibilityLabel={t('Global.Confirm')}
        />
      )}
      <OwnerCheckLine failure={check} testID={testIdWithKey('HowLongSheetCheckLine')} />
      <Button
        title={t('Global.NotNow')}
        buttonType={ButtonType.Secondary}
        onPress={onNotNow}
        disabled={working}
        testID={testIdWithKey('HowLongSheetNotNow')}
        accessibilityLabel={t('Global.NotNow')}
      />
    </View>
  )
}

export default HowLongSheet
