// What `@keyring/brand` is to the type checker: the one export every pack has, typed by the shared contract.
// The bundle never loads this file. Metro serves the pack `active.json` names (app/metro/brandPack.js) and jest
// serves `brands/test/`. Each pack's own index.ts is type-checked against BrandConfig by app/tsconfig.json.
import type { BrandConfig } from '../packages/core/src/brand/BrandConfig'

export declare const brand: BrandConfig
