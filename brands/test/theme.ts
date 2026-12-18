import type { BrandTheme } from '../../packages/core/src/brand/BrandConfig'

// Neutral values for the shared tests: no product's palette or fonts, so a test that types one fails.
export const theme: BrandTheme = {
  palette: {
    ink: '#101010',
    cream: '#F0F0F0',
    soft: '#C0C0C0',
    muted: '#808080',
    orange: '#3060C0',
    seam: '#404040',
  },
  derived: {
    orangeText: '#204080',
    mutedText: '#606060',
    tint: '#E0E0E0',
    darkSurface: '#202020',
  },
  status: {
    error: '#C00000',
    successIcon: '#008000',
    successText: '#006000',
  },
  roles: {
    background: '#F0F0F0',
    surface: '#FFFFFF',
    text: '#101010',
    textMuted: '#606060',
    link: '#204080',
    primary: '#101010',
    onPrimary: '#FFFFFF',
    line: '#C0C0C0',
  },
  fonts: {
    regular: 'TestSans-Regular',
    medium: 'TestSans-Medium',
    semiBold: 'TestSans-SemiBold',
    display: 'TestSerif-Regular',
  },
}
