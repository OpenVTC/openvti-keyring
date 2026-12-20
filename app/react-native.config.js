/* eslint-disable @typescript-eslint/no-var-requires */ // a CommonJS config file the React Native CLI loads with require
const fs = require('fs')
const path = require('path')

// The React Native CLI (autolinking, so `pod install` and the Android build) finds the Android package from a literal
// `namespace` line in build.gradle or a `package` attribute in the manifest. build.gradle names the package through
// `keyringSourcePackage` (the shared source package, scripts/brand/android-package.test.mjs), so the CLI finds
// neither and `react-native config` fails. Read that one line here, so the CLI and gradle never disagree.
const gradle = fs.readFileSync(path.join(__dirname, 'android', 'app', 'build.gradle'), 'utf8')
const packageName = gradle.match(/^\s*def\s+keyringSourcePackage\s*=\s*["']([^"']+)["']/m)?.[1]
if (!packageName) {
  throw new Error('react-native.config.js: no `def keyringSourcePackage = "…"` line in android/app/build.gradle')
}

module.exports = {
  assets: ['./src/assets/fonts'],
  project: {
    android: { packageName },
  },
}
