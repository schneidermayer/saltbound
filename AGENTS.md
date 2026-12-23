# Agent & Contributor Guidelines

## Git Workflow

- Always pull (`git pull`) before you start a task.
- Always stay on `main` and push directly to `main`. Before pushing, always pull.
- Always commit and push when you finish a task.

## macOS Build, Versioning & Local Install

- If you changed code, build the app from the new commit (`npm run mac`).
- Quit any running instance, replace the app in `~/Applications/Saltbound.app`, and launch it from there.
- Use Git to set the version at build time in `macos/build.sh` (`CFBundleShortVersionString`).
- Format the version as `<latest release tag>-<commits since that tag>` (for example, 25 commits after `1.0` gives `1.0-25`).
- Set the Quit menu item to `Quit Saltbound <version>` (pattern: `Quit <app name> <version>`, e.g. `Quit BestApp 1.0-25`).

## Testing Pyramid

Keep an intact test pyramid covering unit tests, integration tests, UI tests, and end-to-end tests:

- **Unit & world geometry (`npm test`)** — fast `node:test` coverage for gameplay simulation, combat, AI, co-op sync, localization, and valley geometry. Run on every code change.
- **Build check (`npm run build`)** — Vite bundle verification. Run on every code change.
- **Co-op & side-quest integration (`node tests/coop.mjs`, `npm run errands`)** — run when touching co-op, quests, or UI flows.
- **End-to-end & native UI (`npm run playtest`, `npm run smoke`, `npm run benchmark:mac`)** — only run E2E and native UI tests when:
  1. explicitly asked for,
  2. releasing, or
  3. running selected tests that cover features changed in the current task.

## Code, Docs & Performance Review (Required on Every Change)

Review every change for bloat, complexity, and performance before committing:

- Remove all bloat in the code, all unnecessary calls, and all detours that can be done directly. Make everything short and concise.
- Change everything that can be done more elegantly and more idiomatically.
- Make sure nothing is overengineered and everything is solved the easiest possible way — straight calls, smart design, no detours.
- Look at the code from a practical standpoint: is it practical and straight to the point, or could something be handled easier?
- Make the code easy on the eye — code gets read more than written, so prioritize clarity and readability.
- Scan all docs, `.md` files, and comments and remove all bloat, unnecessary information, outdated notes, and old analysis that are no longer relevant today. Keep everything short and concise.
- Profile and verify that all changes are fast — a low memory, CPU, and GPU footprint is critical.
