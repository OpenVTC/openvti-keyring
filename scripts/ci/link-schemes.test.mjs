// node --test scripts/ci/link-schemes.test.mjs
//
// The link schemes OpenVTI Keyring tells each phone it opens, so that a link tapped outside the app is handed to it. They are
// registered twice, by hand: in the iOS Info.plist (CFBundleURLSchemes) and in the Android manifest (the VIEW
// intent-filter's <data android:scheme>). A scheme in one and not the other opens OpenVTI Keyring on half the phones, and
// nothing says so until someone taps the link. Both lists are held to the same set here.
//
// A scheme is only the hand-over: what OpenVTI Keyring does with the link is in bifold (routeKeyringAgentLink).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rawPlist = readFileSync(path.join(root, 'app/ios/AriesBifold/Info.plist'), 'utf8');
const rawManifest = readFileSync(path.join(root, 'app/android/app/src/main/AndroidManifest.xml'), 'utf8');

// The product's own scheme and hosts come from the active brand pack: Info.plist reads $(BRAND_URL_SCHEME) from
// app/ios/Brand.xcconfig (scripts/brand/apply.mjs), the manifest ${brandUrlScheme} and ${brandLinkHostN} from gradle's
// manifestPlaceholders. Both are read here as a build fills them in.
const { activeBrandDir } = createRequire(import.meta.url)('../../app/metro/brandPack.js');
const brand = JSON.parse(readFileSync(path.join(activeBrandDir(root, 'link-schemes'), 'brand.json'), 'utf8'));
const SCHEME = brand.links.urlScheme;
const plist = rawPlist.replaceAll('$(BRAND_URL_SCHEME)', SCHEME);
const manifest = rawManifest
  .replaceAll('${brandUrlScheme}', SCHEME)
  .replace(/\$\{brandLinkHost(\d+)\}/g, (slot, n) => brand.links.universalLinkHosts[Number(n) - 1] ?? slot);

/** Every scheme under a CFBundleURLSchemes key. */
const iosSchemes = () =>
  [...plist.matchAll(/<key>CFBundleURLSchemes<\/key>\s*<array>([\s\S]*?)<\/array>/g)]
    .flatMap(([, list]) => [...list.matchAll(/<string>([^<]+)<\/string>/g)].map(([, scheme]) => scheme))
    .sort();

/** The body of each intent-filter: what OpenVTI Keyring opens. The <queries> block, what it asks about, is not read. */
const filters = () => [...manifest.matchAll(/<intent-filter[^>]*>([\s\S]*?)<\/intent-filter>/g)].map(([, body]) => body);
const dataOf = (body) => [...body.matchAll(/<data\s+([^>]*?)\/>/g)].map(([, attributes]) => attributes);

/** Every scheme an intent-filter names, without the web links (https) that are claimed by host. */
const androidSchemes = () =>
  [...new Set(filters().flatMap(dataOf).map((attributes) => /android:scheme="([^"]+)"/.exec(attributes)?.[1]))]
    .filter((scheme) => scheme && scheme !== 'https')
    .sort();

const EXPECTED = ['did', 'didcomm', 'openid-credential-offer', SCHEME, 'vetting-ticket', 'web+interaction'].sort();

test('iOS registers exactly the link schemes OpenVTI Keyring opens', () => {
  assert.deepEqual(iosSchemes(), EXPECTED);
});

test('Android registers exactly the same ones', () => {
  assert.deepEqual(androidSchemes(), EXPECTED);
});

test("the product's scheme and link hosts are the brand pack's, not literals", () => {
  assert.match(rawPlist, /<string>\$\(BRAND_URL_SCHEME\)<\/string>/);
  assert.match(rawManifest, /android:scheme="\$\{brandUrlScheme\}"/);
  assert.ok(!rawPlist.includes(`<string>${SCHEME}</string>`), `Info.plist names ${SCHEME} literally`);
  assert.ok(!rawManifest.includes(`android:scheme="${SCHEME}"`), `the manifest names ${SCHEME} literally`);
  const slots = [...new Set([...rawManifest.matchAll(/\$\{brandLinkHost(\d+)\}/g)].map(([, n]) => Number(n)))].sort();
  assert.deepEqual(slots, brand.links.universalLinkHosts.map((_, i) => i + 1), 'one manifest slot per pack host');
  for (const host of brand.links.universalLinkHosts) assert.ok(!rawManifest.includes(`"${host}"`), `the manifest names ${host}`);
});

// A tapped push wake opens the app's own link (AppDelegate.mm). The scheme it writes must be the one Info.plist registers,
// so it is read at run time from Info.plist's KeyringURLScheme, which the build fills in from the pack. A literal
// "<scheme>://" in native code would open a link the app does not answer under a pack with another scheme.
test("the iOS wake links take the pack's scheme from Info.plist, never a literal", () => {
  const delegate = readFileSync(path.join(root, 'app/ios/AriesBifold/AppDelegate.mm'), 'utf8');
  assert.match(rawPlist, /<key>KeyringURLScheme<\/key>\s*<string>\$\(BRAND_URL_SCHEME\)<\/string>/);
  assert.match(plist, new RegExp(`<key>KeyringURLScheme</key>\\s*<string>${SCHEME.replace(/[.+]/g, '\\$&')}</string>`));
  assert.ok(!delegate.includes(`${SCHEME}://`), `AppDelegate.mm writes ${SCHEME}:// literally`);
  // No other scheme written as a literal either: the only "://" in code is the one that joins scheme and path.
  const code = delegate.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  assert.deepEqual([...code.matchAll(/@"[^"]*:\/\/[^"]*"/g)].map(([m]) => m), ['@"%@://%@"']);
  assert.match(delegate, /objectForInfoDictionaryKey:@"KeyringURLScheme"/);
});

// Android writes no link of its own in native code: a tapped wake is handled in JavaScript (pushHandlers.ts).
test('no Kotlin or Java source writes the scheme literally', () => {
  const dir = path.join(root, 'app/android/app/src');
  const sources = readdirSync(dir, { recursive: true }).filter((f) => /\.(kt|java)$/.test(f));
  assert.ok(sources.length >= 4, sources.join(', '));
  for (const f of sources) assert.ok(!readFileSync(path.join(dir, f), 'utf8').includes(`${SCHEME}://`), f);
});

test('web+interaction is registered as written: lower case, no slashes, in a browsable VIEW filter', () => {
  assert.match(plist, /<string>web\+interaction<\/string>/);
  const filter = filters().find((body) => body.includes('android:scheme="web+interaction"'));
  assert.ok(filter, 'no intent-filter names web+interaction');
  assert.match(filter, /android\.intent\.action\.VIEW/);
  assert.match(filter, /android\.intent\.category\.BROWSABLE/);
  assert.match(filter, /android\.intent\.category\.DEFAULT/);
});

test('control: the reads find what is known to be there, and a scheme nobody registered is in neither', () => {
  assert.ok(iosSchemes().includes(SCHEME));
  assert.ok(androidSchemes().includes(SCHEME));
  assert.ok(!iosSchemes().includes('interaction'));
  assert.ok(!androidSchemes().includes('interaction'));
  // https is opened for named hosts only (the invitation links), never as a whole scheme.
  const web = filters().flatMap(dataOf).filter((attributes) => attributes.includes('android:scheme="https"'));
  assert.ok(web.length > 0);
  for (const attributes of web) assert.match(attributes, /android:host="[^"]+"/);
});
