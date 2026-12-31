/**
 * Adding another of the person's own devices as an approver (Alberto's answers of 12-30: the browser plugin by its own
 * steps and a code this phone approves; another phone by a new invite only). Views only: AddApproverDevice runs them.
 *
 * - Add another device: the person's own devices, never another person's, up to five.
 * - The browser plugin: three steps on the community's website, then Scan QR code.
 * - Another phone: three steps, all on that phone and with another admin; nothing to do here.
 * - Scan: the camera, or Paste, for the website's step-up code.
 *
 * @module trust-tasks/vtcApprover/screens/AddApproverDeviceViews
 */
import { brand } from '@keyring/brand'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import Button, { ButtonType } from '../../../../components/buttons/Button'
import { ThemedText } from '../../../../components/texts/ThemedText'
import { testIdWithKey } from '../../../../utils/testable'

import { useApprovalCopy, type ApprovalCopyKey } from './copy'
import type { SetupNames } from './SetupApprovalsViews'

/** The most devices a community keeps for one person (vtc-service `MAX_PER_SUBJECT`). */
const MOST_DEVICES = 5

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, gap: 14 },
  title: { fontFamily: 'SourceSans3-Bold', fontSize: 24, lineHeight: 30, color: '#1F1F24' },
  text: { fontFamily: 'SourceSans3-Regular', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  note: { fontFamily: 'SourceSans3-Regular', fontSize: 14, lineHeight: 19, color: '#5C5C66' },
  error: { fontFamily: 'SourceSans3-Regular', fontSize: 15, lineHeight: 20, color: '#B42318' },
  row: { borderWidth: 1, borderColor: '#E7E7E9', borderRadius: 12, padding: 14, gap: 2 },
  rowTitle: { fontFamily: 'SourceSans3-Bold', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  numbered: { flexDirection: 'row', gap: 8 },
  number: { fontFamily: 'SourceSans3-Bold', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  numberedText: { flex: 1 },
  camera: { height: 320, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000000' },
  buttons: { padding: 16, gap: 12 },
})

const names = ({ identityName, communityName }: SetupNames) => ({ identity: identityName, community: communityName })

const Steps: React.FC<{ keys: ApprovalCopyKey[]; params: Record<string, string> }> = ({ keys, params }) => {
  const copy = useApprovalCopy()
  return (
    <>
      {keys.map((key, index) => (
        <View key={key} style={styles.numbered}>
          <ThemedText style={styles.number}>{`${index + 1}.`}</ThemedText>
          <View style={styles.numberedText}>
            <ThemedText style={styles.text}>{copy(key, params)}</ThemedText>
          </View>
        </View>
      ))}
    </>
  )
}

/** Add another device: which kind, for the person's own devices, up to five. */
export const ChooseDeviceView: React.FC<
  SetupNames & { devices: number; onPlugin: () => void; onPhone: () => void; onBack: () => void }
> = ({ devices, onPlugin, onPhone, onBack, ...who }) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  const full = devices >= MOST_DEVICES
  return (
    <View style={styles.screen} testID={testIdWithKey('AddDevice')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {t('Devices.AddAnother')}
        </ThemedText>
        <ThemedText style={styles.text}>{copy('addAnotherWhy')}</ThemedText>
        <ThemedText style={styles.note}>{copy('addAnotherNotAPerson')}</ThemedText>
        {full ? (
          <ThemedText style={styles.text} testID={testIdWithKey('AddDeviceFull')}>
            {copy('addAnotherFull', names(who))}
          </ThemedText>
        ) : (
          <>
            <Pressable
              style={styles.row}
              onPress={onPlugin}
              accessibilityRole="button"
              testID={testIdWithKey('AddDevicePlugin')}
            >
              <ThemedText style={styles.rowTitle}>{t('Devices.BrowserPlugin')}</ThemedText>
              <ThemedText style={styles.note}>{copy('addAnotherPluginHint', names(who))}</ThemedText>
            </Pressable>
            <Pressable
              style={styles.row}
              onPress={onPhone}
              accessibilityRole="button"
              testID={testIdWithKey('AddDevicePhone')}
            >
              <ThemedText style={styles.rowTitle}>
                {t('Devices.AKeyringPhone', { appName: brand.identity.appName })}
              </ThemedText>
              <ThemedText style={styles.note}>{copy('addAnotherPhoneHint')}</ThemedText>
            </Pressable>
          </>
        )}
        <ThemedText style={styles.note}>{copy('devicesUpToFive', names(who))}</ThemedText>
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={t('Global.Back')}
          buttonType={ButtonType.Secondary}
          onPress={onBack}
          testID={testIdWithKey('AddDeviceBack')}
          accessibilityLabel={t('Global.Back')}
        />
      </View>
    </View>
  )
}

/** The browser plugin: three steps on the community's website, then Scan QR code. */
export const PluginStepsView: React.FC<SetupNames & { onScan: () => void; onBack: () => void }> = ({
  onScan,
  onBack,
  ...who
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('AddDevicePluginSteps')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {copy('pluginTitle')}
        </ThemedText>
        <Steps keys={['pluginStepSignIn', 'pluginStepAdd', 'pluginStepScan']} params={names(who)} />
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={t('Scan.ScanQRCode')}
          buttonType={ButtonType.Primary}
          onPress={onScan}
          testID={testIdWithKey('AddDevicePluginScan')}
          accessibilityLabel={t('Scan.ScanQRCode')}
        />
        <Button
          title={t('Global.Back')}
          buttonType={ButtonType.Secondary}
          onPress={onBack}
          testID={testIdWithKey('AddDevicePluginBack')}
          accessibilityLabel={t('Global.Back')}
        />
      </View>
    </View>
  )
}

/** Another phone: a new invite from another admin, and the same setup on that phone. Nothing is done here. */
export const PhoneStepsView: React.FC<SetupNames & { onDone: () => void; onBack: () => void }> = ({
  onDone,
  onBack,
  ...who
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('AddDevicePhoneSteps')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {copy('phoneTitle')}
        </ThemedText>
        <Steps keys={['phoneStepOpen', 'phoneStepInvite', 'phoneStepSetUp']} params={names(who)} />
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={t('Global.Done')}
          buttonType={ButtonType.Primary}
          onPress={onDone}
          testID={testIdWithKey('AddDevicePhoneDone')}
          accessibilityLabel={t('Global.Done')}
        />
        <Button
          title={t('Global.Back')}
          buttonType={ButtonType.Secondary}
          onPress={onBack}
          testID={testIdWithKey('AddDevicePhoneBack')}
          accessibilityLabel={t('Global.Back')}
        />
      </View>
    </View>
  )
}

/** Scan the website's step-up code, or paste it. `camera` is the scanner, when the phone allows one. */
export const ScanCodeView: React.FC<
  SetupNames & { camera?: React.ReactNode; line?: ApprovalCopyKey; onPaste: () => void; onBack: () => void }
> = ({ camera, line, onPaste, onBack, ...who }) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  return (
    <View style={styles.screen} testID={testIdWithKey('AddDeviceScan')}>
      <ScrollView contentContainerStyle={styles.body}>
        <ThemedText style={styles.title} accessibilityRole="header">
          {t('Scan.ScanQRCode')}
        </ThemedText>
        {camera ? <View style={styles.camera}>{camera}</View> : null}
        <ThemedText style={styles.note}>{t('Scan.WillScanAutomatically')}</ThemedText>
        {line ? (
          <ThemedText style={styles.error} accessibilityRole="alert" testID={testIdWithKey('AddDeviceScanLine')}>
            {copy(line, names(who))}
          </ThemedText>
        ) : null}
      </ScrollView>
      <View style={styles.buttons}>
        <Button
          title={t('PasteUrl.PasteFromClipboard')}
          buttonType={ButtonType.Secondary}
          onPress={onPaste}
          testID={testIdWithKey('AddDeviceScanPaste')}
          accessibilityLabel={t('PasteUrl.PasteFromClipboard')}
        />
        <Button
          title={t('Global.Back')}
          buttonType={ButtonType.Secondary}
          onPress={onBack}
          testID={testIdWithKey('AddDeviceScanBack')}
          accessibilityLabel={t('Global.Back')}
        />
      </View>
    </View>
  )
}

/** Reading the step-up from the community. */
export const ReadingCodeView: React.FC<SetupNames> = (who) => {
  const copy = useApprovalCopy()
  return (
    <View style={[styles.screen, styles.body]} testID={testIdWithKey('AddDeviceReading')}>
      <ActivityIndicator size="large" />
      <ThemedText style={styles.text}>{copy('checkingWith', names(who))}</ThemedText>
    </View>
  )
}
