/**
 * Setting up approvals, Set up 1 to 5, run in order. The setup itself is given (`enrol`: enrolApprover with this
 * phone's agent, keys and community), so this only decides which frame shows and what it keeps:
 *
 * - The link stays across steps; the claim code is cleared after a wrong one, and on Start again.
 * - Continue on Set up 2 asks for a link and a claim code before the warnings, so nothing is sent without both.
 * - Only "Set up approvals" on the warnings starts the setup, once at a time.
 * - What comes back, or is thrown, decides the next frame (setupResultOf).
 *
 * Nothing calls it yet: Approvals on this phone will.
 *
 * @module trust-tasks/vtcApprover/screens/SetupApprovalsFlow
 */
import Clipboard from '@react-native-clipboard/clipboard'
import React, { useCallback, useRef, useState } from 'react'

import type { EnrolResult } from '../enrolFlow'

import { useApprovalCopy } from './copy'
import type { RefusalLine } from './refusalLine'
import { setupResultOf, setupResultOfError, type SetupResult } from './setupResultOf'
import {
  SetupDoneView,
  SetupIntroView,
  SetupInviteView,
  SetupResultView,
  SetupWarningsView,
  SetupWorkingView,
  type SetupNames,
} from './SetupApprovalsViews'

export interface SetupApprovalsFlowProps extends SetupNames {
  /** The setup: the invite, and the words Face ID asks with. */
  enrol: (invite: { link: string; claimCode: string }, prompt: string) => Promise<EnrolResult>
  /** The flow ended: `enrolled` once this phone approves. */
  onClose: (enrolled: boolean) => void
  /** Set up 5's "Add another device", where there is somewhere to go. */
  onAddAnother?: () => void
  /** "May have finished": check with the community now. The flow ends; the caller reads the list. */
  onCheckNow?: () => void
  /** The clipboard's text, for Paste. */
  readClipboard?: () => Promise<string>
}

type Step =
  | { at: 'intro' }
  | { at: 'invite'; line?: RefusalLine; theirWords?: string }
  | { at: 'warnings' }
  | { at: 'working' }
  | { at: 'done' }
  | { at: 'result'; result: Extract<SetupResult, { kind: 'notSetUp' } | { kind: 'mayHaveFinished' }> }

const SetupApprovalsFlow: React.FC<SetupApprovalsFlowProps> = ({
  enrol,
  onClose,
  onAddAnother,
  onCheckNow,
  readClipboard = Clipboard.getString,
  ...names
}) => {
  const copy = useApprovalCopy()
  const [step, setStep] = useState<Step>({ at: 'intro' })
  const [link, setLink] = useState('')
  const [claimCode, setClaimCode] = useState('')
  const running = useRef(false)

  const toInvite = useCallback((line?: RefusalLine, theirWords?: string) => {
    setStep({ at: 'invite', ...(line ? { line } : {}), ...(theirWords !== undefined ? { theirWords } : {}) })
  }, [])

  const show = useCallback(
    (result: SetupResult) => {
      switch (result.kind) {
        case 'enrolled':
          return setStep({ at: 'done' })
        case 'cancelled':
          return setStep({ at: 'warnings' })
        case 'fixInvite':
          // A wrong claim code is typed again; the link stays.
          if (result.line.key !== 'setupBadLink') setClaimCode('')
          return toInvite(result.line, result.theirWords)
        default:
          return setStep({ at: 'result', result })
      }
    },
    [toInvite]
  )

  const setUp = useCallback(async () => {
    if (running.current) return
    running.current = true
    setStep({ at: 'working' })
    const prompt = copy('setupFaceIdReason', { identity: names.identityName, community: names.communityName })
    try {
      show(setupResultOf(await enrol({ link, claimCode }, prompt)))
    } catch (error) {
      show(setupResultOfError(error))
    } finally {
      running.current = false
    }
  }, [copy, names.identityName, names.communityName, enrol, link, claimCode, show])

  const onInviteContinue = useCallback(() => {
    if (!link.trim()) return toInvite({ key: 'setupBadLink' })
    if (!claimCode.trim()) return toInvite({ key: 'setupNoClaimCode' })
    setStep({ at: 'warnings' })
  }, [link, claimCode, toInvite])

  const onPaste = useCallback(async () => {
    const text = (await readClipboard().catch(() => '')).trim()
    if (text) setLink(text)
  }, [readClipboard])

  switch (step.at) {
    case 'intro':
      return <SetupIntroView {...names} onContinue={() => toInvite()} onNotNow={() => onClose(false)} />
    case 'invite':
      return (
        <SetupInviteView
          {...names}
          link={link}
          claimCode={claimCode}
          onLinkChange={setLink}
          onClaimCodeChange={setClaimCode}
          onPaste={onPaste}
          line={step.line}
          theirWords={step.theirWords}
          onContinue={onInviteContinue}
          onBack={() => setStep({ at: 'intro' })}
        />
      )
    case 'warnings':
      return <SetupWarningsView onSetUp={setUp} onCancel={() => toInvite()} />
    case 'working':
      return <SetupWorkingView {...names} />
    case 'done':
      return <SetupDoneView {...names} onDone={() => onClose(true)} onAddAnother={onAddAnother} />
    case 'result':
      return (
        <SetupResultView
          {...names}
          result={step.result}
          onDone={() => onClose(false)}
          onCheckNow={onCheckNow}
          onStartAgain={() => {
            setClaimCode('')
            toInvite()
          }}
        />
      )
  }
}

export default SetupApprovalsFlow
