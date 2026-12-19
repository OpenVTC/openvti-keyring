/**
 * PushStartup at launch: it resumes platform push only for a person who turned notifications on, in a build that names
 * a push gateway. A build with no gateway may have no Firebase at all (a brand pack without its config), where
 * messaging() throws, so it must not be reached there even for someone whose stored switch is on.
 */
import { render } from '@testing-library/react-native'
import messaging from '@react-native-firebase/messaging'
import React from 'react'

import PushStartup from '@/push/PushStartup'
import { resumePlatformPush } from '@/push/pushPlatform'

const mockConfig: { PUSH_GATEWAY_URL?: string } = {}
const mockStore = { stateLoaded: true, preferences: { usePushNotifications: true } }

jest.mock('react-native-config', () => ({
  get Config() {
    return mockConfig
  },
}))
jest.mock('@bifold/core', () => ({ useStore: () => [mockStore] }))
jest.mock('@/push/pushPlatform', () => ({ resumePlatformPush: jest.fn().mockResolvedValue(undefined) }))
jest.mock('@/utils/logger', () => ({ __esModule: true, default: { info: jest.fn() } }))

describe('PushStartup', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockStore.stateLoaded = true
    mockStore.preferences.usePushNotifications = true
  })

  it('makes no Firebase call in a build that names no gateway, even with the stored switch on', () => {
    for (const gateway of [undefined, '', '  ']) {
      mockConfig.PUSH_GATEWAY_URL = gateway
      render(<PushStartup />)
    }
    expect(messaging).not.toHaveBeenCalled()
    expect(resumePlatformPush).not.toHaveBeenCalled()
  })

  it('resumes platform push in a build with a gateway, for a person who turned it on', () => {
    mockConfig.PUSH_GATEWAY_URL = 'https://push.example.org'
    render(<PushStartup />)
    expect(messaging).toHaveBeenCalledTimes(1)
    expect(resumePlatformPush).toHaveBeenCalledWith(
      expect.objectContaining({ gatewayUrl: 'https://push.example.org', optedIn: true }),
      expect.anything()
    )
  })

  it('makes no call for a person who never turned it on, or before storage is read', () => {
    mockConfig.PUSH_GATEWAY_URL = 'https://push.example.org'
    mockStore.preferences.usePushNotifications = false
    render(<PushStartup />)
    mockStore.preferences.usePushNotifications = true
    mockStore.stateLoaded = false
    render(<PushStartup />)
    expect(messaging).not.toHaveBeenCalled()
  })
})
