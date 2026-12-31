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

Import `@flick/ui/styles.css` once in the app entry. The base theme works immediately. Load the Allo stylesheet for the same lettering as the examples.

For development tools, add the second archive. The following command uses the compiler and bundler versions exercised by the downstream build.

```sh
pnpm add --save-dev --save-exact ./vendor/flick-dev-0.1.0.tgz vite@8.3.7 typescript@5.9.3 @types/node@24.19.5
pnpm exec flick init --locale en --currency KWD
pnpm exec flick check --strict
pnpm exec flick dev
```

Open the local URL and select `Starter/default`. Edit `mocks/Starter.preview.ts` and the English, French or Arabic dictionaries in `mocks/locales/`. Repeating `init` preserves local edits.

Use ESM with TypeScript's `moduleResolution: "Bundler"` and `resolveJsonModule: true` for the starter's JSON imports. See the [consumer configuration](../scripts/consumer/tsconfig.json).

Run `pnpm exec flick theme` after editing `flick.config.json`. It generates both `flick.theme.css` and `flick.locale.ts`. Import the [theme](theming.md) after the base styles and pass the [locale defaults](locale.md) to `createLocale`.

The [dinner app](../scripts/consumer/order.ts.txt) uses the document language or the browser preference. The KWD meal subtotal and JPY gift balance keep their currencies in each language.

## Opt into Allo

Import the optional font before the base styles, then load the theme. The [app entry](../scripts/consumer/main.ts.txt) adds its own CSS after these imports.

```ts
import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import "../flick.theme.css"
```

The default stack starts with Allo. To switch fonts, change `theme.font` and regenerate the theme. The local Latin font has a size-adjusted fallback. Arabic uses local system faces.

The UI archive includes `dist/fonts/Allo.woff2` and `dist/fonts/OFL.txt`. Vite emits the referenced font automatically. Include the notices from `OFL.txt` when assembling your app assets.

## What the full run verifies

The [release script](../scripts/release.mjs) installs both archives in a fresh directory outside the checkout. It disables install scripts and automatic peers. Public dependencies can use the pnpm store or the network.

The installed CLI initializes the project twice and checks the generated files. The app registers `OrderActions` as the preferred `Inline` implementation. Running `flick inspect Inline` must identify its local import.

The first [Guard](guard.md) pass must exit 1 and report each of these findings.

| Source                                                                             | Required findings                                                                                        |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [Hand-built payment card](../scripts/consumer/rejected/controls.ts.txt)            | `duplicate-component`, `raw-surface`, `noncanonical-import`, `raw-control`, `raw-icon` and `copy-length` |
| [Local heading, icon and field overrides](../scripts/consumer/rejected/dinner.css.txt) | `raw-typography`, `optical-offset` and `field-consistency`                                                                    |
| [English reset label](../scripts/consumer/rejected/en.json.txt)                    | `copy-length`                                                                                            |
| [French heading](../scripts/consumer/rejected/fr.json.txt)                         | `copy-placeholder` for the incorrect substitution                                                        |

The [corrected view](../scripts/consumer/corrected/controls.ts.txt) composes `Card` and `OrderActions`. Its button pairs a short label with a decorative `plus` from `@flick/ui/icons`. The shared icon owns its alignment.

The [heading scales](../scripts/consumer/corrected/dinner.css.txt) between the theme's title and display sizes. With the English label shortened and the French placeholder restored, all eleven files must pass a strict check.

The compilers process the app, starter and public declarations. Vite 8.3.7 must bundle the app's icons, three dictionaries and both generated files. Previews and development tools must stay out.

The preflight checks the installed font notices and compares the emitted WOFF2 byte for byte with the package. It also checks the built CSS for the font URL and fallback metrics.

### TypeScript 5.9 limitation

TypeScript 7.1.2 checks the consumer and its libraries with `skipLibCheck: false`. TypeScript 5.9.3 compiles the consumer with `skipLibCheck: true`.

With library checks enabled, TypeScript 5.9.3 reports eight depth and variance errors in Effect 4.2.1's `ui/Component.d.ts` (TS2589 and TS2636). Importing only `effect/ui/html` reproduces them. The preflight compares both compiler outputs byte for byte and fails on any additional diagnostic.
