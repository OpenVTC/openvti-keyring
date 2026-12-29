/**
 * The local-lab allowance for D63's mailbox (`_m` and the addresses its DID document gives): in a development build
 * (`__DEV__`, which a release build never has), a lab on this computer or its network (an Android emulator's
 * `10.0.2.2`, `localhost`, a `.local` name) may be named and reached over plain http and ws on any port. Anywhere
 * else the strict rules hold: a public DNS name, https and wss, no port. Not a looser rule: a release build cannot
 * reach it, and a development build gets it only for these hosts.
 *
 * @module connected-agents/pairClaim/localLabs
 */

/** Whether this is a development build: `__DEV__`, false in every release build. */
export const isDevelopmentBuild = (): boolean => typeof __DEV__ !== 'undefined' && __DEV__ === true

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/

/** A loopback or private IPv4 address, written as four plain decimal numbers. */
function localIpv4(host: string): boolean {
  const m = IPV4.exec(host)
  if (!m) return false
  const [a, b, c, d] = m.slice(1).map(Number)
  if ([a, b, c, d].some((n) => n > 255)) return false
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
}

/** A host on this computer or its local network: a loopback or private IPv4, `localhost`, `*.localhost`, `*.local`. */
export function isLocalLabHost(host: string): boolean {
  if (localIpv4(host)) return true
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(host)) return false
  return host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')
}
