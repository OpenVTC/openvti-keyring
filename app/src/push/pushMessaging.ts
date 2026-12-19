/**
 * Whether this build has push at all, and Firebase messaging when it does.
 *
 * Push needs two things: a gateway the build names (`PUSH_GATEWAY_URL`), and a
 * Firebase app. The second is not given: Firebase is optional per brand pack,
 * and a pack without its config files (brands/openvti) builds an app with no
 * Firebase app at all, where `messaging()` throws ("No Firebase App
 * '[DEFAULT]' has been created") on its first call. `getApps()` reads the
 * native apps without throwing. Every push entry point goes through here, so
 * none of them reaches `messaging()` in such a build.
 */
import { getApps } from '@react-native-firebase/app'
import messaging, { FirebaseMessagingTypes } from '@react-native-firebase/messaging'
import { Config } from 'react-native-config'

/** The gateway, when this build has push: one is named and a Firebase app exists. Otherwise undefined. */
export function pushGatewayUrl(): string | undefined {
  const gateway = Config.PUSH_GATEWAY_URL?.trim()
  if (!gateway) return undefined
  return getApps().length > 0 ? Config.PUSH_GATEWAY_URL : undefined
}

/** Firebase messaging, when this build has push ({@link pushGatewayUrl}). Otherwise undefined. */
export function pushMessaging(): FirebaseMessagingTypes.Module | undefined {
  return pushGatewayUrl() ? messaging() : undefined
}
