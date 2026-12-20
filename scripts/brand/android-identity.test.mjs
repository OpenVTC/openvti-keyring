// node --test scripts/brand/android-identity.test.mjs
//
// The Android app's identity as app/android/app/build.gradle builds it from the active brand pack: the application
// id, the home-screen name, the manifest's link scheme and hosts, the pack's res/ beside src/main/res, the Firebase
// config and the push wake's strings. Gradle cannot run here, so this reads what it reads and fills in the manifest
// the way the merge does. These are the rules every pack meets, checked on the active one against its own brand.json;
// the values a product was published with are pinned in that pack's own test (brands/<name>/published-identity.test.mjs),
// since an installed app updates in place only while its application id is unchanged. Node built-ins only:
// scripts/ci/find-tests.mjs runs it without an install.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'

import { REPO, androidString, mergedManifest } from './fixture.mjs'

const { activeBrandDir } = createRequire(import.meta.url)('../../app/metro/brandPack.js')
const PACK = activeBrandDir(REPO, 'android-identity')
const brand = JSON.parse(fs.readFileSync(path.join(PACK, 'brand.json'), 'utf8'))
const MAIN = path.join(REPO, 'app/android/app/src/main')
const PACK_RES = path.join(PACK, 'native/android/res')
const merged = mergedManifest(brand)

test("the pack's Android identity is well formed", () => {
  assert.match(brand.native.android.applicationId, /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/, 'an Android application id')
  assert.ok(brand.native.displayName?.trim(), 'a home-screen name')
  assert.match(brand.links.urlScheme, /^[a-z][a-z0-9+.-]*$/, 'a URL scheme')
  assert.ok(brand.links.universalLinkHosts.length > 0, 'at least one app-link host')
})

test("the merged manifest names the pack's scheme and hosts, and leaves no placeholder unfilled", () => {
  assert.doesNotMatch(merged, /\$\{/, 'every ${…} in the manifest has a value from the pack')
  assert.ok(merged.includes(`<data android:scheme="${brand.links.urlScheme}" />`), brand.links.urlScheme)
  const hosts = [...merged.matchAll(/<data android:scheme="https" android:host="([^"]*)"[^>]*\/>/g)].map(([, host]) => host)
  assert.ok(hosts.length > 0, 'the manifest has https app links')
  assert.deepEqual([...new Set(hosts)].sort(), [...brand.links.universalLinkHosts].sort())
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

// Firebase is optional per pack (gradle applies its plugin only with the file). A pack that has it lists its own id.
test("the pack's Firebase config, when it has one, lists its application id", () => {
  const file = path.join(PACK, 'native/android/google-services.json')
  if (!fs.existsSync(file)) return
  const config = JSON.parse(fs.readFileSync(file, 'utf8'))
  const ids = config.client.map((c) => c.client_info.android_client_info.package_name)
  assert.ok(ids.includes(brand.native.android.applicationId), ids.join(', '))
})

// The words that name the product in the app's Android strings are the pack's; the rest stay in src/main/res. The push
// gateway sends the key KEYRING_WAKE, so every pack has a line for it, in every language the app has. A pack's older
// keys (identity.legacyWakeKeys) have the same line, so a gateway still sending one shows it for one release.
const LANGUAGES = fs.readdirSync(path.join(MAIN, 'res')).filter((d) => /^values(-|$)/.test(d) && fs.existsSync(path.join(MAIN, 'res', d, 'strings.xml')))
const WAKE_KEY = /^[A-Z][A-Z0-9_]*$/

test("the wake line and the channel's description are the pack's, in every language, and each older key has the same line", () => {
  assert.ok(LANGUAGES.includes('values'), LANGUAGES.join(', '))
  const legacy = brand.identity.legacyWakeKeys ?? []
  assert.ok(Array.isArray(legacy), 'identity.legacyWakeKeys is a list')
  for (const key of legacy) assert.ok(WAKE_KEY.test(key) && key !== 'KEYRING_WAKE', `${key} is an older wake key`)
  for (const dir of LANGUAGES) {
    const pack = path.join(PACK_RES, dir, 'strings.xml')
    const main = path.join(MAIN, 'res', dir, 'strings.xml')
    const line = androidString(pack, 'KEYRING_WAKE')
    assert.ok(line?.trim(), `${dir}: the pack has a KEYRING_WAKE line`)
    for (const key of legacy) {
      assert.equal(androidString(pack, key), line, `${dir} ${key}`)
      assert.equal(androidString(main, key), undefined, `${dir} ${key}`)
    }
    assert.ok(androidString(pack, 'notification_channel_wake_description')?.includes(brand.identity.appName), dir)
    // The channel's name has no product in it: src/main/res keeps it, and neither moved key is left there.
    assert.ok(androidString(main, 'notification_channel_wake_name'), dir)
    assert.equal(androidString(main, 'KEYRING_WAKE'), undefined, dir)
    assert.equal(androidString(main, 'notification_channel_wake_description'), undefined, dir)
  }
  // No string the app's own res/ holds names the product.
  for (const dir of fs.readdirSync(path.join(MAIN, 'res')).filter((d) => d.startsWith('values'))) {
    for (const file of fs.readdirSync(path.join(MAIN, 'res', dir))) {
      const xml = fs.readFileSync(path.join(MAIN, 'res', dir, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
      assert.ok(!xml.includes(brand.identity.appName), `${dir}/${file}`)
    }
  }
})
