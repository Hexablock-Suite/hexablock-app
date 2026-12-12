const expoPreset = require('jest-expo/jest-preset');

const contractTests = '<rootDir>/test/contract/';
// Each app project lists its folders in roots (#493).
// No project lists test/fixtures/: fixtures hold wrong examples for the gate tests. They are not tests.
const appProject = (displayName, roots) => ({
  displayName,
  preset: 'jest-expo',
  roots,
});

/** @type {import('jest').Config} */
module.exports = {
  // Jest stops a case after this time. Jest reads it from this global config, so it holds for
  // the three projects (#810). The team keeps the default of Jest on purpose. The slowest case of
  // test/application/saved-game.test.ts took 0.8 s to 1.7 s at a load of 2.6 to 7.6 on 10 cores.
  // #810 removed its cost: it takes 9 ms to 21 ms. The slowest other case of that file took 0.8 s
  // at a load of 18 on the same 10 cores.
  // A longer value would hide the next slow case.
  testTimeout: 5000,
  projects: [
    appProject('behavior', [
      '<rootDir>/test/domain/',
      '<rootDir>/test/application/',
      '<rootDir>/test/adapters/',
      '<rootDir>/test/infrastructure/',
    ]),
    appProject('gates', ['<rootDir>/test/gates/', '<rootDir>/test/docs/']),
    {
      // Pact starts a real HTTP mock server, so these tests run in plain Node.
      // They reuse the jest-expo TypeScript transform, not its React Native environment.
      displayName: 'contract',
      testEnvironment: 'node',
      roots: [contractTests],
      transform: { '\\.[jt]sx?$': expoPreset.transform['\\.[jt]sx?$'] },
    },
  ],
};
