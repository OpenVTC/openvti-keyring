// node --test scripts/brand/android-package.test.mjs
//
// The Android app's source package: where its Kotlin sources, R and BuildConfig live. It is source layout, not store
// identity (that is the applicationId, from the brand pack), so it is one neutral name every product shares. It is
// written in three places that must agree: the one `def` in app/android/app/build.gradle (which `namespace` and the
// react-native-config pin read), the Kotlin `package` declarations, and the folder they sit in. A rename that misses
// one still compiles in part and fails on a phone: a namespace apart from the Kotlin package leaves R and BuildConfig
// where the sources do not look, and a build_config_package apart from the namespace makes every react-native-config
// value read as empty (no mediator). Node built-ins only: scripts/ci/find-tests.mjs runs it without an install.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP = path.join(REPO, 'app', 'android', 'app')
const gradle = fs.readFileSync(path.join(APP, 'build.gradle'), 'utf8')
// Comments out, so a package named in prose is not read as one in use.
const gradleCode = gradle.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/

/** The one def gradle names the package in. */
const sourcePackage = () => {
  const defs = [...gradleCode.matchAll(/^\s*def\s+keyringSourcePackage\s*=\s*["']([^"']+)["']\s*$/gm)]
  assert.equal(defs.length, 1, 'build.gradle has one `def keyringSourcePackage = "…"`')
  return defs[0][1]
}

/** Every .kt and .java file under a folder, relative to it. */
const sources = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(kt|java)$/.test(entry.name))
        .map((entry) => path.relative(dir, path.join(entry.parentPath ?? entry.path, entry.name)))
        .sort()
    : []

test('the def names a Java package, and gradle names no package literally anywhere else', () => {
  const pkg = sourcePackage()
  assert.match(pkg, PACKAGE)
  const literals = [...gradleCode.matchAll(/["']([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){2,})["']/g)].map(([, p]) => p)
  assert.deepEqual(
    literals.filter((p) => p === pkg),
    [pkg],
    'the package is written once in build.gradle, on the def line',
  )
})

test('namespace is the def', () => {
  const namespaces = [...gradleCode.matchAll(/^\s*namespace\s+(.+?)\s*$/gm)].map(([, value]) => value)
  assert.deepEqual(namespaces, ['keyringSourcePackage'])
})

test("react-native-config's BuildConfig lookup names the namespace, for every variant", () => {
  // RNCConfigModule.getConstants: Class.forName(getString(build_config_package) + ".BuildConfig"), falling back to the
  // application id only when the resource is missing. BuildConfig is generated in the namespace.
  const pins = [...gradleCode.matchAll(/resValue\s+["']string["']\s*,\s*["']build_config_package["']\s*,\s*(\S+)/g)].map(
    ([, value]) => value,
  )
  assert.deepEqual(pins, ['keyringSourcePackage'], 'one pin, reading the def')
  // In defaultConfig itself, not inside a condition (the push-test `if` once held it alone).
  const defaultConfig = gradleCode.match(/defaultConfig\s*\{([\s\S]*?)\n {4}\}/)?.[1]
  assert.ok(defaultConfig, 'defaultConfig found')
  const pinLine = defaultConfig.split('\n').find((line) => line.includes('build_config_package'))
  assert.match(pinLine, /^ {8}resValue/, 'the pin is a direct child of defaultConfig, so no variant is left without it')
})

test('every Kotlin and Java source declares the package and sits in its folder', () => {
  const pkg = sourcePackage()
  const folder = pkg.split('.').join('/')
  let count = 0
  for (const set of ['main', 'test', 'androidTest', 'debug', 'release']) {
    const root = path.join(APP, 'src', set, 'java')
    for (const rel of sources(root)) {
      count++
      assert.equal(path.dirname(rel).split(path.sep).join('/'), folder, `src/${set}/java/${rel} sits in ${folder}/`)
      const text = fs.readFileSync(path.join(root, rel), 'utf8')
      assert.equal(text.match(/^package\s+([\w.]+)/m)?.[1], pkg, `src/${set}/java/${rel} declares package ${pkg}`)
    }
  }
  assert.ok(count >= 4, `found ${count} sources: MainActivity, MainApplication, OtaTrial and OtaTrialTest at least`)
})

test("the manifest sets no package of its own (AGP reads the namespace), and the BUCK file's agree", () => {
  const pkg = sourcePackage()
  const manifest = fs.readFileSync(path.join(APP, 'src', 'main', 'AndroidManifest.xml'), 'utf8')
  assert.doesNotMatch(manifest.match(/<manifest\b[^>]*>/)[0], /\bpackage=/)
  // The activity and application are named relative to the namespace.
  assert.match(manifest, /android:name="\.MainApplication"/)
  assert.match(manifest, /android:name="\.MainActivity"/)
  const buck = fs.readFileSync(path.join(APP, 'BUCK'), 'utf8')
  const buckPackages = [...buck.matchAll(/package = "([^"]+)"/g)].map(([, p]) => p)
  assert.ok(buckPackages.length > 0)
  for (const p of buckPackages) assert.equal(p, pkg)
})

test('the OTA fingerprint and the tooling name the Kotlin files where they are', () => {
  const config = fs.readFileSync(path.join(REPO, 'app', 'hot-updater.config.ts'), 'utf8')
  const listed = [...config.matchAll(/'(android\/app\/src\/main\/java\/[^']+\.kt)'/g)].map(([, p]) => p)
  assert.ok(listed.length >= 2, 'hot-updater.config.ts lists the Kotlin sources')
  for (const rel of listed) assert.ok(fs.existsSync(path.join(REPO, 'app', rel)), `${rel} exists`)
  const deviceTest = fs.readFileSync(path.join(REPO, 'scripts', 'ota', 'device-test.sh'), 'utf8')
  for (const [rel] of deviceTest.matchAll(/app\/android\/app\/src\/main\/java\/\S+\.kt/g)) {
    assert.ok(fs.existsSync(path.join(REPO, rel)), `${rel} exists`)
  }
})

test('control: the reads above find a package that is not there, when one is planted', () => {
  const planted = gradleCode.replace(/^(\s*def\s+keyringSourcePackage\s*=\s*)["'][^"']+["']/m, '$1"org.example.elsewhere"')
  assert.notEqual(planted, gradleCode, 'the def line was found and replaced')
  const value = planted.match(/^\s*def\s+keyringSourcePackage\s*=\s*["']([^"']+)["']/m)[1]
  const kotlin = fs.readFileSync(path.join(APP, 'src', 'main', 'java', ...sourcePackage().split('.'), 'MainActivity.kt'), 'utf8')
  assert.notEqual(kotlin.match(/^package\s+([\w.]+)/m)[1], value)
})
