/**
 * The one line a push wake shows (push notifications plan §3, step 1.6): the
 * gateway sends only the key `KEYRING_WAKE`, and the phone shows its own string
 * for it. It must exist, non-empty, in every language the app ships, on both
 * platforms, and the iOS strings must be in the app bundle. The pack's older
 * keys (identity.legacyWakeKeys), which a gateway may still send for one
 * release, have the same line, and the iOS delegate takes them as a wake too.
 * A tap opens the
 * waiting approvals, and only in a build that names a push gateway.
 */
/* eslint-disable @typescript-eslint/no-var-requires */
import fs from 'fs'
import path from 'path'

import { APPROVALS_LINK, MESSAGES_LINK } from '@bifold/core'

import { MESSAGE_WAKE_PREFIX, openApprovalsOnTap, tapKind } from '@/push/pushHandlers'

const { activeBrandDir } = require('../../metro/brandPack')

const APP = path.join(__dirname, '..', '..')
const KEY = 'KEYRING_WAKE'
// The line names the product, so it is the active brand pack's: its Android res/ merges with src/main/res
// (app/android/app/build.gradle), and scripts/brand/apply.mjs copies its Localizable.strings into app/ios/AriesBifold/.
const PACK = activeBrandDir(path.join(APP, '..'))
const PACK_JSON = JSON.parse(fs.readFileSync(path.join(PACK, 'brand.json'), 'utf8'))
const SCHEME: string = PACK_JSON.links.urlScheme
const LEGACY: string[] = PACK_JSON.identity.legacyWakeKeys ?? []

const ANDROID = ['values', 'values-fr', 'values-pt-rBR'].map((d) =>
  path.join(PACK, 'native', 'android', 'res', d, 'strings.xml')
)
const IOS = ['en', 'fr', 'pt-BR'].map((l) => path.join(PACK, 'native', 'ios', `${l}.lproj`, 'Localizable.strings'))

describe('the wake line', () => {
  it.each(ANDROID)('is an Android string resource in %s', (file) => {
    const match = fs.readFileSync(file, 'utf8').match(new RegExp(`<string name="${KEY}">([^<]+)</string>`))
    expect(match?.[1].trim()).toBeTruthy()
  })

  it.each(IOS)('is an iOS localized string in %s', (file) => {
    const match = fs.readFileSync(file, 'utf8').match(new RegExp(`"${KEY}" = "([^"]+)";`))
    expect(match?.[1].trim()).toBeTruthy()
  })

  const androidLine = (file: string, key: string) =>
    fs.readFileSync(file, 'utf8').match(new RegExp(`<string name="${key}">([^<]+)</string>`))?.[1]
  const iosLine = (file: string, key: string) =>
    fs.readFileSync(file, 'utf8').match(new RegExp(`"${key}" = "([^"]+)";`))?.[1]

  it.each(ANDROID)("is the same for each of the pack's older keys in %s", (file) => {
    for (const key of LEGACY) expect([key, androidLine(file, key)]).toEqual([key, androidLine(file, KEY)])
  })

  it.each(IOS)("is the same for each of the pack's older keys in %s", (file) => {
    for (const key of LEGACY) expect([key, iosLine(file, key)]).toEqual([key, iosLine(file, KEY)])
  })

  it('is in the iOS app bundle in every language', () => {
    const project = fs.readFileSync(path.join(APP, 'ios', 'AriesBifold.xcodeproj', 'project.pbxproj'), 'utf8')
    expect(project).toMatch(/\/\* Localizable\.strings in Resources \*\//)
    for (const lang of ['en', 'fr', 'pt-BR']) {
      // Xcode and CocoaPods quote a path that has a hyphen in it (pt-BR).
      expect(project).toMatch(new RegExp(`path = "?AriesBifold/${lang}\\.lproj/Localizable\\.strings"?;`))
    }
  })
})

describe('tapping the wake notification', () => {
  function source(initial: unknown | null) {
    let listener: ((m: unknown) => void) | undefined
    return {
      onNotificationOpenedApp: jest.fn((l: (m: unknown) => void) => {
        listener = l
        return jest.fn()
      }),
      getInitialNotification: jest.fn(async () => initial),
      tap: () => listener?.({}),
    }
  }

  it('does nothing in a build that names no push gateway', () => {
    const s = source({})
    const openLink = jest.fn()
    expect(openApprovalsOnTap(undefined, s, openLink)).toBeUndefined()
    expect(s.onNotificationOpenedApp).not.toHaveBeenCalled()
    expect(s.getInitialNotification).not.toHaveBeenCalled()
  })

  it('opens the approvals when a running app is tapped', async () => {
    const s = source(null)
    const openLink = jest.fn()
    openApprovalsOnTap('https://push.example.org', s, openLink)
    await Promise.resolve()
    expect(openLink).not.toHaveBeenCalled()
    s.tap()
    expect(openLink).toHaveBeenCalledTimes(1)
  })

  it('opens the approvals when the tap launched the app', async () => {
    const s = source({ data: { v: '1' } })
    const openLink = jest.fn()
    openApprovalsOnTap('https://push.example.org', s, openLink)
    await new Promise((r) => setImmediate(r))
    expect(openLink).toHaveBeenCalledTimes(1)
  })
})

describe('what a tapped wake opens', () => {
  it('a message wake opens the Messages tab, on either platform', () => {
    expect(tapKind({ threadId: 'keyring-msg-0a1b' })).toBe('messages')
    expect(tapKind({ collapseKey: 'keyring-msg-0a1b' })).toBe('messages')
  })

  it('an approval wake, or anything unknown, opens the approvals', () => {
    expect(tapKind({ threadId: 'keyring-wake' })).toBe('approvals')
    expect(tapKind({ collapseKey: 'keyring-wake' })).toBe('approvals')
    expect(tapKind({ data: { v: '1' } })).toBe('approvals')
    expect(tapKind({})).toBe('approvals')
    expect(tapKind(null)).toBe('approvals')
    expect(tapKind({ threadId: 42 })).toBe('approvals')
  })

  it('passes the kind to the link it opens, for a running app and a cold start', async () => {
    let listener: ((m: unknown) => void) | undefined
    const s = {
      onNotificationOpenedApp: (l: (m: unknown) => void) => {
        listener = l
        return () => undefined
      },
      getInitialNotification: async () => ({ collapseKey: 'keyring-msg-1' }),
    }
    const openLink = jest.fn()
    openApprovalsOnTap('https://push.example.org', s, openLink)
    await new Promise((r) => setImmediate(r))
    listener?.({ threadId: 'keyring-wake' })
    expect(openLink.mock.calls).toEqual([['messages'], ['approvals']])
  })
})

// On Android Firebase reads a tap that launched the app from the current
// activity's intent, which does not exist yet while modules load: called there,
// the cold-start tap was dropped and the app opened on My Agent (232).
describe('where App registers the tap', () => {
  const app = fs.readFileSync(path.join(APP, 'App.tsx'), 'utf8')

  it('is inside the App component, after it has mounted, not at module load', () => {
    const component = app.indexOf('const App = () => {')
    const call = app.indexOf('openApprovalsOnTap(pushGatewayUrl(), source')
    expect(component).toBeGreaterThan(-1)
    expect(call).toBeGreaterThan(component)
    // In a mount effect, and only with push (pushMessaging.ts: a gateway and a Firebase app).
    expect(app.slice(component, call)).toMatch(
      /useEffect\(\(\) => \{\s*const source = pushMessaging\(\)\s*return source\s*\?\s*$/
    )
    expect(app.split('openApprovalsOnTap(').length - 1).toBe(1)
  })
})

// On iOS the gateway's wake goes straight to APNs, so Firebase messaging never
// reports its tap; the app's own notification delegate does (AppDelegate.mm).
// It is native code no jest test runs, so this pins the two values it shares
// with the rest of the app: the wake's string key and the links, as the
// pack's scheme (read at run time from Info.plist) and bifold's paths.
describe('the iOS notification delegate', () => {
  const delegate = fs.readFileSync(path.join(APP, 'ios', 'AriesBifold', 'AppDelegate.mm'), 'utf8')

  it('recognises the wake by the same string key', () => {
    expect(delegate).toContain(`isEqual:@"${KEY}"`)
  })

  it("takes the pack's older keys from Info.plist, and names none of them itself", () => {
    expect(delegate).toContain('objectForInfoDictionaryKey:@"KeyringLegacyWakeKeys"')
    expect(delegate).toContain('[KeyringLegacyWakeKeys() containsObject:key]')
    const plist = fs.readFileSync(path.join(APP, 'ios', 'AriesBifold', 'Info.plist'), 'utf8')
    expect(plist).toMatch(/<key>KeyringLegacyWakeKeys<\/key>\s*<string>\$\(BRAND_LEGACY_WAKE_KEYS\)<\/string>/)
    for (const key of LEGACY) expect(delegate).not.toContain(key)
  })

  it("opens bifold's approvals link: the pack's scheme from Info.plist, then the same path", () => {
    expect(delegate).toContain('objectForInfoDictionaryKey:@"KeyringURLScheme"')
    expect(delegate).toContain('stringWithFormat:@"%@://%@", scheme, path')
    const approvals = delegate.match(/KeyringApprovalsPath = @"([^"]+)";/)?.[1]
    expect(`${SCHEME}://${approvals}`).toBe(APPROVALS_LINK)
  })

  it('opens the Messages tab for a message wake, by the same prefix the app reads', () => {
    const messages = delegate.match(/KeyringMessagesPath = @"([^"]+)";/)?.[1]
    expect(`${SCHEME}://${messages}`).toBe(MESSAGES_LINK)
    expect(delegate).toContain(`hasPrefix:@"${MESSAGE_WAKE_PREFIX}"`)
    expect(delegate).toContain('KeyringWakeURL(launchNotification)')
    expect(delegate).toContain('KeyringWakeURL(userInfo)')
  })

  it('opens no link when Info.plist names no scheme, rather than a guessed one', () => {
    expect(delegate).not.toContain(`@"${SCHEME}://`)
    expect(delegate).toMatch(/if \(scheme == nil\) \{\s*return nil;\s*\}/)
    expect(delegate).toMatch(/if \(wakeURL != nil\) \{/)
    expect(delegate).toMatch(/\} else if \(wakeURL != nil\) \{/)
  })

  it('handles a tap on a running app and a tap that launched it', () => {
    expect(delegate).toContain('didReceiveNotificationResponse:')
    expect(delegate).toContain('UIApplicationLaunchOptionsRemoteNotificationKey')
  })
})

// IN-309: a wake that arrives while Keyring is open was dropped by iOS, since
// the AppDelegate did not say how to present it. Native code is not run here,
// so this reads it: the method exists, shows a wake as a banner with its
// sound and no icon badge, and leaves every other notification as it was.
describe('a wake that arrives while OpenVTI Keyring is open (iOS)', () => {
  const delegate = () => fs.readFileSync(path.join(APP, 'ios', 'AriesBifold', 'AppDelegate.mm'), 'utf8')
  const method = () => {
    const src = delegate()
    const start = src.indexOf('willPresentNotification:(UNNotification *)notification')
    expect(start).toBeGreaterThan(-1)
    return src.slice(start, src.indexOf('\n}\n', start))
  }

  it('is presented: banner, Notification Centre and sound, only for the gateway wake', () => {
    const body = method()
    expect(body).toMatch(/KeyringIsWakeNotification\(userInfo\)/)
    expect(body).toMatch(/UNNotificationPresentationOptionBanner/)
    expect(body).toMatch(/UNNotificationPresentationOptionList/)
    expect(body).toMatch(/UNNotificationPresentationOptionSound/)
  })

  it('sets no icon badge (the app counts its own waiting requests), and presents nothing else', () => {
    const body = method()
    expect(body).not.toMatch(/UNNotificationPresentationOptionBadge/)
    expect(body).toMatch(/completionHandler\(UNNotificationPresentationOptionNone\)/)
  })

  // A message wake while Keyring is open: the message arrives in the app,
  // and the in-app notice says so; a banner too would say it twice.
  it('a message wake is not presented: only an approval wake gets the banner', () => {
    const body = method()
    expect(body).toMatch(/KeyringIsWakeNotification\(userInfo\) && !KeyringIsMessageWake\(userInfo\)/)
    const src = delegate()
    expect(src).toMatch(/static BOOL KeyringIsMessageWake\(NSDictionary \*userInfo\)/)
    expect(src).toMatch(/hasPrefix:@"keyring-msg-"/)
    // The tap's destination reads the same rule.
    expect(src).toMatch(/KeyringIsMessageWake\(userInfo\) \? KeyringMessagesPath : KeyringApprovalsPath;/)
  })

  it('is on the delegate Firebase messaging forwards to', () => {
    expect(delegate()).toMatch(/\[UNUserNotificationCenter currentNotificationCenter\]\.delegate = self;/)
  })
})
