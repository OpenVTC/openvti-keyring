/**
 * Setting up approvals on this phone, frame by frame (the drawings Alberto approved, 12-04, and his answers of 12-26
 * and 12-30). Views only: each draws what it is given and reports a tap; `SetupApprovalsFlow` runs them.
 *
 * - Set up 1: approvals stay on this phone, and another device is added after setup.
 * - Set up 2: the invite link and the claim code, which an admin of the community sends separately. Paste only.
 * - Set up 3: the two warnings, before anything is sent.
 * - Set up 4: setting up, while the agent and Face ID sign.
 * - Set up 5: this phone now approves.
 * - Not set up, or may have finished: a plain line, and the community's own words under it when it gave some.
 *
 * @module trust-tasks/vtcApprover/screens/SetupApprovalsViews
 */
import React from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native'

import Button, { ButtonType } from '../../../../components/buttons/Button'
import { ThemedText } from '../../../../components/texts/ThemedText'
import { testIdWithKey } from '../../../../utils/testable'

import { useApprovalCopy } from './copy'
import MarkedLine from './MarkedLine'
import type { RefusalLine } from './refusalLine'
import type { SetupResult } from './setupResultOf'

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, gap: 14 },
  title: { fontFamily: 'SourceSans3-Bold', fontSize: 24, lineHeight: 30, color: '#1F1F24' },
  text: { fontFamily: 'SourceSans3-Regular', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  note: { fontFamily: 'SourceSans3-Regular', fontSize: 14, lineHeight: 19, color: '#5C5C66' },
  label: { fontFamily: 'SourceSans3-Bold', fontSize: 15, lineHeight: 20, color: '#1F1F24' },
  error: { fontFamily: 'SourceSans3-Regular', fontSize: 15, lineHeight: 20, color: '#B42318' },
  input: {
    borderWidth: 1,
    borderColor: '#B9B9C0',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 17,
    color: '#1F1F24',
  },
  numbered: { flexDirection: 'row', gap: 8 },
  number: { fontFamily: 'SourceSans3-Bold', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  numberedText: { flex: 1, gap: 4 },
  buttons: { padding: 16, gap: 12 },
})

/** Who and where: the names this phone shows for the identity and the community. */
export type SetupNames = { identityName: string; communityName: string }

const params = ({ identityName, communityName }: SetupNames) => ({ identity: identityName, community: communityName })

/** Their words, as theirs: quoted, and said to be the community's, never Keyring's. */
const TheirWords: React.FC<{ words: string }> = ({ words }) => {
  const copy = useApprovalCopy()
  return (
    <View testID={testIdWithKey('SetupTheirWords')}>
      <MarkedLine style={styles.text} text={`“${words}”`} />
      <ThemedText style={styles.note}>{copy('theirWords')}</ThemedText>
    </View>
  )
}

/** Set up 1: approvals stay on this phone. */
export const SetupIntroView: React.FC<SetupNames & { onContinue: () => void; onNotNow: () => void }> = ({
  onContinue,
  onNotNow,
  ...names
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('SetupIntro')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {copy('setupStaysTitle')}
        </ThemedText>
        <ThemedText style={styles.text}>{copy('setupAfterSetup', params(names))}</ThemedText>
        <ThemedText style={styles.text}>{`${copy('setupLostPhone')} ${copy('setupAddAnotherLong')}`}</ThemedText>
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={t('Global.Continue')}
          buttonType={ButtonType.Primary}
          onPress={onContinue}
          testID={testIdWithKey('SetupIntroContinue')}
          accessibilityLabel={t('Global.Continue')}
        />
        <Button
          title={t('Global.NotNow')}
          buttonType={ButtonType.Secondary}
          onPress={onNotNow}
          testID={testIdWithKey('SetupIntroNotNow')}
          accessibilityLabel={t('Global.NotNow')}
        />
      </View>
    </View>
  )
}

export interface SetupInviteViewProps extends SetupNames {
  link: string
  claimCode: string
  onLinkChange: (link: string) => void
  onClaimCodeChange: (code: string) => void
  onPaste: () => void
  /** A line under the fields: why the invite must be fixed. */
  line?: RefusalLine
  /** The community's own words, when its refusal sent the person back here. */
  theirWords?: string
  onContinue: () => void
  onBack: () => void
}

/** Set up 2: the invite link and the claim code. */
export const SetupInviteView: React.FC<SetupInviteViewProps> = ({
  link,
  claimCode,
  onLinkChange,
  onClaimCodeChange,
  onPaste,
  line,
  theirWords,
  onContinue,
  onBack,
  ...names
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('SetupInvite')}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ThemedText style={styles.title} accessibilityRole="header">
          {copy('setupTitle')}
        </ThemedText>
        <ThemedText style={styles.text}>{copy('setupWhoSends', params(names))}</ThemedText>
        <ThemedText style={styles.label}>{copy('setupInviteLink')}</ThemedText>
        <TextInput
          style={styles.input}
          value={link}
          onChangeText={onLinkChange}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={copy('setupInviteLink')}
          testID={testIdWithKey('SetupInviteLink')}
        />
        <Button
          title={t('PasteUrl.PasteFromClipboard')}
          buttonType={ButtonType.Secondary}
          onPress={onPaste}
          testID={testIdWithKey('SetupInvitePaste')}
          accessibilityLabel={t('PasteUrl.PasteFromClipboard')}
        />
        <ThemedText style={styles.label}>{copy('setupClaimCode')}</ThemedText>
        <TextInput
          style={styles.input}
          value={claimCode}
          onChangeText={onClaimCodeChange}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={copy('setupClaimCode')}
          testID={testIdWithKey('SetupInviteClaimCode')}
        />
        {line && (
          <ThemedText style={styles.error} accessibilityRole="alert" testID={testIdWithKey('SetupInviteLine')}>
            {copy(line.key, { ...params(names), ...line.params })}
          </ThemedText>
        )}
        {theirWords && <TheirWords words={theirWords} />}
        <ThemedText style={styles.note}>{copy('setupNoInvite', params(names))}</ThemedText>
        <ThemedText style={styles.note}>{copy('setupJustMadeAdmin')}</ThemedText>
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={t('Global.Continue')}
          buttonType={ButtonType.Primary}
          onPress={onContinue}
          testID={testIdWithKey('SetupInviteContinue')}
          accessibilityLabel={t('Global.Continue')}
        />
        <Button
          title={t('Global.Back')}
          buttonType={ButtonType.Secondary}
          onPress={onBack}
          testID={testIdWithKey('SetupInviteBack')}
          accessibilityLabel={t('Global.Back')}
        />
      </View>
    </View>
  )
}

/** Set up 3: the two warnings. Nothing is sent until "Set up approvals". */
export const SetupWarningsView: React.FC<{ onSetUp: () => void; onCancel: () => void }> = ({ onSetUp, onCancel }) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('SetupWarnings')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {copy('setupWarningsTitle')}
        </ThemedText>
        <View style={styles.numbered}>
          <ThemedText style={styles.number}>1.</ThemedText>
          <View style={styles.numberedText}>
            <ThemedText style={styles.text}>{copy('setupWarningPasskeys')}</ThemedText>
          </View>
        </View>
        <View style={styles.numbered}>
          <ThemedText style={styles.number}>2.</ThemedText>
          <View style={styles.numberedText}>
            <ThemedText style={styles.text}>
              {`${copy('setupWarningFaceId')} ${copy('setupAddAnotherShort')}`}
            </ThemedText>
          </View>
        </View>
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={copy('setupTitle')}
          buttonType={ButtonType.Primary}
          onPress={onSetUp}
          testID={testIdWithKey('SetupWarningsSetUp')}
          accessibilityLabel={copy('setupTitle')}
        />
        <Button
          title={t('Global.Cancel')}
          buttonType={ButtonType.Secondary}
          onPress={onCancel}
          testID={testIdWithKey('SetupWarningsCancel')}
          accessibilityLabel={t('Global.Cancel')}
        />
      </View>
    </View>
  )
}

/** Set up 4: setting up, while the agent and Face ID sign. No button: Face ID's own sheet is the way out. */
export const SetupWorkingView: React.FC<SetupNames> = (names) => {
  const copy = useApprovalCopy()
  return (
    <View style={[styles.screen, styles.body]} testID={testIdWithKey('SetupWorking')}>
      <ActivityIndicator size="large" />
      <ThemedText style={styles.title} accessibilityRole="header">
        {copy('setupSettingUp')}
      </ThemedText>
      <ThemedText style={styles.text}>{copy('setupSettingUpHow', params(names))}</ThemedText>
    </View>
  )
}

/** Set up 5: this phone now approves. "Add another device" shows only where there is somewhere to go. */
export const SetupDoneView: React.FC<SetupNames & { onDone: () => void; onAddAnother?: () => void }> = ({
  onDone,
  onAddAnother,
  ...names
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('SetupDone')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {copy('setupDoneTitle')}
        </ThemedText>
        <ThemedText style={styles.text}>{copy('setupDoneBody', params(names))}</ThemedText>
        <ThemedText style={styles.text}>{copy('setupDoneNext')}</ThemedText>
      </ScrollView>
      <View style={styles.buttons}>
        {onAddAnother && (
          <Button
            title={t('Devices.AddAnother')}
            buttonType={ButtonType.Primary}
            onPress={onAddAnother}
            testID={testIdWithKey('SetupDoneAddAnother')}
            accessibilityLabel={t('Devices.AddAnother')}
          />
        )}
        <Button
          title={t('Global.Done')}
          buttonType={onAddAnother ? ButtonType.Secondary : ButtonType.Primary}
          onPress={onDone}
          testID={testIdWithKey('SetupDoneDone')}
          accessibilityLabel={t('Global.Done')}
        />
      </View>
    </View>
  )
}

export interface SetupResultViewProps extends SetupNames {
  result: Extract<SetupResult, { kind: 'notSetUp' } | { kind: 'mayHaveFinished' }>
  onDone: () => void
  onStartAgain: () => void
  /** "May have finished": ask the community's list now. Shown only when given. */
  onCheckNow?: () => void
}

/** Not set up, or may have finished. Start again only where the result offers it. */
export const SetupResultView: React.FC<SetupResultViewProps> = ({
  result,
  onDone,
  onStartAgain,
  onCheckNow,
  ...names
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  const startAgain = result.kind === 'notSetUp' && !!result.startAgain
  const checkNow = result.kind === 'mayHaveFinished' && onCheckNow
  return (
    <View style={styles.screen} testID={testIdWithKey('SetupResult')}>
      <ScrollView contentContainerStyle={styles.body}>
        {result.kind === 'notSetUp' ? (
          <>
            <ThemedText style={styles.title} accessibilityRole="header" testID={testIdWithKey('SetupResultTitle')}>
              {copy('setupNotSetUp')}
            </ThemedText>
            <ThemedText style={styles.text} testID={testIdWithKey('SetupResultLine')}>
              {copy(result.line.key, { ...params(names), ...result.line.params })}
            </ThemedText>
            {result.theirWords && <TheirWords words={result.theirWords} />}
          </>
        ) : (
          <ThemedText style={styles.title} accessibilityRole="header" testID={testIdWithKey('SetupResultTitle')}>
            {copy('setupMayHaveFinished', params(names))}
          </ThemedText>
        )}
      </ScrollView>
      <View style={styles.buttons}>
        {checkNow && (
          <Button
            title={copy('checkNow')}
            buttonType={ButtonType.Primary}
            onPress={checkNow}
            testID={testIdWithKey('SetupResultCheckNow')}
            accessibilityLabel={copy('checkNow')}
          />
        )}
        {startAgain && (
          <Button
            title={copy('startAgain')}
            buttonType={ButtonType.Primary}
            onPress={onStartAgain}
            testID={testIdWithKey('SetupResultStartAgain')}
            accessibilityLabel={copy('startAgain')}
          />
        )}
        <Button
          title={t('Global.Done')}
          buttonType={startAgain || checkNow ? ButtonType.Secondary : ButtonType.Primary}
          onPress={onDone}
          testID={testIdWithKey('SetupResultDone')}
          accessibilityLabel={t('Global.Done')}
        />
      </View>
    </View>
  )
}
