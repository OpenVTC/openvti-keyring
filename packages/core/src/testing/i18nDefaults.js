/* eslint-disable @typescript-eslint/no-var-requires */
// Test setup only (packages/core/jestSetup.js, app/jestSetup.js): every i18next instance a test makes reads the words
// as the app does. The app's own init passes the brand pack's defaultVariables (`{{appName}}`, localization/index.ts);
// a test that makes its own instance would otherwise leave `{{appName}}` unfilled. An init that sets
// `interpolation.defaultVariables` itself keeps its own, so a test that means to read the raw placeholder passes `{}`.
//
// Patched on the class each copy of i18next exports, so createInstance and cloneInstance are covered. `copies` are the
// i18next modules a suite can reach (the app and the framework resolve different copies).
function withAppDefaults(copies, defaultVariables) {
  for (const i18next of copies) {
    const proto = Object.getPrototypeOf(i18next)
    if (proto.__appDefaults) continue
    const init = proto.init
    proto.init = function (options, callback) {
      if (typeof options === 'function') return proto.init.call(this, {}, options)
      const opts = options || {}
      const interpolation = opts.interpolation || {}
      const next =
        interpolation.defaultVariables === undefined
          ? { ...opts, interpolation: { ...interpolation, defaultVariables } }
          : opts
      return init.call(this, next, callback)
    }
    proto.__appDefaults = true
  }
}

module.exports = { withAppDefaults }
