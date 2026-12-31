import type { BrandConfig, Config } from '@bifold/core'

/**
 * The update screen's store links, from the active brand pack's `links.storeUrls`.
 *
 * A pack with no store listing (null for either platform) gives no links at all, and the update screen then shows no
 * "Update now" button and no "Learn more" link (UpdateAvailable's hasStoreLinks needs both). The app sets the result
 * on its config even when it is undefined: leaving the key out would keep bifold's defaultConfig placeholder links.
 */
export const appUpdateConfigFor = (storeUrls: BrandConfig['links']['storeUrls']): Config['appUpdateConfig'] =>
  storeUrls.ios && storeUrls.android
    ? { appleAppStoreUrl: storeUrls.ios, googlePlayStoreUrl: storeUrls.android }
    : undefined
