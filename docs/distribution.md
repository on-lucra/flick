# Private distribution

Use Node 24.10+ and pnpm 10.11.1. Flick ships as two local tarballs. Both packages are private. No registry login or publish step is involved.

## Build in the Flick checkout

```sh
pnpm install --frozen-lockfile
pnpm run distribution
```

The verified files are in `.flick/packages/`. Keep the matching UI and dev archives together. The report includes their SHA-256 hashes, CLI diagnostics, compiler results and production bundle inventory.

| File                  | Purpose                                            |
| --------------------- | -------------------------------------------------- |
| `flick-ui-0.1.0.tgz`  | Views, types, theme and styles for your app        |
| `flick-dev-0.1.0.tgz` | Local CLI, editor plugin, schema and preview tools |
| `preflight.json`      | Evidence from the last successful full run         |

For a quick local build, `pnpm run artifacts` skips downstream verification and clears the previous report. After building, the equivalent packaging commands are `node scripts/release.mjs` and `node scripts/release.mjs --pack-only`.

## Install in an existing Effect UI app

Copy the archives to `vendor/` in the app. Keep them available wherever the app installs dependencies. The app owns the exact Effect 4.2.1 runtime.

```sh
pnpm add --save-exact ./vendor/flick-ui-0.1.0.tgz effect@4.2.1
```

Import `@flick/ui/styles.css` once in the app entry. The neutral theme works immediately.

For development tools, add the second archive. The following command uses the compiler and bundler versions exercised by the downstream build.

```sh
pnpm add --save-dev --save-exact ./vendor/flick-dev-0.1.0.tgz vite@8.3.7 typescript@5.9.3 @types/node@24.19.5
pnpm exec flick init
pnpm exec flick check --strict
pnpm exec flick dev
```

Open the local URL and select `Starter/default`. Edit `mocks/Starter.preview.ts` to explore the component. Repeating `init` preserves local edits.

For a [custom theme](theming.md), import `../flick.theme.css` after the base styles in `src/main.ts`. Set the theme name on `Screen` and run `pnpm exec flick theme` after editing `flick.config.json`. See [Guard](guard.md) for editor setup.

## What the full run verifies

The [release script](../scripts/release.mjs) installs both archives in a fresh directory outside the checkout. It disables install scripts and automatic peers. Public dependencies can use the pnpm store or the network.

1. Run the installed CLI, check the generated theme, edit the starter and repeat setup.
2. Check the complete [dinner app](../scripts/consumer/main.ts.txt). The [original controls](../scripts/consumer/rejected/controls.ts.txt) must trigger `raw-control` and `copy-length`. An [English translation](../scripts/consumer/rejected/en.json.txt) must also trigger `copy-length`. The CLI must exit 1.
3. Install the corrected controls and translation. Require a clean strict check of the same four files.
4. Compile the app, starter and public declaration imports. Build with Vite 8.3.7 and inspect the emitted modules, JS and CSS. Development tools and previews must stay out of production.

### TypeScript 5.9 limitation

TypeScript 7.1.2 checks the consumer and its libraries with `skipLibCheck: false`. TypeScript 5.9.3 compiles the consumer with `skipLibCheck: true`.

With library checks enabled, TypeScript 5.9.3 reports eight depth and variance errors in Effect 4.2.1's `ui/Component.d.ts` (TS2589 and TS2636). Importing only `effect/ui/html` reproduces them. The preflight compares both compiler outputs byte for byte and fails on any additional diagnostic.
