/**
 * "Approvals on this phone" for one identity at one community (the drawings Alberto approved, 12-04, with his answers
 * of 12-30): whether this phone approves admin actions there, and the person's own devices that do, as the community's
 * signed list names them, "n of 5". A view: it draws the state it is given; ApprovalsOnPhone reads it.
 *
 * - Not set up: "Set up approvals".
 * - Set up: the devices that approve, this phone marked; "Add another device" below five, where there is somewhere to go.
 * - Removing a device is done on the community's website for now, and the screen says so.
 * - The list not read: this phone's own word for itself, and "Check now".
 *
 * @module trust-tasks/vtcApprover/screens/ApprovalsOnPhoneView
 */
import React from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'

import Button, { ButtonType } from '../../../../components/buttons/Button'
import { ThemedText } from '../../../../components/texts/ThemedText'
import { testIdWithKey } from '../../../../utils/testable'
import { localDate } from '../../screens/localTime'
import type { ListedApprover } from '../approverStatus'

import { useApprovalCopy } from './copy'
import MarkedLine from './MarkedLine'

/** The most devices a community keeps for one person (vtc-service `MAX_PER_SUBJECT`). */
export const MOST_DEVICES = 5

export type ApprovalsOnPhoneState =
  | { kind: 'checking' }
  /** The approvals switch is off: nothing is asked. */
  | { kind: 'off' }
  /** Approver keys live behind Face ID on an iPhone only. */
  | { kind: 'iphoneOnly' }
  /** No identity of this phone's at the community: nothing to set up. */
  | { kind: 'unknownCommunity' }
  | { kind: 'shown'; approves: boolean; checked: boolean; approvers?: ListedApprover[] }

export interface ApprovalsOnPhoneViewProps {
  state: ApprovalsOnPhoneState
  identityName: string
  communityName: string
  onSetUp: () => void
  onCheckNow: () => void
  /** "Add another device", where there is somewhere to go. */
  onAddAnother?: () => void
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 14 },
  title: { fontFamily: 'SourceSans3-Bold', fontSize: 24, lineHeight: 30, color: '#1F1F24' },
  heading: { fontFamily: 'SourceSans3-Bold', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  text: { fontFamily: 'SourceSans3-Regular', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  note: { fontFamily: 'SourceSans3-Regular', fontSize: 14, lineHeight: 19, color: '#5C5C66' },
  device: { borderWidth: 1, borderColor: '#E7E7E9', borderRadius: 12, padding: 12, gap: 2 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  list: { gap: 10 },
})

/** One device on the list: its label, else its key; this phone marked; when the community bound it. */
const DeviceRow: React.FC<{ approver: ListedApprover }> = ({ approver }) => {
  const { t } = useTranslation()
  const added = approver.enrolledAt && !Number.isNaN(Date.parse(approver.enrolledAt)) ? approver.enrolledAt : undefined
  return (
    <View style={styles.device} testID={testIdWithKey('ApprovalsDevice')}>
      <MarkedLine style={styles.heading} text={approver.label ?? approver.approverDid} />
      {approver.thisPhone ? (
        <ThemedText style={styles.note} testID={testIdWithKey('ApprovalsDeviceThisPhone')}>
          {t('Devices.ThisPhone')}
        </ThemedText>
      ) : null}
      {added ? <ThemedText style={styles.note}>{t('Devices.Added', { date: localDate(added) })}</ThemedText> : null}
    </View>
  )
}

const ApprovalsOnPhoneView: React.FC<ApprovalsOnPhoneViewProps> = ({
  state,
  identityName,
  communityName,
  onSetUp,
  onCheckNow,
  onAddAnother,
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  const names = { identity: identityName, community: communityName }

  return (
    <ScrollView contentContainerStyle={styles.body} testID={testIdWithKey('ApprovalsOnPhone')}>
      <ThemedText style={styles.title} accessibilityRole="header">
        {copy('onPhoneTitle')}
      </ThemedText>
      {state.kind === 'checking' ? (
        <View testID={testIdWithKey('ApprovalsChecking')}>
          <ActivityIndicator size="large" />
          <ThemedText style={styles.text}>{copy('checkingWith', names)}</ThemedText>
        </View>
      ) : state.kind === 'off' ? (
        <ThemedText style={styles.text} testID={testIdWithKey('ApprovalsOff')}>
          {copy('onPhoneOff')}
        </ThemedText>
      ) : state.kind === 'iphoneOnly' ? (
        <ThemedText style={styles.text} testID={testIdWithKey('ApprovalsIphoneOnly')}>
          {copy('refusalIphoneOnly')}
        </ThemedText>
      ) : state.kind === 'unknownCommunity' ? (
        <ThemedText style={styles.text} testID={testIdWithKey('ApprovalsUnknownCommunity')}>
          {copy('resultUnknownCommunity')}
        </ThemedText>
      ) : (
        <>
          <View testID={testIdWithKey('ApprovalsStatus')}>
            <ThemedText style={styles.text}>
              {copy(state.approves ? 'onPhoneApproves' : 'onPhoneDoesNotApprove')}
            </ThemedText>
            {state.approves ? <ThemedText style={styles.note}>{copy('onPhoneFor', names)}</ThemedText> : null}
          </View>
          {!state.approves ? (
            <Button
              title={copy('setupTitle')}
              buttonType={ButtonType.Primary}
              onPress={onSetUp}
              testID={testIdWithKey('ApprovalsSetUp')}
              accessibilityLabel={copy('setupTitle')}
            />
          ) : null}
          {state.approvers ? (
            <View style={styles.list} testID={testIdWithKey('ApprovalsDevices')}>
              <View style={styles.headingRow}>
                <ThemedText style={styles.heading}>{copy('devicesTitle')}</ThemedText>
                <ThemedText style={styles.note} testID={testIdWithKey('ApprovalsDevicesCount')}>
                  {copy('devicesCount', { count: String(state.approvers.length) })}
                </ThemedText>
              </View>
              {state.approvers.map((approver) => (
                <DeviceRow key={approver.approverDid} approver={approver} />
              ))}
              <ThemedText style={styles.note}>{copy('devicesUpToFive', names)}</ThemedText>
              <ThemedText style={styles.note}>{copy('devicesRemoveOnWebsite', names)}</ThemedText>
              {state.approves && onAddAnother ? (
                state.approvers.length >= MOST_DEVICES ? (
                  <ThemedText style={styles.note} testID={testIdWithKey('ApprovalsDevicesFull')}>
                    {copy('addAnotherFull', names)}
                  </ThemedText>
                ) : (
                  <Button
                    title={t('Devices.AddAnother')}
                    buttonType={ButtonType.Secondary}
                    onPress={onAddAnother}
                    testID={testIdWithKey('ApprovalsAddAnother')}
                    accessibilityLabel={t('Devices.AddAnother')}
                  />
                )
              ) : null}
            </View>
          ) : !state.checked ? (
            <View style={styles.list} testID={testIdWithKey('ApprovalsNotChecked')}>
              <ThemedText style={styles.text}>{copy('refusalCommunityUnread')}</ThemedText>
              <Button
                title={copy('checkNow')}
                buttonType={ButtonType.Secondary}
                onPress={onCheckNow}
                testID={testIdWithKey('ApprovalsCheckNow')}
                accessibilityLabel={copy('checkNow')}
              />
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  )
}

export default ApprovalsOnPhoneView
