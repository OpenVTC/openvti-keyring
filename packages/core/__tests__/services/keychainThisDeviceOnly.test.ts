/**
 * Without Biometric Unlock, the wallet's keychain items are kept for this device only and readable once the phone
 * has been unlocked after it started. With it, they stay behind biometrics, as before.
 */
import * as Keychain from 'react-native-keychain'
import { Platform } from 'react-native'

import { KeychainServices } from '../../src/constants'
import {
  optionsForKeychainAccess,
  storeLoginAttempt,
  storeWalletKey,
  storeWalletSalt,
} from '../../src/services/keychain'

const lastSetOptions = () => (Keychain.setGenericPassword as jest.Mock).mock.calls.at(-1)?.[2]

describe('the accessibility of the wallet keychain items', () => {
  beforeEach(() => (Keychain.setGenericPassword as jest.Mock).mockClear())

  test('without Biometric Unlock: this device only, after the first unlock, never Always', () => {
    for (const service of [KeychainServices.Key, KeychainServices.Salt, KeychainServices.LoginAttempt]) {
      const opts = optionsForKeychainAccess(service, false)
      expect(opts.accessible).toBe(Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY)
      expect(opts.accessible).not.toBe(Keychain.ACCESSIBLE.ALWAYS)
      expect(opts.accessControl).toBeUndefined()
    }
  })

  test('each store without biometrics writes with it: the key, the salt and the login attempts', async () => {
    await storeWalletKey({ key: 'k' }, false)
    expect(lastSetOptions()).toMatchObject({
      service: KeychainServices.Key,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    })
    await storeWalletSalt({ id: 'w', salt: 's' })
    expect(lastSetOptions()).toMatchObject({
      service: KeychainServices.Salt,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    })
    await storeLoginAttempt({ loginAttempts: 0 } as never)
    expect(lastSetOptions()).toMatchObject({
      service: KeychainServices.LoginAttempt,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    })
  })

  test('control: with Biometric Unlock, unchanged (when unlocked, this device only, behind biometrics)', () => {
    const opts = optionsForKeychainAccess(KeychainServices.Key, true)
    expect(opts.accessible).toBe(Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY)
    expect(opts.accessControl).toBe(Keychain.ACCESS_CONTROL.BIOMETRY_ANY)
  })

  test('control: the Android storage choice is unchanged', () => {
    const was = Platform.OS
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' })
    try {
      expect(optionsForKeychainAccess(KeychainServices.Key, false).storage).toBe(Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH)
      expect(optionsForKeychainAccess(KeychainServices.Key, true).storage).toBe(Keychain.STORAGE_TYPE.RSA)
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => was })
    }
  })
})
