# Testing

[Running Tests](../README.md#running-tests) in the README has the main commands and the kinds of test. This page explains how the tests are written.

## Commands

| Command                     | What it runs                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm test`                 | Every test, with Jest and jest-expo                                                  |
| `pnpm test:behavior`        | `test/domain/`, `test/application/`, `test/adapters/` and `test/infrastructure/`     |
| `pnpm test:gates`           | `test/gates/` and `test/docs/`                                                       |
| `pnpm exec jest --coverage` | Every test, with the coverage of the modules that the tests load                     |
| `pnpm verify`               | Lint, format, types, every test, the contract file, the layer rules and the diagrams |

[`jest.config.js`](../jest.config.js) splits the tests into the projects `behavior`, `gates` and `contract`. The contract tests start a real HTTP mock server, so they run in plain Node.

## What a test checks

A test of a rule enters through a use case, an aspect, a domain service or an entry object such as `GameEngine`. No test file mirrors a class, so a refactor changes no test. [REVIEW-DEMO.md](REVIEW-DEMO.md) shows it with one refactor and one change of behavior.

- **Title.** `should_<expected_result>_when_<condition>`. The linter rejects any other title.
- **Body.** Arrange, act and assert, written as Given, When and Then.

## Test doubles

A double replaces only a boundary of the app. The domain and the use cases stay real, and no test mocks a module of `src/`.

| Boundary              | Double                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storage of the device | [`InMemoryKeyValueStore`](../test/support/adapters/in-memory-key-value-store.ts)                                                                    |
| Running game          | [`MemoryGameRepository`](../test/support/application/game-use-cases.ts)                                                                             |
| Backend               | [`AnsweringLevelsApi`](../test/support/adapters/levels-api-double.ts) and [`fakeFetch()`](../test/support/fake-fetch.ts)                            |
| Clock                 | [`ManualClock`](../test/support/engine/manual-clock.ts), which moves only when the test moves it                                                    |
| Random source         | [`StepRandom` and `seededRandom(seed)`](../test/support/engine/step-random.ts), with fixed draws                                                    |
| Log and events        | [`RecordingLogger`](../test/support/application/recording-logger.ts) and [`RecordingPublisher`](../test/support/application/recording-publisher.ts) |

The suite [`game-event-publisher-contract.ts`](../test/support/contracts/game-event-publisher-contract.ts) runs the same cases on `RecordingPublisher` and on the real `GameEventBus`, so the double keeps the behavior of the port.

Two tests show the doubles at work:

- **The backend.** [`backend-levels.test.ts`](../test/application/backend-levels.test.ts) opens a level of the backend with no network, over the real repositories.
- **The random source.** [`start-game-level.test.ts`](../test/application/start-game-level.test.ts) starts Hexa Merge with a fixed seed, so its board is the same in every run.

## The three layers of a use case test

1. The **test case** reads Given, When and Then, and names no double.
2. A **Testing API** of [`test/support/testing-api/`](../test/support/testing-api/) builds the use case, keeps its doubles, runs it and asserts.
3. An **Object Mother** of [`test/support/mothers/`](../test/support/mothers/) builds the domain data.

`pnpm lint` rejects an import of `src/domain/` in a use case test.

## Contract tests

The contract between the app and hexablock-api is a [Pact](https://docs.pact.io/) file. The tests call the real API client against a mock server and write [`hexablock-app-hexablock-api.json`](../pacts/hexablock-app-hexablock-api.json), which is committed. The CI of hexablock-api verifies that file.

Two commands check the contract against a running backend:

```bash
BACKEND_URL=http://localhost:3001 pnpm contract:verify  # the backend honors the contract
BACKEND_URL=http://localhost:3000 pnpm api:check        # the API types match its OpenAPI document
```

`contract:verify` needs the provider composition of the API, which sets up the data of each case. Start it in hexablock-api with `PORT=3001 node --env-file=.env.example scripts/contract/start-provider.js`.

## Gates

A gate is a test that reads the code or the documents and fails when a rule breaks.

| Folder                          | Examples                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [`test/gates/`](../test/gates/) | The engine never branches on a game id; no screen holds a literal text; every level file is valid                         |
| [`test/docs/`](../test/docs/)   | Every generic bound has its reason; every code fragment of the README matches its file; the domain has no loose primitive |
