// node --test brands/openvti/published-identity.test.mjs
//
// This pack's published identity: the values the store app carried before the brand split, written out here, not read
// from the pack, on purpose. A store app updates in place only while its application id and bundle id are unchanged,
// and its links only while its scheme and domains are; a gateway still sending the older wake key needs its line. It
// reads this folder, whatever brands/active.json names, so it holds in any checkout that carries the pack. The rules
// every pack meets are scripts/brand/apply.test.mjs and scripts/brand/android-identity.test.mjs, on the active pack.
// Node built-ins only: scripts/ci/find-tests.mjs runs it without an install.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { OUT, localizableLanguages } from '../../scripts/brand/apply.mjs'
import {
  androidString,
  associatedDomains,
  expand,
  localizableLine,
  mergedManifest,
  packFixture,
  run,
  setting,
} from '../../scripts/brand/fixture.mjs'

const PACK = path.dirname(fileURLToPath(import.meta.url))
const brand = JSON.parse(fs.readFileSync(path.join(PACK, 'brand.json'), 'utf8'))

const PUBLISHED = {
  appName: 'OpenVTI Keyring',
  scheme: 'openvti',
  android: {
    applicationId: 'org.openvti.keyring',
    appLinks: [
      '<data android:scheme="https" android:host="wallet.asml.berkmancenter.org" android:pathPrefix="/invite" />',
      '<data android:scheme="https" android:host="wallet.asml.berkmancenter.org" android:pathPrefix="/i/" />',
      '<data android:scheme="https" android:host="witness.asml.berkmancenter.org" android:pathPrefix="/connect" />',
    ],
  },
  ios: {
    bundleId: 'org.openvti.keyring',
    linkHosts: 'wallet.asml.berkmancenter.org witness.asml.berkmancenter.org',
    domains: [
      'applinks:wallet.asml.berkmancenter.org',
      'applinks:wallet.asml.berkmancenter.org?mode=developer',
      'applinks:witness.asml.berkmancenter.org',
      'applinks:witness.asml.berkmancenter.org?mode=developer',
    ],
    iconSet: 'AppIcon',
  },
  // The key this product's gateways sent before KEYRING_WAKE, still taken for one release.
  legacyWakeKeys: ['OPENVTI_KEYRING_WAKE'],
  // The push wake's line, per language: iOS Localizable.strings, and the Android values folder it is in.
  wake: {
    en: ['values', 'Something is waiting for you in OpenVTI Keyring.'],
    fr: ['values-fr', 'Quelque chose vous attend dans OpenVTI Keyring.'],
    'pt-BR': ['values-pt-rBR', 'Algo está esperando por você no OpenVTI Keyring.'],
  },
}

test("the pack's brand.json carries the published identity", () => {
  assert.equal(brand.native.android.applicationId, PUBLISHED.android.applicationId)
  assert.equal(brand.native.ios.bundleId, PUBLISHED.ios.bundleId)
  assert.equal(brand.native.displayName, PUBLISHED.appName)
  assert.equal(brand.identity.appName, PUBLISHED.appName)
  assert.equal(brand.links.urlScheme, PUBLISHED.scheme)
  assert.deepEqual(brand.identity.legacyWakeKeys, PUBLISHED.legacyWakeKeys)
})

test('Android: the merged manifest names the published scheme and app links', () => {
  const merged = mergedManifest(brand)
  assert.ok(merged.includes(`<data android:scheme="${PUBLISHED.scheme}" />`))
  const https = [...merged.matchAll(/<data android:scheme="https" android:host=[^>]*\/>/g)].map(([line]) => line)
  assert.deepEqual(https, PUBLISHED.android.appLinks)
})

test("Android: the pack's Firebase config lists the application id and the push-test one", () => {
  const config = JSON.parse(fs.readFileSync(path.join(PACK, 'native/android/google-services.json'), 'utf8'))
  const ids = config.client.map((c) => c.client_info.android_client_info.package_name)
  assert.ok(ids.includes(PUBLISHED.android.applicationId), ids.join(', '))
  assert.ok(ids.includes(`${PUBLISHED.android.applicationId}.pushtest`), ids.join(', '))
})

test('Android: the wake line and the older keys have the published words, in every language', () => {
  for (const [dir, line] of Object.values(PUBLISHED.wake)) {
    const file = path.join(PACK, 'native/android/res', dir, 'strings.xml')
    assert.equal(androidString(file, 'KEYRING_WAKE'), line, dir)
    for (const key of PUBLISHED.legacyWakeKeys) assert.equal(androidString(file, key), line, `${dir} ${key}`)
    assert.ok(androidString(file, 'notification_channel_wake_description')?.includes(PUBLISHED.appName), dir)
  }
})

test('iOS: apply.mjs gives this pack the published settings, links and older keys', (t) => {
  const { root } = packFixture(t, PACK)
  assert.equal(run(root).code, 0)
  const xcconfig = fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8')
  assert.equal(expand('$(PRODUCT_BUNDLE_IDENTIFIER)', xcconfig), PUBLISHED.ios.bundleId)
  assert.equal(setting(xcconfig, 'BRAND_DISPLAY_NAME'), PUBLISHED.appName)
  assert.equal(setting(xcconfig, 'BRAND_URL_SCHEME'), PUBLISHED.scheme)
  assert.equal(setting(xcconfig, 'BRAND_LINK_HOSTS'), PUBLISHED.ios.linkHosts)
  assert.equal(expand('$(ASSETCATALOG_COMPILER_APPICON_NAME)', xcconfig), PUBLISHED.ios.iconSet)
  assert.equal(setting(xcconfig, 'BRAND_LEGACY_WAKE_KEYS'), PUBLISHED.legacyWakeKeys.join(' '))
  const plist = expand(fs.readFileSync(path.join(root, 'app/ios/AriesBifold/Info.plist'), 'utf8'), xcconfig)
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>OpenVTI Keyring<\/string>/)
  assert.match(
    plist,
    /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>openvti<\/string>\s*<string>vetting-ticket<\/string>/
  )
  assert.match(plist, /<key>KeyringURLScheme<\/key>\s*<string>openvti<\/string>/)
  assert.match(plist, /<key>KeyringLegacyWakeKeys<\/key>\s*<string>OPENVTI_KEYRING_WAKE<\/string>/)
  const entitlements = expand(fs.readFileSync(path.join(root, OUT.entitlements), 'utf8'), xcconfig)
  assert.deepEqual(
    associatedDomains(entitlements),
    PUBLISHED.ios.domains,
    'the ?mode=developer entries survive the xcconfig'
  )
  // Firebase's own record of the app.
  const listed = fs
    .readFileSync(path.join(root, OUT.googleServiceInfo), 'utf8')
    .match(/<key>BUNDLE_ID<\/key>\s*<string>([^<]*)<\/string>/)[1]
  assert.equal(listed, PUBLISHED.ios.bundleId)
})

test('iOS: the wake line and the older keys have the published words, in every language the Xcode project bundles', (t) => {
  const { root } = packFixture(t, PACK)
  assert.equal(run(root).code, 0)
  const langs = localizableLanguages(fs.readFileSync(path.join(root, OUT.pbxproj), 'utf8'))
  assert.deepEqual(langs, Object.keys(PUBLISHED.wake).sort())
  for (const lang of langs) {
    const text = fs.readFileSync(path.join(root, OUT.localizable(lang)), 'utf8')
    const [, line] = PUBLISHED.wake[lang]
    assert.equal(localizableLine(text, 'KEYRING_WAKE'), line, lang)
    for (const key of PUBLISHED.legacyWakeKeys) assert.equal(localizableLine(text, key), line, `${lang} ${key}`)
  }
})
