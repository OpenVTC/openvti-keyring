/**
 * The devices that run your agent (own_agent_subtask.md §4;
 * new-phone-new-device-plan.md §B): this phone first, then the others, each
 * with its name, what it is and when it was last seen. The way back in after
 * a lost phone: another device opens this list and removes the lost one.
 *
 * Remove is an owner act: the controller asks for Face ID first and sends
 * nothing without it. Removing cuts the device's access (and, for a
 * registered phone, asks it to erase its copy), and it leaves the list. This
 * phone is never offered for removal, only renamed. Refusals are worded by
 * reason, beside the list.
 *
 * @module trust-tasks/screens/VtaDevices
 */
import { useAgent } from '@bifold/react-hooks'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import React, { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import Button, { ButtonType } from '../../../components/buttons/Button'
import { ThemedText } from '../../../components/texts/ThemedText'
import { useTheme } from '../../../contexts/theme'
import { Screens } from '../../../types/navigators'
import { testIdWithKey } from '../../../utils/testable'
import { listedAiAgents } from '../../connected-agents/listedAgents'
import { vtaAgent, type KeyChangeReport } from '../module/vtaAgent'
import { devicesOfTheOwner, type AgentDevice } from '../module/vtaDevices'
import { deviceRefusalOf } from '../module/vtaOwner'

import { DeviceNamePrompt } from './DeviceNamePrompt'
import { DeviceRow } from './DeviceRow'
import { keyChangeSaid } from './keyChangeWords'
import { LostPhoneCard, type KeyChangeSaid, type RotationSupport } from './LostPhoneCard'
import { deviceViewOf } from './deviceWords'
import { didHashKey } from './testIdKey'
import { useRoomAboveTabBar } from './aboveTabBar'
import ApproverWaitNote from './ApproverWaitNote'

/**
 * A row's handle for tests: {@link didHashKey} of the device's whole DID. Not
 * its tail: two did:peer:2 keys on one mediator share their last characters.
 */
export const deviceKey = (did: string): string => didHashKey(did)

export { deviceNameKey } from './deviceWords'

/**
 * A device action's refusal in words: a cancelled Face ID says nothing, no
 * screen lock says how to set one, and the agent's refusals by reason.
 */
export const deviceErrorWords = (
  e: unknown,
  t: (key: string, options?: Record<string, unknown>) => string
): string | undefined => {
  if (e instanceof Error && e.name === 'OwnerNotConfirmed') {
    const reason = (e as { reason?: string }).reason
    return reason === 'cancelled'
      ? undefined
      : reason === 'unavailable'
        ? t(Platform.OS === 'ios' ? 'CreateAgent.NeedsScreenLockIos' : 'CreateAgent.NeedsScreenLockAndroid')
        : t('CreateAgent.NotConfirmed')
  }
  const refusal = deviceRefusalOf(e)
  return t(`CreateAgent.Device.${refusal.reason}`, { code: refusal.code ?? '' })
}

/** This phone first; the rest in the agent's order. */
const thisPhoneFirst = (devices: AgentDevice[]): AgentDevice[] => [
  ...devices.filter((d) => d.isThisPhone),
  ...devices.filter((d) => !d.isThisPhone),
]

const VtaDevices: React.FC = () => {
  // The tab bar draws over the page: the last line scrolls clear of it.
  const roomAboveTabBar = useRoomAboveTabBar()
  const { t } = useTranslation()
  const { agent } = useAgent()
  const { ColorPalette } = useTheme()
  const [devices, setDevices] = useState<AgentDevice[] | undefined>()
  const [error, setError] = useState<string | undefined>()
  const [removed, setRemoved] = useState<string | undefined>()
  const [busy, setBusy] = useState<string | undefined>()
  /** Whose name is being changed: this phone (its own record) or another device (its label). */
  const [renaming, setRenaming] = useState<AgentDevice | undefined>()
  const [rotation, setRotation] = useState<RotationSupport | undefined>()
  /** The last change of keys here: pressing again carries it on, and does not change again what it changed. */
  const keyChange = useRef<KeyChangeReport | undefined>(undefined)
  const [moreToChange, setMoreToChange] = useState(false)
  /** A new card for each phone removed: that phone may have copies of the keys an earlier change made. */
  const [lostCard, setLostCard] = useState(0)
  const navigation = useNavigation()

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: ColorPalette.brand.primaryBackground },
    content: { padding: 20, paddingBottom: 20 + roomAboveTabBar, gap: 16 },
    error: { color: ColorPalette.semantic.error },
    muted: { color: ColorPalette.grayscale.mediumGrey },
  })

  const wordsFor = useCallback((e: unknown) => deviceErrorWords(e, t), [t])

  // The list's own failure, apart from an act's: it is what Try again re-reads.
  const [listFailed, setListFailed] = useState(false)
  const load = useCallback(async () => {
    if (!agent) return
    setError(undefined)
    setListFailed(false)
    try {
      // An AI agent this phone lists under AI agents is managed there, and is not repeated here.
      const [all, listed] = await Promise.all([vtaAgent.agentDevices(agent), listedAiAgents(agent)])
      setDevices(thisPhoneFirst(devicesOfTheOwner(all, listed)))
    } catch (e) {
      setListFailed(true)
      // An agent that didn't answer in time is said plainly, with Try again
      // (IN-124), as Restore cards says it.
      setError(deviceRefusalOf(e).reason === 'noAnswer' ? t('Devices.ListNoAnswer') : wordsFor(e))
    }
  }, [agent, wordsFor, t])

  useFocusEffect(
    useCallback(() => {
      void load()
      if (agent) void vtaAgent.canRotatePersonaKeys(agent).then(setRotation)
      // Back from bringing identities back: theirs are still to change.
      if (agent && keyChange.current) void vtaAgent.hasKeysToChange(agent, keyChange.current).then(setMoreToChange)
    }, [load, agent])
  )

  /**
   * A lost phone's second step (new-phone-new-device-plan.md §D): every
   * identity's keys, behind one owner check. What was changed and what was not
   * is said, and the button stays only where trying again can help.
   */
  const onRotate = async (): Promise<KeyChangeSaid> => {
    if (!agent) return { lines: [], again: true, bringBack: false }
    const report = await vtaAgent.rotateAllPersonaKeys(agent, keyChange.current)
    keyChange.current = report
    setMoreToChange(false)
    return keyChangeSaid(report, t)
  }

  const onRemove = async (device: AgentDevice) => {
    if (!agent) return
    setError(undefined)
    setRemoved(undefined)
    setBusy(device.did)
    try {
      const { mode } = await vtaAgent.removeAgentDevice(agent, device)
      keyChange.current = undefined
      setMoreToChange(false)
      setLostCard((n) => n + 1)
      const name = deviceViewOf(device, t).name
      setRemoved(
        t(mode === 'wiped' ? 'Devices.RemovedWiped' : 'Devices.Removed', {
          device: name,
          interpolation: { escapeValue: false },
        })
      )
      await load()
    } catch (e) {
      setError(wordsFor(e))
    } finally {
      setBusy(undefined)
    }
  }

  const onRename = async (name: string) => {
    if (!agent || !renaming) return
    setError(undefined)
    setBusy('rename')
    try {
      if (renaming.isThisPhone) await vtaAgent.renameThisDevice(agent, name)
      else await vtaAgent.renameAgentDevice(agent, renaming.did, name)
      // Busy until the list read back shows it: closing first showed the old
      // name for a moment (226 gate). A failed read closes it all the same —
      // the name is saved, and load() says why the list is not there.
      await load()
      setRenaming(undefined)
    } catch (e) {
      setError(wordsFor(e))
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} testID={testIdWithKey('AgentDeviceList')}>
        {/* A held task waits here as anywhere: who it waits on (off with the trusted-approvers switch). */}
        <ApproverWaitNote />
        <ThemedText>{t('Devices.Intro')}</ThemedText>
        <Button
          title={t('Devices.AddAnother')}
          buttonType={ButtonType.Primary}
          onPress={() =>
            (navigation as unknown as { navigate: (n: string, p?: object) => void }).navigate(Screens.VtaCreateAgent, {
              addDevice: true,
            })
          }
          testID={testIdWithKey('AgentDeviceAdd')}
        />
        {removed ? <ThemedText testID={testIdWithKey('AgentDeviceRemoved')}>{removed}</ThemedText> : null}
        {error ? (
          <ThemedText style={styles.error} testID={testIdWithKey('AgentDeviceError')}>
            {error}
          </ThemedText>
        ) : null}
        {listFailed && devices === undefined ? (
          <Button
            title={t('VtaLink.TryAgain')}
            buttonType={ButtonType.Secondary}
            onPress={() => void load()}
            testID={testIdWithKey('AgentDeviceListTryAgain')}
          />
        ) : null}
        {devices === undefined && !error ? <ActivityIndicator color={ColorPalette.brand.primary} /> : null}
        {renaming ? (
          <DeviceNamePrompt
            key={renaming.did}
            initial={deviceViewOf(renaming, t).name}
            onSave={(name) => void onRename(name)}
            busy={busy === 'rename'}
            other={!renaming.isThisPhone}
          />
        ) : null}
        {devices?.map((device) => (
          <DeviceRow
            key={device.did}
            device={deviceViewOf(device, t)}
            onRemove={() => void onRemove(device)}
            onRename={() => setRenaming(device)}
            busy={busy === device.did}
            disabled={busy !== undefined}
          />
        ))}
        {/* Also when only this phone is left: a lost phone that never
            registered is gone from the list once revoked, and its keys
            still want changing. */}
        {devices ? (
          <LostPhoneCard
            key={lostCard}
            rotation={rotation}
            onRotate={onRotate}
            moreToChange={moreToChange}
            onBringBack={() =>
              (navigation as unknown as { navigate: (n: string) => void }).navigate(Screens.VtaAgentSettings)
            }
            errorOf={wordsFor}
          />
        ) : null}
        {devices?.length === 1 ? (
          <ThemedText style={styles.muted} testID={testIdWithKey('AgentDeviceOnlyThis')}>
            {t('Devices.OnlyThisPhone')}
          </ThemedText>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

export default VtaDevices
