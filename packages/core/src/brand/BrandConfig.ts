/**
 * The shape of a brand pack: everything that makes one product built from this codebase look and read as itself.
 *
 * A pack lives in `brands/<name>/` at the repository root and exports `brand: BrandConfig` from its `index.ts`.
 * `brands/active.json` names the pack a build uses. Shared code reads it through one import, `@keyring/brand`:
 * Metro resolves that to the active pack, jest to `brands/test/`, and the type checker to `brands/index.ts`, which
 * declares only this type. Every field is required, so a pack that misses one fails `yarn typecheck`; a slot a
 * product does not use holds `null`.
 *
 * Shared code never compares brand names. A difference between products is a slot here.
 */

/** Who the product is. */
export interface BrandIdentity {
  /** The product's full name, as people read it in the app. Strings say `{{appName}}` instead of typing it. */
  appName: string
  /** The name where space is short. */
  shortName: string
  /** Who publishes it. */
  publisher: string
  /**
   * Push wake keys this product's gateways sent before the shared `KEYRING_WAKE`, still read as a wake for one
   * release, so a gateway deployed with an older key keeps working until it is switched. Each needs a line in the
   * pack's native strings, iOS and Android, the same as `KEYRING_WAKE`'s. Absent or empty: none.
   */
  legacyWakeKeys?: string[]
}

/** Where the product's links point. */
export interface BrandLinks {
  /** The app's own URL scheme, without `://`. */
  urlScheme: string
  /** The base of the app's invitation links. */
  inviteBase: string
  /** Hosts whose links open the app (universal links and app links). */
  universalLinkHosts: string[]
  helpUrl: string | null
  privacyUrl: string | null
  termsUrl: string | null
  storeUrls: { ios: string | null; android: string | null }
}

/**
 * The services a build talks to by default. The app's configuration and the build's environment still win where
 * they set a value; `null` means the pack sets no default.
 */
export interface BrandEndpoints {
  defaultMediator: string | null
  otaHost: string | null
  pushRelay: string | null
  witness: string | null
  remoteLogs: string | null
}

/** The identity the stores and the phone know the app by. */
export interface BrandNative {
  android: { applicationId: string }
  ios: {
    bundleId: string
    associatedDomains: string[]
    /**
     * The Apple developer team that signs the app (DEVELOPMENT_TEAM), or null: each developer then signs with their
     * own (passing DEVELOPMENT_TEAM to xcodebuild, or choosing it in Xcode). scripts/brand/apply.mjs writes it.
     */
    teamId?: string | null
  }
  /** The name under the icon on the home screen. */
  displayName: string
}

/** The pack's base colours. Each pack gives its own values to the same names. */
export interface BrandPaletteValues {
  /** The darkest colour: headers, tab bar and primary fills where the product uses a dark ground. */
  ink: string
  /** The light ground. */
  cream: string
  /** Dividers and quiet lines on light grounds. */
  soft: string
  /** Secondary text on dark grounds. */
  muted: string
  /** The accent. */
  orange: string
  /** Borders and quiet surfaces. */
  seam: string
}

/** Shades derived from the palette for the light theme. */
export interface BrandDerivedValues {
  /** The accent as text or a link on a light ground. */
  orangeText: string
  /** Secondary text on a light ground. */
  mutedText: string
  /** A tint behind text: cards, info banners, selected rows. */
  tint: string
  /** A raised surface on a dark ground. */
  darkSurface: string
}

/** Status colours. */
export interface BrandStatusValues {
  error: string
  successIcon: string
  successText: string
}

/** The roles components use: pick the role, not the hex. */
export interface BrandRoleValues {
  background: string
  surface: string
  text: string
  textMuted: string
  link: string
  primary: string
  onPrimary: string
  line: string
}

/**
 * Font names. Each value is both the font's PostScript name (what iOS looks up) and its file name without the
 * extension (what Android looks up). Android ignores `fontWeight` for a custom family, so each weight is its own name.
 */
export interface BrandFontValues {
  regular: string
  medium: string
  semiBold: string
  display: string
}

/** The values behind `brand-tokens.ts`. */
export interface BrandTheme {
  palette: BrandPaletteValues
  derived: BrandDerivedValues
  status: BrandStatusValues
  roles: BrandRoleValues
  fonts: BrandFontValues
}

export interface BrandConfig {
  identity: BrandIdentity
  links: BrandLinks
  endpoints: BrandEndpoints
  native: BrandNative
  theme: BrandTheme
}
