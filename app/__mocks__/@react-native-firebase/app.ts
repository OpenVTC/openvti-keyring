// The Firebase app module in jest: one default app, as in a build whose brand pack has Firebase. A test of a build
// without Firebase (a pack without its config files) sets getApps to return [] (src/push/pushMessaging.ts).
export const getApps = jest.fn(() => [{ name: '[DEFAULT]' }])
const firebase = { apps: [{ name: '[DEFAULT]' }], app: jest.fn() }
export default firebase
