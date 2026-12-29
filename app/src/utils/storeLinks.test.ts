/* eslint-disable @typescript-eslint/no-var-requires */
import { brand as testsPack } from '@keyring/brand'
import path from 'path'

import type { BrandConfig } from '@bifold/core'

import { appUpdateConfigFor } from './storeLinks'

const brandsDir = path.join(__dirname, '..', '..', '..', 'brands')
const load = (name: string): BrandConfig => require(path.join(brandsDir, name, 'index.ts')).brand

describe('the update screen store links, from a brand pack', () => {
  it("a pack that lists both stores gives both links (the tests' pack)", () => {
    expect(appUpdateConfigFor(testsPack.links.storeUrls)).toEqual({
      appleAppStoreUrl: testsPack.links.storeUrls.ios,
      googlePlayStoreUrl: testsPack.links.storeUrls.android,
    })
  })

  it('a pack with no store listing gives none', () => {
    expect(appUpdateConfigFor({ ios: null, android: null })).toBeUndefined()
  })

  it('a pack listed in one store only gives none (the update screen needs both)', () => {
    expect(appUpdateConfigFor({ ios: testsPack.links.storeUrls.ios, android: null })).toBeUndefined()
    expect(appUpdateConfigFor({ ios: null, android: testsPack.links.storeUrls.android })).toBeUndefined()
  })

  it('the openvti pack, a reference app, lists no store and so shows no store links', () => {
    expect(load('openvti').links.storeUrls).toEqual({ ios: null, android: null })
    expect(appUpdateConfigFor(load('openvti').links.storeUrls)).toBeUndefined()
  })
})
