import type { BrandConfig } from '../../packages/core/src/brand/BrandConfig'

import values from './brand.json'
import { theme } from './theme'

export const brand: BrandConfig = { ...values, theme }
