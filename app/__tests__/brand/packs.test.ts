/**
 * Every brand pack under brands/ is complete and well formed, and the tests' pack names no product.
 *
 * The type checker already refuses a pack that misses a field (app/tsconfig.json includes brands/). This suite checks
 * what types cannot: the values' forms, that active.json names a real pack, and that the tests' pack shares no name,
 * link or identity with a product's, so a test that passes with it is not passing on a product's values.
 */
/* eslint-disable @typescript-eslint/no-var-requires */
import { brand as jestBrand } from '@keyring/brand'
import fs from 'fs'
import path from 'path'

import type { BrandConfig } from '../../../packages/core/src/brand/BrandConfig'

const brandsDir = path.join(__dirname, '..', '..', '..', 'brands')
const packNames = fs
  .readdirSync(brandsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
const load = (name: string): BrandConfig => require(path.join(brandsDir, name, 'index.ts')).brand

const HEX = /^#[0-9A-F]{6}$/
const HOST = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/
const HTTPS = /^https:\/\/[^\s]+$/

/** Every string a value holds, each with its path. */
const strings = (value: unknown, at: string): [string, string][] => {
  if (typeof value === 'string') return [[at, value]]
  if (Array.isArray(value)) return value.flatMap((item, i) => strings(item, `${at}[${i}]`))
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([key, item]) => strings(item, at ? `${at}.${key}` : key))
  return []
}

describe('brand packs', () => {
  it('has the tests pack and at least one product pack', () => {
    expect(packNames).toContain('test')
    expect(packNames.filter((name) => name !== 'test').length).toBeGreaterThan(0)
  })

  it('active.json names a product pack that exists', () => {
    const active = JSON.parse(fs.readFileSync(path.join(brandsDir, 'active.json'), 'utf8')).brand
    expect(packNames).toContain(active)
    expect(active).not.toBe('test')
  })

  it('jest serves the tests pack for @keyring/brand', () => {
    expect(jestBrand).toEqual(load('test'))
  })

  describe.each(packNames)('%s', (name) => {
    const pack = load(name)

    it('has every file a pack holds', () => {
      for (const file of ['brand.json', 'theme.ts', 'index.ts'])
        expect([file, fs.existsSync(path.join(brandsDir, name, file))]).toEqual([file, true])
    })

    it('has no empty string anywhere', () => {
      for (const [at, value] of strings(pack, '')) expect([at, value.trim().length > 0]).toEqual([at, true])
    })

    it('writes every colour as #RRGGBB', () => {
      const { palette, derived, status, roles } = pack.theme
      const colours = { palette, derived, status, roles }
      for (const [at, value] of strings(colours, 'theme')) expect([at, value]).toEqual([at, expect.stringMatching(HEX)])
    })

    it('gives links and endpoints as https URLs or null', () => {
      const { links, endpoints } = pack
      const urls = [
        ['links.inviteBase', links.inviteBase],
        ['links.helpUrl', links.helpUrl],
        ['links.privacyUrl', links.privacyUrl],
        ['links.termsUrl', links.termsUrl],
        ['links.storeUrls.ios', links.storeUrls.ios],
        ['links.storeUrls.android', links.storeUrls.android],
        ...Object.entries(endpoints).map(([key, value]) => [`endpoints.${key}`, value]),
      ]
      for (const [at, value] of urls)
        if (value !== null) expect([at, value]).toEqual([at, expect.stringMatching(HTTPS)])
    })

    it('gives a URL scheme, hosts and associated domains in their own forms', () => {
      expect(pack.links.urlScheme).toMatch(/^[a-z][a-z0-9+.-]*$/)
      expect(pack.links.universalLinkHosts.length).toBeGreaterThan(0)
      for (const host of pack.links.universalLinkHosts) expect(host).toMatch(HOST)
      for (const domain of pack.native.ios.associatedDomains)
        expect(domain).toMatch(/^applinks:(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\?mode=developer)?$/)
    })

    it('gives store identifiers in reverse-domain form', () => {
      expect(pack.native.android.applicationId).toMatch(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/)
      expect(pack.native.ios.bundleId).toMatch(/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/)
    })
  })

  it("the tests pack shares no name, link or identity with a product's", () => {
    const test = load('test')
    const testValues = new Set(
      strings({ identity: test.identity, links: test.links, endpoints: test.endpoints, native: test.native }, '').map(
        ([, value]) => value
      )
    )
    for (const name of packNames.filter((pack) => pack !== 'test')) {
      const product = load(name)
      const shared = strings(
        { identity: product.identity, links: product.links, endpoints: product.endpoints, native: product.native },
        ''
      ).filter(([, value]) => testValues.has(value))
      expect([name, shared]).toEqual([name, []])
    }
  })
})
