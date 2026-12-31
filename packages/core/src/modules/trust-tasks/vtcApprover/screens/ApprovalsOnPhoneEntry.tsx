/**
 * Where approvals start, on a community's page: the row "Approvals on this phone", and, once, a nudge to set it up.
 * Both only for an admin of the community, by its role card, and only while approvals are switched on.
 *
 * - The row says whether this phone approves here, from its own records only (never the community's list).
 * - The nudge shows while this phone does not approve here, until the person taps Set up or Not now: then never again
 *   for that community and identity.
 *
 * @module trust-tasks/vtcApprover/screens/ApprovalsOnPhoneEntry
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useAgent } from '@bifold/react-hooks'
import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import Button, { ButtonType } from '../../../../components/buttons/Button'
import { ThemedText } from '../../../../components/texts/ThemedText'
import { Screens } from '../../../../types/navigators'
import { testIdWithKey } from '../../../../utils/testable'
import type { VtiMembership } from '../../module/VtiCommunityStore'
import { roleNameOf } from '../../module/vtiInbox'
import { GenericRecordsApproverStore, type ApproverRecordStore } from '../approverRecords'
import { isVtcApproverEnabled } from '../vtcApproverFlag'

import { useApprovalCopy } from './copy'

/** The screen "Approvals on this phone" is registered under. */
export const APPROVALS_ON_PHONE_SCREEN = Screens.VtcApprovalsOnPhone

const NUDGE_SEEN = 'vtcApprover.nudgeSeen'
const nudgeKey = (communityDid: string, identityDid: string) => `${NUDGE_SEEN}:${communityDid}:${identityDid}`

/**
 * An admin here, as the role card says: the role card's own role when the community sent one, else the membership's.
 * Upstream reads roles with or without `custom:`, so the prefix is not part of the name.
 */
export function adminHere(membership: Pick<VtiMembership, 'role' | 'roleVec'>): boolean {
  const role = (membership.roleVec ? roleNameOf(membership.roleVec) : undefined) ?? membership.role
  return typeof role === 'string' && role.replace(/^custom:/, '') === 'admin'
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: '#E7E7E9', borderRadius: 12, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: 'SourceSans3-Bold', fontSize: 17, lineHeight: 23, color: '#1F1F24' },
  status: { fontFamily: 'SourceSans3-Regular', fontSize: 15, lineHeight: 20, color: '#5C5C66' },
  text: { fontFamily: 'SourceSans3-Regular', fontSize: 16, lineHeight: 22, color: '#1F1F24' },
  buttons: { gap: 10 },
})

export interface ApprovalsOnPhoneEntryProps {
  communityDid: string
  /** The community's name, as this phone shows it. */
  communityName: string
  membership: Pick<VtiMembership, 'role' | 'roleVec' | 'personaDid'>
  /** Open "Approvals on this phone". */
  onOpen: () => void
  /** This phone's approver records (tests); else the agent's. */
  records?: ApproverRecordStore
}

/** The row, and the one-time nudge, or nothing when it is not an admin's or approvals are off. */
const ApprovalsOnPhoneEntry: React.FC<ApprovalsOnPhoneEntryProps> = ({
  communityDid,
  communityName,
  membership,
  onOpen,
  records,
}) => {
  const copy = useApprovalCopy()
  const { t } = useTranslation()
  const { agent } = useAgent()
  const shown = isVtcApproverEnabled() && adminHere(membership)
  const identityDid = membership.personaDid
  // Unknown until read: neither "approves" nor "not set up", and no nudge, until this phone's records say.
  const [approves, setApproves] = useState<boolean>()
  const [nudgeSeen, setNudgeSeen] = useState<boolean>()

  useEffect(() => {
    if (!shown) return
    let live = true
    const store = records ?? (agent ? new GenericRecordsApproverStore(agent) : undefined)
    const read = store ? store.list() : Promise.reject(new Error('no agent'))
    read
      .then((list) =>
        list.some((r) => r.communityDid === communityDid && r.identityDid === identityDid && r.state === 'enrolled')
      )
      .then(
        (yes) => live && setApproves(yes),
        () => live && setApproves(undefined)
      )
    AsyncStorage.getItem(nudgeKey(communityDid, identityDid)).then(
      (seen) => live && setNudgeSeen(seen !== null),
      // Not readable: not shown, rather than shown again every time.
      () => live && setNudgeSeen(true)
    )
    return () => {
      live = false
    }
  }, [shown, records, agent, communityDid, identityDid])

  const seen = useCallback(() => {
    setNudgeSeen(true)
    AsyncStorage.setItem(nudgeKey(communityDid, identityDid), new Date().toISOString()).catch(() => undefined)
  }, [communityDid, identityDid])

  if (!shown) return null
  const status = approves === undefined ? undefined : approves ? copy('onPhoneStatusApproves') : copy('setupNotSetUp')
  return (
    <View style={styles.buttons}>
      {approves === false && nudgeSeen === false ? (
        <View style={styles.card} testID={testIdWithKey('ApprovalsOnPhoneNudge')}>
          <ThemedText style={styles.text}>{copy('onPhoneAdminNudge', { community: communityName })}</ThemedText>
          <Button
            title={copy('onPhoneSetUp')}
            buttonType={ButtonType.Primary}
            onPress={() => {
              seen()
              onOpen()
            }}
            testID={testIdWithKey('ApprovalsOnPhoneNudgeSetUp')}
            accessibilityLabel={copy('onPhoneSetUp')}
          />
          <Button
            title={t('Global.NotNow')}
            buttonType={ButtonType.Secondary}
            onPress={seen}
            testID={testIdWithKey('ApprovalsOnPhoneNudgeNotNow')}
            accessibilityLabel={t('Global.NotNow')}
          />
        </View>
      ) : null}
      <Pressable
        style={[styles.card, styles.row]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={status ? `${copy('onPhoneTitle')}, ${status}` : copy('onPhoneTitle')}
        testID={testIdWithKey('ApprovalsOnPhoneRow')}
      >
        <ThemedText style={styles.title}>{copy('onPhoneTitle')}</ThemedText>
        {status ? (
          <ThemedText style={styles.status} testID={testIdWithKey('ApprovalsOnPhoneStatus')}>
            {status}
          </ThemedText>
        ) : null}
      </Pressable>
    </View>
  )
}

export default ApprovalsOnPhoneEntry
