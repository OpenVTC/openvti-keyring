/**
 * Every string that says {{appName}} reads the brand pack's name, in each language, through the app's own i18next
 * init: the core's words and the app's, merged as the app ships them. Under jest the pack is brands/test/, so the name
 * is read from @keyring/brand and never typed. A string read as an object (returnObjects) is checked in each of its
 * parts.
 *
 * CONTROL: the same keys through an i18next initialised without the pack keep the placeholder unfilled, so this suite
 * would see a string the init does not fill.
 */
import { brand } from '@keyring/brand'
import i18next from 'i18next'

// The i18next instance core's own init sets up (the one the app's screens read), not a copy the test resolves itself.
import { i18n, initLanguages } from '../../../packages/core/src/localization'
import { localization } from '../../src/localization'

jest.mock('react-native-localize', () => ({
  findBestAvailableLanguage: () => ({ languageTag: 'en', isRTL: false }),
}))

const LANGUAGES = ['en', 'fr', 'pt-BR'] as const
const PLACEHOLDER = '{{appName}}'

/** Every key path whose value, or a value under it, says {{appName}}: [key, readAsObject]. */
const keysWithAppName = (node: unknown, prefix = ''): [string, boolean][] => {
  if (typeof node === 'string') return node.includes(PLACEHOLDER) ? [[prefix, false]] : []
  if (!node || typeof node !== 'object') return []
  if (Array.isArray(node)) return JSON.stringify(node).includes(PLACEHOLDER) ? [[prefix, true]] : []
  return Object.entries(node).flatMap(([k, v]) => keysWithAppName(v, prefix ? `${prefix}.${k}` : k))
}

const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []

beforeAll(() => {
  initLanguages(localization)
})

afterAll(async () => {
  await i18n.changeLanguage('en')
})

describe.each(LANGUAGES)('{{appName}} in %s', (lng) => {
  const keys = keysWithAppName((localization as Record<string, { translation: unknown }>)[lng].translation)

  it('has strings that say it', () => {
    expect(keys.length).toBeGreaterThan(0)
  })

  it('fills every one with the pack name', async () => {
    await i18n.changeLanguage(lng)
    for (const [key, asObject] of keys) {
      const value = asObject ? i18n.t(key, { returnObjects: true }) : i18n.t(key)
      const parts = strings(value).filter((s) => s.length > 0)
      const text = parts.join('\n')
      expect([key, text.includes(PLACEHOLDER)]).toEqual([key, false])
      expect([key, text.includes(brand.identity.appName)]).toEqual([key, true])
    }
  })
})

it('CONTROL: an i18next without the pack leaves the placeholder unfilled', async () => {
  const plain = i18next.createInstance()
  // An empty defaultVariables: the test setup gives every instance the app's otherwise.
  await plain.init({ lng: 'en', resources: localization, interpolation: { escapeValue: false, defaultVariables: {} } })
  const [key] = keysWithAppName((localization as Record<string, { translation: unknown }>).en.translation).find(
    ([, asObject]) => !asObject
  ) as [string, boolean]
  expect(plain.t(key)).not.toContain(brand.identity.appName)
})
