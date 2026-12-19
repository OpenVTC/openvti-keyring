// fixture.mjs: what the brand tests share. A checkout in a temporary folder that holds what scripts/brand/apply.mjs
// reads, with one pack copied in under a neutral name and brands/active.json naming it, and the readers the tests
// use on what apply.mjs writes. scripts/brand/apply.test.mjs gives it the active pack (the rules every pack meets);
// a pack's own published-identity test gives it that pack's folder (its published values), whatever active.json
// names. Not a test itself: scripts/ci/find-tests.mjs runs *.test.mjs only. Node built-ins only.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { OUT, main } from './apply.mjs'

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/** The name the copied pack has in a fixture: no product's. */
export const FIXTURE_PACK = 'fixture'

/** A temporary checkout with `packDir` as brands/fixture/, the active pack. Removed after the test. */
export const packFixture = (t, packDir) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-apply-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const pack = path.join(root, 'brands', FIXTURE_PACK)
  fs.cpSync(packDir, pack, { recursive: true, filter: (src) => !src.endsWith('.test.mjs') })
  fs.writeFileSync(path.join(root, 'brands', 'active.json'), JSON.stringify({ brand: FIXTURE_PACK }))
  for (const rel of [OUT.entitlements, OUT.pbxproj, 'app/ios/AriesBifold/Info.plist', 'app/ios/Media.xcassets/Contents.json']) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.copyFileSync(path.join(REPO, rel), path.join(root, rel))
  }
  fs.mkdirSync(path.join(root, 'app/android/app'), { recursive: true })
  return { root, pack }
}

/** Every file under `dir`, as paths relative to it. */
export const walk = (dir, prefix = '') =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel]
  })

export const treeHash = (root) => {
  const hash = createHash('sha256')
  for (const rel of walk(root).sort()) hash.update(rel).update('\0').update(fs.readFileSync(path.join(root, rel))).update('\0')
  return hash.digest('hex')
}

/** apply.mjs on a fixture: its exit code and everything it printed. */
export const run = (root, args = []) => {
  const lines = []
  const out = { log: (l) => lines.push(l), error: (l) => lines.push(l) }
  return { code: main(['--root', root, ...args], out), text: lines.join('\n') }
}

/** One setting's value in an xcconfig's text. */
export const setting = (text, key) => text.match(new RegExp(`^${key} = (.*)$`, 'm'))?.[1]

/** A file as Xcode reads it: every $(SETTING) from the xcconfig, following one level of reference. */
export const expand = (text, xcconfig) =>
  text.replace(/\$\(([A-Z0-9_]+)\)/g, (whole, key) => {
    const value = setting(xcconfig, key)
    return value === undefined ? whole : expand(value, xcconfig)
  })

/** The associated domains the entitlements carry once expanded. */
export const associatedDomains = (entitlements) =>
  entitlements
    .match(/<key>com\.apple\.developer\.associated-domains<\/key>\s*<array>([\s\S]*?)<\/array>/)[1]
    .match(/<string>[^<]*<\/string>/g)
    .map((s) => s.slice(8, -9))

/** The line a Localizable.strings file gives a key. */
export const localizableLine = (text, key) => text.match(new RegExp(`^"${key}" = "([^"]*)";$`, 'm'))?.[1]

/** The text an Android strings.xml gives a key, or undefined when the file or the key is absent. */
export const androidString = (file, key) =>
  fs.existsSync(file) ? fs.readFileSync(file, 'utf8').match(new RegExp(`<string name="${key}">([^<]*)</string>`))?.[1] : undefined

/** The app's manifest as the merge fills it in from gradle's manifestPlaceholders, for a pack's brand.json. */
export const mergedManifest = (brand) => {
  const manifest = fs.readFileSync(path.join(REPO, 'app/android/app/src/main/AndroidManifest.xml'), 'utf8')
  const placeholders = {
    brandUrlScheme: brand.links.urlScheme,
    ...Object.fromEntries(brand.links.universalLinkHosts.map((host, i) => [`brandLinkHost${i + 1}`, host])),
  }
  return manifest.replace(/\$\{([A-Za-z0-9_]+)\}/g, (whole, key) => placeholders[key] ?? whole)
}
