/**
 * Brand tokens: the app's brand colours and font names, as the active brand pack gives them.
 *
 * The values live in the pack (`brands/<name>/theme.ts`, read through `@keyring/brand`); this file only gives them the
 * names components import. Code that cannot reach the theme, mostly styles created at module level, imports
 * `BrandColors` and `BrandFonts` from here instead of writing a hex value or a font name inline.
 */
import { brand } from '@keyring/brand'

/** The pack's base colours. */
export const BrandPalette = brand.theme.palette

/** Shades derived for the light app theme. */
export const BrandDerived = brand.theme.derived

/** Status colours. */
export const BrandStatus = brand.theme.status

/** Semantic names that components use, with the palette, the derived shades and the status colours. */
export const BrandColors = {
  ...BrandPalette,
  ...BrandDerived,
  ...BrandStatus,
  ...brand.theme.roles,
}

/** Font names: each weight is its own name, so never pair one with `fontWeight`. */
export const BrandFonts = brand.theme.fonts

export type BrandColorName = keyof typeof BrandColors
export type BrandFontName = keyof typeof BrandFonts
