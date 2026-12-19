/**
 * `{{appName}}` reads the brand pack's name through the app's own init (`initLanguages`), with no call site passing it.
 * Under jest `@keyring/brand` is the tests' pack, `brands/test/`, so the name below is read from it and never typed.
 *
 * CONTROL: an i18next initialised without the pack leaves `{{appName}}` empty, so the init is what fills it.
 */
import { brand } from '@keyring/brand'
import i18next from 'i18next'

import { i18n, initLanguages } from '../../src/localization'

jest.mock('react-native-localize', () => ({
  findBestAvailableLanguage: () => ({ languageTag: 'en', isRTL: false }),
}))

const resources = {
  en: { translation: { Welcome: 'Welcome to {{appName}}', Other: 'Open {{appName}} on {{device}}' } },
  fr: { translation: { Welcome: 'Bienvenue dans {{appName}}', Other: 'Ouvrez {{appName}} sur {{device}}' } },
}

beforeAll(() => {
  initLanguages(resources)
})

describe("the app's i18next fills {{appName}} from the brand pack", () => {
  it('reads the tests pack, not a product', () => {
    expect(brand.identity.appName).toBe('Example Keyring')
  })

  it('fills it with no value passed', () => {
    expect(i18n.t('Welcome')).toBe(`Welcome to ${brand.identity.appName}`)
  })

  it('keeps the values a call passes, beside it', () => {
    expect(i18n.t('Other', { device: 'a phone' })).toBe(`Open ${brand.identity.appName} on a phone`)
  })

  it('fills it in another language too', async () => {
    await i18n.changeLanguage('fr')
    try {
      expect(i18n.t('Welcome')).toBe(`Bienvenue dans ${brand.identity.appName}`)
    } finally {
      await i18n.changeLanguage('en')
    }
  })

  it('lets a call that passes its own appName win', () => {
    expect(i18n.t('Welcome', { appName: 'Another' })).toBe('Welcome to Another')
  })

  it('CONTROL: an i18next initialised without the pack leaves it empty', async () => {
    const plain = i18next.createInstance()
    // An empty defaultVariables: the test setup gives every instance the app's otherwise (src/testing/i18nDefaults.js).
    await plain.init({ lng: 'en', resources, interpolation: { escapeValue: false, defaultVariables: {} } })
    expect(plain.t('Welcome')).not.toContain(brand.identity.appName)
  })
})
