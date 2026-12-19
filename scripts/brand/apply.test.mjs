// node --test scripts/brand/apply.test.mjs
//
// scripts/brand/apply.mjs, which puts the active brand pack's identity where the iOS build reads it, and the refusals
// it shares with Metro (app/metro/brandPack.js) and gradle (app/android/app/build.gradle). These are the rules every
// pack meets: each test copies the active pack into a temporary checkout (scripts/brand/fixture.mjs) and checks what
// apply.mjs writes against that pack's own brand.json and files, and each refusal breaks the copy, never the pack. The
// values a product was published with are pinned in that pack's own test (brands/<name>/published-identity.test.mjs):
// a store app updates in place only while its bundle id, and its links only while its scheme and domains, are
// unchanged. Node built-ins only: scripts/ci/find-tests.mjs runs it without an install.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { LAUNCH_LOGO, OUT, localizableLanguages, planBrand, readActivePack } from './apply.mjs'
import { REPO, associatedDomains, expand, localizableLine, packFixture, run, setting, treeHash, walk } from './fixture.mjs'

const SCRIPT = fileURLToPath(new URL('./apply.mjs', import.meta.url))
const ACTIVE = readActivePack(REPO).dir

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const brandOf = (pack) => JSON.parse(fs.readFileSync(path.join(pack, 'brand.json'), 'utf8'))
const editBrand = (pack, change) => {
  const brand = brandOf(pack)
  change(brand)
  fs.writeFileSync(path.join(pack, 'brand.json'), JSON.stringify(brand))
}
/** The pack's one icon set's name, without .appiconset. */
const iconSetOf = (pack) =>
  fs
    .readdirSync(path.join(pack, 'native/ios'))
    .filter((e) => e.endsWith('.appiconset'))
    .map((e) => e.replace(/\.appiconset$/, ''))[0]

test("the active pack's iOS settings are its brand.json's values, exactly", (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  const brand = brandOf(pack)
  const legacy = brand.identity.legacyWakeKeys ?? []
  assert.equal(run(root).code, 0)
  const xcconfig = fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8')
  assert.equal(expand('$(PRODUCT_BUNDLE_IDENTIFIER)', xcconfig), brand.native.ios.bundleId)
  assert.equal(setting(xcconfig, 'BRAND_BUNDLE_IDENTIFIER'), brand.native.ios.bundleId)
  assert.equal(setting(xcconfig, 'BRAND_DISPLAY_NAME'), brand.native.displayName)
  assert.equal(setting(xcconfig, 'BRAND_URL_SCHEME'), brand.links.urlScheme)
  assert.equal(setting(xcconfig, 'BRAND_APPICON_NAME'), iconSetOf(pack))
  assert.equal(expand('$(ASSETCATALOG_COMPILER_APPICON_NAME)', xcconfig), iconSetOf(pack))
  assert.equal(setting(xcconfig, 'BRAND_LINK_HOSTS'), brand.links.universalLinkHosts.join(' '))
  // Info.plist and the entitlements as the build expands them.
  const plist = expand(fs.readFileSync(path.join(root, 'app/ios/AriesBifold/Info.plist'), 'utf8'), xcconfig)
  const scheme = escape(brand.links.urlScheme)
  assert.match(plist, new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${escape(brand.native.displayName)}</string>`))
  assert.match(plist, new RegExp(`<key>CFBundleURLSchemes</key>\\s*<array>\\s*<string>${scheme}</string>\\s*<string>vetting-ticket</string>`))
  assert.match(plist, new RegExp(`<key>KeyringURLScheme</key>\\s*<string>${scheme}</string>`), 'the scheme AppDelegate.mm builds the wake links from')
  assert.doesNotMatch(plist, /\$\(BRAND_/)
  const entitlements = expand(fs.readFileSync(path.join(root, OUT.entitlements), 'utf8'), xcconfig)
  assert.deepEqual(associatedDomains(entitlements), brand.native.ios.associatedDomains, 'the ?mode=developer entries survive the xcconfig')
  // The older wake keys the app still takes, as AppDelegate.mm reads them from Info.plist.
  assert.equal(setting(xcconfig, 'BRAND_LEGACY_WAKE_KEYS'), legacy.join(' '))
  assert.match(plist, new RegExp(`<key>KeyringLegacyWakeKeys</key>\\s*<string>${legacy.join(' ')}</string>`))
})

test("the signing team is the pack's, or none, and the app target and release.xcconfig read it", (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  assert.equal(run(root).code, 0)
  const team = brandOf(pack).native.ios.teamId ?? ''
  assert.equal(setting(fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8'), 'BRAND_DEVELOPMENT_TEAM'), team)
  editBrand(pack, (brand) => (brand.native.ios.teamId = 'ABCDE12345'))
  assert.equal(run(root).code, 0)
  assert.equal(setting(fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8'), 'BRAND_DEVELOPMENT_TEAM'), 'ABCDE12345')
  editBrand(pack, (brand) => delete brand.native.ios.teamId)
  assert.equal(run(root).code, 0)
  assert.equal(setting(fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8'), 'BRAND_DEVELOPMENT_TEAM'), '')
  // The app target's two configurations read it, and name no team of their own; release.xcconfig reads it too.
  const pbxproj = fs.readFileSync(path.join(REPO, OUT.pbxproj), 'utf8')
  const app = pbxproj.match(/\t\t[0-9A-F]{24} \/\* (Debug|Release) \*\/ = \{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbaseConfigurationReference = [0-9A-F]{24} \/\* AriesBifold\.(debug|release)\.xcconfig \*\/;[\s\S]*?\n\t\t\};/g)
  assert.equal(app?.length, 2, "the app target's two configurations")
  for (const block of app) assert.match(block, /^\t\t\t\tDEVELOPMENT_TEAM = "\$\(BRAND_DEVELOPMENT_TEAM\)";$/m)
  assert.match(fs.readFileSync(path.join(REPO, 'release.xcconfig'), 'utf8'), /^DEVELOPMENT_TEAM=\$\(BRAND_DEVELOPMENT_TEAM\)$/m)
})

test('a pack that lists no older wake key gives an empty setting, and Info.plist an empty list', (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  editBrand(pack, (brand) => delete brand.identity.legacyWakeKeys)
  assert.equal(run(root).code, 0)
  const xcconfig = fs.readFileSync(path.join(root, OUT.xcconfig), 'utf8')
  assert.equal(setting(xcconfig, 'BRAND_LEGACY_WAKE_KEYS'), '')
  const plist = expand(fs.readFileSync(path.join(root, 'app/ios/AriesBifold/Info.plist'), 'utf8'), xcconfig)
  assert.match(plist, /<key>KeyringLegacyWakeKeys<\/key>\s*<string><\/string>/)
})

const FIREBASE = ['native/ios/GoogleService-Info.plist', 'native/android/google-services.json']
const hasFirebase = (pack) => FIREBASE.map((rel) => fs.existsSync(path.join(pack, rel)))
/** Gives a fixture's pack Firebase files of its own, for its ids, when it has none. */
const withFirebase = (pack) => {
  const brand = brandOf(pack)
  const [ios, android] = FIREBASE.map((rel) => path.join(pack, rel))
  if (!fs.existsSync(ios)) {
    fs.writeFileSync(ios, `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>BUNDLE_ID</key><string>${brand.native.ios.bundleId}</string></dict></plist>\n`)
  }
  if (!fs.existsSync(android)) {
    const client = (id) => ({ client_info: { android_client_info: { package_name: id } } })
    fs.writeFileSync(android, JSON.stringify({ project_info: { project_id: 'example' }, client: [client(brand.native.android.applicationId)] }))
  }
}

test("a pack carries both Firebase files or neither, and its own agree with its ids", () => {
  const [ios, android] = hasFirebase(ACTIVE)
  assert.equal(ios, android, 'GoogleService-Info.plist and google-services.json: both or neither')
  if (!ios) return
  const brand = readActivePack(REPO).brand
  const listed = fs.readFileSync(path.join(ACTIVE, FIREBASE[0]), 'utf8').match(/<key>BUNDLE_ID<\/key>\s*<string>([^<]*)<\/string>/)?.[1]
  assert.equal(listed, brand.native.ios.bundleId, "Firebase's own record of the iOS app")
})

test("a pack with Firebase: its files are copied byte for byte, and git ignores the copies", (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  withFirebase(pack)
  assert.equal(run(root).code, 0)
  const same = (a, b) => assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), `${b} is ${a}`)
  same(path.join(pack, FIREBASE[0]), path.join(root, OUT.googleServiceInfo))
  same(path.join(pack, FIREBASE[1]), path.join(root, OUT.googleServices))
  assert.equal(run(root, ['--check']).code, 0)
  const ignored = spawnSync('git', ['-C', REPO, 'check-ignore', '--no-index', OUT.googleServiceInfo, OUT.googleServices], { encoding: 'utf8' })
  assert.equal(ignored.stdout.trim().split('\n').length, 2, `every copy is git-ignored:\n${ignored.stdout}${ignored.stderr}`)
})

test('Firebase per platform: a checkout given one file (a one-platform CI job) copies that one and removes the other', (t) => {
  for (const [keep, gone] of [
    [0, 1],
    [1, 0],
  ]) {
    const { root, pack } = packFixture(t, ACTIVE)
    withFirebase(pack)
    assert.equal(run(root).code, 0)
    fs.rmSync(path.join(pack, FIREBASE[gone]))
    const outs = [OUT.googleServiceInfo, OUT.googleServices]
    const applied = run(root)
    assert.equal(applied.code, 0, applied.text)
    assert.ok(fs.readFileSync(path.join(pack, FIREBASE[keep])).equals(fs.readFileSync(path.join(root, outs[keep]))), outs[keep])
    assert.ok(!fs.existsSync(path.join(root, outs[gone])), outs[gone])
  }
})

test('a pack without Firebase: nothing is copied, and copies left from another pack are removed', (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  for (const rel of FIREBASE) fs.rmSync(path.join(pack, rel), { force: true })
  for (const rel of [OUT.googleServiceInfo, OUT.googleServices]) fs.writeFileSync(path.join(root, rel), 'from another pack')
  assert.equal(run(root, ['--check']).code, 1, 'a stale copy is out of date')
  const applied = run(root)
  assert.equal(applied.code, 0, applied.text)
  for (const rel of [OUT.googleServiceInfo, OUT.googleServices]) assert.ok(!fs.existsSync(path.join(root, rel)), rel)
  assert.equal(run(root, ['--check']).code, 0)
  assert.equal(run(root).code, 0)
})

test("the icon set is the pack's, file for file, and git ignores the copies", (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  assert.equal(run(root).code, 0)
  const same = (a, b) => assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), `${b} is ${a}`)
  const icons = iconSetOf(pack)
  const set = path.join(pack, 'native/ios', `${icons}.appiconset`)
  const copy = path.join(root, OUT.assetCatalog, `${icons}.appiconset`)
  assert.deepEqual(walk(copy).sort(), walk(set).sort())
  for (const rel of walk(set)) same(path.join(set, rel), path.join(copy, rel))

  const ignored = spawnSync('git', ['-C', REPO, 'check-ignore', '--no-index', OUT.xcconfig, `${OUT.assetCatalog}/${icons}.appiconset/Contents.json`], { encoding: 'utf8' })
  assert.equal(ignored.stdout.trim().split('\n').length, 2, `every copy is git-ignored:\n${ignored.stdout}${ignored.stderr}`)
})

test("the localized native strings are the pack's, byte for byte, git-ignored, with a wake line each older key shares", (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  const legacy = brandOf(pack).identity.legacyWakeKeys ?? []
  const langs = localizableLanguages(fs.readFileSync(path.join(root, OUT.pbxproj), 'utf8'))
  assert.ok(langs.includes('en'), langs.join(', '))
  for (const lang of langs) {
    const copy = path.join(root, OUT.localizable(lang))
    assert.ok(fs.readFileSync(path.join(pack, `native/ios/${lang}.lproj/Localizable.strings`)).equals(fs.readFileSync(copy)), lang)
    const text = fs.readFileSync(copy, 'utf8')
    const line = localizableLine(text, 'KEYRING_WAKE')
    assert.ok(line?.trim(), `${lang}: a KEYRING_WAKE line`)
    for (const key of legacy) assert.equal(localizableLine(text, key), line, `${lang} ${key}`)
  }
  const ignored = spawnSync('git', ['-C', REPO, 'check-ignore', '--no-index', ...langs.map((l) => OUT.localizable(l))], { encoding: 'utf8' })
  assert.equal(ignored.stdout.trim().split('\n').length, langs.length, `every copy is git-ignored:\n${ignored.stdout}${ignored.stderr}`)
  // A copy edited by hand is out of date, and applying puts it back.
  fs.appendFileSync(path.join(root, OUT.localizable(langs[0])), '"X" = "Y";\n')
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  assert.equal(run(root, ['--check']).code, 0)
})

test('applying twice changes nothing the second time, and --check agrees', (t) => {
  const { root } = packFixture(t, ACTIVE)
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
  const { root } = packFixture(t, ACTIVE)
  const stale = path.join(root, OUT.assetCatalog, 'OtherIcon.appiconset')
  fs.mkdirSync(stale, { recursive: true })
  fs.writeFileSync(path.join(stale, 'Contents.json'), '{}')
  assert.equal(run(root).code, 0)
  assert.ok(!fs.existsSync(stale))
})

test("a pack's launch logo is copied as an ignored copy; a pack without one leaves none", (t) => {
  const { root, pack } = packFixture(t, ACTIVE)
  const copy = path.join(root, OUT.assetCatalog, LAUNCH_LOGO)
  const logo = path.join(pack, 'native/ios', LAUNCH_LOGO)
  // A pack with none: nothing is copied, and a copy left from another pack is removed.
  fs.rmSync(logo, { recursive: true, force: true })
  assert.equal(run(root).code, 0)
  assert.ok(!fs.existsSync(copy))
  fs.mkdirSync(copy, { recursive: true })
  fs.writeFileSync(path.join(copy, 'Contents.json'), '{}')
  assert.equal(run(root, ['--check']).code, 1)
  assert.equal(run(root).code, 0)
  assert.ok(!fs.existsSync(copy))
  // A pack with one: copied file for file, current for --check, and put back when a copy differs.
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
  const strings = (pack, lang) => path.join(pack, `native/ios/${lang}.lproj/Localizable.strings`)
  const cases = {
    'no active.json': [(root) => fs.rmSync(path.join(root, 'brands/active.json')), /could not be read/],
    'active.json that is not JSON': [write('brands/active.json', 'brand: fixture'), /could not be read/],
    'active.json with no name': [write('brands/active.json', '{}'), /must name a pack/],
    'a name that is not a folder name': [write('brands/active.json', '{ "brand": "../fixture" }'), /must name a pack/],
    "the tests' pack": [write('brands/active.json', '{ "brand": "test" }'), /tests' pack/],
    'a pack that does not exist': [write('brands/active.json', '{ "brand": "absent" }'), /does not exist/],
    'a pack with no icon set': [
      (root, pack) => {
        for (const e of fs.readdirSync(path.join(pack, 'native/ios')).filter((e) => e.endsWith('.appiconset'))) {
          fs.rmSync(path.join(pack, 'native/ios', e), { recursive: true })
        }
      },
      /one \*\.appiconset/,
    ],
    'a pack missing a language the Xcode project bundles': [
      (root, pack) => fs.rmSync(path.join(pack, 'native/ios/fr.lproj'), { recursive: true }),
      /fr\.lproj\/Localizable\.strings does not exist, and the Xcode project bundles fr/,
    ],
    'fewer domains than the entitlements have slots': [
      (root, pack) => editBrand(pack, (brand) => brand.native.ios.associatedDomains.pop()),
      /lists \d+ associated domains, and .* has \d+ slots/,
    ],
    'a display name an xcconfig line cannot carry': [
      (root, pack) => editBrand(pack, (brand) => (brand.native.displayName = 'Keyring // beta')),
      /cannot be an Xcode build setting/,
    ],
    'a signing team of the wrong form': [
      (root, pack) => editBrand(pack, (brand) => (brand.native.ios.teamId = 'abcde12345')),
      /native\.ios\.teamId is not an Apple team id/,
    ],
    'a bundle id of the wrong form': [(root, pack) => editBrand(pack, (brand) => (brand.native.ios.bundleId = 'keyring')), /is not a bundle id/],
    'an older wake key that is KEYRING_WAKE itself': [
      (root, pack) => editBrand(pack, (brand) => (brand.identity.legacyWakeKeys = ['KEYRING_WAKE'])),
      /identity\.legacyWakeKeys is not a list of wake keys/,
    ],
    'an older wake key that is not a key': [
      (root, pack) => editBrand(pack, (brand) => (brand.identity.legacyWakeKeys = ['old wake'])),
      /identity\.legacyWakeKeys is not a list of wake keys/,
    ],
    'an older wake key with no line in a language': [
      (root, pack) => editBrand(pack, (brand) => (brand.identity.legacyWakeKeys = [...(brand.identity.legacyWakeKeys ?? []), 'OLDER_WAKE'])),
      /the older wake key "OLDER_WAKE" must have the same line as "KEYRING_WAKE"/,
    ],
    'an older wake key whose line says something else': [
      (root, pack) => {
        editBrand(pack, (brand) => (brand.identity.legacyWakeKeys = ['OLDER_WAKE']))
        for (const lang of ['en', 'fr']) {
          const file = strings(pack, lang)
          const line = localizableLine(fs.readFileSync(file, 'utf8'), 'KEYRING_WAKE')
          fs.appendFileSync(file, `"OLDER_WAKE" = "${lang === 'fr' ? 'Autre chose.' : line}";\n`)
        }
      },
      /fr\.lproj\/Localizable\.strings: the older wake key "OLDER_WAKE" must have the same line/,
    ],
    'a language with no KEYRING_WAKE line': [
      (root, pack) => {
        const file = strings(pack, 'en')
        fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^"KEYRING_WAKE" = .*$/m, ''))
      },
      /en\.lproj\/Localizable\.strings has no "KEYRING_WAKE" line/,
    ],
  }
  for (const [name, [breakIt, message]] of Object.entries(cases)) {
    await t.test(name, (t) => {
      const { root, pack } = packFixture(t, ACTIVE)
      breakIt(root, pack)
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
  const { root } = packFixture(t, ACTIVE)
  const ok = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stderr)
  const bad = spawnSync(process.execPath, [SCRIPT, '--root', root, '--frobnicate'], { encoding: 'utf8' })
  assert.equal(bad.status, 1)
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'app/package.json'), 'utf8'))
  assert.match(pkg.scripts.postinstall, /(^|&& )node \.\.\/scripts\/brand\/apply\.mjs( |$)/, "the app's postinstall runs it")
})

// The iOS side of a pack without Firebase, read from the source as the gradle test below reads gradle's: nothing in
// the build needs the plist, and the app starts Firebase only when the build bundled one.
test('Xcode bundles the Firebase plist only when there is one, and AppDelegate.mm starts Firebase only then', () => {
  const pbxproj = fs.readFileSync(path.join(REPO, OUT.pbxproj), 'utf8')
  assert.doesNotMatch(pbxproj, /GoogleService-Info\.plist in Resources/, 'not a resource: a missing file would stop the build')
  const id = pbxproj.match(/\t\t([0-9A-F]{24}) \/\* Brand Firebase config \*\/ = \{\n\t\t\tisa = PBXShellScriptBuildPhase;/)?.[1]
  assert.ok(id, 'the "Brand Firebase config" script phase')
  const target = pbxproj.match(/\/\* AriesBifold \*\/ = \{\n\t\t\tisa = PBXNativeTarget;[\s\S]*?buildPhases = \(([\s\S]*?)\);/)[1]
  assert.ok(target.indexOf(id) > target.indexOf('/* Resources */'), "in the app target's phases, after its resources")
  const script = pbxproj.match(new RegExp(`${id} /\\* Brand Firebase config \\*/ = \\{[\\s\\S]*?shellScript = "((?:[^"\\\\]|\\\\.)*)";`))[1]
  assert.match(script, /SRC=\\"\$\{SRCROOT\}\/GoogleService-Info\.plist\\"/)
  assert.match(script, /if \[ -f \\"\$SRC\\" \]; then\\n  cp -f \\"\$SRC\\" \\"\$DEST\\"\\nelse\\n  rm -f \\"\$DEST\\"/)
  assert.equal(path.join('app/ios', 'GoogleService-Info.plist'), OUT.googleServiceInfo, "the copy apply.mjs writes is the one the phase reads (SRCROOT is app/ios)")
  const delegate = fs.readFileSync(path.join(REPO, 'app/ios/AriesBifold/AppDelegate.mm'), 'utf8')
  assert.match(delegate, /if \(\[\[NSBundle mainBundle\] pathForResource:@"GoogleService-Info" ofType:@"plist"\] != nil\) \{\s*\[FIRApp configure\];\s*\}/)
  assert.equal(delegate.match(/\[FIRApp configure\]/g).length, 1, 'configured in one place, under the condition')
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
  // The Firebase copy runs before every variant's google-services task, when the pack has Firebase; with no file in
  // the pack (and none for a variant) the plugin is not applied, since it fails a build without one.
  assert.match(gradle, /new File\(brandAndroidDir, "google-services\.json"\)/)
  assert.match(gradle, /def brandHasFirebase = brandGoogleServices\.isFile\(\)/)
  assert.match(gradle, /if \(brandHasFirebase\) \{[\s\S]*?task\.name ==~ \/\^process\.\+GoogleServices\$\/\) task\.dependsOn\(copyBrandGoogleServices\)/)
  assert.match(gradle, /^if \(brandHasFirebase \|\| !variantGoogleServices\.isEmpty\(\)\) \{\s*apply plugin: 'com\.google\.gms\.google-services'\s*\}/m)
  assert.equal(gradle.match(/apply plugin: 'com\.google\.gms\.google-services'/g).length, 1, 'applied in one place, under the condition')
})
