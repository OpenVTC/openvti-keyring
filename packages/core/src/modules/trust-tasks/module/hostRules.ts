/**
 * The host rules a link's host is read by: a public DNS name of two or more labels, never an IP address or a local
 * name. Their own module so `connected-agents/pairClaim/mediators.ts` (which `triggerLink.ts` imports) can use them
 * with no import cycle; `triggerLink.ts` re-exports both.
 *
 * @module trust-tasks/module/hostRules
 */

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/**
 * The host rules, for a host already lower-cased and with any address
 * spelling refused (`readHost`): a public DNS name of two or more labels,
 * never an IP address or a local name.
 */
export function hostMeetsRules(host: string): boolean {
  if (!host || host.length > 253 || host.endsWith('.')) return false
  if (host.startsWith('[')) return false
  const labels = host.split('.')
  if (labels.length < 2) return false
  if (!labels.every((label) => LABEL.test(label))) return false
  // A last label of digits only also refuses every IPv4 address.
  if (/^[0-9]+$/.test(labels[labels.length - 1])) return false
  if (host === 'localhost' || host.endsWith('.localhost')) return false
  if (host.endsWith('.local') || host.endsWith('.home.arpa')) return false
  return true
}

/**
 * The host of a raw authority (no userinfo, no port), read off the string, never through the platform's `URL`:
 * React Native's `hostname` (0.81, Libraries/Blob/URL.js:134-136) is a bare capture of the text, not lower-cased,
 * not percent-decoded, `\` left in, so on a phone `LINK.TRUSTOVERIP.ORG` was refused and `1.2.3.0x4` passed as a
 * name, while Node's WHATWG `URL` decoded `%`, mapped Unicode and read `\` as `/`. Only printable ASCII is read
 * (what WHATWG would decode or map first is refused); it is lower-cased; a last label WHATWG would read as a number
 * (digits, or `0x` hex) makes it an IPv4 address and is refused. Undefined when the host does not meet the host rules.
 */
export function readHost(authority: string): string | undefined {
  if (!/^[\x21-\x7e]*$/.test(authority)) return undefined
  const host = authority.toLowerCase()
  if (/^(?:0x[0-9a-f]*|[0-9]+)$/.test(host.slice(host.lastIndexOf('.') + 1))) return undefined
  return hostMeetsRules(host) ? host : undefined
}
