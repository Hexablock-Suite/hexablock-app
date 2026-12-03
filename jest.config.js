const expoPreset = require('jest-expo/jest-preset');

const contractTests = '<rootDir>/test/contract/';
// The ui project owns these subfolders of test/infrastructure/.
// The behavior project owns the files directly in test/infrastructure/.
const uiInfrastructure = [
  '<rootDir>/test/infrastructure/ui/',
  '<rootDir>/test/infrastructure/board/',
];

// Each app project lists its folders in roots (#493).
// No project lists test/fixtures/: fixtures hold wrong examples for the gate tests. They are not tests.
const appProject = (displayName, roots, ignored = []) => ({
  displayName,
  preset: 'jest-expo',
  // Jest runs the setup files of the preset first, then this one.
  setupFiles: ['<rootDir>/jest.setup.js'],
  roots,
  testPathIgnorePatterns: ['/node_modules/', ...ignored],
});

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    appProject(
      'behavior',
      [
        '<rootDir>/test/domain/',
        '<rootDir>/test/application/',
        '<rootDir>/test/adapters/',
        '<rootDir>/test/infrastructure/',
      ],
      uiInfrastructure,
    ),
    appProject('ui', ['<rootDir>/test/app/', ...uiInfrastructure]),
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
