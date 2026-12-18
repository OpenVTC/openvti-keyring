/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs')
const path = require('path')

/**
 * The brand pack a bundle carries. Shared code imports `@keyring/brand`; `metro.config.js`'s `resolveRequest` hands
 * Metro the pack `brands/active.json` names, as `brands/<name>/index.ts`. (jest maps the same import to `brands/test/`,
 * and the type checker to `brands/index.ts`.)
 *
 * Pulled out of `metro.config.js` so it is unit-testable without booting Metro's config pipeline. It reads the file
 * once, when the config loads, and throws there, so a missing or wrong `active.json` stops the bundle before any code
 * is resolved rather than shipping a build with no brand.
 */
const BRAND_MODULE = '@keyring/brand'

function activeBrandIndex(repoRoot) {
  const file = path.join(repoRoot, 'brands', 'active.json')
  let name
  try {
    name = JSON.parse(fs.readFileSync(file, 'utf8')).brand
  } catch (error) {
    throw new Error(`[metro.config] ${file} could not be read: ${error.message}`)
  }
  if (typeof name !== 'string' || !/^[a-z0-9-]+$/.test(name)) {
    throw new Error(`[metro.config] ${file} must name a pack, as { "brand": "<folder under brands/>" }`)
  }
  // brands/test/ is the shared tests' neutral pack: it carries no product's name, links or identity.
  if (name === 'test') {
    throw new Error(`[metro.config] ${file} names "test", the tests' pack, which no build carries`)
  }
  const index = path.join(repoRoot, 'brands', name, 'index.ts')
  if (!fs.existsSync(index)) {
    throw new Error(`[metro.config] ${file} names "${name}", but ${index} does not exist`)
  }
  return index
}

module.exports = { BRAND_MODULE, activeBrandIndex }
