/**
 * App.tsx registers its push handlers when it is evaluated, before anything renders. In a build without Firebase (a
 * brand pack without its config files, brands/openvti) there is no Firebase app, and messaging() throws: a call there
 * crashed the app at launch, before any screen. Jest's messaging is a mock that never throws, so this asserts the
 * call is not made, with the Firebase app module saying there are no apps.
 */
import { getApps } from '@react-native-firebase/app'
import messaging from '@react-native-firebase/messaging'

import { pushGatewayUrl, pushMessaging } from '@/push/pushMessaging'

const mockConfig: { PUSH_GATEWAY_URL?: string } = {}
jest.mock('react-native-config', () => ({
  get Config() {
    return mockConfig
  },
}))
jest.mock('react-native-webview', () => ({ WebView: () => null }))

const apps = getApps as jest.Mock
/**
 * Evaluates App.tsx in a fresh module registry, with the Firebase app module there reporting `firebaseApps`, and
 * returns that registry's messaging mock: the one App.tsx called, not this file's copy.
 */
const loadApp = (firebaseApps: { name: string }[]): jest.Mock => {
  let appMessaging: jest.Mock | undefined
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires -- the copies in this registry, the ones App.tsx gets
    const firebaseApp = require('@react-native-firebase/app')
    firebaseApp.getApps.mockReturnValue(firebaseApps)
    // eslint-disable-next-line @typescript-eslint/no-var-requires -- as above
    appMessaging = require('@react-native-firebase/messaging').default
    require('../../App')
  })
  return appMessaging as jest.Mock
}
const DEFAULT_APP = [{ name: '[DEFAULT]' }]

describe('push at launch', () => {
  it('a build with a gateway but no Firebase app never calls messaging() while App.tsx loads', () => {
    mockConfig.PUSH_GATEWAY_URL = 'https://push.example.org'
    expect(loadApp([])).not.toHaveBeenCalled()
  })

  it('a build with no gateway never calls messaging() while App.tsx loads', () => {
    mockConfig.PUSH_GATEWAY_URL = ''
    expect(loadApp(DEFAULT_APP)).not.toHaveBeenCalled()
  })

  it('control: a build with a gateway and a Firebase app registers both handlers', () => {
    mockConfig.PUSH_GATEWAY_URL = 'https://push.example.org'
    const appMessaging = loadApp(DEFAULT_APP)
    expect(appMessaging).toHaveBeenCalled()
    const module = appMessaging.mock.results[0].value
    expect(module.setBackgroundMessageHandler).toHaveBeenCalledTimes(1)
    expect(module.onMessage).toHaveBeenCalledTimes(1)
  })
})

describe('pushGatewayUrl and pushMessaging', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    apps.mockReturnValue(DEFAULT_APP)
  })

  it('give the gateway and messaging only with both a gateway and a Firebase app', () => {
    mockConfig.PUSH_GATEWAY_URL = 'https://push.example.org'
    expect(pushGatewayUrl()).toBe('https://push.example.org')
    expect(pushMessaging()).toBeDefined()
    apps.mockReturnValue([])
    expect(pushGatewayUrl()).toBeUndefined()
    expect(pushMessaging()).toBeUndefined()
    for (const gateway of [undefined, '', '  ']) {
      apps.mockReturnValue(DEFAULT_APP)
      mockConfig.PUSH_GATEWAY_URL = gateway
      expect(pushGatewayUrl()).toBeUndefined()
      expect(pushMessaging()).toBeUndefined()
    }
    expect(messaging).toHaveBeenCalledTimes(1)
  })
})
