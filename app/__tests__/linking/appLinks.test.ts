/**
 * The links Android opens in Keyring rather than a browser. An invitation is
 * shared as https://<wallet host>/invite?oob=… or, when the
 * links service makes one, as the short /i/<id> (bifold #466). A short link
 * this filter does not claim opens in a browser, which shows the install page.
 * iOS claims the same paths through the site's apple-app-site-association.
 */
/* eslint-disable @typescript-eslint/no-var-requires */
import fs from 'fs'
import path from 'path'

const { activeBrandDir } = require('../../metro/brandPack')

// The hosts are the active brand pack's: the manifest names them as ${brandLinkHost1}, ${brandLinkHost2}, … and gradle
// fills them in from brand.json's links.universalLinkHosts (app/android/app/build.gradle). Read as the merge fills them.
const hosts: string[] = JSON.parse(
  fs.readFileSync(path.join(activeBrandDir(path.join(__dirname, '..', '..', '..')), 'brand.json'), 'utf8')
).links.universalLinkHosts
// The pack lists the wallet host first and the witness host second (the manifest's ${brandLinkHost1} and 2).
const [walletHost, witnessHost] = hosts
const manifest = fs
  .readFileSync(path.join(__dirname, '..', '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8')
  .replace(/\$\{brandLinkHost(\d+)\}/g, (slot, n) => hosts[Number(n) - 1] ?? slot)

/** Each verified app-link intent filter, as its <data> elements' attributes. */
const verifiedFilters = (): Record<string, string>[][] =>
  [...manifest.matchAll(/<intent-filter android:autoVerify="true">([\s\S]*?)<\/intent-filter>/g)].map(([, body]) =>
    [...body.matchAll(/<data ([^>]*?)\/>/g)].map(([, attrs]) =>
      Object.fromEntries([...attrs.matchAll(/android:(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))
    )
  )

const claims = (host: string, pathPrefix: string) =>
  verifiedFilters().some((data) =>
    data.some((d) => d.scheme === 'https' && d.host === host && d.pathPrefix === pathPrefix)
  )

describe('the invitation links Android opens in the app', () => {
  test('the long link: /invite on the wallet host', () => {
    expect(claims(walletHost, '/invite')).toBe(true)
  })

  test('the short link: /i/ on the wallet host', () => {
    expect(claims(walletHost, '/i/')).toBe(true)
  })

  test('nothing broader: not the whole wallet host, and the witness host keeps only /connect', () => {
    const data = verifiedFilters().flat()
    expect(
      data
        .filter((d) => d.host === walletHost)
        .map((d) => d.pathPrefix)
        .sort()
    ).toEqual(['/i/', '/invite'])
    expect(data.filter((d) => d.host === witnessHost).map((d) => d.pathPrefix)).toEqual(['/connect'])
  })
})
