/**
 * The AI agents list is read again once a "Waiting for the agent" row's ten minutes are up (D63, frame D13), only while
 * the screen is focused, with the timer cleared on blur and unmount.
 */
import { act, renderHook } from '@testing-library/react-native'

import { WAITING_REFRESH_SLACK_MS, useRefreshWhenWaitingEnds } from '../useRefreshWhenWaitingEnds'

const T0 = Date.parse('2026-12-29T12:00:00Z')

/** A navigation that the test focuses and blurs. */
function fakeNavigation(focused = true) {
  const listeners: Record<'focus' | 'blur', Set<() => void>> = { focus: new Set(), blur: new Set() }
  return {
    isFocused: () => focused,
    addListener: (event: 'focus' | 'blur', listener: () => void) => {
      listeners[event].add(listener)
      return () => void listeners[event].delete(listener)
    },
    emit: (event: 'focus' | 'blur') => act(() => listeners[event].forEach((l) => l())),
  }
}

let now = T0
const clock = () => now
const advance = (ms: number) =>
  act(() => {
    now += ms
    jest.advanceTimersByTime(ms)
  })

beforeEach(() => {
  jest.useFakeTimers()
  now = T0
})
afterEach(() => jest.useRealTimers())

describe('useRefreshWhenWaitingEnds', () => {
  it('reads the list again once, just after the earliest waiting row stops waiting', () => {
    const refresh = jest.fn()
    const nav = fakeNavigation()
    renderHook(() =>
      useRefreshWhenWaitingEnds(
        [{ waitingUntil: T0 + 5 * 60_000 }, { waitingUntil: T0 + 2 * 60_000 }, {}],
        refresh,
        nav,
        clock
      )
    )
    advance(2 * 60_000 + WAITING_REFRESH_SLACK_MS - 1)
    expect(refresh).not.toHaveBeenCalled()
    advance(1)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('CONTROL: no waiting row, no timer', () => {
    const refresh = jest.fn()
    renderHook(() => useRefreshWhenWaitingEnds([{}, {}], refresh, fakeNavigation(), clock))
    advance(60 * 60_000)
    expect(refresh).not.toHaveBeenCalled()
    expect(jest.getTimerCount()).toBe(0)
  })

  it('cleared when the screen loses focus, and set again when it comes back', () => {
    const refresh = jest.fn()
    const nav = fakeNavigation()
    renderHook(() => useRefreshWhenWaitingEnds([{ waitingUntil: T0 + 60_000 }], refresh, nav, clock))
    nav.emit('blur')
    advance(5 * 60_000)
    expect(refresh).not.toHaveBeenCalled()
    expect(jest.getTimerCount()).toBe(0)
    // Back on the screen: its time is already up, so it reads again at once (its focus read redraws the row anyway).
    nav.emit('focus')
    advance(WAITING_REFRESH_SLACK_MS)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('not set while the screen is not focused to begin with', () => {
    const refresh = jest.fn()
    renderHook(() => useRefreshWhenWaitingEnds([{ waitingUntil: T0 + 60_000 }], refresh, fakeNavigation(false), clock))
    advance(10 * 60_000)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('cleared on unmount', () => {
    const refresh = jest.fn()
    const view = renderHook(() =>
      useRefreshWhenWaitingEnds([{ waitingUntil: T0 + 60_000 }], refresh, fakeNavigation(), clock)
    )
    view.unmount()
    expect(jest.getTimerCount()).toBe(0)
    advance(10 * 60_000)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('a refresh that rejects is swallowed', () => {
    const refresh = jest.fn(() => Promise.reject(new Error('offline')))
    renderHook(() => useRefreshWhenWaitingEnds([{ waitingUntil: T0 }], refresh, fakeNavigation(), clock))
    expect(() => advance(WAITING_REFRESH_SLACK_MS)).not.toThrow()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
