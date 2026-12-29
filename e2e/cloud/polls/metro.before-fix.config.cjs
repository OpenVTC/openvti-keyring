/**
 * The control phone's Metro (e2e/cloud/polls-android.sh): the app's own config, with one module resolved to another
 * file. Wherever the bundle asks for packages/core/src/modules/polls/pollsWaiting.ts, it gets
 * pollsWaiting.before-fix.ts beside it: that module as it was before "a community just joined shows its polls without
 * waiting for the hour", which the job writes there from git (and removes again) and which says so once in the log
 * when it loads. Nothing else in the bundle differs. Used only in that job; never committed beside the module. A .cjs
 * file: e2e/package.json makes a .js file here an ES module, and the app's config it loads is CommonJS.
 */
const path = require('path')

const appConfig = require('../../../app/metro.config.js')

const FIXED = path.join('modules', 'polls', 'pollsWaiting.ts')
const BEFORE = 'pollsWaiting.before-fix.ts'

module.exports = (async () => {
  const config = await appConfig
  const resolve = config.resolver.resolveRequest
  return {
    ...config,
    resolver: {
      ...config.resolver,
      resolveRequest: (context, moduleName, platform) => {
        const found = resolve
          ? resolve(context, moduleName, platform)
          : context.resolveRequest(context, moduleName, platform)
        if (found?.type === 'sourceFile' && found.filePath.endsWith(FIXED))
          return { ...found, filePath: path.join(path.dirname(found.filePath), BEFORE) }
        return found
      },
    },
  }
})()
