This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project docs

- Read `../PROJECT_OVERVIEW.md` for what the app does and how it is built, and `../ROADMAP.md` for what comes next.
- Follow `docs/DESIGN.md` for every screen. `docs/IOS_PARITY_PLAN.md` is the finished plan that brought the app level with the iOS version; keep it for history.

## Things to keep true

- **Everything follows the stage.** What each stage shows lives in `src/models/stages.js`; read it before adding a feature, and decide what the feature does for planning, pregnant, postpartum and after a loss.
- **After a loss, nothing about babies.** Use `isShielded(profile)`, never `profile.triggerShield` alone.
- **No sample data.** Screens show only the user's own data, with an honest empty state.
- **Web and phone share one codebase.** Put browser-only code in `.web.js` files. Check wide screens through `src/components/layout.js` (`useDesktop`, `usePageStyle`, `Columns`, `useDialogStyles`).
- **Tests.** Add or update unit tests in `__tests__` folders next to the code; run `npm test` and `npm run lint` before declaring a task done. Rebuild the web app with `npm run build:web` when you change screens.
