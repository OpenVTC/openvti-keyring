// node --test scripts/brand/apply.test.mjs
//
// scripts/brand/apply.mjs, which puts the active brand pack's identity where the iOS build reads it, and the refusals
// it shares with Metro (app/metro/brandPack.js) and gradle (app/android/app/build.gradle). The values it gives for
// this repository's pack must be the ones the app was published with before the brand split, exactly: a store app
// updates in place only while its bundle id, and its links only while its scheme and domains, are unchanged. Node
// built-ins only: scripts/ci/find-tests.mjs runs it without an install.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { LAUNCH_LOGO, OUT, localizableLanguages, main, planBrand, readActivePack } from './apply.mjs'

const SCRIPT = fileURLToPath(new URL('./apply.mjs', import.meta.url))
const REPO = path.resolve(path.dirname(SCRIPT), '..', '..')

// The values the app carried as literals before its identity moved into brands/openvti/ (Info.plist,
// AriesBifold.entitlements, project.pbxproj, Media.xcassets). Written out here, not read from the pack, on purpose.
const PUBLISHED = {
  bundleId: 'org.openvti.keyring',
  displayName: 'OpenVTI Keyring',
  scheme: 'openvti',
  domains: [
    'applinks:wallet.asml.berkmancenter.org',
    'applinks:wallet.asml.berkmancenter.org?mode=developer',
    'applinks:witness.asml.berkmancenter.org',
    'applinks:witness.asml.berkmancenter.org?mode=developer',
  ],
  iconSet: 'AppIcon',
  // The key this product's gateways sent before KEYRING_WAKE, still taken for one release.
  legacyWakeKeys: ['OPENVTI_KEYRING_WAKE'],
  // The push wake's line, per language (Localizable.strings, key KEYRING_WAKE).
  wake: {
    en: 'Something is waiting for you in OpenVTI Keyring.',
    fr: 'Quelque chose vous attend dans OpenVTI Keyring.',
    'pt-BR': 'Algo está esperando por você no OpenVTI Keyring.',
  },
}

/** A checkout in a temporary folder holding what apply.mjs reads: brands/ and the iOS files it fills in. */
const fixture = (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-apply-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.cpSync(path.join(REPO, 'brands'), path.join(root, 'brands'), { recursive: true })
  for (const rel of [OUT.entitlements, OUT.pbxproj, 'app/ios/AriesBifold/Info.plist', 'app/ios/Media.xcassets/Contents.json']) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.copyFileSync(path.join(REPO, rel), path.join(root, rel))
  }
  fs.mkdirSync(path.join(root, 'app/android/app'), { recursive: true })
  return root
}

const walk = (dir, prefix = '') =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel]
  })
const treeHash = (root) => {
  const hash = createHash('sha256')
  for (const rel of walk(root).sort()) hash.update(rel).update('\0').update(fs.readFileSync(path.join(root, rel))).update('\0')
  return hash.digest('hex')
}
const capture = () => {
  const lines = []
  return { lines, log: (l) => lines.push(l), error: (l) => lines.push(l) }
}
const run = (root, args = []) => {
  const out = capture()
  return { code: main(['--root', root, ...args], out), text: out.lines.join('\n') }
}
const setting = (text, key) => text.match(new RegExp(`^${key} = (.*)$`, 'm'))?.[1]

/** A file as Xcode reads it: every $(SETTING) from the xcconfig, following one level of reference. */
const expand = (text, xcconfig) =>
  text.replace(/\$\(([A-Z0-9_]+)\)/g, (whole, key) => {
    const value = setting(xcconfig, key)
    return value === undefined ? whole : expand(value, xcconfig)
  })

test("the active pack's iOS settings are the published values, exactly", (t) => {
  const root = fixture(t)
  assert.equal(run(root).code, 0)
  const xcconfig = fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8')
  assert.equal(expand('$(PRODUCT_BUNDLE_IDENTIFIER)', xcconfig), PUBLISHED.bundleId)
  assert.equal(setting(xcconfig, 'BRAND_BUNDLE_IDENTIFIER'), PUBLISHED.bundleId)
  assert.equal(setting(xcconfig, 'BRAND_DISPLAY_NAME'), PUBLISHED.displayName)
  assert.equal(setting(xcconfig, 'BRAND_URL_SCHEME'), PUBLISHED.scheme)
  assert.equal(setting(xcconfig, 'BRAND_APPICON_NAME'), PUBLISHED.iconSet)
  assert.equal(expand('$(ASSETCATALOG_COMPILER_APPICON_NAME)', xcconfig), PUBLISHED.iconSet)
  assert.equal(setting(xcconfig, 'BRAND_LINK_HOSTS'), 'wallet.asml.berkmancenter.org witness.asml.berkmancenter.org')
  // Info.plist and the entitlements as the build expands them.
  const plist = expand(fs.readFileSync(path.join(root, 'app/ios/AriesBifold/Info.plist'), 'utf8'), xcconfig)
  assert.match(plist, new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${PUBLISHED.displayName}</string>`))
  assert.match(plist, /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>openvti<\/string>\s*<string>vetting-ticket<\/string>/)
  assert.match(plist, /<key>KeyringURLScheme<\/key>\s*<string>openvti<\/string>/, 'the scheme AppDelegate.mm builds the wake links from')
  assert.doesNotMatch(plist, /\$\(BRAND_/)
  const entitlements = expand(fs.readFileSync(path.join(root, OUT.entitlements), 'utf8'), xcconfig)
  const domains = entitlements
    .match(/<key>com\.apple\.developer\.associated-domains<\/key>\s*<array>([\s\S]*?)<\/array>/)[1]
    .match(/<string>[^<]*<\/string>/g)
    .map((s) => s.slice(8, -9))
  assert.deepEqual(domains, PUBLISHED.domains, 'the ?mode=developer entries survive the xcconfig')
  // The older wake key the app still takes, as AppDelegate.mm reads it from Info.plist.
  assert.equal(setting(xcconfig, 'BRAND_LEGACY_WAKE_KEYS'), PUBLISHED.legacyWakeKeys.join(' '))
  assert.match(plist, new RegExp(`<key>KeyringLegacyWakeKeys</key>\\s*<string>${PUBLISHED.legacyWakeKeys.join(' ')}</string>`))
})

test('a pack that lists no older wake key gives an empty setting, and Info.plist an empty list', (t) => {
  const root = fixture(t)
  const file = path.join(root, 'brands/openvti/brand.json')
  const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
  delete brand.identity.legacyWakeKeys
  fs.writeFileSync(file, JSON.stringify(brand))
  assert.equal(run(root).code, 0)
  const xcconfig = fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8')
  assert.equal(setting(xcconfig, 'BRAND_LEGACY_WAKE_KEYS'), '')
  const plist = expand(fs.readFileSync(path.join(root, 'app/ios/AriesBifold/Info.plist'), 'utf8'), xcconfig)
  assert.match(plist, /<key>KeyringLegacyWakeKeys<\/key>\s*<string><\/string>/)
})

test("the copies are the pack's files, byte for byte, and git ignores them", (t) => {
  const root = fixture(t)
  assert.equal(run(root).code, 0)
  const pack = readActivePack(root)
  const same = (a, b) => assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), `${b} is ${a}`)
  same(path.join(pack.dir, 'native/ios/GoogleService-Info.plist'), path.join(root, OUT.googleServiceInfo))
  same(path.join(pack.dir, 'native/android/google-services.json'), path.join(root, OUT.googleServices))
  const set = path.join(pack.dir, 'native/ios', `${PUBLISHED.iconSet}.appiconset`)
  const copy = path.join(root, OUT.assetCatalog, `${PUBLISHED.iconSet}.appiconset`)
  assert.deepEqual(walk(copy).sort(), walk(set).sort())
  for (const rel of walk(set)) same(path.join(set, rel), path.join(copy, rel))
  // Firebase's own record of the app agrees with the bundle id.
  const listed = fs.readFileSync(path.join(root, OUT.googleServiceInfo), 'utf8').match(/<key>BUNDLE_ID<\/key>\s*<string>([^<]*)<\/string>/)[1]
  assert.equal(listed, PUBLISHED.bundleId)

  const ignored = spawnSync('git', ['-C', REPO, 'check-ignore', '--no-index', OUT.xcconfig, OUT.googleServiceInfo, OUT.googleServices, `${OUT.assetCatalog}/${PUBLISHED.iconSet}.appiconset/Contents.json`], { encoding: 'utf8' })
  assert.equal(ignored.stdout.trim().split('\n').length, 4, `every copy is git-ignored:\n${ignored.stdout}${ignored.stderr}`)
})

test("the localized native strings are the pack's, byte for byte, git-ignored, with the published wake line", (t) => {
  const root = fixture(t)
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  const pack = readActivePack(root)
  const langs = Object.keys(PUBLISHED.wake).sort()
  assert.deepEqual(localizableLanguages(fs.readFileSync(path.join(root, OUT.pbxproj), 'utf8')), langs, 'the languages the Xcode project bundles')
  for (const lang of langs) {
    const copy = path.join(root, OUT.localizable(lang))
    assert.ok(fs.readFileSync(path.join(pack.dir, `native/ios/${lang}.lproj/Localizable.strings`)).equals(fs.readFileSync(copy)), lang)
    const line = fs.readFileSync(copy, 'utf8').match(/^"KEYRING_WAKE" = "([^"]*)";$/m)?.[1]
    assert.equal(line, PUBLISHED.wake[lang], lang)
    for (const key of PUBLISHED.legacyWakeKeys) {
      assert.equal(fs.readFileSync(copy, 'utf8').match(new RegExp(`^"${key}" = "([^"]*)";$`, 'm'))?.[1], line, `${lang} ${key}`)
    }
  }
  const ignored = spawnSync('git', ['-C', REPO, 'check-ignore', '--no-index', ...langs.map((l) => OUT.localizable(l))], { encoding: 'utf8' })
  assert.equal(ignored.stdout.trim().split('\n').length, langs.length, `every copy is git-ignored:\n${ignored.stdout}${ignored.stderr}`)
  // A copy edited by hand is out of date, and applying puts it back.
  fs.appendFileSync(path.join(root, OUT.localizable('fr')), '"X" = "Y";\n')
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  assert.equal(run(root, ['--check']).code, 0)
})

test('applying twice changes nothing the second time, and --check agrees', (t) => {
  const root = fixture(t)
  assert.equal(run(root, ['--check']).code, 1, 'a fresh checkout is out of date')
  assert.equal(run(root).code, 0)
  const once = treeHash(root)
  assert.equal(planBrand(root).actions.length, 0)
  const again = run(root)
  assert.equal(again.code, 0)
  assert.match(again.text, /already current/)
  assert.equal(treeHash(root), once)
  assert.equal(run(root, ['--check']).code, 0)
  // A copy edited by hand is out of date, and applying puts it back.
  fs.appendFileSync(path.join(root, OUT.xcconfig), 'BRAND_DISPLAY_NAME = Edited\n')
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  assert.equal(treeHash(root), once)
})

test('an icon set left from another pack is removed', (t) => {
  const root = fixture(t)
  const stale = path.join(root, OUT.assetCatalog, 'OtherIcon.appiconset')
  fs.mkdirSync(stale, { recursive: true })
  fs.writeFileSync(path.join(stale, 'Contents.json'), '{}')
  assert.equal(run(root).code, 0)
  assert.ok(!fs.existsSync(stale))
})

test("a pack's launch logo is copied as an ignored copy; a pack without one leaves none", (t) => {
  const root = fixture(t)
  const copy = path.join(root, OUT.assetCatalog, LAUNCH_LOGO)
  // The pack as published has none: nothing is copied, and a copy left from another pack is removed.
  assert.equal(run(root).code, 0)
  assert.ok(!fs.existsSync(copy))
  fs.mkdirSync(copy, { recursive: true })
  fs.writeFileSync(path.join(copy, 'Contents.json'), '{}')
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  assert.ok(!fs.existsSync(copy))
  // A pack with one: copied file for file, current for --check, and put back when a copy differs.
  const logo = path.join(root, 'brands/openvti/native/ios', LAUNCH_LOGO)
  fs.mkdirSync(logo, { recursive: true })
  fs.writeFileSync(path.join(logo, 'Contents.json'), '{"images":[]}')
  fs.writeFileSync(path.join(logo, 'logo@2x.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  assert.deepEqual(fs.readdirSync(copy).sort(), ['Contents.json', 'logo@2x.png'])
  assert.equal(run(root, ['--check']).code, 0)
  fs.writeFileSync(path.join(copy, 'logo@2x.png'), 'edited')
  assert.equal(run(root, ['--check']).code, 1)
  // And the copy is one git ignores.
  const ignored = spawnSync('git', ['-C', REPO, 'check-ignore', '--no-index', `${OUT.assetCatalog}/${LAUNCH_LOGO}/Contents.json`], {
    encoding: 'utf8',
  })
  assert.equal(ignored.status, 0)
})

test('refusals: each stops before anything is written', async (t) => {
  const write = (rel, text) => (root) => fs.writeFileSync(path.join(root, rel), text)
  const cases = {
    'no active.json': [(root) => fs.rmSync(path.join(root, 'brands/active.json')), /could not be read/],
    'active.json that is not JSON': [write('brands/active.json', 'brand: openvti'), /could not be read/],
    'active.json with no name': [write('brands/active.json', '{}'), /must name a pack/],
    'a name that is not a folder name': [write('brands/active.json', '{ "brand": "../openvti" }'), /must name a pack/],
    "the tests' pack": [write('brands/active.json', '{ "brand": "test" }'), /tests' pack/],
    'a pack that does not exist': [write('brands/active.json', '{ "brand": "absent" }'), /does not exist/],
    'a pack with no icon set': [
      (root) => fs.rmSync(path.join(root, 'brands/openvti/native/ios/AppIcon.appiconset'), { recursive: true }),
      /one \*\.appiconset/,
    ],
    'a pack missing a language the Xcode project bundles': [
      (root) => fs.rmSync(path.join(root, 'brands/openvti/native/ios/fr.lproj'), { recursive: true }),
      /fr\.lproj\/Localizable\.strings does not exist, and the Xcode project bundles fr/,
    ],
    'a pack with no Firebase file': [(root) => fs.rmSync(path.join(root, 'brands/openvti/native/ios/GoogleService-Info.plist')), /does not exist/],
    'fewer domains than the entitlements have slots': [
      (root) => {
        const file = path.join(root, 'brands/openvti/brand.json')
        const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
        brand.native.ios.associatedDomains.pop()
        fs.writeFileSync(file, JSON.stringify(brand))
      },
      /lists 3 associated domains, and .* has 4 slots/,
    ],
    'a display name an xcconfig line cannot carry': [
      (root) => {
        const file = path.join(root, 'brands/openvti/brand.json')
        const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
        brand.native.displayName = 'Keyring // beta'
        fs.writeFileSync(file, JSON.stringify(brand))
      },
      /cannot be an Xcode build setting/,
    ],
    'a bundle id of the wrong form': [
      (root) => {
        const file = path.join(root, 'brands/openvti/brand.json')
        const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
        brand.native.ios.bundleId = 'keyring'
        fs.writeFileSync(file, JSON.stringify(brand))
      },
      /is not a bundle id/,
    ],
    'an older wake key that is KEYRING_WAKE itself': [
      (root) => {
        const file = path.join(root, 'brands/openvti/brand.json')
        const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
        brand.identity.legacyWakeKeys = ['KEYRING_WAKE']
        fs.writeFileSync(file, JSON.stringify(brand))
      },
      /identity\.legacyWakeKeys is not a list of wake keys/,
    ],
    'an older wake key that is not a key': [
      (root) => {
        const file = path.join(root, 'brands/openvti/brand.json')
        const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
        brand.identity.legacyWakeKeys = ['old wake']
        fs.writeFileSync(file, JSON.stringify(brand))
      },
      /identity\.legacyWakeKeys is not a list of wake keys/,
    ],
    'an older wake key with no line in a language': [
      (root) => {
        const file = path.join(root, 'brands/openvti/brand.json')
        const brand = JSON.parse(fs.readFileSync(file, 'utf8'))
        brand.identity.legacyWakeKeys = ['OPENVTI_KEYRING_WAKE', 'OLDER_WAKE']
        fs.writeFileSync(file, JSON.stringify(brand))
      },
      /the older wake key "OLDER_WAKE" must have the same line as "KEYRING_WAKE"/,
    ],
    'an older wake key whose line says something else': [
      (root) => {
        const file = path.join(root, 'brands/openvti/native/ios/fr.lproj/Localizable.strings')
        const text = fs.readFileSync(file, 'utf8')
        fs.writeFileSync(file, text.replace(/^"OPENVTI_KEYRING_WAKE" = "[^"]*";$/m, '"OPENVTI_KEYRING_WAKE" = "Autre chose.";'))
      },
      /fr\.lproj\/Localizable\.strings: the older wake key "OPENVTI_KEYRING_WAKE" must have the same line/,
    ],
    'a language with no KEYRING_WAKE line': [
      (root) => {
        const file = path.join(root, 'brands/openvti/native/ios/en.lproj/Localizable.strings')
        fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^"KEYRING_WAKE" = .*$/m, ''))
      },
      /en\.lproj\/Localizable\.strings has no "KEYRING_WAKE" line/,
    ],
  }
  for (const [name, [breakIt, message]] of Object.entries(cases)) {
    await t.test(name, (t) => {
      const root = fixture(t)
      breakIt(root)
      const before = treeHash(root)
      const result = run(root)
      assert.equal(result.code, 1, result.text)
      assert.match(result.text, message)
      assert.match(result.text, /nothing was written/)
      assert.equal(treeHash(root), before)
    })
  }
})

test('the command line: from the repository root, exit 0, and an unknown option is refused', (t) => {
  const root = fixture(t)
  const ok = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stderr)
  const bad = spawnSync(process.execPath, [SCRIPT, '--root', root, '--frobnicate'], { encoding: 'utf8' })
  assert.equal(bad.status, 1)
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'app/package.json'), 'utf8'))
  assert.match(pkg.scripts.postinstall, /(^|&& )node \.\.\/scripts\/brand\/apply\.mjs( |$)/, "the app's postinstall runs it")
})

// app/android/app/build.gradle reads the same pack in Groovy. It cannot run here (no gradle in this test), so its
// source is held to the refusals and reads above, rule by rule.
test("gradle makes the same refusals as Metro and apply.mjs, and reads the pack's values", () => {
  const gradle = fs.readFileSync(path.join(REPO, 'app/android/app/build.gradle'), 'utf8')
  const brandPack = fs.readFileSync(path.join(REPO, 'app/metro/brandPack.js'), 'utf8')
  const nameRule = brandPack.match(/!\/(\^\[a-z0-9-\]\+\$)\/\.test\(name\)/)?.[1]
  assert.equal(nameRule, '^[a-z0-9-]+$', "brandPack.js's name rule is where this test expects it")
  assert.ok(gradle.includes(`brandName ==~ /${nameRule}/`), 'gradle uses the same name rule')
  assert.match(gradle, /new File\(brandRepoRoot, "brands\/active\.json"\)/)
  assert.match(gradle, /catch \(Exception e\) \{\s*throw new GradleException\("\[brand\] \$\{brandActiveFile\} could not be read/)
  assert.match(gradle, /if \(brandName == "test"\) \{\s*throw new GradleException/)
  assert.match(gradle, /if \(!brandJsonFile\.isFile\(\)\) \{\s*throw new GradleException/)
  assert.match(gradle, /^\s*applicationId brandApplicationId$/m)
  assert.match(gradle, /brand\['native'\]\?\.android\?\.applicationId/)
  assert.match(gradle, /^\s*resValue "string", "app_name", brandDisplayName$/m)
  assert.match(gradle, /brand\['native'\]\?\.displayName/)
  assert.match(gradle, /brandManifestPlaceholders = \[brandUrlScheme: brandUrlScheme\]/)
  assert.match(gradle, /brand\.links\?\.urlScheme/)
  assert.match(gradle, /brand\.links\?\.universalLinkHosts/)
  assert.match(gradle, /\["brandLinkHost\$\{i \+ 1\}"\.toString\(\)\] = host/)
  assert.match(gradle, /^\s*manifestPlaceholders\.putAll\(brandManifestPlaceholders\)$/m)
  assert.match(gradle, /^\s*main\.res\.srcDirs \+= new File\(brandAndroidDir, "res"\)$/m)
  assert.match(gradle, /def brandAndroidDir = new File\(brandDir, "native\/android"\)/)
  // The push-test suffix is as it was.
  assert.match(gradle, /if \(project\.hasProperty\("keyringPushTest"\)\) \{\s*applicationIdSuffix "\.pushtest"\s*\}/)
  // The Firebase copy runs before every variant's google-services task.
  assert.match(gradle, /new File\(brandAndroidDir, "google-services\.json"\)/)
  assert.match(gradle, /task\.name ==~ \/\^process\.\+GoogleServices\$\/\) task\.dependsOn\(copyBrandGoogleServices\)/)
})
