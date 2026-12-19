#!/usr/bin/env node
// apply-app-identity.mjs — gives a checkout another app identity just before a native build.
//
// For a downstream build of this app that is published under its own store records: its own bundle id and
// application id, signing team, home-screen name, icons, Firebase files and link hosts. Nothing in this repository
// calls it, and no identity other than this app's own is kept here: every value comes from a config file the caller
// supplies. It rewrites the working tree only. Run it on a throwaway checkout (a CI job), never commit the result.
//
//   node scripts/app-identity/apply-app-identity.mjs                      → no config: changes nothing, exit 0
//   node scripts/app-identity/apply-app-identity.mjs --config <file.json> → applies it; exit 1 and NOTHING written if any
//                                                                    part cannot be applied, with one exception: the
//                                                                    brand apply step (scripts/brand/apply.mjs) runs
//                                                                    after the writes, so if it refuses there (a check
//                                                                    the plan could not make first, such as a pack
//                                                                    file gone missing), the edited pack and signing
//                                                                    files stay written and the iOS copies are not
//                                                                    refreshed; it says so, and exits 1
//     [--root <dir>]   the checkout to rewrite (default: this repository)
//     [--dry-run]      say what would change, write nothing
//   APP_IDENTITY_CONFIG=<file.json> is read when --config is absent.
//
// The config. Every key is optional, an unknown key is an error, and a path is relative to the config file:
//   {
//     "ios": {
//       "bundleId": "org.example.app",             the pack's native.ios.bundleId, and the export options
//       "teamId": "ABCDE12345",                    the app target's DEVELOPMENT_TEAM, release.xcconfig, export options
//       "provisioningProfile": "Example App Store", release.xcconfig and the export options
//       "displayName": "Example",                  the pack's native.displayName (the home-screen name on both phones)
//       "googleServiceInfo": "GoogleService-Info.plist",   replaces the pack's (or adds one, for a pack without)
//       "appIcon": "AppIcon.appiconset"            replaces the pack's icon set (the folder must hold a Contents.json)
//     },
//     "android": {
//       "applicationId": "org.example.app",        the pack's native.android.applicationId
//       "appName": "Example",                      the pack's native.displayName, as ios.displayName (give one, or both
//                                                  the same: the pack has one name for both)
//       "googleServices": "google-services.json",  replaces (or adds, as ios.googleServiceInfo) the pack's; must list
//                                                  the application id
//       "res": "res"                               files that replace files of the same path in the pack's
//                                                  native/android/res or in src/main/res (icons)
//     },
//     "links": { "hosts": { "<a host this app uses>": "<the host to use instead>" } }
//   }                                              the pack's link hosts, invite link and associated domains, and the
//                                                  invite link the app writes
//
// Since the brand split the store identity lives in the active brand pack (brands/<active.json>/: brand.json and
// native/), which gradle reads and scripts/brand/apply.mjs turns into the iOS build settings. So this edits the pack,
// then runs that apply step, so the iOS copies match what it wrote. A downstream with its own pack needs none of this:
// it names its pack in brands/active.json.
//
// What it leaves alone, on purpose: the Android source package (layout, not identity), the Xcode product and scheme
// names, the custom URL scheme, the push-test variant, and every word the app shows inside itself. A binary built this
// way has its own native fingerprint, so this repository's over-the-air bundles are not offered to it.
//
// Every edit must find exactly what it expects, so a change to one of these files that this script does not
// understand stops the build with the file named, instead of producing a half-renamed app.

import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { BrandError, applyPlan as applyBrandPlan, entitlementSlots, iosSettings, planBrand } from '../brand/apply.mjs'

const require = createRequire(import.meta.url)
const { activeBrandDir } = require('../../app/metro/brandPack.js')

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/** The files and folders it reads or edits, from the checkout's root. The active pack's are packFiles(root)'s. */
export const FILES = {
  pbxproj: 'app/ios/AriesBifold.xcodeproj/project.pbxproj',
  xcconfig: 'release.xcconfig',
  exportOptions: 'export-options-keyring.plist',
  brands: 'brands',
  // Read by the brand apply step this runs at the end.
  entitlements: 'app/ios/AriesBifold/AriesBifold.entitlements',
  assetCatalog: 'app/ios/Media.xcassets/Contents.json',
  buildGradle: 'app/android/app/build.gradle',
  res: 'app/android/app/src/main/res',
  constants: 'packages/core/src/constants.ts',
}

/** The active brand pack's files, from the checkout's root. */
export const packFiles = (root) => {
  const dir = path.relative(root, activeBrandDir(root, 'apply-app-identity')).split(path.sep).join('/')
  const ios = `${dir}/native/ios`
  const sets = fs.existsSync(path.join(root, ios))
    ? fs.readdirSync(path.join(root, ios)).filter((name) => name.endsWith('.appiconset'))
    : []
  return {
    dir,
    brandJson: `${dir}/brand.json`,
    googleServiceInfo: `${ios}/GoogleService-Info.plist`,
    appIcon: sets.length === 1 ? `${ios}/${sets[0]}` : undefined,
    googleServices: `${dir}/native/android/google-services.json`,
    res: `${dir}/native/android/res`,
  }
}

const KEYS = {
  ios: ['bundleId', 'teamId', 'provisioningProfile', 'displayName', 'googleServiceInfo', 'appIcon'],
  android: ['applicationId', 'appName', 'googleServices', 'res'],
  links: ['hosts'],
}

const BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/
const APPLICATION_ID = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/
const TEAM_ID = /^[A-Z0-9]{10}$/
const HOST = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/
// What the pack's display name must avoid: gradle writes it into a string resource as is, and apply.mjs into an
// xcconfig line (app/android/app/build.gradle and scripts/brand/apply.mjs refuse the same).
const NAME_REFUSED = /['"\\<>&$\r\n]|\/\/|^[@?]|^\s|\s$/
// The template's test targets keep this id; it is how the app target's build settings are told from theirs.
const TEMPLATE_BUNDLE_ID = 'org.reactjs.native.example.'

class IdentityError extends Error {}
const fail = (message) => {
  throw new IdentityError(message)
}
// A build file no longer looks the way an edit expects. Whoever changed the file sees this (the script's own test
// reads the real files), so it says what to do about it.
const SCRIPT = 'scripts/app-identity/apply-app-identity.mjs'
const shape = (file, message) => fail(`${file}: ${message}. If ${file} changed, change ${SCRIPT} with it.`)

const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Replaces the one place `pattern` matches in `text`; anything but exactly one match is an error. */
const replaceOnce = (text, pattern, replacement, file, what) => {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
  const matches = [...text.matchAll(new RegExp(pattern.source, flags))]
  if (matches.length !== 1) shape(file, `expected one ${what}, found ${matches.length}`)
  return text.replace(pattern, replacement)
}

const validate = (config) => {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) fail('the config must be a JSON object')
  for (const [section, value] of Object.entries(config)) {
    if (!KEYS[section]) fail(`unknown section "${section}" (known: ${Object.keys(KEYS).join(', ')})`)
    if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`"${section}" must be an object`)
    for (const key of Object.keys(value)) {
      if (!KEYS[section].includes(key)) fail(`unknown key "${section}.${key}" (known: ${KEYS[section].join(', ')})`)
    }
  }
  const text = (section, key, pattern, shape) => {
    const value = config[section]?.[key]
    if (value === undefined) return
    if (typeof value !== 'string' || value.trim() === '' || /[\r\n]/.test(value)) {
      fail(`"${section}.${key}" must be one line of text`)
    }
    if (pattern && !pattern.test(value)) fail(`"${section}.${key}" is not ${shape}: ${value}`)
  }
  text('ios', 'bundleId', BUNDLE_ID, 'a bundle id')
  text('ios', 'teamId', TEAM_ID, 'a ten-character team id')
  text('ios', 'provisioningProfile')
  text('ios', 'displayName')
  text('ios', 'googleServiceInfo')
  text('ios', 'appIcon')
  text('android', 'applicationId', APPLICATION_ID, 'an application id')
  text('android', 'appName')
  text('android', 'googleServices')
  text('android', 'res')
  for (const [section, key] of [['ios', 'displayName'], ['android', 'appName']]) {
    const value = config[section]?.[key]
    if (value !== undefined && NAME_REFUSED.test(value)) {
      fail(`"${section}.${key}" holds a character the native builds cannot carry as is (' " \\ < > & $ //, or an edge space or @ ?): ${value}`)
    }
  }
  const ios = config.ios?.displayName
  const android = config.android?.appName
  if (ios !== undefined && android !== undefined && ios !== android) {
    fail(`"ios.displayName" (${ios}) and "android.appName" (${android}) differ, and the brand pack has one display name for both`)
  }
  const hosts = config.links?.hosts
  if (hosts !== undefined) {
    if (hosts === null || typeof hosts !== 'object' || Array.isArray(hosts)) fail('"links.hosts" must be an object')
    for (const [from, to] of Object.entries(hosts)) {
      if (!HOST.test(from)) fail(`"links.hosts" key is not a host: ${from}`)
      if (typeof to !== 'string' || !HOST.test(to)) fail(`"links.hosts" value for ${from} is not a host: ${to}`)
    }
  }
}

const walkFiles = (dir, prefix = '') =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name
      return entry.isDirectory() ? walkFiles(path.join(dir, entry.name), rel) : [rel]
    })

/**
 * Works out every change without writing anything.
 * @param {{root: string, config: object, configDir: string}} input
 * @returns {{writes: Map<string, string>, copies: {from: string, to: string}[], replaceDirs: {from: string, to: string}[], notes: string[]}}
 */
export const planIdentity = ({ root, config, configDir }) => {
  validate(config)
  const { ios = {}, android = {}, links = {} } = config
  const writes = new Map()
  const copies = []
  const replaceDirs = []
  const notes = []

  let pack
  try {
    pack = packFiles(root)
  } catch (error) {
    fail(error.message)
  }

  const readRel = (rel) => {
    if (writes.has(rel)) return writes.get(rel)
    const full = path.join(root, rel)
    if (!fs.existsSync(full)) shape(rel, `not found in ${root}`)
    return fs.readFileSync(full, 'utf8')
  }
  const editRel = (rel, change, note) => {
    const before = readRel(rel)
    const after = change(before, rel)
    if (after !== before) {
      writes.set(rel, after)
      notes.push(`${rel}: ${note}`)
    }
  }
  const source = (value, key, kind) => {
    const full = path.resolve(configDir, value)
    const stat = fs.existsSync(full) ? fs.statSync(full) : undefined
    if (!stat || (kind === 'dir' ? !stat.isDirectory() : !stat.isFile())) {
      fail(`"${key}": no such ${kind === 'dir' ? 'folder' : 'file'}: ${full}`)
    }
    return full
  }
  const brandJson = () => {
    try {
      return JSON.parse(readRel(pack.brandJson))
    } catch (error) {
      if (error instanceof IdentityError) throw error
      return shape(pack.brandJson, `not JSON (${error.message})`)
    }
  }

  // ---- The pack's store identity (brand.json) ----
  const identity = [
    [ios.bundleId, ['native', 'ios', 'bundleId'], 'the bundle id'],
    [android.applicationId, ['native', 'android', 'applicationId'], 'the application id'],
    [ios.displayName ?? android.appName, ['native', 'displayName'], 'the display name'],
  ].filter(([value]) => value !== undefined)
  if (identity.length > 0) {
    const brand = brandJson()
    for (const [value, at, what] of identity) {
      let node = brand
      for (const key of at.slice(0, -1)) {
        node = node?.[key]
        if (node === null || typeof node !== 'object') shape(pack.brandJson, `has no ${at.join('.')}`)
      }
      if (typeof node[at.at(-1)] !== 'string') shape(pack.brandJson, `has no ${at.join('.')}`)
      if (node[at.at(-1)] !== value) {
        node[at.at(-1)] = value
        notes.push(`${pack.brandJson}: ${what}`)
      }
    }
    const text = `${JSON.stringify(brand, null, 2)}\n`
    if (text !== readRel(pack.brandJson)) writes.set(pack.brandJson, text)
  }

  // ---- iOS signing ----
  if (ios.teamId !== undefined) {
    editRel(
      FILES.pbxproj,
      (text, file) => {
        const blocks = text.match(/\t\t[0-9A-F]{24} \/\* [^*]+ \*\/ = \{\n\t\t\tisa = XCBuildConfiguration;[\s\S]*?\n\t\t\};/g)
        const own = (blocks ?? []).filter((block) => {
          const id = block.match(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/)?.[1]
          return id !== undefined && !id.includes(TEMPLATE_BUNDLE_ID)
        })
        if (own.length !== 2) shape(file, `expected the app target's two build configurations, found ${own.length}`)
        let out = text
        for (const block of own) {
          const next = replaceOnce(
            block,
            /DEVELOPMENT_TEAM = [^;]*;/,
            `DEVELOPMENT_TEAM = ${ios.teamId};`,
            file,
            'DEVELOPMENT_TEAM in an app build configuration',
          )
          out = out.replace(block, () => next)
        }
        return out
      },
      "the app target's team",
    )
  }
  if (ios.teamId !== undefined || ios.provisioningProfile !== undefined) {
    editRel(
      FILES.xcconfig,
      (text, file) => {
        let out = text
        if (ios.teamId !== undefined) {
          out = replaceOnce(out, /^DEVELOPMENT_TEAM[ \t]*=.*$/m, `DEVELOPMENT_TEAM=${ios.teamId}`, file, 'DEVELOPMENT_TEAM line')
        }
        if (ios.provisioningProfile !== undefined) {
          out = replaceOnce(
            out,
            /^PROVISIONING_PROFILE_SPECIFIER[ \t]*=.*$/m,
            () => `PROVISIONING_PROFILE_SPECIFIER = ${ios.provisioningProfile}`,
            file,
            'PROVISIONING_PROFILE_SPECIFIER line',
          )
        }
        return out
      },
      'the signing team and profile',
    )
  }
  if (ios.bundleId !== undefined || ios.teamId !== undefined || ios.provisioningProfile !== undefined) {
    editRel(
      FILES.exportOptions,
      (text, file) => {
        let out = text
        if (ios.teamId !== undefined) {
          out = replaceOnce(
            out,
            /(<key>teamID<\/key>\s*<string>)[^<]*(<\/string>)/,
            (_, a, b) => `${a}${ios.teamId}${b}`,
            file,
            'teamID entry',
          )
        }
        if (ios.bundleId !== undefined || ios.provisioningProfile !== undefined) {
          out = replaceOnce(
            out,
            /(<key>provisioningProfiles<\/key>\s*<dict>\s*<key>)([^<]*)(<\/key>\s*<string>)([^<]*)(<\/string>\s*<\/dict>)/,
            (_, a, id, b, profile, c) =>
              `${a}${ios.bundleId !== undefined ? xml(ios.bundleId) : id}${b}${
                ios.provisioningProfile !== undefined ? xml(ios.provisioningProfile) : profile
              }${c}`,
            file,
            'provisioningProfiles entry with one profile',
          )
        }
        return out
      },
      'the export team and profile',
    )
  }

  // ---- The pack's native files ----
  // Firebase is optional per pack and per platform (scripts/brand/apply.mjs): a file given here replaces the pack's,
  // or adds one where the pack has none.
  const packHasFirebase = [pack.googleServiceInfo, pack.googleServices].map((rel) => fs.existsSync(path.join(root, rel)))
  if (ios.googleServiceInfo !== undefined) {
    const from = source(ios.googleServiceInfo, 'ios.googleServiceInfo', 'file')
    copies.push({ from, to: pack.googleServiceInfo })
    notes.push(`${pack.googleServiceInfo}: ${packHasFirebase[0] ? 'replaced' : 'added'}`)
    const listed = fs.readFileSync(from, 'utf8').match(/<key>BUNDLE_ID<\/key>\s*<string>([^<]*)<\/string>/)?.[1]
    const bundleId = ios.bundleId ?? brandJson().native?.ios?.bundleId
    if (listed !== bundleId) fail(`"ios.googleServiceInfo" is for bundle id ${listed}, and the app's is ${bundleId}`)
  }
  if (ios.appIcon !== undefined) {
    const from = source(ios.appIcon, 'ios.appIcon', 'dir')
    if (!fs.existsSync(path.join(from, 'Contents.json'))) fail(`"ios.appIcon": ${from} has no Contents.json`)
    if (pack.appIcon === undefined) shape(`${pack.dir}/native/ios`, 'expected one *.appiconset')
    replaceDirs.push({ from, to: pack.appIcon })
    notes.push(`${pack.appIcon}: replaced with ${walkFiles(from).length} files`)
  }
  if (android.googleServices !== undefined) {
    const from = source(android.googleServices, 'android.googleServices', 'file')
    copies.push({ from, to: pack.googleServices })
    notes.push(`${pack.googleServices}: ${packHasFirebase[1] ? 'replaced' : 'added'}`)
  }
  // With no Firebase file at all, gradle applies no google-services plugin, and there is no list to check.
  if (android.googleServices !== undefined || (android.applicationId !== undefined && packHasFirebase[1])) {
    // The google-services Gradle plugin stops the build when no client lists the application id. Say it here.
    const file = android.googleServices !== undefined ? source(android.googleServices, 'android.googleServices', 'file') : path.join(root, pack.googleServices)
    let listed
    try {
      listed = JSON.parse(fs.readFileSync(file, 'utf8')).client.map((c) => c.client_info.android_client_info.package_name)
    } catch {
      fail(`${file}: not a google-services.json this script can read`)
    }
    const applicationId = android.applicationId ?? brandJson().native?.android?.applicationId
    if (!listed.includes(applicationId)) {
      fail(`${file} lists ${listed.join(', ') || 'no application'}, not the application id ${applicationId}: give "android.googleServices" a file that does`)
    }
  }
  if (android.res !== undefined) {
    const from = source(android.res, 'android.res', 'dir')
    const files = walkFiles(from)
    if (files.length === 0) fail(`"android.res": ${from} is empty`)
    for (const rel of files) {
      // The pack's res/ holds the icons and colours; src/main/res the rest. A file replaces the one it names.
      const found = [`${pack.res}/${rel}`, `${FILES.res}/${rel}`].filter((candidate) => fs.existsSync(path.join(root, candidate)))
      if (found.length === 0) fail(`"android.res": ${rel} replaces nothing (no ${pack.res}/${rel} or ${FILES.res}/${rel})`)
      // A values file both hold (strings.xml) has different keys in each: replacing either is a guess.
      if (found.length > 1) fail(`"android.res": ${rel} is in both ${pack.res} and ${FILES.res}, so which one it replaces is unclear`)
      const [to] = found
      copies.push({ from: path.join(from, rel), to })
    }
    notes.push(`${pack.res} and ${FILES.res}: ${files.length} files replaced`)
  }

  // ---- Link hosts ----
  for (const [from, to] of Object.entries(links.hosts ?? {})) {
    // A whole host only: never the tail of a longer one, nor the start of one.
    const whole = (host) => new RegExp(`(?<![A-Za-z0-9.-])${escapeRegExp(host)}(?![A-Za-z0-9-]|\\.[A-Za-z0-9])`, 'g')
    let replaced = 0
    let already = 0
    for (const rel of [pack.brandJson, FILES.constants]) {
      const text = readRel(rel)
      const count = [...text.matchAll(whole(from))].length
      already += [...text.matchAll(whole(to))].length
      if (count === 0) continue
      replaced += count
      writes.set(rel, text.replace(whole(from), to))
      notes.push(`${rel}: ${from} → ${to} (${count})`)
    }
    if (replaced === 0 && already === 0) {
      fail(`"links.hosts": ${from} is in none of ${pack.brandJson}, ${FILES.constants}`)
    }
  }

  // A copied file would silently overwrite an edit made above (an "android.res" strings.xml over another edit).
  for (const { to } of copies) {
    if (writes.has(to)) fail(`${to} is both edited and replaced by a copied file: give one or the other`)
  }

  // The brand apply step runs after the writes (applyPlan); its refusals are checked here, on the pack as it will be, so
  // that nothing is written when it would refuse.
  if (writes.has(pack.brandJson)) {
    try {
      const brand = JSON.parse(writes.get(pack.brandJson))
      iosSettings({ name: path.basename(pack.dir), dir: path.join(root, pack.dir), file: pack.brandJson, brand }, entitlementSlots(readRel(FILES.entitlements)))
    } catch (error) {
      if (!(error instanceof BrandError) && !(error instanceof SyntaxError)) throw error
      fail(`the edited ${pack.brandJson} would not apply: ${error.message}`)
    }
  }

  return { writes, copies, replaceDirs, notes }
}

/** Writes a plan into `root`, then puts the edited pack where the native builds read it (scripts/brand/apply.mjs). */
export const applyPlan = (root, plan) => {
  for (const [rel, content] of plan.writes) fs.writeFileSync(path.join(root, rel), content)
  for (const { from, to } of plan.copies) fs.copyFileSync(from, path.join(root, to))
  for (const { from, to } of plan.replaceDirs) {
    const target = path.join(root, to)
    fs.rmSync(target, { recursive: true, force: true })
    fs.cpSync(from, target, { recursive: true })
  }
  if (plan.writes.size + plan.copies.length + plan.replaceDirs.length > 0) applyBrandPlan(root, planBrand(root))
}

/** @returns {number} the exit code */
export const main = (argv, env = process.env, out = console) => {
  let values
  try {
    ;({ values } = parseArgs({
      args: argv,
      options: { config: { type: 'string' }, root: { type: 'string' }, 'dry-run': { type: 'boolean' } },
    }))
  } catch (error) {
    out.error(`apply-app-identity: ${error.message}`)
    return 1
  }
  const configPath = values.config ?? (env.APP_IDENTITY_CONFIG || undefined)
  if (configPath === undefined) {
    out.log('apply-app-identity: no config given; nothing changed')
    return 0
  }
  const root = path.resolve(values.root ?? REPO_ROOT)
  try {
    let config
    try {
      config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    } catch (error) {
      fail(`cannot read the config ${configPath}: ${error.message}`)
    }
    const plan = planIdentity({ root, config, configDir: path.dirname(path.resolve(configPath)) })
    if (!values['dry-run']) applyPlan(root, plan)
    for (const note of plan.notes) out.log(`${values['dry-run'] ? 'would change' : 'changed'} ${note}`)
    if (plan.notes.length === 0) out.log('apply-app-identity: the config asks for nothing new; nothing changed')
    return 0
  } catch (error) {
    if (error instanceof BrandError) {
      // Only after the writes: the brand pack is edited, and its copies for the native builds are not.
      out.error(`apply-app-identity: ${error.message}`)
      out.error('apply-app-identity: the pack was written, and the brand apply step refused it: run node scripts/brand/apply.mjs once it is fixed')
      return 1
    }
    if (!(error instanceof IdentityError)) throw error
    out.error(`apply-app-identity: ${error.message}`)
    out.error('apply-app-identity: nothing was written')
    return 1
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}
