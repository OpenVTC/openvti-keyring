/**
 * A lost phone (new-phone-new-device-plan.md §D): remove it first, then
 * change the agent's keys so any copy it kept stops working. The change is
 * offered only when the agent keeps its key ids through it (VTI 83492acf
 * onwards); an older agent would break existing relationships, so it gets
 * words, not a button. An agent Keyring can't read is treated the same, in
 * softer words.
 *
 * @module trust-tasks/screens/LostPhoneCard
 */
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, StyleSheet, View } from 'react-native'

import Button, { ButtonType } from '../../../components/buttons/Button'
import { ThemedText } from '../../../components/texts/ThemedText'
import { useTheme } from '../../../contexts/theme'
import { testIdWithKey } from '../../../utils/testable'

export type RotationSupport = 'yes' | 'agentTooOld' | 'unknown'

/** What a change of keys came to, in words. */
export interface KeyChangeSaid {
  lines: string[]
  /** Something was not changed that trying again may change: the button stays, and the words read as a problem. */
  again: boolean
  /** Identities the lost phone may have used are not on this phone: the way to bring them back is offered. */
  bringBack: boolean
}

export const LostPhoneCard: React.FC<{
  /** Undefined while Keyring is still asking the agent. */
  rotation?: RotationSupport
  onRotate: () => Promise<KeyChangeSaid>
  /** This phone holds identities the last change did not reach, such as ones brought back since. */
  moreToChange?: boolean
  onBringBack: () => void
  /** Words for a refusal; undefined says nothing (a cancelled confirmation). */
  errorOf: (e: unknown) => string | undefined
}> = ({ rotation, onRotate, moreToChange, onBringBack, errorOf }) => {
  const { t } = useTranslation()
  const { ColorPalette } = useTheme()
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<KeyChangeSaid | undefined>()
  const [error, setError] = useState<string | undefined>()

  const styles = StyleSheet.create({
    card: { backgroundColor: ColorPalette.brand.secondaryBackground, borderRadius: 8, padding: 16, gap: 8 },
    error: { color: ColorPalette.semantic.error },
  })

  const rotate = async () => {
    setError(undefined)
    setBusy(true)
    try {
      setSaid(await onRotate())
    } catch (e) {
      setError(errorOf(e))
    } finally {
      setBusy(false)
    }
  }

  const state =
    error ??
    said?.lines.join('\n\n') ??
    (rotation === 'agentTooOld'
      ? t('AgentKeys.RotateTooOld')
      : rotation === 'unknown'
        ? t('AgentKeys.RotateUnknown')
        : undefined)

  return (
    <View style={styles.card} testID={testIdWithKey('LostPhone')}>
      <ThemedText variant="bold" accessibilityRole="header">
        {t('AgentKeys.LostTitle')}
      </ThemedText>
      <ThemedText>{t('AgentKeys.LostStep1')}</ThemedText>
      <ThemedText>{t('AgentKeys.LostStep2')}</ThemedText>
      {state ? (
        <ThemedText style={error || said?.again ? styles.error : undefined} testID={testIdWithKey('LostPhoneState')}>
          {state}
        </ThemedText>
      ) : null}
      {rotation === 'yes' && (!said || said.again || moreToChange) ? (
        <Button
          title={t(busy ? 'AgentKeys.Rotating' : 'AgentKeys.Rotate')}
          buttonType={ButtonType.Secondary}
          onPress={() => void rotate()}
          disabled={busy}
          testID={testIdWithKey('LostPhoneRotate')}
        >
          {busy ? <ActivityIndicator color={ColorPalette.brand.primary} /> : null}
        </Button>
      ) : null}
      {said?.bringBack && !busy ? (
        <Button
          title={t('VtaLink.GetCardsButton')}
          buttonType={ButtonType.Secondary}
          onPress={onBringBack}
          testID={testIdWithKey('LostPhoneBringBack')}
        />
      ) : null}
    </View>
  )
}
