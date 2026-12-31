/**
 * "Approvals on this phone", the screen registered as `VtcApprovalsOnPhone` (the community page's row and nudge open
 * it). It reads where this phone stands with the community (readApprovers: the community's signed list, settling this
 * phone's keys by it) and runs setting up (SetupApprovalsFlow, with enrolApprover).
 *
 * Reading the list can delete this phone's own approver key, by the rules in approverStatus: an enrolled key the
 * community's signed list no longer names, or a key sent a day before the community signed and still not on it. So the
 * approvals switch is read here too, first, whoever opened the screen: off, nothing is asked, signed or settled.
 *
 * @module trust-tasks/vtcApprover/screens/ApprovalsOnPhone
 */
import type { Agent } from '@credo-ts/core'
import { useAgent } from '@bifold/react-hooks'
import type { RouteProp } from '@react-navigation/native'
import { useRoute } from '@react-navigation/native'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Screens, type MyAgentStackParams } from '../../../../types/navigators'

import { joinKnown, useCommunityJourney } from '../../module/communityJourney'
import { agentSignInSteps, type PersonaSignInIdentity } from '../../module/signInSteps'
import { communityLabelOf } from '../../screens/communityName'
import { ApproverKeys } from '../approverKey'
import { GenericRecordsApproverStore } from '../approverRecords'
import { checkAnswer } from '../answerCheck'
import { approveStepUp, declineStepUp, readHandoff, type Answered } from '../approveFlow'
import { readApprovers, type ApproverList } from '../approverStatus'
import { approverKeysAvailable } from '../availability'
import { CommunityReader } from '../communityPost'
import { enrolApprover, type EnrolResult } from '../enrolFlow'
import type { ShownStepUp } from '../shownStepUp'
import { isVtcApproverEnabled } from '../vtcApproverFlag'

import ApprovalsOnPhoneView, { type ApprovalsOnPhoneState } from './ApprovalsOnPhoneView'
import AddApproverDevice, { type AddDeviceDeps } from './AddApproverDevice'
import { resultOfAnswer, resultOfError } from './resultOf'
import SetupApprovalsFlow from './SetupApprovalsFlow'

/** What the screen asks of the phone: given by the screen below, faked in tests. */
export type ApprovalsOnPhoneDeps = {
  /**
   * The approvals switch is on. Read first, before anything else: off, the screen asks the community nothing, so
   * nothing is signed, sent or settled, and no key is ever deleted from here.
   */
  enabled: () => boolean
  /** Approver keys can live on this phone (an iPhone, behind Face ID). */
  available: () => boolean
  /** The identity this phone acts as at the community: the membership's persona, on one of its agents. */
  findIdentity: () => Promise<PersonaSignInIdentity | undefined>
  read: (identity: PersonaSignInIdentity) => Promise<ApproverList>
  enrol: (
    identity: PersonaSignInIdentity,
    invite: { link: string; claimCode: string },
    prompt: string
  ) => Promise<EnrolResult>
  /** Adding another device, as this identity: reading a step-up code, and answering it. */
  addDevice?: (identity: PersonaSignInIdentity) => AddDeviceDeps
}

export interface ApprovalsOnPhoneForProps {
  communityDid?: string
  communityName: string
  deps: ApprovalsOnPhoneDeps
  /** "Add another device", where there is somewhere to go. */
  onAddAnother?: (identity: PersonaSignInIdentity) => void
}

/** The screen for one community, with what it asks of the phone given. */
export const ApprovalsOnPhoneFor: React.FC<ApprovalsOnPhoneForProps> = ({
  communityDid,
  communityName,
  deps,
  onAddAnother,
}) => {
  const [state, setState] = useState<ApprovalsOnPhoneState>({ kind: 'checking' })
  const [identity, setIdentity] = useState<PersonaSignInIdentity>()
  const [settingUp, setSettingUp] = useState(false)
  const [adding, setAdding] = useState(false)
  // A read still running when a newer one starts, or when the screen closes, is not shown.
  const reading = useRef(0)

  const check = useCallback(async () => {
    const mine = ++reading.current
    const shown = (next: ApprovalsOnPhoneState) => mine === reading.current && setState(next)
    setState({ kind: 'checking' })
    if (!deps.enabled()) return shown({ kind: 'off' })
    if (!deps.available()) return shown({ kind: 'iphoneOnly' })
    const found = await deps.findIdentity().catch(() => undefined)
    if (mine !== reading.current) return
    setIdentity(found)
    if (!found) return shown({ kind: 'unknownCommunity' })
    const list = await deps.read(found).catch(() => undefined)
    shown(list ? { kind: 'shown', ...list } : { kind: 'shown', approves: false, checked: false })
  }, [deps])

  useEffect(() => {
    void check()
    return () => {
      reading.current += 1
    }
  }, [check])

  const identityName = identity?.label ?? identity?.did ?? ''
  // Add another device: the caller's, else this screen's own, when the phone can add one.
  const addAnother =
    onAddAnother ?? (deps.addDevice && communityDid ? (_identity: PersonaSignInIdentity) => setAdding(true) : undefined)

  if (adding && identity && communityDid && deps.addDevice && deps.enabled()) {
    return (
      <AddApproverDevice
        communityDid={communityDid}
        identityName={identityName}
        communityName={communityName}
        devices={state.kind === 'shown' ? (state.approvers?.length ?? 0) : 0}
        deps={deps.addDevice(identity)}
        onDone={() => {
          setAdding(false)
          void check()
        }}
      />
    )
  }

  if (settingUp && identity && deps.enabled()) {
    return (
      <SetupApprovalsFlow
        identityName={identityName}
        communityName={communityName}
        enrol={(invite, prompt) => {
          // Checked again at the send: the switch can go off while the setup is open.
          if (!deps.enabled()) return Promise.reject(new Error('approvals are switched off'))
          return deps.enrol(identity, invite, prompt)
        }}
        onClose={() => {
          setSettingUp(false)
          void check()
        }}
        onCheckNow={() => {
          setSettingUp(false)
          void check()
        }}
        onAddAnother={
          addAnother
            ? () => {
                setSettingUp(false)
                addAnother(identity)
              }
            : undefined
        }
      />
    )
  }
  return (
    <ApprovalsOnPhoneView
      state={state}
      identityName={identityName}
      communityName={communityName}
      onSetUp={() => setSettingUp(true)}
      onCheckNow={() => void check()}
      onAddAnother={addAnother && identity ? () => addAnother(identity) : undefined}
    />
  )
}

/** The phone's own answers, for an agent. */
export function agentApprovalsDeps(
  agent: Agent,
  communityDid: string,
  personaDid: string | undefined
): ApprovalsOnPhoneDeps {
  const keys = new ApproverKeys(new GenericRecordsApproverStore(agent))
  const communities = new CommunityReader(agent)
  const place = (identity: PersonaSignInIdentity) => ({ agent, identity, communityDid, keys, communities })
  return {
    enabled: isVtcApproverEnabled,
    available: approverKeysAvailable,
    findIdentity: async () => {
      if (!personaDid) return undefined
      const { identities = [] } = await agentSignInSteps(agent).community(communityDid)
      return identities.find(
        (identity): identity is PersonaSignInIdentity => identity.source !== 'farm' && identity.did === personaDid
      )
    },
    read: (identity) => readApprovers(place(identity)),
    enrol: (identity, invite, prompt) => enrolApprover(invite, place(identity), prompt),
    addDevice: (identity) => {
      const answering = { agent, identity, keys, communities }
      // What the answer came to, said as the approve flow says it: "approved" only from the community's signed reply.
      const said = async (answered: Promise<Answered>, shown: ShownStepUp) => {
        try {
          const { answer, sent } = await answered
          return resultOfAnswer(await checkAnswer(answer, shown, sent, communities))
        } catch (error) {
          return resultOfError(error)
        }
      }
      return {
        readHandoff: (handoff) => readHandoff(handoff, answering),
        approve: (shown, prompt) => said(approveStepUp(shown, answering, prompt), shown),
        decline: (shown) => said(declineStepUp(shown, answering), shown),
      }
    },
  }
}

const styles = StyleSheet.create({ screen: { flex: 1 } })

/** The registered screen: the community from the route, the persona from this phone's membership there. */
const ApprovalsOnPhone: React.FC = () => {
  const { t } = useTranslation()
  const { params } = useRoute<RouteProp<MyAgentStackParams, Screens.VtcApprovalsOnPhone>>()
  const communityDid = params.communityDid
  const { agent } = useAgent()
  const { journey } = useCommunityJourney(agent, communityDid)
  const join = joinKnown(journey)
  const personaDid = join?.kind === 'member' ? join.membership.personaDid : undefined
  const known = join !== undefined
  const deps = useMemo(
    () => (agent && known ? agentApprovalsDeps(agent, communityDid, personaDid) : undefined),
    [agent, known, communityDid, personaDid]
  )
  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right', 'bottom']}>
      {deps ? (
        <ApprovalsOnPhoneFor
          communityDid={communityDid}
          communityName={communityLabelOf(communityDid, t)}
          deps={deps}
        />
      ) : (
        <ApprovalsOnPhoneView
          state={{ kind: 'checking' }}
          identityName=""
          communityName={communityLabelOf(communityDid, t)}
          onSetUp={() => undefined}
          onCheckNow={() => undefined}
        />
      )}
    </SafeAreaView>
  )
}

export default ApprovalsOnPhone
