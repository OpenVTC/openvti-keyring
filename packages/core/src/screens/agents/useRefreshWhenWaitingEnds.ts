/**
 * D63 (frame D13): a row that reads "Waiting for the agent" stops waiting ten minutes after its grant, by `now` at the
 * list's last read. The AI agents list is read again on focus and on events, not on a clock, so a screen left open
 * would keep the words past the ten minutes. This reads the list again once, when the earliest waiting row's time is
 * up, and only while the screen is focused: the timer is cleared when the screen loses focus or unmounts, and set
 * again on the next focus (whose own read redraws the row anyway).
 *
 * @module screens/agents/useRefreshWhenWaitingEnds
 */
import { useEffect, useState } from 'react'

/** A little after the time is up, so the read that follows no longer finds the row waiting. */
export const WAITING_REFRESH_SLACK_MS = 1_000

type Focusable = {
  addListener(event: 'focus' | 'blur', listener: () => void): () => void
  isFocused?: () => boolean
}

export function useRefreshWhenWaitingEnds(
  agents: readonly { waitingUntil?: number }[],
  refresh: () => unknown,
  navigation: Focusable,
  now: () => number = Date.now
): void {
  const [focused, setFocused] = useState(() => navigation.isFocused?.() ?? true)
  useEffect(() => {
    const offFocus = navigation.addListener('focus', () => setFocused(true))
    const offBlur = navigation.addListener('blur', () => setFocused(false))
    return () => {
      offFocus()
      offBlur()
    }
  }, [navigation])

  const ends = agents.map((a) => a.waitingUntil).filter((at): at is number => at !== undefined)
  const earliest = ends.length > 0 ? Math.min(...ends) : undefined
  useEffect(() => {
    if (!focused || earliest === undefined) return undefined
    const timer = setTimeout(
      () => void Promise.resolve(refresh()).catch(() => undefined),
      Math.max(0, earliest - now()) + WAITING_REFRESH_SLACK_MS
    )
    return () => clearTimeout(timer)
  }, [focused, earliest, refresh, now])
}
