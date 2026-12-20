#!/usr/bin/env node
// apply.mjs: puts the active brand pack's native identity where the native builds read it.
//
// brands/active.json names the pack (brands/<name>/), with the refusals Metro makes (app/metro/brandPack.js, shared
// here). From the pack's brand.json and native/ folder it writes:
//
//   app/ios/Brand.xcconfig                the iOS build settings: bundle id, signing team, display name, URL scheme,
//                                         link hosts, associated domains, the icon set's name and the older wake
//                                         keys. app/ios/AriesBifold.*.xcconfig include it, and Info.plist,
//                                         AriesBifold.entitlements and the target's DEVELOPMENT_TEAM read its $(BRAND_…)
//   app/ios/Media.xcassets/<set>.appiconset   the pack's icon set (any other icon set there is removed)
//   app/ios/Media.xcassets/LaunchLogo.imageset   the pack's launch logo, the image LaunchScreen.storyboard can name
//                                         LaunchLogo, when the pack has one (removed when it has none)
//   app/ios/GoogleService-Info.plist      the pack's Firebase config for iOS, when it has one (removed when it has none;
//                                         the Xcode project's "Brand Firebase config" phase bundles it if present)
//   app/ios/AriesBifold/<lang>.lproj/Localizable.strings   the pack's localized native strings (the push wake's line,
//                                         which names the product), one per language the Xcode project lists
//   app/android/app/google-services.json  the pack's Firebase config for Android, when it has one. Gradle copies it
//                                         again before each build (copyBrandGoogleServices); this copy is for tools
//                                         that read it first
//
// All of them are git-ignored copies: change the pack, never these. Android reads the rest of its identity from the
// pack itself, in app/android/app/build.gradle.
//
//   node scripts/brand/apply.mjs            write what differs (the app's postinstall runs this; CI may, before a build)
//   node scripts/brand/apply.mjs --check    write nothing; exit 1 if anything differs
//     [--root <dir>]                        the checkout (default: this repository)
//
// Exit 1 with nothing written when the pack cannot be applied. Node built-ins only: it runs before anything is built.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const require = createRequire(import.meta.url)
const { activeBrandDir } = require('../../app/metro/brandPack.js')

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const WHO = 'brand'

/** Where each output lives, from the checkout's root. */
export const OUT = {
  xcconfig: 'app/ios/Brand.xcconfig',
  assetCatalog: 'app/ios/Media.xcassets',
  googleServiceInfo: 'app/ios/GoogleService-Info.plist',
  googleServices: 'app/android/app/google-services.json',
  // Read, not written: the entitlements' associated-domain slots must match the pack's list.
  entitlements: 'app/ios/AriesBifold/AriesBifold.entitlements',
  // Read, not written: which languages' Localizable.strings the app bundles.
  pbxproj: 'app/ios/AriesBifold.xcodeproj/project.pbxproj',
  /** The app's Localizable.strings for one language. */
  localizable: (lang) => `app/ios/AriesBifold/${lang}.lproj/Localizable.strings`,
}

/** Where each input lives, in the pack's folder. */
export const PACK = {
  brandJson: 'brand.json',
  ios: 'native/ios',
  googleServiceInfo: 'native/ios/GoogleService-Info.plist',
  googleServices: 'native/android/google-services.json',
  localizable: (lang) => `native/ios/${lang}.lproj/Localizable.strings`,
}
/** The launch logo's image set, in the pack's native/ios/ and in the app's asset catalog. */
export const LAUNCH_LOGO = 'LaunchLogo.imageset'


export class BrandError extends Error {}
const fail = (message) => {
  throw new BrandError(`[${WHO}] ${message}`)
}

const BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/
const TEAM_ID = /^[A-Z0-9]{10}$/
const SCHEME = /^[a-z][a-z0-9+.-]*$/
const HOST = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/
const DOMAIN = /^applinks:(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\?mode=developer)?$/
/** A push wake key: the loc-key a gateway sends, and a string's name on both platforms. */
const WAKE_KEY = /^[A-Z][A-Z0-9_]*$/
const SLOT = /\$\(BRAND_ASSOCIATED_DOMAIN_(\d+)\)/g

/** One xcconfig value: `//` starts a comment there, `$(` a reference, and the line ends the value. */
const xcconfigValue = (value, at) => {
  if (typeof value !== 'string' || value === '' || value !== value.trim() || /[\r\n$\\]|\/\//.test(value)) {
    fail(`${at} cannot be an Xcode build setting as is: ${JSON.stringify(value)}`)
  }
  return value
}

/** The active pack: its name, folder and brand.json, with every refusal a build makes. */
export const readActivePack = (root) => {
  let dir
  try {
    dir = activeBrandDir(root, WHO)
  } catch (error) {
    throw new BrandError(error.message)
  }
  const file = path.join(dir, PACK.brandJson)
  const active = path.join(root, 'brands', 'active.json')
  if (!fs.existsSync(file)) fail(`${active} names "${path.basename(dir)}", but ${file} does not exist`)
  let brand
  try {
    brand = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`${file} could not be read: ${error.message}`)
  }
  return { name: path.basename(dir), dir, file, brand }
}

/** The pack's one icon set, by folder name. */
const iconSet = (pack) => {
  const ios = path.join(pack.dir, PACK.ios)
  const sets = fs.existsSync(ios)
    ? fs.readdirSync(ios, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.endsWith('.appiconset'))
    : []
  if (sets.length !== 1) fail(`${ios} must hold one *.appiconset, and holds ${sets.length}`)
  const set = sets[0].name
  if (!fs.existsSync(path.join(ios, set, 'Contents.json'))) fail(`${path.join(ios, set)} has no Contents.json`)
  return set
}

/**
 * The iOS build settings, in the order written. `slots` is how many $(BRAND_ASSOCIATED_DOMAIN_n) the entitlements
 * hold: an entitlements array has a fixed length, so the pack must fill every slot and no more.
 */
export const iosSettings = (pack, slots) => {
  const { brand, file } = pack
  const native = brand.native ?? {}
  const links = brand.links ?? {}
  const bundleId = native.ios?.bundleId
  if (typeof bundleId !== 'string' || !BUNDLE_ID.test(bundleId)) fail(`${file}: native.ios.bundleId is not a bundle id: ${bundleId}`)
  const scheme = links.urlScheme
  if (typeof scheme !== 'string' || !SCHEME.test(scheme)) fail(`${file}: links.urlScheme is not a URL scheme: ${scheme}`)
  const hosts = links.universalLinkHosts
  if (!Array.isArray(hosts) || hosts.length === 0 || !hosts.every((h) => typeof h === 'string' && HOST.test(h))) {
    fail(`${file}: links.universalLinkHosts is not a list of hosts: ${JSON.stringify(hosts)}`)
  }
  const domains = native.ios?.associatedDomains
  if (!Array.isArray(domains) || !domains.every((d) => typeof d === 'string' && DOMAIN.test(d))) {
    fail(`${file}: native.ios.associatedDomains is not a list of applinks: domains: ${JSON.stringify(domains)}`)
  }
  if (domains.length !== slots) {
    fail(
      `${file} lists ${domains.length} associated domains, and ${OUT.entitlements} has ${slots} slots for them ` +
        '($(BRAND_ASSOCIATED_DOMAIN_1), …): make the two agree',
    )
  }
  // The signing team: the pack's, or none (each developer signs with their own, passing DEVELOPMENT_TEAM).
  const team = native.ios?.teamId ?? null
  if (team !== null && (typeof team !== 'string' || !TEAM_ID.test(team))) {
    fail(`${file}: native.ios.teamId is not an Apple team id (ten capitals and digits) or null: ${JSON.stringify(team)}`)
  }
  const legacy = brand.identity?.legacyWakeKeys ?? []
  if (!Array.isArray(legacy) || !legacy.every((k) => typeof k === 'string' && WAKE_KEY.test(k) && k !== 'KEYRING_WAKE')) {
    fail(`${file}: identity.legacyWakeKeys is not a list of wake keys other than KEYRING_WAKE: ${JSON.stringify(legacy)}`)
  }
  const settings = [
    ['BRAND_BUNDLE_IDENTIFIER', xcconfigValue(bundleId, 'native.ios.bundleId')],
    ['PRODUCT_BUNDLE_IDENTIFIER', '$(BRAND_BUNDLE_IDENTIFIER)'],
    // Read by the app target's DEVELOPMENT_TEAM (project.pbxproj) and release.xcconfig.
    ['BRAND_DEVELOPMENT_TEAM', team ?? ''],
    ['BRAND_DISPLAY_NAME', xcconfigValue(native.displayName, 'native.displayName')],
    ['BRAND_URL_SCHEME', scheme],
    ['BRAND_LINK_HOSTS', hosts.join(' ')],
    ...domains.map((domain, i) => [`BRAND_ASSOCIATED_DOMAIN_${i + 1}`, domain]),
    ['BRAND_APPICON_NAME', iconSet(pack).replace(/\.appiconset$/, '')],
    ['ASSETCATALOG_COMPILER_APPICON_NAME', '$(BRAND_APPICON_NAME)'],
    // Read by AppDelegate.mm through Info.plist: the older wake keys it still takes for a wake.
    ['BRAND_LEGACY_WAKE_KEYS', [...new Set(legacy)].join(' ')],
  ]
  return settings
}

/** The slots the entitlements file holds, checked to be 1..n with no gap or repeat. */
export const entitlementSlots = (text) => {
  const found = [...text.matchAll(SLOT)].map(([, n]) => Number(n))
  found.forEach((n, i) => {
    if (n !== i + 1) fail(`${OUT.entitlements}: the associated-domain slots must be $(BRAND_ASSOCIATED_DOMAIN_1) to _${found.length}, in order`)
  })
  return found.length
}

/** The languages whose Localizable.strings the Xcode project bundles, from its file references. */
export const localizableLanguages = (pbxproj) => {
  const langs = [...pbxproj.matchAll(/path = "?AriesBifold\/([A-Za-z0-9_-]+)\.lproj\/Localizable\.strings"?;/g)].map(([, lang]) => lang)
  if (langs.length === 0) fail(`${OUT.pbxproj} lists no AriesBifold/<lang>.lproj/Localizable.strings`)
  return [...new Set(langs)].sort()
}

export const xcconfigText = (pack, settings) =>
  [
    `// Written by scripts/brand/apply.mjs from brands/${pack.name}/brand.json (git-ignored). Do not edit: change the`,
    '// pack and run `node scripts/brand/apply.mjs`. app/ios/AriesBifold.debug.xcconfig and .release.xcconfig include it.',
    ...settings.map(([key, value]) => `${key} = ${value}`),
    '',
  ].join('\n')

/** Every file under a folder, relative to it, sorted. */
const walk = (dir, prefix = '') =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => {
      const rel = prefix ? `${prefix}/${e.name}` : e.name
      return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel]
    })

const sameBytes = (a, b) => fs.existsSync(b) && fs.statSync(b).isFile() && fs.readFileSync(a).equals(fs.readFileSync(b))

/**
 * Works out every change without writing anything.
 * @returns {{ pack: object, settings: [string, string][], actions: {kind: string, to: string, from?: string, text?: string}[] }}
 */
export const planBrand = (root) => {
  const pack = readActivePack(root)
  const entitlements = path.join(root, OUT.entitlements)
  if (!fs.existsSync(entitlements)) fail(`${entitlements} does not exist`)
  const settings = iosSettings(pack, entitlementSlots(fs.readFileSync(entitlements, 'utf8')))
  const actions = []

  const text = xcconfigText(pack, settings)
  const xcconfig = path.join(root, OUT.xcconfig)
  if (!fs.existsSync(xcconfig) || fs.readFileSync(xcconfig, 'utf8') !== text) actions.push({ kind: 'write', to: OUT.xcconfig, text })

  // Firebase is optional, per platform: a pack without a platform's file has no Firebase there (gradle applies no
  // google-services plugin; the Xcode project bundles no plist and AppDelegate.mm starts none), and a copy left from
  // another pack goes. A committed pack carries both or neither (scripts/brand/apply.test.mjs); a one-platform CI job
  // may give a throwaway checkout one (scripts/app-identity).
  for (const [from, to] of [
    [PACK.googleServiceInfo, OUT.googleServiceInfo],
    [PACK.googleServices, OUT.googleServices],
  ]) {
    const source = path.join(pack.dir, from)
    if (!fs.existsSync(source)) {
      if (fs.existsSync(path.join(root, to))) actions.push({ kind: 'remove', to })
    } else if (!sameBytes(source, path.join(root, to))) actions.push({ kind: 'copy', from: source, to })
  }

  // The localized native strings, one file per language the Xcode project bundles. A pack that leaves one out stops
  // here rather than ship a language with no wake line; a language the project does not list is not copied.
  const pbxproj = path.join(root, OUT.pbxproj)
  if (!fs.existsSync(pbxproj)) fail(`${pbxproj} does not exist`)
  for (const lang of localizableLanguages(fs.readFileSync(pbxproj, 'utf8'))) {
    const source = path.join(pack.dir, PACK.localizable(lang))
    if (!fs.existsSync(source)) fail(`${source} does not exist, and the Xcode project bundles ${lang}`)
    // A wake under an older key shows that key's line: it must be there, and say what KEYRING_WAKE says.
    const strings = fs.readFileSync(source, 'utf8')
    const lineOf = (key) => strings.match(new RegExp(`^"${key}" = "([^"]*)";$`, 'm'))?.[1]
    const wake = lineOf('KEYRING_WAKE')
    if (wake === undefined) fail(`${source} has no "KEYRING_WAKE" line`)
    for (const key of pack.brand.identity?.legacyWakeKeys ?? []) {
      if (lineOf(key) !== wake) fail(`${source}: the older wake key "${key}" must have the same line as "KEYRING_WAKE"`)
    }
    if (!sameBytes(source, path.join(root, OUT.localizable(lang)))) actions.push({ kind: 'copy', from: source, to: OUT.localizable(lang) })
  }

  // The icon set: the pack's, file for file, and no other set beside it (Xcode compiles every set in the catalog when
  // ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS is on). Every *.appiconset there is a git-ignored copy.
  const set = iconSet(pack)
  const catalog = path.join(root, OUT.assetCatalog)
  if (!fs.existsSync(path.join(catalog, 'Contents.json'))) fail(`${catalog} is not an asset catalog (no Contents.json)`)
  for (const entry of fs.readdirSync(catalog, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name.endsWith('.appiconset') && entry.name !== set) {
      actions.push({ kind: 'remove', to: `${OUT.assetCatalog}/${entry.name}` })
    }
  }
  const fromSet = path.join(pack.dir, PACK.ios, set)
  const toSet = path.join(catalog, set)
  const want = walk(fromSet)
  const have = fs.existsSync(toSet) ? walk(toSet) : []
  const same = want.length === have.length && want.every((rel, i) => rel === have[i] && sameBytes(path.join(fromSet, rel), path.join(toSet, rel)))
  if (!same) actions.push({ kind: 'copyDir', from: fromSet, to: `${OUT.assetCatalog}/${set}` })

  // The launch logo, when the pack has one: native/ios/LaunchLogo.imageset, copied file for file, under the name a launch
  // screen reads (LaunchLogo). The catalog's LaunchLogo.imageset is always a git-ignored copy, so a pack without one
  // leaves none, rather than another pack's.
  const fromLogo = path.join(pack.dir, PACK.ios, LAUNCH_LOGO)
  const toLogo = path.join(catalog, LAUNCH_LOGO)
  if (fs.existsSync(fromLogo)) {
    const wantLogo = walk(fromLogo)
    const haveLogo = fs.existsSync(toLogo) ? walk(toLogo) : []
    const sameLogo =
      wantLogo.length === haveLogo.length &&
      wantLogo.every((rel, i) => rel === haveLogo[i] && sameBytes(path.join(fromLogo, rel), path.join(toLogo, rel)))
    if (!sameLogo) actions.push({ kind: 'copyDir', from: fromLogo, to: `${OUT.assetCatalog}/${LAUNCH_LOGO}` })
  } else if (fs.existsSync(toLogo)) {
    actions.push({ kind: 'remove', to: `${OUT.assetCatalog}/${LAUNCH_LOGO}` })
  }

  return { pack, settings, actions }
}

/** Writes a plan into `root`. */
export const applyPlan = (root, plan) => {
  for (const action of plan.actions) {
    const to = path.join(root, action.to)
    if (action.kind === 'write') fs.writeFileSync(to, action.text)
    else if (action.kind === 'copy') {
      fs.mkdirSync(path.dirname(to), { recursive: true })
      fs.copyFileSync(action.from, to)
    }
    else if (action.kind === 'remove') fs.rmSync(to, { recursive: true, force: true })
    else if (action.kind === 'copyDir') {
      fs.rmSync(to, { recursive: true, force: true })
      fs.cpSync(action.from, to, { recursive: true })
    }
  }
}

/** @returns {number} the exit code */
export const main = (argv, out = console) => {
  let values
  try {
    ;({ values } = parseArgs({ args: argv, options: { root: { type: 'string' }, check: { type: 'boolean' } } }))
  } catch (error) {
    out.error(`[${WHO}] ${error.message}`)
    return 1
  }
  const root = path.resolve(values.root ?? REPO_ROOT)
  try {
    const plan = planBrand(root)
    if (values.check) {
      for (const action of plan.actions) out.error(`[${WHO}] out of date: ${action.to} (run node scripts/brand/apply.mjs)`)
      if (plan.actions.length === 0) out.log(`[${WHO}] ${plan.pack.name}: every copy is current`)
      return plan.actions.length === 0 ? 0 : 1
    }
    applyPlan(root, plan)
    for (const action of plan.actions) out.log(`[${WHO}] ${action.kind === 'remove' ? 'removed' : 'wrote'} ${action.to}`)
    out.log(`[${WHO}] ${plan.pack.name}: ${plan.actions.length === 0 ? 'every copy was already current' : 'applied'}`)
    return 0
  } catch (error) {
    if (!(error instanceof BrandError)) throw error
    out.error(error.message)
    out.error(`[${WHO}] nothing was written`)
    return 1
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}
