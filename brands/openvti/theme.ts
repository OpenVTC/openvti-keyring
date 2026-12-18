import type { BrandTheme } from '../../packages/core/src/brand/BrandConfig'

// The app's colours and fonts today, from app/src/keyring-theme/theme.ts and the font names core's styles use, put
// under the shared token names. Nothing reads them yet: this pack's values move here first, and the look changes only
// when a later change gives them new values.
export const theme: BrandTheme = {
  palette: {
    ink: '#010B13', // GrayscaleColors.black: text on light grounds
    cream: '#F5F5F5', // BrandColors.primaryBackground: the light ground
    soft: '#D3D3D3', // GrayscaleColors.lightGrey
    muted: '#666666', // GrayscaleColors.mediumGrey
    orange: '#EFB243', // BrandColors.highlight: the accent
    seam: '#4A4A4A', // GrayscaleColors.darkGrey
  },
  derived: {
    orangeText: '#6C4A00', // NotificationColors.warnText: the accent's dark shade, as text
    mutedText: '#666666', // BrandColors.tabBarInactive
    tint: '#F0E6F0', // NotificationColors.info
    darkSurface: '#09465B', // BrandColors.tertiaryBackground
  },
  status: {
    error: '#D21E30', // SemanticColors.error
    successIcon: '#2E8540', // SemanticColors.success
    successText: '#2D4821', // NotificationColors.successText
  },
  roles: {
    background: '#F5F5F5', // BrandColors.primaryBackground
    surface: '#FFFFFF', // GrayscaleColors.white
    text: '#010B13', // BrandColors.text
    textMuted: '#666666', // GrayscaleColors.mediumGrey
    link: '#4D7A8B', // BrandColors.link
    primary: '#622C62', // BrandColors.primary
    onPrimary: '#FFFFFF', // BrandColors.buttonText
    line: '#D3D3D3', // GrayscaleColors.lightGrey
  },
  fonts: {
    regular: 'SourceSans3-Regular',
    medium: 'SourceSans3-Semibold',
    semiBold: 'SourceSans3-Bold',
    display: 'SourceSans3-Bold',
  },
}
