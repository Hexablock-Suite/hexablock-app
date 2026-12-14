# Development

[Getting Started](../README.md#getting-started) in the README covers the install and the first run. This page covers the rest of the daily work.

## Commands

| Command                                       | What it does                                           |
| --------------------------------------------- | ------------------------------------------------------ |
| `pnpm start`                                  | Starts the Expo server. Scan the QR code with Expo Go. |
| `pnpm android`                                | Opens the app on an Android emulator or device         |
| `pnpm web`                                    | Opens the app in the browser                           |
| `pnpm web:build`                              | Writes the static web build to `dist/`                 |
| `pnpm format`                                 | Formats the files                                      |
| `pnpm arch`                                   | Checks the imports between the layers                  |
| `pnpm api:generate`                           | Writes the types of the API from its OpenAPI document  |
| `pnpm levels:load`, `pnpm levels:check`       | Load the level files into a backend, or compare them   |
| `pnpm diagrams:export`, `pnpm diagrams:check` | Write the text of the class diagram, or compare it     |

The team uses [fnm](https://github.com/Schniz/fnm) to pick the Node version of `.node-version`. When `fnm use` has no effect in the shell, run a command through it, for example `fnm exec --using=26.13.1 pnpm verify`.

## The address of the API

The build variable `EXPO_PUBLIC_API_URL` holds the address of hexablock-api. With no value, the app uses `http://localhost:3000`. A value that is not an http or https URL makes the app fail when it starts, with an error that names the variable.

Expo writes the value into the bundle when it builds the app. A phone needs an address that it can reach, such as the computer in the local network:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 pnpm start
```

The published API is `https://hexablock-api-qb26.onrender.com`. It runs on a free plan that sleeps after 15 idle minutes, so the first request after a pause takes about one minute. The client waits up to 90 seconds for each answer.

## The types of the API

The types of the HTTP client come from the OpenAPI document of the backend. With hexablock-api running, write them again and commit the result:

```bash
pnpm api:generate     # reads $BACKEND_URL/docs-json, http://localhost:3000 by default
```

## The level files

The app bundles the levels of [Hexa Fit](../src/adapters/levels/fit/) and [Hexa Sort](../src/adapters/levels/sort/). The backend must hold the same levels, because it refuses the result of a level that it does not know.

```bash
export BACKEND_URL=http://localhost:3000
export LEVEL_EDITOR_TOKEN=<accessToken>  # an account of LEVEL_EDITOR_IDS in the backend
pnpm levels:load      # sends every level file
pnpm levels:check     # fails when a file differs from the stored copy
```

- The backend saves no level of a batch that holds a broken one, and the command prints each problem.
- Raise the `version` of a level file when you change it. The backend refuses a change with the same version.
- A stored copy with a higher version is no error.
- After a release that changes a level file, run both commands against the published API.

The app also reads `GET /v1/levels`. A backend copy with a higher version replaces the bundled one, and a level that only the backend has adds a level. With no network, every bundled level opens.

## The web build

The web build shows the screens in a browser. It proves no touch, no safe area and no phone storage.

```bash
pnpm web:build        # one static HTML page for each route in dist/
npx expo serve        # serves dist/ on a local address
```

`app.json` sets `web.output` to `static`, so a reload of a game finds its page and no server runs. The web build has no accounts, because a browser has no secure storage for the session. [web/README.md](web/README.md) has the screenshots and what works on the web.

## Release the APK

A version tag starts the workflow [release-apk.yml](../.github/workflows/release-apk.yml):

```bash
git tag v1.2.3 && git push origin v1.2.3
```

The workflow creates the Android project with `npx expo prebuild`, builds the APK with Gradle on JDK 17 and attaches it to a GitHub Release. A manual run keeps the APK as an artifact of the workflow. The workflow sets the address of the published API and fails when it is not HTTPS.

The APK carries the debug key of React Native, so Android asks to allow installs from unknown sources. Each release starts with the [install steps](../.github/release-notes/install-apk.md). No one edits `android/` or `ios/` by hand: `app.json` configures them.

## Git hooks

`pnpm install` installs the hooks:

| Hook         | What it runs                                        |
| ------------ | --------------------------------------------------- |
| `commit-msg` | commitlint, over the commit message                 |
| `pre-commit` | The linter and the formatter, over the staged files |
| `pre-push`   | `pnpm lint`, `pnpm typecheck` and `pnpm arch`       |

Check them with `pnpm exec vp hooks status`. When a global `core.hooksPath` blocks the install, run `GIT_CONFIG_GLOBAL=/dev/null pnpm exec vp hooks enable`.

## The CI jobs

| Job        | What it checks                                                                             |
| ---------- | ------------------------------------------------------------------------------------------ |
| `verify`   | The dependencies, the commit messages, `pnpm verify` and the Android bundle                |
| `contract` | The committed contract, the API types and the level files, against a running hexablock-api |
| `secrets`  | The whole history, with gitleaks                                                           |

When `secrets` finds a real secret, rotate it first. Then take the commit out of the pull request. A secret that reached `main` stays in the history, so after the rotation its fingerprint goes into `.gitleaksignore` with the reason. A false positive goes there too.
