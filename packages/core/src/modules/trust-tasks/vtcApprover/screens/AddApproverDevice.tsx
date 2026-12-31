/**
 * Add another device, run: choose the browser plugin or another phone; for the plugin, its steps, then the website's
 * step-up code, scanned or pasted, read from the community once and put to the person on the approve screen.
 *
 * - A code is read on the phone first (readStepUpLink): one that isn't a step-up code, or is another community's, is
 *   said on the scan screen and nothing is signed or sent.
 * - A good code is read from the community once (the first reading spends it), then the step-up's own checks run.
 * - Approve asks for Face ID; a cancelled Face ID goes back to the request.
 * - Another phone is steps only: a new invite from another admin, and the same setup on that phone.
 *
 * @module trust-tasks/vtcApprover/screens/AddApproverDevice
 */
import Clipboard from '@react-native-clipboard/clipboard'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import { PERMISSIONS, RESULTS, request } from 'react-native-permissions'

import ScanCamera from '../../../../components/misc/ScanCamera'
import { localClock } from '../../screens/localTime'
import type { ShownStepUp } from '../shownStepUp'
import { readStepUpLink, type StepUpHandoff } from '../stepUpLink'

import ApprovalResultView from './ApprovalResultView'
import ApproveRequestView from './ApproveRequestView'
import { useApprovalCopy, type ApprovalCopyKey } from './copy'
import type { ApprovalResult } from './resultOf'
import { resultOfError } from './resultOf'
import type { SetupNames } from './SetupApprovalsViews'
import {
  ChooseDeviceView,
  PhoneStepsView,
  PluginStepsView,
  ReadingCodeView,
  ScanCodeView,
} from './AddApproverDeviceViews'

/** What adding a device asks of the phone: the community's step-up by a code, and the answer to it. */
export type AddDeviceDeps = {
  readHandoff: (handoff: StepUpHandoff) => Promise<ShownStepUp>
  /** Approve with Face ID, asking with `prompt`; the result to show. */
  approve: (shown: ShownStepUp, prompt: string) => Promise<ApprovalResult>
  decline: (shown: ShownStepUp) => Promise<ApprovalResult>
}

export interface AddApproverDeviceProps extends SetupNames {
  communityDid: string
  /** How many devices approve for the person here now, as the community's list says. */
  devices: number
  deps: AddDeviceDeps
  onDone: () => void
  /** The scanner: given what to do with a code. A camera by default. */
  camera?: (onLink: (link: string) => void) => React.ReactNode
  readClipboard?: () => Promise<string>
  clock?: () => number
}

/** The camera, once the phone allows it, one code per scan. */
export const ApproverScanCamera: React.FC<{ onLink: (link: string) => void }> = ({ onLink }) => {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => {
    let live = true
    const camera = Platform.OS === 'ios' ? PERMISSIONS.IOS.CAMERA : PERMISSIONS.ANDROID.CAMERA
    request(camera)
      .then((result) => live && setAllowed(result === RESULTS.GRANTED))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])
  const taken = useRef(false)
  const handleCodeScan = useCallback(
    async (value: string) => {
      if (taken.current) return
      taken.current = true
      onLink(value)
    },
    [onLink]
  )
  return allowed ? <ScanCamera handleCodeScan={handleCodeScan} /> : null
}

type Step =
  | { at: 'choose' }
  | { at: 'plugin' }
  | { at: 'phone' }
  | { at: 'scan'; line?: ApprovalCopyKey; attempt: number }
  | { at: 'reading' }
  | { at: 'approve'; shown: ShownStepUp; busy: boolean }
  | { at: 'result'; result: Exclude<ApprovalResult, { kind: 'cancelled' }> }

const AddApproverDevice: React.FC<AddApproverDeviceProps> = ({
  communityDid,
  devices,
  deps,
  onDone,
  camera = (onLink) => <ApproverScanCamera onLink={onLink} />,
  readClipboard = Clipboard.getString,
  clock = Date.now,
  ...who
}) => {
  const copy = useApprovalCopy()
  // Re-drawn on a language change, so the "Answer by" time follows it.
  useTranslation()
  const [step, setStep] = useState<Step>({ at: 'choose' })
  // One code read at a time: the first reading spends it.
  const reading = useRef(false)

  const toScan = useCallback(
    (line?: ApprovalCopyKey) =>
      setStep((was) => ({ at: 'scan', ...(line ? { line } : {}), attempt: was.at === 'scan' ? was.attempt + 1 : 0 })),
    []
  )

  const onLink = useCallback(
    async (text: string) => {
      if (reading.current) return
      const read = readStepUpLink(text, clock())
      if ('problem' in read) return toScan(read.problem === 'expired' ? 'refusalExpired' : 'scanNotStepUp')
      // Another community's code is not read here: this screen is for this one.
      if (read.handoff.communityDid !== communityDid) return toScan('scanNotStepUp')
      reading.current = true
      setStep({ at: 'reading' })
      try {
        const shown = await deps.readHandoff(read.handoff)
        setStep({ at: 'approve', shown, busy: false })
      } catch (error) {
        // Reading never approves: a read that failed after sending is not "may have gone through".
        const result = resultOfError(error)
        const said =
          result.kind === 'refused' || result.kind === 'linksUnread'
            ? result
            : ({ kind: 'refused', words: 'refusalOther' } as const)
        setStep({ at: 'result', result: said })
      } finally {
        reading.current = false
      }
    },
    [clock, communityDid, deps, toScan]
  )

  const onPaste = useCallback(async () => {
    const text = (await readClipboard().catch(() => '')).trim()
    if (text) await onLink(text)
  }, [readClipboard, onLink])

  const answer = useCallback(
    async (shown: ShownStepUp, how: 'approve' | 'decline') => {
      setStep({ at: 'approve', shown, busy: true })
      const result = how === 'approve' ? await deps.approve(shown, copy('approveTitle')) : await deps.decline(shown)
      // A cancelled Face ID is not an answer: back to the request.
      setStep(result.kind === 'cancelled' ? { at: 'approve', shown, busy: false } : { at: 'result', result })
    },
    [deps, copy]
  )

  switch (step.at) {
    case 'choose':
      return (
        <ChooseDeviceView
          {...who}
          devices={devices}
          onPlugin={() => setStep({ at: 'plugin' })}
          onPhone={() => setStep({ at: 'phone' })}
          onBack={onDone}
        />
      )
    case 'plugin':
      return <PluginStepsView {...who} onScan={() => toScan()} onBack={() => setStep({ at: 'choose' })} />
    case 'phone':
      return <PhoneStepsView {...who} onDone={onDone} onBack={() => setStep({ at: 'choose' })} />
    case 'scan':
      return (
        <ScanCodeView
          {...who}
          // Keyed by attempt: a new camera for each try, as one camera takes one code.
          camera={<React.Fragment key={step.attempt}>{camera((link) => void onLink(link))}</React.Fragment>}
          line={step.line}
          onPaste={() => void onPaste()}
          onBack={() => setStep({ at: 'plugin' })}
        />
      )
    case 'reading':
      return <ReadingCodeView {...who} />
    case 'approve':
      return (
        <ApproveRequestView
          communityName={who.communityName}
          identityName={who.identityName}
          operation={step.shown.operation}
          reason={step.shown.reason}
          answerBy={localClock(new Date(step.shown.expiresAt).toISOString())}
          busy={step.busy}
          onApprove={() => void answer(step.shown, 'approve')}
          onDecline={() => void answer(step.shown, 'decline')}
        />
      )
    case 'result':
      return (
        <ApprovalResultView
          result={step.result}
          communityName={who.communityName}
          note={step.result.kind === 'approved' ? copy('pluginGoBack') : undefined}
          onDone={onDone}
        />
      )
  }
}

export default AddApproverDevice
