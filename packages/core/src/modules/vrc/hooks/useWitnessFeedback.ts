import { useAgent } from '@bifold/react-hooks'
import type { W3cCredentialRecord } from '@credo-ts/core'
import { useEffect, useState } from 'react'

import { loadOwnWitnessSessions, witnessFeedback, type WitnessFeedback } from '../utils/witnessFeedback'
import { vrcFlowStore } from '../witnessStatusStore'

export function useWitnessFeedback(
  contactDids: readonly string[],
  records: W3cCredentialRecord[]
): WitnessFeedback | undefined {
  const { agent } = useAgent()
  const [message, setMessage] = useState<WitnessFeedback>()
  const [look, setLook] = useState(0)
  const key = contactDids.join(' ')

  useEffect(() => {
    const again = () => setLook((n) => n + 1)
    vrcFlowStore.on('flowUpdate', again)
    return () => {
      vrcFlowStore.off('flowUpdate', again)
    }
  }, [])

  useEffect(() => {
    if (!agent) return
    let gone = false
    let timer: ReturnType<typeof setTimeout> | undefined
    void (async () => {
      try {
        const sessions = await loadOwnWitnessSessions(agent as never, key.split(' '))
        if (gone) return
        const next = witnessFeedback(sessions, records)
        setMessage(next.message)
        if (next.dueAt) timer = setTimeout(() => setLook((n) => n + 1), Math.max(0, next.dueAt - Date.now()) + 1000)
      } catch {
        if (!gone) setMessage(undefined)
      }
    })()
    return () => {
      gone = true
      if (timer) clearTimeout(timer)
    }
  }, [agent, key, records, look])

  return message
}
