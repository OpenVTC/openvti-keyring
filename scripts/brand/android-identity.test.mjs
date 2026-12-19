// node --test scripts/brand/android-identity.test.mjs
//
// The Android app's identity as app/android/app/build.gradle builds it from the active brand pack: the application
// id, the home-screen name, the manifest's link scheme and hosts, the pack's res/ beside src/main/res, and the Firebase
// config. Gradle cannot run here, so this reads what it reads and fills in the manifest the way the merge does. The
// values must be the ones the app was published with before the brand split: an installed app updates in place only
// while its application id is unchanged. Node built-ins only: scripts/ci/find-tests.mjs runs it without an install.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const { activeBrandDir } = createRequire(import.meta.url)('../../app/metro/brandPack.js')
const PACK = activeBrandDir(REPO, 'android-identity')
const brand = JSON.parse(fs.readFileSync(path.join(PACK, 'brand.json'), 'utf8'))
const MAIN = path.join(REPO, 'app/android/app/src/main')
const PACK_RES = path.join(PACK, 'native/android/res')
const manifest = fs.readFileSync(path.join(MAIN, 'AndroidManifest.xml'), 'utf8')

// Written out here, not read from the pack, on purpose: what the store app was before the split.
const PUBLISHED = {
  applicationId: 'org.openvti.keyring',
  appName: 'OpenVTI Keyring',
  scheme: 'openvti',
  appLinks: [
    '<data android:scheme="https" android:host="wallet.asml.berkmancenter.org" android:pathPrefix="/invite" />',
    '<data android:scheme="https" android:host="wallet.asml.berkmancenter.org" android:pathPrefix="/i/" />',
    '<data android:scheme="https" android:host="witness.asml.berkmancenter.org" android:pathPrefix="/connect" />',
  ],
}

/** The manifest as the merge fills it in from gradle's manifestPlaceholders. */
const placeholders = {
  brandUrlScheme: brand.links.urlScheme,
  ...Object.fromEntries(brand.links.universalLinkHosts.map((host, i) => [`brandLinkHost${i + 1}`, host])),
}
const merged = manifest.replace(/\$\{([A-Za-z0-9_]+)\}/g, (whole, key) => placeholders[key] ?? whole)

test("the pack's Android identity is the published one", () => {
  assert.equal(brand.native.android.applicationId, PUBLISHED.applicationId)
  assert.equal(brand.native.displayName, PUBLISHED.appName)
  assert.equal(brand.links.urlScheme, PUBLISHED.scheme)
})

test('the merged manifest names the published scheme and app links, and leaves no placeholder unfilled', () => {
  assert.doesNotMatch(merged, /\$\{/, 'every ${…} in the manifest has a value from the pack')
  assert.match(merged, new RegExp(`<data android:scheme="${PUBLISHED.scheme}" />`))
  const https = [...merged.matchAll(/<data android:scheme="https" android:host=[^>]*\/>/g)].map(([line]) => line)
  assert.deepEqual(https, PUBLISHED.appLinks)
  assert.match(merged, /android:label="@string\/app_name"/)
})

/** Every resource a res folder defines, as `<qualified folder>/<type>/<name>`. */
const resources = (res) => {
  const out = []
  for (const folder of fs.readdirSync(res)) {
    for (const file of fs.readdirSync(path.join(res, folder))) {
      if (folder.startsWith('values')) {
        const xml = fs.readFileSync(path.join(res, folder, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
        for (const [, type, name] of xml.matchAll(/<(string|color|dimen|bool|integer|style|array|string-array|plurals)\s+name="([^"]+)"/g)) {
          out.push(`${folder}/${type}/${name}`)
        }
      } else {
        out.push(`${folder}/${folder.split('-')[0]}/${file.replace(/\..*$/, '')}`)
      }
    }
  }
  return out
}

test("the pack's res/ and src/main/res define no resource twice, and app_name is gradle's alone", () => {
  const main = resources(path.join(MAIN, 'res'))
  const pack = resources(PACK_RES)
  assert.ok(pack.length >= 20, `the pack holds the icons (${pack.length} resources)`)
  assert.deepEqual(pack.filter((r) => main.includes(r)), [])
  // resValue "string", "app_name" is generated: a strings.xml one beside it would be a duplicate.
  assert.deepEqual([...main, ...pack].filter((r) => /\/string\/app_name$/.test(r)), [])
})

test('every resource the manifest names for the app and its notifications exists in one of the two', () => {
  const all = new Set([...resources(path.join(MAIN, 'res')), ...resources(PACK_RES)].map((r) => r.replace(/^[^/]+\//, '')))
  const named = [...merged.matchAll(/"@(mipmap|drawable|color|string|xml|style)\/([^"]+)"/g)].map(([, type, name]) => `${type}/${name}`)
  for (const r of named.filter((r) => r !== 'string/app_name')) assert.ok(all.has(r), `${r} exists`)
  for (const icon of ['mipmap/ic_launcher', 'mipmap/ic_launcher_round', 'drawable/ic_notification', 'color/primary']) {
    assert.ok(named.includes(icon), `the manifest still names ${icon}`)
  }
})

test("the pack's Firebase config lists the application id (and the push-test one)", () => {
  const config = JSON.parse(fs.readFileSync(path.join(PACK, 'native/android/google-services.json'), 'utf8'))
  const ids = config.client.map((c) => c.client_info.android_client_info.package_name)
  assert.ok(ids.includes(PUBLISHED.applicationId), ids.join(', '))
  assert.ok(ids.includes(`${PUBLISHED.applicationId}.pushtest`), ids.join(', '))
})

// The words that name the product in the app's Android strings are the pack's; the rest stay in src/main/res. The push
// gateway sends only the key KEYRING_WAKE, so it keeps that name in every pack. A pack's older keys (identity.legacyWakeKeys)
// have the same line, so a gateway still sending one shows it for one release.
const WAKE = {
  values: 'Something is waiting for you in OpenVTI Keyring.',
  'values-fr': 'Quelque chose vous attend dans OpenVTI Keyring.',
  'values-pt-rBR': 'Algo está esperando por você no OpenVTI Keyring.',
}
const stringIn = (file, key) =>
  fs.existsSync(file) ? fs.readFileSync(file, 'utf8').match(new RegExp(`<string name="${key}">([^<]*)</string>`))?.[1] : undefined

test("the wake line and the channel's description are the pack's, in every language, with the published words", () => {
  for (const [dir, line] of Object.entries(WAKE)) {
    const pack = path.join(PACK_RES, dir, 'strings.xml')
    const main = path.join(MAIN, 'res', dir, 'strings.xml')
    assert.equal(stringIn(pack, 'KEYRING_WAKE'), line, dir)
    assert.deepEqual(brand.identity.legacyWakeKeys, ['OPENVTI_KEYRING_WAKE'])
    for (const key of brand.identity.legacyWakeKeys) {
      assert.equal(stringIn(pack, key), line, `${dir} ${key}`)
      assert.equal(stringIn(main, key), undefined, `${dir} ${key}`)
    }
    assert.match(stringIn(pack, 'notification_channel_wake_description') ?? '', /OpenVTI Keyring/, dir)
    // The channel's name has no product in it: src/main/res keeps it, and neither moved key is left there.
    assert.ok(stringIn(main, 'notification_channel_wake_name'), dir)
    assert.equal(stringIn(main, 'KEYRING_WAKE'), undefined, dir)
    assert.equal(stringIn(main, 'notification_channel_wake_description'), undefined, dir)
  }
  // No string the app's own res/ holds names the product any more.
  for (const dir of fs.readdirSync(path.join(MAIN, 'res')).filter((d) => d.startsWith('values'))) {
    for (const file of fs.readdirSync(path.join(MAIN, 'res', dir))) {
      const xml = fs.readFileSync(path.join(MAIN, 'res', dir, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
      assert.doesNotMatch(xml, new RegExp(brand.identity.appName), `${dir}/${file}`)
    }
  }
})
