/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs')
const os = require('os')
const path = require('path')

const { BRAND_MODULE, activeBrandIndex } = require('../../metro/brandPack')

// A repository root in a temporary folder, with brands/active.json holding `active` (left out when undefined) and
// a brands/<name>/index.ts for each name in `packs`.
const makeRoot = (active: string | undefined, packs: string[]) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-pack-'))
  fs.mkdirSync(path.join(root, 'brands'))
  if (active !== undefined) fs.writeFileSync(path.join(root, 'brands', 'active.json'), active)
  for (const name of packs) {
    fs.mkdirSync(path.join(root, 'brands', name))
    fs.writeFileSync(path.join(root, 'brands', name, 'index.ts'), 'export const brand = {}\n')
  }
  return root
}

describe('activeBrandIndex', () => {
  it('is the module shared code imports', () => {
    expect(BRAND_MODULE).toBe('@keyring/brand')
  })

  it('resolves to the index.ts of the pack active.json names', () => {
    const root = makeRoot('{ "brand": "acme" }', ['acme', 'test'])
    expect(activeBrandIndex(root)).toBe(path.join(root, 'brands', 'acme', 'index.ts'))
  })

  it("resolves this repository's own active.json to a pack that exists", () => {
    const repoRoot = path.join(__dirname, '..', '..', '..')
    const index = activeBrandIndex(repoRoot)
    expect(fs.existsSync(index)).toBe(true)
    expect(path.basename(path.dirname(index))).not.toBe('test')
  })

  it('refuses a missing active.json', () => {
    expect(() => activeBrandIndex(makeRoot(undefined, ['acme']))).toThrow(/could not be read/)
  })

  it('refuses an active.json that is not JSON', () => {
    expect(() => activeBrandIndex(makeRoot('brand: acme', ['acme']))).toThrow(/could not be read/)
  })

  it.each(['{}', '{ "brand": 3 }', '{ "brand": "../acme" }', '{ "brand": "Acme" }', '{ "brand": "" }'])(
    'refuses %s, which names no pack folder',
    (active) => {
      expect(() => activeBrandIndex(makeRoot(active, ['acme']))).toThrow(/must name a pack/)
    }
  )

  it("refuses the tests' pack", () => {
    expect(() => activeBrandIndex(makeRoot('{ "brand": "test" }', ['test']))).toThrow(/tests' pack/)
  })

  it('refuses a pack with no index.ts', () => {
    expect(() => activeBrandIndex(makeRoot('{ "brand": "acme" }', ['test']))).toThrow(/does not exist/)
  })
})
